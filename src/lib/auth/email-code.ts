import { randomInt } from "node:crypto";
import { getSql } from "../db";
import { digest, newToken } from "./tokens";

const MINUTES = 10;
const ATTEMPTS = 5;
const PER_HOUR = 5;
const PER_DAY = 12;

/**
 * Creates a six-digit code for this address, or null when too many were requested. `token` stays in the
 * requesting browser and is part of the hash, so a code is useless elsewhere and can't be worked out from the table.
 */
export async function createCode(email: string) {
  const sql = getSql()!;
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const token = newToken();
  // The lock makes simultaneous requests for one address count each other.
  const results = await sql.transaction([
    sql`select pg_advisory_xact_lock(hashtext(${email}))::text`,
    sql`delete from email_codes where created_at < now() - interval '1 day'`,
    sql`insert into email_codes (token_hash, email, code_hash, expires_at)
      select ${digest(token)}, ${email}, ${digest(token + code)}, now() + make_interval(mins => ${MINUTES})
      where (select count(*) from email_codes where email = ${email}) < ${PER_DAY}
        and (select count(*) from email_codes where email = ${email} and created_at > now() - interval '1 hour') < ${PER_HOUR}
      returning token_hash`,
  ]);
  if (!results[2].length) return null;
  const issued = new Date();
  return { code, token, issued, expires: new Date(issued.getTime() + MINUTES * 60_000), maxAge: MINUTES * 60 };
}

/** The verified address, or null. Each code works once and allows a few wrong tries. */
export async function useCode(token: string, code: string): Promise<string | null> {
  const sql = getSql()!;
  const id = digest(token);
  const [row] = await sql`update email_codes set attempts = attempts + 1
    where token_hash = ${id} and expires_at > now() and attempts < ${ATTEMPTS} and used_at is null returning code_hash`;
  if (!row || row.code_hash !== digest(token + code)) return null;
  const [used] = await sql`update email_codes set used_at = now()
    where token_hash = ${id} and used_at is null returning email`;
  return used?.email ?? null;
}
