import { getSql } from "./db";
import { CompanySchema } from "./auto-apply";

export async function getCompanyProfile(email: string) {
  const sql = getSql();
  if (!sql) return null;
  const [row] = await sql`select profile from companies where user_email=${email.trim().toLowerCase()}`;
  return row ? CompanySchema.parse(row.profile) : null;
}
