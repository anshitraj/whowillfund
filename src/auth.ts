import { googleConfigured } from "@/lib/auth/google";
import { currentSession, endSession, type SessionUser } from "@/lib/auth/session";
import { hasDatabase } from "@/lib/db";

export type { SessionUser };

export const authConfigured = () => googleConfigured() && hasDatabase();

/**
 * Current user, or null. Call inside a Suspense boundary after `await connection()`
 * (it reads cookies).
 */
export const auth = currentSession;
export const signOut = endSession;
