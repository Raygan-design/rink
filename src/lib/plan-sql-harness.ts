import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

/**
 * An in-memory Postgres with the tables the plan migrations (0056 to 0066) touch, so they can be run for real.
 * `as(uid, role)` plays the browser's login: auth.uid() / auth.role() read two settings.
 * Steps: the migration files to run, in order (a file may appear twice: that is how "safe to run again" is proved).
 */
export const MIG = (f: string) => readFileSync(`supabase/migrations/${f}`, "utf8");
export const CHAIN = ["0058_plan_loopholes.sql", "0059_tip_jar_free.sql", "0060_whatsapp_free.sql", "0061_billing_clock.sql", "0062_invoice_fixes.sql", "0063_fonts_and_click_history.sql", "0064_reassert_plan_functions.sql", "0065_qr_numbers_free.sql", "0066_limits_per_window.sql"];

export async function makeDb(steps: string[]): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
    create function auth.role() returns text language sql stable as $$ select coalesce(nullif(current_setting('t.role', true), ''), 'authenticated') $$;
    create table accounts(user_id uuid primary key, plan text not null default 'free');
    create table subscriptions(user_id uuid primary key, plan text, period text, currency text, amount numeric, status text, period_end timestamptz, cancel_at_period_end boolean default false, method_id uuid, last_failed_at timestamptz, retry_count int default 0, past_due_reason text, pending_plan text, pending_period text, reminder_sent_for timestamptz, updated_at timestamptz); create table payments(id serial primary key, user_id uuid); create table payment_methods(id serial primary key, user_id uuid);
    create table app_flags(key text primary key, on_ boolean not null default false);
    create table invoice_usage(owner uuid, month date, n int default 0, primary key (owner, month));
    insert into app_flags values ('plan_limits', false);
    create function plans_on() returns boolean language sql stable as $$ select coalesce((select on_ from app_flags where key = 'plan_limits'), false) $$;
    create function plan_of(uid uuid) returns text language sql stable as $$ select coalesce((select plan from accounts where user_id = uid), 'free') $$;
    create table applied(user_id uuid, plan text);
    create function apply_plan(p_user uuid, p_plan text) returns void language sql as $$ insert into applied values (p_user, p_plan) $$;
    create function safe_tz(p_tz text) returns text language sql stable as $$ select coalesce(nullif(p_tz, ''), 'UTC') $$;
    create table links(id uuid primary key default gen_random_uuid(), owner uuid, slug text);
    create table pages(id uuid primary key default gen_random_uuid(), owner uuid, theme jsonb not null default '{}', billing jsonb not null default '{}', smart_rules jsonb not null default '[]');
    create table blocks(id uuid primary key default gen_random_uuid(), page_id uuid references pages(id), kind text not null, data jsonb not null default '{}', link_id uuid references links(id), position int default 0);
    create table invoices(id uuid primary key default gen_random_uuid(), owner uuid, created_at timestamptz not null default now(), status text default 'draft', sent_at timestamptz, client_id uuid, discount numeric default 0, note text, items jsonb default '[]', number text, auto_remind boolean default false);
    create table clicks(id bigint generated always as identity primary key, link_id uuid not null references links(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
    create table page_views(id bigint generated always as identity primary key, page_id uuid not null references pages(id) on delete cascade, ts timestamptz not null default now(), country text, city text, device text, browser text, os text, referrer text, bio_tag text, visitor_hash text);
    create table invoice_clients(id uuid primary key default gen_random_uuid(), owner uuid, name text, email text, phone text);
   
    create table form_responses(id serial primary key, form_id uuid); create table forms(id uuid primary key default gen_random_uuid(), owner uuid, status text not null default 'draft', created_at timestamptz not null default now());
    create table plan_usage(owner uuid not null, kind text not null, win_start timestamptz not null, n int not null default 0, primary key (owner, kind, win_start));
    grant all on accounts, subscriptions, payments, payment_methods, app_flags, invoice_usage, plan_usage to authenticated, anon;
  `);
  for (const f of ["0012_analytics.sql", "0013_analytics_tuning.sql", "0014_analytics_ranges.sql", "0015_analytics_hardening.sql", "0017_analytics_daily_tappers.sql"]) await db.exec(MIG(f));
  for (const f of steps) await db.exec(MIG(f));
  return db;
}
