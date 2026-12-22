"use client";
import { createAuthClient } from "@neondatabase/auth/next";

/** Browser-side Neon Auth client; talks to our /api/auth proxy. */
export const authClient = createAuthClient();
