-- Who Will Fund schema (Postgres / Neon). Run with: npm run db:migrate

create table if not exists programs (
  slug           text primary key,
  data           jsonb       not null,
  type           text        not null,
  status         text        not null default 'open',
  source         text        not null default 'curated',
  source_url     text,
  confidence     real        not null default 1,
  published      boolean     not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  last_verified  timestamptz not null default now()
);
create index if not exists programs_published_idx on programs (published, status);
create index if not exists programs_verified_idx on programs (last_verified);

-- URLs the crawler has already processed, so each run only pays for new pages.
create table if not exists crawl_seen (
  url       text primary key,
  seen_at   timestamptz not null default now(),
  verdict   text
);

create table if not exists crawl_runs (
  id           bigserial primary key,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz,
  discovered   int not null default 0,
  added        int not null default 0,
  updated      int not null default 0,
  closed       int not null default 0,
  log          jsonb not null default '[]'::jsonb
);

-- Saved drafts. Redrafting a program never changes how it was paid for.
create table if not exists applications (
  id            bigserial primary key,
  user_email    text        not null,
  program_slug  text        not null,
  status        text        not null default 'draft', -- draft | queued | submitting | submitted | needs_input | failed
  profile       jsonb       not null default '{}'::jsonb,
  answers       jsonb       not null default '{}'::jsonb,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_email, program_slug)
);
create index if not exists applications_user_idx on applications (user_email);
create index if not exists applications_status_idx on applications (status);
-- Pre-existing subscription drafts must never debit newly purchased credits.
alter table applications add column if not exists billing_source text not null default 'legacy'
  check (billing_source in ('legacy', 'free', 'credit', 'pro'));
-- Free now permits five distinct programs per rolling 30 days. Writes are locked per account.
drop index if exists applications_first_free_idx;
create index if not exists applications_free_usage_idx
  on applications (lower(user_email), created_at) where billing_source = 'free';
create index if not exists applications_account_idx on applications (lower(user_email), program_slug);

-- Saved companies per user (profile used to tailor applications).
create table if not exists companies (
  user_email  text primary key,
  profile     jsonb       not null,
  updated_at  timestamptz not null default now()
);

-- One row per confirmed Dodo payment, regardless of webhook retries.
create table if not exists credit_purchases (
  payment_id text primary key,
  user_email text not null,
  credits integer not null check (credits > 0),
  refunded boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists credit_purchases_user_idx on credit_purchases (user_email);

-- Match locally converted charges to the original fixed-price checkout.
create table if not exists lifetime_checkouts (
  session_id text primary key,
  user_email text not null,
  product_id text not null,
  usd_cents integer not null check (usd_cents > 0),
  created_at timestamptz not null default now()
);

-- Lifetime access is a one-time purchase, independent of the credit balance.
create table if not exists lifetime_purchases (
  payment_id text primary key,
  user_email text not null,
  refunded boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists lifetime_purchases_active_user_idx on lifetime_purchases (user_email) where not refunded;

-- One account per verified email, which also keys applications and purchases.
create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  name text,
  image text,
  created_at timestamptz not null default now()
);
alter table users drop column if exists google_id;
create unique index if not exists users_email_idx on users (email);

create table if not exists fundscout_passkeys (
  credential_id text primary key,
  user_id uuid not null,
  public_key text not null,
  sign_count bigint not null,
  created_at timestamptz not null default now()
);
create index if not exists fundscout_passkeys_owner on fundscout_passkeys (user_id);

create table if not exists passkey_challenges (
  token_hash text primary key,
  challenge text not null,
  user_id uuid,
  expires_at timestamptz not null default now() + interval '5 minutes'
);
create index if not exists passkey_challenges_expiry on passkey_challenges (expires_at);

-- Only a hash of the cookie is stored. Removing a passkey ends the sessions it started.
create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
alter table sessions add column if not exists credential_id text references fundscout_passkeys(credential_id) on delete cascade;
create index if not exists sessions_expiry on sessions (expires_at);

-- Sign-in codes. Rows stay for a day to limit how many an address can request.
create table if not exists email_codes (
  token_hash text primary key,
  email text not null,
  code_hash text not null,
  attempts int not null default 0,
  used_at timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists email_codes_recent on email_codes (email, created_at);

-- Private inbox. No public query endpoint or automatic account changes.
create table if not exists support_requests (
  id uuid primary key,
  email text not null,
  topic text not null,
  message text not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists support_open_idx on support_requests (created_at) where resolved_at is null;

-- Monthly plan. Webhooks copy the current state from Dodo, so order of delivery does not matter.
create table if not exists subscriptions (
  subscription_id text primary key,
  user_email      text not null,
  customer_id     text not null,
  status          text not null,
  paid_until      timestamptz not null,
  refunded        boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists subscriptions_user_idx on subscriptions (user_email);

-- Email alerts are on for paid accounts until switched off. The token works in the unsubscribe link.
create table if not exists alert_settings (
  user_email text primary key,
  enabled    boolean not null default true,
  explicit_opt_in boolean not null default false,
  token      uuid not null unique default gen_random_uuid()
);

alter table alert_settings add column if not exists explicit_opt_in boolean not null default false;

-- What each account was already told about, so no program is sent twice for the same reason.
create table if not exists alert_log (
  user_email   text not null,
  program_slug text not null,
  kind         text not null check (kind in ('new', 'deadline')),
  sent_at      timestamptz not null default now(),
  primary key (user_email, program_slug, kind)
);

-- Pages of the free ebook, read online by signed-in users. Loaded with scripts/playbook.ts.
create table if not exists playbook_pages (
  page    int primary key check (page > 0),
  image   bytea not null,
  links   jsonb not null default '[]',
  content text not null default ''
);
