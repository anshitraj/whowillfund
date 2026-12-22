import "server-only";
import { createNeonAuth } from "@neondatabase/auth/next/server";

type NeonAuthInstance = ReturnType<typeof createNeonAuth>;

/** Neon Auth (managed Better Auth): users and sessions live in our Neon database. */
export const authConfigured = () =>
  Boolean(process.env.NEON_AUTH_BASE_URL && (process.env.NEON_AUTH_COOKIE_SECRET?.length ?? 0) >= 32);

let instance: NeonAuthInstance | null = null;

/** Lazily created so builds and pages work before auth is configured. */
export function neonAuth(): NeonAuthInstance | null {
  if (!authConfigured()) return null;
  instance ??= createNeonAuth({
    baseUrl: process.env.NEON_AUTH_BASE_URL!,
    cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
  });
  return instance;
}
