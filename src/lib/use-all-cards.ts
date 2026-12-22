"use client";

import { useEffect, useState } from "react";
import type { ProgramCard } from "./types";

// One download per visit, shared by every list.
let request: Promise<ProgramCard[]> | undefined;

function load() {
  request ??= fetch("/api/programs")
    .then((r) => {
      if (!r.ok) throw new Error(`Programs: ${r.status}`);
      return r.json() as Promise<ProgramCard[]>;
    })
    .catch((error) => {
      request = undefined;
      throw error;
    });
  return request;
}

/** The whole index. `cards` is null until it arrives. */
export function useAllCards(needed = true) {
  const [cards, setCards] = useState<ProgramCard[] | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!needed) return;
    let alive = true;
    load().then(
      (all) => alive && setCards(all),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [needed, attempt]);
  return {
    cards,
    failed,
    retry: () => {
      setFailed(false);
      setAttempt(attempt + 1);
    },
  };
}
