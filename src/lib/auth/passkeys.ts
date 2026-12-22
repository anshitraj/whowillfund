import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { getSql } from "../db";
import { SITE } from "../site";

export const relyingParty = new URL(SITE.url);
const secure = relyingParty.protocol === "https:";
const prefix = secure ? "__Host-" : "";
export const sessionName = prefix + "fs-passkey";
export const challengeName = prefix + "fs-challenge";
export const cookieOptions = { httpOnly: true, secure, sameSite: "lax", path: "/" } as const;
export const newToken = () => randomBytes(32).toString("base64url");
export const digest = (token: string) => createHash("sha256").update(token).digest("hex");

export async function passkeyUser() {
  const token = (await cookies()).get(sessionName)?.value;
  if (!token) return null;
  const sql = getSql();
  if (!sql) return null;
  const [user] = await sql`
    select u.id, u.email, u.name, u.image from passkey_sessions s
    join fundscout_passkeys k on k.credential_id = s.credential_id
    join neon_auth."user" u on u.id = k.user_id
    where s.token_hash = ${digest(token)} and s.expires_at > now()
      and u."emailVerified" and not coalesce(u.banned, false)`;
  return user?.email ? { id: user.id, email: user.email, name: user.name, image: user.image } : null;
}

export async function clearPasskeySession() {
  const jar = await cookies();
  const token = jar.get(sessionName)?.value;
  if (!token) return;
  jar.set(sessionName, "", { ...cookieOptions, maxAge: 0 });
  const sql = getSql();
  if (sql) await sql`delete from passkey_sessions where token_hash = ${digest(token)}`;
}
