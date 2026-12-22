import { readFileSync } from "node:fs";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import { neonConfig } from "@neondatabase/serverless";

type Statement = { query: string; params: string[] };

// Only replace Neon's HTTP transport inside the test worker. Execute the actual
// migration, queries, constraints and transactions against isolated PostgreSQL.
export async function localPostgres() {
  const db = new PGlite();
  await db.exec(readFileSync("scripts/schema.sql", "utf8"));
  const previous = neonConfig.fetchFunction;
  process.env.DATABASE_URL = "postgresql://test:test@local.neon.invalid/test";
  async function execute(client: PGlite | Transaction, { query, params }: Statement) {
    const { rows, fields } = await client.query<unknown[]>(query, params, { rowMode: "array" });
    // Neon requests PostgreSQL's text representation and decodes by field OID.
    return { fields, rows: rows.map((row) => row.map((value) => {
      if (value == null) return null;
      if (typeof value === "boolean") return value ? "t" : "f";
      if (value instanceof Date) return value.toISOString();
      return typeof value === "object" ? JSON.stringify(value) : String(value);
    })) };
  }
  neonConfig.fetchFunction = async (_url: unknown, options: RequestInit) => {
    const body: Statement | { queries: Statement[] } = JSON.parse(String(options.body));
    if (!("queries" in body)) return Response.json(await execute(db, body));
    return db.transaction(async (tx) => {
      const results = [];
      for (const statement of body.queries) results.push(await execute(tx, statement));
      return Response.json({ results });
    });
  };
  return async () => {
    delete process.env.DATABASE_URL;
    neonConfig.fetchFunction = previous;
    await db.close();
  };
}
