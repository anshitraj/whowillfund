"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { track } from "@/lib/analytics";

export function useIdea() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  async function submitIdea(idea: string) {
    if (busy) return;
    if (idea.trim().length < 8) {
      setFailure("Add a few words about what you’re building and who it helps.");
      return;
    }
    setBusy(true);
    track("search_submitted", { input_type: "idea" });
    setFailure("");
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idea }),
      });
      const data = await response.json();
      if (!response.ok) {
        track("search_failed", { input_type: "idea" });
        setFailure(data.error || "Couldn’t analyze this idea. Please try again.");
        return;
      }
      // Keep the description out of URLs, referrers and request logs.
      const id = Date.now().toString(36);
      sessionStorage.setItem(`fs:idea:${id}`, JSON.stringify(data.profile));
      router.push(`/results?idea=${id}`);
    } catch {
      track("search_failed", { input_type: "idea" });
      setFailure("Couldn’t load your matches. Check your connection and allow storage for this tab.");
    } finally {
      setBusy(false);
    }
  }

  return { submitIdea, busy, failure, clearFailure: () => setFailure("") };
}
