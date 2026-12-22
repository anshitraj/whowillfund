// Vercel schedules production. Optional local checks use no paid search or AI.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "development" ||
      process.env.VERCEL || process.env.LOCAL_PROGRAM_REFRESH !== "1" || !process.env.DATABASE_URL) return;
  const { scheduleLocalChecks } = await import("./lib/crawler/local");
  scheduleLocalChecks();
}
