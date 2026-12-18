# 34 · dp_preview_ro: SQL סופי להפעלה (לא הורץ), SQL ביטול, סקירה

**גרסה 3 (2026-12-14):** allowlist מפורש גם ברמת האובייקט הראשי (page: רק `total`+`items`; facets: שבעת המפתחות בלבד, מבנים מקוננים מאומתים בסוג) וגם ברמת הקלט (`dp_preview.args` מעביר לפונקציות המקור רק את הפרמטרים שהן באמת קוראות; כל השאר ו-non-object הופכים ל-`{}`). נבדק עם מפתחות עתידיים בראש האובייקט ובעומק, ופרמטר זר. ללא שינוי הרשאות PUBLIC. הרול לא הופעל.

**סטטוס:** מוכן לסקירה. לא הורץ בשום מסד אמיתי. הקבצים במקור: `supabase/proposals/catalog-preview-role/`. הסיסמה לא נמצאת בקובץ; הבעלים מגדיר אותה בדשבורד.

## בדיקות שעברו (PG16 מקומי, `scripts/pg-preview-role-check.sh`)
מאפייני תפקיד · EXECUTE בדיוק על 7 עטיפות + `strip`,`pick`; אפס ב-public (כולל PUBLIC וירושה) · 7 SECURITY DEFINER בלבד, ללא SQL דינמי, `search_path` נעול · בעלות העטיפות אינה התפקיד · anon/authenticated ללא גישה לסכמה · אפס SELECT על כל טבלה/עמודה · כתיבה/DDL/TRUNCATE/SET ROLE נדחים · קלט עוין (הזרקות, טיפוסים שגויים, גדלים קיצוניים) אינו משנה נתונים · **עמודה עתידית חדשה (`future_secret`) לא מוחזרת** · עמלות והערות פנימיות לא מוחזרות · התחברות אמיתית כתפקיד עם `begin read only` (`scripts/pg-preview-app-check.mjs`) · הפעלה חוזרת · Rollback · הפעלה אחרי Rollback.

## התאמה ל-Supabase PG17 ו-Pooler (ידוע / הנחה)
- **ידוע:** כל הבדיקות רצו על PG16. בפרודקשן הפונקציות הציבוריות הרלוונטיות הן STABLE וקיימות (אומת בקריאה בלבד).
- **הנחה (לא נבדקה):** הבעלים של העטיפות יהיה `postgres` של Supabase, שהוא גם הבעלים של הפונקציות הציבוריות ולכן יכול להריץ אותן. `dp_preview` אינה ברשימת Exposed schemas של PostgREST (ברירת מחדל: public) ולכן אינה חשופה ב-API; **יש לוודא ב-Dashboard → API Settings.**
- Pooler (Supavisor, מצב transaction): כל קריאה רצה בתוך `begin read only … commit` ואינה תלויה בברירות מחדל של סשן; לא נעשה שימוש ב-prepared statements או SET ברמת סשן. שם המשתמש בחיבור: `dp_preview_ro.<project_ref>`.
- מגבלות: `statement_timeout=8s`, `idle_in_transaction_session_timeout=10s`, `connection limit 10`; הקלטים נחתכים בפונקציות (limit ≤100/2000, pause_days ≤365).
- **שינוי עתידי בסכמה:** עמודה חדשה לא תוחזר עד שנוספה ל-allowlist בעטיפה (נבדק). שינוי בפונקציה הציבורית שמוסיף מפתח לאובייקט JSON אף הוא נחתך.

## SQL הקמה (`01-role.sql`)
```sql
-- PROPOSAL, NOT A MIGRATION. Lives outside supabase/migrations on purpose so no tool applies it by accident.
-- Read-only role for CATALOG PREVIEW (revision 2, 2026-12-14).
--   * The role has NO table, view, sequence or column privilege at all, and no RLS policy.
--   * It can EXECUTE exactly seven wrapper functions in a separate schema `dp_preview`. Each wrapper is STABLE (cannot write),
--     SECURITY DEFINER with `search_path = ''`, calls one fixed public function with no dynamic SQL, and strips every
--     commission / revenue / internal key from the JSON before returning it (dp_preview.strip).
--   * Revenue, users, transactions, click events, imports, link-check details and raw provider price `fields` are unreachable.
-- No password in this file. Apply only after the owner has reviewed docs/tachles-2/24-catalog-preview-role.md and approved in writing.
begin;

do $$ begin
  if not exists (select from pg_roles where rolname = 'dp_preview_ro') then
    create role dp_preview_ro login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls connection limit 10;
  end if;
end $$;
-- The owner sets the password in the Supabase dashboard (never in a file): alter role dp_preview_ro password '...';
alter role dp_preview_ro set default_transaction_read_only = on;
alter role dp_preview_ro set statement_timeout = '8s';
alter role dp_preview_ro set idle_in_transaction_session_timeout = '10s';
alter role dp_preview_ro set search_path = dp_preview;

-- Start from nothing, whatever was inherited or granted to PUBLIC on the public schema's objects.
revoke all on all tables in schema public from dp_preview_ro;
revoke all on all sequences in schema public from dp_preview_ro;
revoke all on all functions in schema public from dp_preview_ro;
revoke all on schema public from dp_preview_ro;

create schema if not exists dp_preview;
revoke all on schema dp_preview from public;
grant usage on schema dp_preview to dp_preview_ro;

-- Removes (at any depth) every key that must never reach a preview: revenue/commission figures, raw provider price fields,
-- link-check detail, run ids, private notes. A key-name denylist on top of the "functions return only storefront data" fact.
create or replace function dp_preview.strip(j jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select case jsonb_typeof(j)
    when 'object' then coalesce((select jsonb_object_agg(k, dp_preview.strip(v)) from jsonb_each(j) as e(k, v)
      where k not in ('commission_rate', 'commission_percent', 'commission_amount', 'avg_commission_percent', 'commission', 'revenue',
                      'fields', 'search_fields', 'detail_fields', 'run_id', 'link_detail', 'note', 'price_missing_count', 'email', 'user_id')), '{}'::jsonb)
    when 'array' then coalesce((select jsonb_agg(dp_preview.strip(v)) from jsonb_array_elements(j) as a(v)), '[]'::jsonb)
    else j end
$$;

-- Allowlist layer: keeps only the named keys of every object in an array (or of one object). A column added to a table or to a
-- to_jsonb(row) result in the future is therefore NOT returned until it is added here and reviewed. `strip` above stays as a second layer.
create or replace function dp_preview.pick(j jsonb, keys text[]) returns jsonb
language sql immutable set search_path = '' as $$
  select case jsonb_typeof(j)
    when 'array' then coalesce((select jsonb_agg(dp_preview.pick(v, keys)) from jsonb_array_elements(j) as a(v)), '[]'::jsonb)
    when 'object' then coalesce((select jsonb_object_agg(k, v) from jsonb_each(j) as e(k, v) where k = any (keys)), '{}'::jsonb)
    else j end
$$;

-- Input allowlist: only the parameters each source function really reads are passed on (anything else, and any non-object input, becomes {}).
create or replace function dp_preview.args(p jsonb, keys text[]) returns jsonb
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(p) = 'object' then coalesce((select jsonb_object_agg(k, v) from jsonb_each(p) as e(k, v) where k = any (keys)), '{}'::jsonb) else '{}'::jsonb end
$$;

-- Output: every wrapper returns an explicit allowlist at the top level AND inside every nested structure; `strip` stays as a second layer.
create or replace function dp_preview.dp_catalog(p jsonb) returns jsonb language sql stable security definer set search_path = '' as $$
  select dp_preview.strip(dp_preview.pick(public.dp_catalog(dp_preview.args(p, array['limit'])), array['product_id', 'title', 'title_language', 'brand', 'supplier_brand', 'shop_name',
    'category_slug', 'category_label', 'image', 'images', 'video_url', 'product_url', 'affiliate_url', 'orders', 'positive_feedback', 'price', 'currency',
    'price_field', 'price_method', 'sku_id', 'price_observed_at', 'first_published_at', 'last_seen_at'])) $$;
create or replace function dp_preview.dp_price_history(p jsonb) returns jsonb language sql stable security definer set search_path = '' as $$
  select dp_preview.strip(dp_preview.pick(public.dp_price_history(dp_preview.args(p, array['product_id', 'limit'])), array['observed_at', 'method', 'price', 'currency', 'price_field', 'sku_id'])) $$;
-- top level: only total + items; each item only the listed columns.
create or replace function dp_preview.dp_offers_public_page(p jsonb) returns jsonb language sql stable security definer set search_path = '' as $$
  select dp_preview.strip(jsonb_build_object('total', r->'total', 'items', dp_preview.pick(r->'items', array['external_id', 'provider', 'sku', 'name', 'brand', 'model', 'category',
    'tc_category', 'price', 'list_price', 'currency', 'discount_pct', 'affiliate_url', 'image_url', 'observed_at', 'verified_at', 'published_at'])))
  from (select public.dp_offers_public_page(dp_preview.args(p, array['limit', 'offset', 'q', 'tc', 'cat', 'category', 'brand', 'min', 'max', 'sale', 'sort', 'external_id', 'prefer'])) as r) x $$;
-- facets: explicit top-level keys; tc = {category: count}, cat/brand = [[label, count]], numbers and two timestamps. Nothing else is copied.
create or replace function dp_preview.dp_offers_public_facets(p jsonb) returns jsonb language sql stable security definer set search_path = '' as $$
  select dp_preview.strip(jsonb_build_object(
    'tc', case when jsonb_typeof(r->'tc') = 'object' then r->'tc' else '{}'::jsonb end,
    'cat', case when jsonb_typeof(r->'cat') = 'array' then r->'cat' else '[]'::jsonb end,
    'brand', case when jsonb_typeof(r->'brand') = 'array' then r->'brand' else '[]'::jsonb end,
    'sale', r->'sale', 'total', r->'total', 'price_updated_min', r->'price_updated_min', 'price_updated_max', r->'price_updated_max'))
  from (select public.dp_offers_public_facets(dp_preview.args(p, array['q', 'tc', 'brand', 'sale', 'pause_days'])) as r) x $$;
create or replace function dp_preview.dp_fit_candidates(p jsonb) returns jsonb language sql stable security definer set search_path = '' as $$
  select dp_preview.strip(jsonb_build_object(
    'products', dp_preview.pick(r->'products', array['product_id', 'title', 'image', 'affiliate_url', 'orders', 'price', 'currency', 'price_observed_at', 'sku_id', 'status', 'reject_reasons', 'shop_name']),
    'offers', dp_preview.pick(r->'offers', array['external_id', 'name', 'brand', 'price', 'currency', 'affiliate_url', 'observed_at', 'image_url'])))
  from (select public.dp_fit_candidates(dp_preview.args(p, array['min_orders', 'pause_days'])) as r) x $$;
create or replace function dp_preview.dp_fit_decisions_list(p jsonb) returns jsonb language sql stable security definer set search_path = '' as $$
  select dp_preview.strip(dp_preview.pick(public.dp_fit_decisions_list(dp_preview.args(p, array[]::text[])), array['product_id', 'model', 'decision', 'kinds', 'origin', 'decided_at'])) $$;
create or replace function dp_preview.dp_active_campaign(p jsonb) returns jsonb language sql stable security definer set search_path = '' as $$
  select dp_preview.strip(dp_preview.pick(public.dp_active_campaign(dp_preview.args(p, array[]::text[])), array['title', 'first_day', 'last_day', 'time_zone'])) $$;

-- Only the owner (and service role if it needs them) may run the wrappers besides the preview role.
revoke all on all functions in schema dp_preview from public, anon, authenticated;
grant execute on function dp_preview.dp_catalog(jsonb), dp_preview.dp_price_history(jsonb), dp_preview.dp_offers_public_page(jsonb),
  dp_preview.dp_offers_public_facets(jsonb), dp_preview.dp_fit_candidates(jsonb), dp_preview.dp_fit_decisions_list(jsonb),
  dp_preview.dp_active_campaign(jsonb), dp_preview.strip(jsonb), dp_preview.pick(jsonb, text[]), dp_preview.args(jsonb, text[]) to dp_preview_ro;
commit;
```

## SQL ביטול (`99-rollback.sql`)
```sql
-- Rollback for 01-role.sql (either revision). Removes the role, the wrappers and the policies of revision 1; touches no catalog data.
begin;
drop policy if exists dp_preview_ro_read on public.dp_products;
drop policy if exists dp_preview_ro_read on public.dp_price_snapshots;
drop policy if exists dp_preview_ro_read on public.dp_provider_offers;
drop policy if exists dp_preview_ro_read on public.dp_fit_matches;
drop policy if exists dp_preview_ro_read on public.dp_fit_decisions;
do $$ begin
  if to_regclass('public.dp_product_specs') is not null then execute 'drop policy if exists dp_preview_ro_read on public.dp_product_specs'; end if;
  if to_regclass('public.dp_campaign_announcements') is not null then execute 'drop policy if exists dp_preview_ro_read on public.dp_campaign_announcements'; end if;
end $$;
drop schema if exists dp_preview cascade;
do $$ begin
  if exists (select from pg_roles where rolname = 'dp_preview_ro') then
    execute 'revoke all on all tables in schema public from dp_preview_ro';
    execute 'revoke all on all functions in schema public from dp_preview_ro';
    execute 'revoke all on schema public from dp_preview_ro';
    execute 'drop owned by dp_preview_ro';
    execute 'drop role dp_preview_ro';
  end if;
end $$;
commit;
```

## קובץ בדיקות
`02-permission-tests.sql` (כ-150 שורות) באותה תיקייה; מורץ ע"י הסקריפט.
