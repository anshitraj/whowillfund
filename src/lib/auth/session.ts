import { cookies } from "next/headers";
import { after, type NextResponse } from "next/server";
import { getSql } from "../db";
import { mailConfigured, sendEmail } from "../email/resend";
import { welcomeEmail } from "../email/templates";
import { digest, newToken } from "./tokens";

const secure = process.env.NODE_ENV === "production";
const prefix = secure ? "__Host-" : "";
const DAYS = 30;
const PASSKEY_DAYS = 7;
const sessionCookie = prefix + "wwf-session";
export const flowCookie = prefix + "wwf-google";
export const emailCookie = prefix + "wwf-email";
export const challengeCookie = prefix + "wwf-passkey";
export const cookieOptions = { httpOnly: true, secure, sameSite: "lax", path: "/" } as const;

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
}
export type Session = { user: SessionUser; method: "primary" | "passkey" };

export async function currentSession(): Promise<Session | null> {
  const token = (await cookies()).get(sessionCookie)?.value;
  const sql = token ? getSql() : null;
  if (!token || !sql) return null;
  const [row] = await sql`
    select u.id, u.email, u.name, u.image, s.credential_id from sessions s join users u on u.id = s.user_id
    where s.token_hash = ${digest(token)} and s.expires_at > now()`;
  if (!row) return null;
  return {
    user: { id: row.id, email: row.email, name: row.name, image: row.image },
    method: row.credential_id ? "passkey" : "primary",
  };
}

/**
 * Signs in someone whose email was just verified by Google or a code. One account per address,
 * so both methods open the same drafts and purchases.
 */
export async function signIn(response: NextResponse, person: { email: string; name?: string | null; image?: string | null }) {
  const sql = getSql();
  if (!sql) throw new Error("DATABASE_URL is not set");
  const email = person.email.trim().toLowerCase();
  const [user] = await sql`
    insert into users (email, name, image) values (${email}, ${person.name ?? null}, ${person.image ?? null})
    on conflict (email) do update set name = coalesce(excluded.name, users.name), image = coalesce(excluded.image, users.image)
    returning id, (xmax = 0) as created`;
  // The database keeps only a hash, so a leaked table can't be used to sign in.
  const token = newToken();
  await sql.transaction([
    sql`delete from sessions where expires_at < now()`,
    sql`insert into sessions (token_hash, user_id, expires_at)
      values (${digest(token)}, ${user.id}, now() + make_interval(days => ${DAYS}))`,
  ]);
  if (user.created && mailConfigured()) {
    after(() => sendEmail(email, welcomeEmail(), "welcome/" + user.id)
      .catch(() => console.error("[auth] Welcome email failed")));
  }
  response.cookies.set(sessionCookie, token, { ...cookieOptions, maxAge: DAYS * 86400 });
}

/** Signs in with a passkey whose signature was just checked. False if the key was used or removed meanwhile. */
export async function signInWithPasskey(response: NextResponse, key: { id: string; count: string | number; newCount: number }) {
  const sql = getSql();
  if (!sql) return false;
  const token = newToken();
  const [created] = await sql`with verified as (
      update fundscout_passkeys set sign_count = ${key.newCount}
      where credential_id = ${key.id} and sign_count = ${key.count} returning credential_id, user_id
    ) insert into sessions (token_hash, user_id, credential_id, expires_at)
      select ${digest(token)}, user_id, credential_id, now() + make_interval(days => ${PASSKEY_DAYS}) from verified
      returning credential_id`;
  if (!created) return false;
  response.cookies.set(sessionCookie, token, { ...cookieOptions, maxAge: PASSKEY_DAYS * 86400 });
  return true;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(sessionCookie)?.value;
  if (!token) return;
  jar.set(sessionCookie, "", { ...cookieOptions, maxAge: 0 });
  const sql = getSql();
  if (sql) await sql`delete from sessions where token_hash = ${digest(token)}`;
}
