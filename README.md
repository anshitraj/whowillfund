# Who Will Fund

Enter a startup domain or idea to find grants, fellowships, accelerators and VC funds that may fit.
Free to search and draft five applications per rolling 30 days. Revisions are free. Monthly is $4.99 for 30 applications a month. Lifetime is $19 once for 100 applications a month. Both include email alerts.

## How it works

| Piece | Where | Notes |
| --- | --- | --- |
| Program index | `src/data/programs.ts` + `programs` table | Curated listings, imported research and published crawler finds. Alternate names share one program and draft. |
| Domain analysis | `src/lib/analyze/*` | SSRF-safe homepage fetch, RDAP domain age, heuristics, then Gemini classification (falls back to heuristics with no key). Cached per domain. |
| Eligibility matching | `src/lib/match.ts` | Pure function, runs in the browser so profile edits re-match instantly. Gates on stage (domain age caps stage), sector, region, audience. |
| Crawler | `src/lib/crawler/*` | Exa (web), plus Reddit and X when their keys are set → Gemini extraction → official site lookup → dedupe → Postgres. Re-reads the oldest listings and updates status, dates and missing amounts, each backed by a quote found on the page. |
| Schedule | `vercel.json` → `schedules.refresh-programs` | Every 12 h (00:00 and 12:00 UTC), private function target (`src/app/api/cron/refresh/route.ts`). |
| Auth | `src/lib/auth/*`, `src/auth.ts` | Neon Auth with Google, email codes and optional app-managed passkeys. Browsing and matching are public. |
| Billing | `src/lib/billing.ts` | Dodo checkout, verified receipts, legacy subscriptions and customer portal. |
| Auto-apply | `src/lib/auto-apply.ts`, `/auto-apply` | Gemini drafts program-specific answers from the founder profile and saves them in `applications`. |

### Apply vs auto-apply

- **Apply** → opens the program's official application page in a new tab. No login. Data stays free.
- **Auto-apply** → sign in → review profile and optional deck import → draft a pitch or application → review and copy a prompt or open an email draft. Founders send and track their own applications.

## Checking launch readiness

Run `npm run check:launch` to see local configuration, recent crawl activity, pending listings and outstanding support requests. It exits with a nonzero status when checks are open. It reads settings and aggregate database counts. It cannot confirm a deployment or provider delivery.

1. Set `NEXT_PUBLIC_SITE_NAME` (defaults to Who Will Fund) and `NEXT_PUBLIC_SITE_URL` before building. Review the operator name, privacy disclosures, Lifetime terms and case-by-case refund policy before publishing.
2. Run `npm test`, `npm run typecheck`, `npm run lint` and `npm run build`. Tests use disposable in-memory PostgreSQL and simulated provider responses. Only set `APPLICATION_TEST_DATABASE_URL` to run the draft transaction suite against a dedicated migrated test database.
3. On the final domain, check email codes, Google sign-in, passkey registration, sign-out and passkey sign-in. Test both purchases and refunds in Dodo test mode.
4. Have founders compare draft claims with their source materials, correct mistakes, save, reopen and check their application count. Use the feedback buttons or report an issue through `/contact`. Verify a scheduled refresh actually runs after deployment.

### Analytics

Set `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` and `NEXT_PUBLIC_POSTHOG_HOST` (US default `https://us.i.posthog.com`) locally and at build time on the deployment. Use the public project token. Restart the dev server after changes.

Accept analytics under **Cookie settings**, run a search and check [PostHog Activity](https://posthog.com/docs/activity). Filter by `environment=local` for local browser traffic or `hosted` on a deployment. Page views exclude query strings. Events omit pitch text, email, search descriptions and form values. No session replay.

- Follow `search_submitted` → `matches_viewed` → `sign_in_completed` → `draft_saved`. Watch `search_failed`, `sign_in_failed`, `draft_failed` and `client_error` separately.
- Review `draft_feedback` by `helpful` and `program_type`. These are voluntary ratings.
- Compare `checkout_clicked` with `purchase_completed` by pack. A confirmed purchase carries `billing_mode` and requires an analytics ID from checkout. Use the Dodo receipts and database for accounting.

### Support and data updates

The public form stores requests in `support_requests`. Run `npm run support` privately to read open requests, respond by email, then run `npm run support -- resolve <id>`. The form does not send automatic replies, refund payments or remove accounts.

With `LOCAL_PROGRAM_REFRESH=1`, the dev server checks up to 25 listings every 12 hours while running, without discovery. Checks use Gemini when it is configured. For discovery run `npm run crawl -- --pages 12 --verify 25`. The Vercel schedule runs discovery and verification in production. Inspect `crawl_runs` for the latest log and review unpublished rows in `programs` before enabling them.

## Sign-in

Enable Google in Neon Auth and set `NEXT_PUBLIC_SITE_URL` to the exact Who Will Fund origin. Use `http://localhost:3000` locally and HTTPS on a public domain. Run `npm run db:migrate` on the same database as Neon Auth.

Sign in with Google or a six-digit email code. From the dashboard, choose **Add passkey**. Return to the same domain to sign in with a passkey. Managing passkeys requires a verified primary sign-in. Removing all passkeys also invalidates their sessions. The app uses SimpleWebAuthn with user verification and seven-day database sessions linked to the Neon user ID.

### Transactional email

1. Verify your sending domain in [Resend](https://resend.com/domains). Set server variables `RESEND_API_KEY` and `EMAIL_FROM` (for example `Who Will Fund <hello@whowillfund.me>`). Set `NEXT_PUBLIC_SITE_URL` to the actual HTTPS site and deploy.
2. In [Neon Settings → Better Auth → Webhooks](https://neon.com/docs/auth/guides/webhooks) configure the matching branch to send **send.otp** and **user.created** to `https://your-domain/api/webhooks/neon`. Use email OTP for sign-in. Enable the hook after the server can send email. An unreachable or unconfigured handler prevents code delivery. The route checks the signed event against the branch's public keys. Neon generates and verifies the codes, and a verified new account receives a welcome email.
3. Confirmed live Dodo purchases trigger Monthly or Lifetime confirmations independently of analytics consent. The existing Pro subscription email uses `subscription.active` when `DODO_PRO_PRODUCT_ID` is configured. Enable that event on the existing billing webhook if you still support Pro. Test purchases never send receipts through Resend. One-time purchases remain available if email delivery fails.
4. Run `node --import tsx scripts/preview-emails.ts` and open `previews/whowillfund-emails.html` to preview all messages locally. Tests use synthetic events and mocked delivery. Never log codes or raw auth webhook bodies.

## Payments and alerts

1. Run `npm run db:migrate` for a fresh database. Existing applications are grandfathered in as legacy records.
2. Use the Who Will Fund brand under your Dodo business. Set `DODO_PAYMENTS_API_KEY` and `DODO_PAYMENTS_ENVIRONMENT=test_mode` in `.env.local`. Set `DODO_BRAND_ID` if the brand name differs from Who Will Fund.
3. Run `npm run dodo:setup` to create or reuse the two products and save their IDs locally. For existing products with custom names, provide their IDs first. Monthly is a $4.99 subscription and Lifetime charges $19 once, both in USD.
4. With your public HTTPS Who Will Fund deployment set as `NEXT_PUBLIC_SITE_URL`, run `npm run dodo:setup -- --webhook`. This registers or reuses `/api/billing/webhook` for payment, refund, dispute and `subscription.*` events and saves its signing key locally. Copy the matching server settings to the deployment. Keep test and live credentials, product IDs, webhook endpoints and databases separate.
5. Test both purchases. Only verified webhook delivery grants access. A full refund or lost dispute revokes the purchase and stops a Monthly renewal. Review partial refunds manually. Buying Lifetime stops an active Monthly renewal.
6. After website approval, use a separate live configuration with `DODO_PAYMENTS_ENVIRONMENT=live_mode` and run `npm run dodo:setup -- --live --webhook` for the live products and webhook.

Free accounts can opt into Monday email alerts with a saved profile. Paid accounts with a saved profile get an email on Mondays and Thursdays at 08:00 UTC when there is a new match or a deadline within 10 days (`vercel.json` → `schedules.send-alerts`). `alert_log` prevents repeats.

For local sandbox checkout, you can keep the app on localhost and set `DODO_TEST_WEBHOOK_ORIGIN` to your public HTTPS tunnel origin forwarding `/api/billing/webhook`. Run `npm run dodo:setup -- --webhook` in test mode. This override is ignored in live mode.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in what you have
npm run dev
```

Works with **zero keys** (seed data + heuristic matching). Each key unlocks more:

| Env | Unlocks |
| --- | --- |
| `GEMINI_API_KEY` (or `AI_GATEWAY_API_KEY`) | AI domain classification, crawler extraction, auto-apply drafts |
| `EXA_API_KEY` | Web discovery in the crawler |
| `REDDIT_CLIENT_ID` / `REDDIT_CLIENT_SECRET` | Reddit discovery (create a free "script" app at reddit.com/prefs/apps) |
| `X_BEARER_TOKEN` | X discovery (X API plan with recent search) |
| `DATABASE_URL` | Crawler writes, auto-apply queue, dashboard. Then run `npm run db:migrate` |
| `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` | Neon Auth. URL from Neon Console → Auth → Configuration; secret 32+ chars, needed at build time too. Google provider is configured in the Neon Console. |
| `DODO_PAYMENTS_API_KEY`, `DODO_PAYMENTS_WEBHOOK_KEY`, `DODO_BRAND_ID`, `DODO_MONTHLY_PRODUCT_ID`, `DODO_LIFETIME_PRODUCT_ID`, `DODO_PAYMENTS_ENVIRONMENT` | Monthly and Lifetime plans |
| `DODO_40_PRODUCT_ID` | Optional retired pack for delayed payment and refund events |
| `DODO_PRO_PRODUCT_ID` | Optional legacy monthly subscriber access |
| `PRO_EMAILS` | Comma-separated emails treated as Pro (testing/admins) |
| `CRON_SECRET` | Manual crawl: `POST /api/admin/crawl` with `Authorization: Bearer …` |

## Paid contacts

This repository is public and contacts are what a paid plan unlocks, so they are committed only in encrypted form (`src/data/contacts.sealed.json`). `CONTACTS_KEY` opens them on the server. Without the key everything else runs and no contacts are shown. A production deployment on Vercel stops if the key is missing.

To change contacts, run `npm run contacts:open`, edit the files in `private/contacts` (ignored by Git), then run `npm run contacts:seal` and commit the sealed file. `npm test` fails if a readable contact is about to be committed.

## Scripts

```bash
npm run crawl -- --pages 15 --verify 10   # run the crawler locally (dry run without DATABASE_URL)
npm run db:migrate                        # apply scripts/schema.sql
npm run check:urls                        # verify every curated URL resolves
npm run merge:research                    # merge research/raw/*.json (agent research) into src/data/discovered.json
npm run typecheck
```

## Notes

- Program terms change. Every listing shows its source and last-verified date; the crawler re-checks listings each run.
- Who Will Fund never submits applications. Users manage status manually. External agents operate independently.
