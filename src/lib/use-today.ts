"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Today (noon UTC) in the browser; null on the server and during hydration, so
 * prerendered HTML never bakes in a date-dependent status.
 */
export function useToday(): Date | null {
  const iso = useSyncExternalStore(
    subscribe,
    () => new Date().toISOString().slice(0, 10),
    () => null,
  );
  return iso ? new Date(`${iso}T12:00:00Z`) : null;
}
