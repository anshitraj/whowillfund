export const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
export const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(/\/+$/, "") || "https://us.i.posthog.com";

// Only a random SDK-generated ID can cross the checkout boundary.
export function analyticsId(value: unknown) {
  return projectToken && typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[47][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
    ? value : undefined;
}
