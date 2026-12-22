import { CompanySchema, type Company } from "./auto-apply";
import { getSql } from "./db";
import { daysUntil, deadlineLines, programPhase } from "./deadline";
import { mailConfigured, sendEmail } from "./email/resend";
import { alertEmail } from "./email/templates";
import { matchPrograms } from "./match";
import { getProgramCards } from "./programs";
import { REGIONS, SECTORS, STAGES, type ProgramCard, type StartupProfile } from "./types";

const DAY = 86_400_000;
/** Programs added this recently count as new, and deadlines this close get a reminder. */
const NEW_DAYS = 14;
const CLOSING_DAYS = 10;
const PER_EMAIL = 5;

export type AlertKind = "new" | "deadline";
export type Alert = { card: ProgramCard; kind: AlertKind; when: string };

function startupProfile(company: Company): StartupProfile {
  const pick = <T extends string>(list: readonly T[], value: string, fallback: T) => list.find((x) => x === value) ?? fallback;
  return {
    domain: company.website ? company.website.replace(/^https?:\/\/(?:www\.)?/i, "").split("/")[0] : null,
    name: company.name,
    oneLiner: company.oneLiner,
    sectors: SECTORS.filter((s) => company.sectors.includes(s))
      .sort((a, b) => company.sectors.indexOf(a) - company.sectors.indexOf(b)),
    stage: pick(STAGES, company.stage, "pre-seed"),
    region: pick(REGIONS, company.region, "global"),
    ageDays: null, signals: [], audience: [], confidence: 1, method: "manual",
  };
}

/** Matching programs worth an email: closing soon first, then new ones. `sent` holds "kind:slug" keys. */
export function pickAlerts(company: Company, cards: ProgramCard[], sent: Set<string>, now: Date): Alert[] {
  const matches = matchPrograms(startupProfile(company), cards, now)
    .filter(({ card, warnings }) => programPhase(card, now).phase === "active" && !warnings.length);
  const closing = matches.flatMap(({ card }) => {
    const days = card.deadline ? daysUntil(card.deadline, now) : -1;
    return days >= 1 && days <= CLOSING_DAYS && !sent.has(`deadline:${card.slug}`) ? [{ card, days }] : [];
  }).sort((a, b) => a.days - b.days).map(({ card }): Alert => ({ card, kind: "deadline", when: `Closes ${deadlineLines(card, now).main}` }));
  const urgent = new Set(closing.map(({ card }) => card.slug));
  const fresh = matches.filter(({ card }) => !urgent.has(card.slug) && !sent.has(`new:${card.slug}`)
    && now.getTime() - Date.parse(card.addedAt) < NEW_DAYS * DAY)
    .map(({ card }): Alert => ({ card, kind: "new", when: `${card.deadline ? "Closes " : ""}${deadlineLines(card, now).main}` }));
  // Keep room for new matches even in a week full of deadlines.
  const first = closing.slice(0, Math.max(3, PER_EMAIL - fresh.length));
  return [...first, ...fresh].slice(0, PER_EMAIL);
}

/** Signed-up Free accounts join the paid Monday digest. Thursday is paid only. */
export async function sendAlerts({ now = new Date(), budgetMs = 240_000, programs }:
  { now?: Date; budgetMs?: number; programs?: ProgramCard[] } = {}) {
  const weekday = now.getUTCDay();
  if (weekday !== 1 && weekday !== 4) return { accounts: 0, sent: 0, failed: 0 };
  const sql = getSql();
  if (!sql || !mailConfigured()) throw new Error("Alerts need the database and email settings.");
  const stopAt = Date.now() + budgetMs;
  const cards = programs ?? await getProgramCards();
  await sql`insert into alert_settings (user_email)
    select user_email from lifetime_purchases where not refunded
    union select user_email from subscriptions where status = 'active' and not refunded and paid_until > now() - interval '3 days'
    on conflict do nothing`;
  const accounts = await sql`
    select s.user_email as email, s.token, c.profile,
      coalesce((select jsonb_agg(kind || ':' || program_slug) from alert_log l where l.user_email = s.user_email), '[]'::jsonb) as sent
    from alert_settings s join companies c using (user_email)
    where s.enabled and (
      (${weekday === 1}::boolean and s.explicit_opt_in)
      or exists(select 1 from lifetime_purchases p where p.user_email = s.user_email and not p.refunded)
      or exists(select 1 from subscriptions p where p.user_email = s.user_email and p.status = 'active'
        and not p.refunded and p.paid_until > now() - interval '3 days'))`;
  const report = { accounts: accounts.length, sent: 0, failed: 0 };
  for (const { email, token, profile, sent } of accounts) {
    if (Date.now() > stopAt) break;
    const company = CompanySchema.safeParse(profile);
    if (!company.success) continue;
    const alerts = pickAlerts(company.data, cards, new Set(sent as string[]), now);
    if (!alerts.length) continue;
    try {
      await sendEmail(email, alertEmail(company.data.name, alerts, token), `alert/${token}/${now.toISOString().slice(0, 10)}`);
      await sql`insert into alert_log (user_email, program_slug, kind)
        select ${email}, slug, kind from unnest(${alerts.map((a) => a.card.slug)}::text[], ${alerts.map((a) => a.kind)}::text[]) as t(slug, kind)
        on conflict do nothing`;
      report.sent++;
    } catch {
      report.failed++; // Not logged as sent, so the next run tries again.
    }
    await new Promise((done) => setTimeout(done, 550)); // Resend allows two requests a second.
  }
  return report;
}

/** A default paid enrollment is not consent to keep mailing after the plan ends. */
export async function alertPreference(email: string) {
  const sql = getSql();
  const [row] = sql ? await sql`select enabled, explicit_opt_in from alert_settings where user_email=${email.trim().toLowerCase()}` : [];
  return row ? { enabled: Boolean(row.enabled), optedIn: Boolean(row.explicit_opt_in) } : null;
}
