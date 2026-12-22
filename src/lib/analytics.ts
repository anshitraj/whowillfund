"use client";

import type { CaptureResult, PostHog } from "posthog-js/dist/module.slim.no-external";
import { readConsent } from "./consent";
import { analyticsId, posthogHost, projectToken } from "./posthog";
import type { CreditPack } from "./credit-packs";
import type { ProgramType, StartupProfile } from "./types";

type Search = { input_type: "idea" | "domain" };
type Draft = { program_type: ProgramType; revision: boolean };
export type LoginProvider = "google" | "email" | "passkey";
type Events = {
  $pageview: Record<string, never>;
  search_submitted: Search;
  search_failed: Search;
  matches_viewed: { match_count: number; method: StartupProfile["method"] };
  sign_in_started: { provider: LoginProvider };
  sign_in_failed: { provider: LoginProvider };
  client_error: { kind: "exception" | "unhandled_rejection" };
  sign_in_completed: { provider: LoginProvider };
  deck_imported: Record<string, never>;
  draft_requested: Draft;
  draft_saved: Draft;
  draft_failed: Draft;
  draft_feedback: { helpful: boolean; program_type: ProgramType };
  checkout_clicked: { pack: CreditPack["id"] };
};

// PostHog normally adds the full URL, page title, referrer and entry properties.
// Results URLs can contain a startup domain or description. Only send known fields.
const allowed = new Set([
  "token", "distinct_id", "$device_id", "$session_id", "$window_id", "$lib", "$lib_version",
  "$browser", "$os", "$device_type", "$host", "$pathname", "$current_url", "$is_identified",
  "$process_person_profile", "$geoip_disable", "environment",
  "input_type", "match_count", "method", "provider", "program_type", "revision", "helpful", "pack", "kind",
]);

export function cleanEvent({ uuid, event, properties, timestamp }: CaptureResult) {
  const safe = Object.fromEntries(Object.entries(properties).filter(([key]) => allowed.has(key)));
  const path = String(safe.$pathname ?? "/").split(/[?#]/)[0];
  safe.$pathname = path;
  safe.$current_url = window.location.origin + path;
  safe.$process_person_profile = false;
  safe.$geoip_disable = true;
  safe.environment = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" ? "local" : "hosted";
  return { uuid, event, properties: safe, timestamp };
}

let active: PostHog | undefined;
let pending: Promise<PostHog | undefined> | undefined;
const permitted = () => Boolean(projectToken && readConsent()?.analytics);

function start() {
  pending ??= import("posthog-js/dist/module.slim.no-external").then(({ default: sdk }) => {
    if (!permitted()) return;
    const client = sdk.init(projectToken!, {
      api_host: posthogHost,
      defaults: "2026-08-30",
      // Permit local browser checks while keeping bot filtering on deployed sites.
      opt_out_useragent_filter: process.env.NODE_ENV === "development" && window.location.hostname === "localhost",
      persistence: "localStorage",
      person_profiles: "never",
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_exceptions: false,
      capture_performance: false,
      disable_session_recording: true,
      disable_external_dependency_loading: true,
      advanced_disable_flags: true,
      save_referrer: false,
      save_campaign_params: false,
      request_batching: false,
      ip: false,
      before_send: (event) => permitted() && event && event.event !== "$opt_in" ? cleanEvent(event) : null,
    });
    if (client.has_opted_out_capturing()) client.opt_in_capturing();
    active = client;
    return client;
  }).finally(() => { pending = undefined; });
  return pending;
}

export function stopAnalytics() {
  if (!active) return;
  active.opt_out_capturing();
}

export function checkoutAnalyticsId() {
  return permitted() ? analyticsId(active?.get_distinct_id()) : undefined;
}

export function track<K extends keyof Events>(event: K, properties: Events[K]) {
  if (!permitted()) return;
  const path = window.location.pathname;
  const send = (client?: PostHog) => {
    if (!client || !permitted()) return;
    if (client.has_opted_out_capturing()) client.opt_in_capturing();
    client.capture(event, { ...properties, $pathname: path });
  };
  // Optional analytics never block navigation, sign-in or application saving.
  try {
    if (active) send(active);
    else void start().then(send).catch(reportFailure);
  } catch (error) { reportFailure(error); }
}

function reportFailure(error: unknown) {
  if (process.env.NODE_ENV === "development") console.warn("[PostHog] Capture failed", error instanceof Error ? error.message : "");
}
