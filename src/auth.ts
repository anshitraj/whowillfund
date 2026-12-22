import { authConfigured, neonAuth } from "@/lib/auth/server";
import { cookies } from "next/headers";
import { clearPasskeySession, passkeyUser } from "@/lib/auth/passkeys";

export { authConfigured };

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
}

/**
 * Current user, or null. Call inside a Suspense boundary after `await connection()`
 * (it reads cookies).
 */
export async function auth(): Promise<{ user: SessionUser; method: "neon" | "passkey" } | null> {
  const a = neonAuth();
  if (!a) return null;
  const account = await passkeyUser();
  if (account) return { user: account, method: "passkey" };
  // Anonymous pages need no upstream session lookup. Neon still verifies all sessions.
  const jar = await cookies();
  if (!jar.getAll().some(({ name }) => name.includes("neon-auth."))) return null;
  const { data } = await a.getSession();
  const u = data?.user;
  // Grants and purchases are keyed by email. Both Neon sign-in methods must verify it.
  if (!u?.email || !u.emailVerified) return null;
  return { user: { id: u.id, email: u.email, name: u.name || null, image: u.image ?? null }, method: "neon" };
}

export async function signOut() {
  await Promise.all([clearPasskeySession(), neonAuth()?.signOut()]);
}
