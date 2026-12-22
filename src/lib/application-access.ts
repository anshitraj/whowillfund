import { CompanySchema, SavedDraftSchema, type Company, type Draft } from "./auto-apply";
import { getPlan } from "./billing";
import { FREE_MONTHLY, LIFETIME, MONTHLY } from "./credit-packs";
import { getSql } from "./db";
import { SITE } from "./site";
import { programId, programKeys } from "./program-identity";

type Sql = NonNullable<ReturnType<typeof getSql>>;
export type ApplicationAccess = {
  pro: boolean;
  lifetime: boolean;
  monthly: boolean;
  /** New applications included in any 30 days, and how many were used. */
  limit: number;
  used: number;
  /** Only newly created free applications in the rolling 30-day window. */
  freeUsed: number;
  freeRemaining: number;
  free: boolean;
  allowed: boolean;
  available: boolean;
  /** Most recently updated free draft, including drafts outside the allowance window. */
  freeSlug: string | null;
  credits: number;
  existing: boolean;
  requiresCredit: boolean;
};

// Share this exact decision between the preview and the final, locked write.
// Keep the stored casing for older accounts so the unique key also covers revisions.
function entitlement(sql: Sql, email: string, slug: string, pro: boolean) {
  return sql`
    with usage as (
      select
        (array_agg(user_email order by updated_at desc, id desc)
          filter (where program_slug = any(${programKeys(slug)}::text[])))[1] as existing_email,
        (array_agg(program_slug order by updated_at desc, id desc)
          filter (where program_slug = any(${programKeys(slug)}::text[])))[1] as existing_slug,
        (array_agg(program_slug order by updated_at desc, id desc)
          filter (where billing_source = 'free'))[1] as free_slug,
        bool_or(billing_source = 'free' and program_slug = any(${programKeys(slug)}::text[])) as existing_free,
        count(*) filter (where billing_source = 'free'
          and created_at > now() - interval '30 days')::int as free_used,
        count(*) filter (where billing_source = 'credit') as spent,
        count(*) filter (where billing_source in ('legacy', 'pro')
          and created_at > now() - interval '30 days') as monthly
      from applications where lower(user_email) = ${email}
    ), balance as (
      select usage.*, exists(select 1 from lifetime_purchases where user_email = ${email} and not refunded) as lifetime,
        -- Three days cover a renewal notice that arrives late.
        exists(select 1 from subscriptions where user_email = ${email} and status = 'active' and not refunded
          and paid_until > now() - interval '3 days') as subscribed,
        greatest(0, (select coalesce(sum(credits), 0) from credit_purchases
          where user_email = ${email} and not refunded) - spent)::int as credits
      from usage
    ), plan as (
      select balance.*, greatest(
        case when lifetime then ${LIFETIME.monthly}::int else 0 end,
        case when ${pro}::boolean then ${SITE.proMonthlyApplications}::int else 0 end,
        case when subscribed then ${MONTHLY.monthly}::int else 0 end) as allowance
      from balance
    )
    select existing_email, existing_slug, existing_free, free_slug, free_used,
      credits, lifetime, subscribed, allowance, monthly::int as used,
      case
        when existing_email is not null then 'revision'
        -- Paid plans use their own allowance and cannot stack Free on top.
        when monthly < allowance then 'pro'
        when allowance = 0 and free_used < ${FREE_MONTHLY}::int then 'free'
        when credits > 0 then 'credit'
      end as source
    from plan
  `;
}

export async function getApplicationAccess(email: string, slug = ""): Promise<ApplicationAccess> {
  const account = email.trim().toLowerCase();
  const { pro } = await getPlan(email);
  try {
    const sql = getSql();
    if (sql) {
      const [row] = await entitlement(sql, account, slug, pro);
      return {
        pro,
        lifetime: row.lifetime,
        monthly: row.subscribed,
        limit: row.allowance,
        used: row.used,
        freeUsed: row.free_used,
        freeRemaining: row.allowance ? 0 : Math.max(0, FREE_MONTHLY - row.free_used),
        free: row.source === "free" || row.existing_free === true,
        allowed: row.source !== null,
        available: true,
        freeSlug: row.free_slug,
        credits: row.credits,
        existing: row.existing_email !== null,
        requiresCredit: row.source === "credit",
      };
    }
  } catch {
    console.error("[auto-apply] Could not check application access.");
  }
  return {
    pro,
    lifetime: false,
    monthly: false,
    limit: 0,
    used: 0,
    freeUsed: 0,
    freeRemaining: 0,
    free: false,
    allowed: false,
    available: false,
    freeSlug: null,
    credits: 0,
    existing: false,
    requiresCredit: false,
  };
}

export async function getSavedApplication(
  email: string,
  slug: string,
): Promise<{
  profile: Company;
  draft: Draft;
  status: string;
} | null> {
  if (!slug) return null;
  try {
    const sql = getSql();
    if (!sql) return null;
    const [row] = await sql`
      select profile, answers as draft, status from applications
      where lower(user_email) = ${email.trim().toLowerCase()} and program_slug = any(${programKeys(slug)}::text[])
      order by updated_at desc, id desc limit 1
    `;
    if (!row) return null;
    // Legacy queue rows may contain empty JSON while a draft is pending.
    const profile = CompanySchema.safeParse(row.profile);
    const draft = SavedDraftSchema.safeParse(row.draft);
    if (!profile.success || !draft.success) return null;
    return { profile: profile.data, draft: draft.data, status: row.status };
  } catch {
    console.error("[auto-apply] Could not read the saved application.");
    return null;
  }
}

export async function saveApplication({
  email,
  slug,
  pro,
  spendCredit,
  profile,
  draft,
}: {
  email: string;
  slug: string;
  pro: boolean;
  spendCredit: boolean;
  profile: Company;
  draft: Draft;
}) {
  const sql = getSql();
  if (!sql) throw new Error("Draft storage unavailable.");
  const account = email.trim().toLowerCase();
  const status = draft.missing.length ? "needs_input" : "draft";

  // Keep model latency outside the transaction. In READ COMMITTED, the statement
  // after the lock sees any draft another tab finished while this one waited.
  const [, [row]] = await sql.transaction(
    [
      sql`select pg_advisory_xact_lock(hashtextextended(${account}, 0))`,
      sql`
      with decision as (${entitlement(sql, account, slug, pro)}),
      saved as (
        insert into applications (user_email, program_slug, status, profile, answers, billing_source)
        select coalesce(existing_email, ${account}), coalesce(existing_slug, ${programId(slug)}), ${status},
          ${JSON.stringify(profile)}::jsonb, ${JSON.stringify(draft)}::jsonb,
          case when source = 'revision' then 'legacy' else source end
        from decision
        where source is not null and (source <> 'credit' or ${spendCredit}::boolean)
        on conflict (user_email, program_slug) do update set
          status = case when applications.status in ('sent','submitted','interview','accepted','declined')
                        then applications.status else excluded.status end,
          profile = excluded.profile, answers = excluded.answers, updated_at = now()
        returning billing_source,status
      )
      select source, saved.billing_source, saved.status, credits - case when source = 'credit'
        and saved.billing_source is not null then 1 else 0 end as remaining
      from decision left join saved on true
    `,
    ],
    { isolationLevel: "ReadCommitted" },
  );

  if (!row.billing_source) return { saved: false, needsConsent: row.source === "credit" } as const;
  return {
    saved: true,
    free: row.billing_source === "free",
    status: row.status as string,
    credits: row.remaining,
  } as const;
}
