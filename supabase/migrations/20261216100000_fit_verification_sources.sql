-- TACHLES FIT: verification sources (2026-12-18, owner-approved for preparation only; NOT applied to production).
-- Additive: one new table. No existing row, function or grant is changed. Stores the provenance behind a
-- "verified" level: manufacturer part number, official page, verbatim quote, check date, and WHY the listing is that part.
-- Part-to-model (manufacturer fact) and listing identity (this seller listing is that part) are separate facts.
create table if not exists public.dp_fit_verifications (
  id bigint generated always as identity primary key,
  model text not null check (model ~ '^[a-z0-9-]{2,30}/[a-z0-9-]{1,40}$'),
  variant text check (variant is null or length(variant) <= 40),
  kind text not null check (kind in ('filter', 'main_brush', 'side_brush', 'mop', 'dust_bag', 'maintenance_kit', 'spare_part')),
  part_number text check (part_number is null or part_number ~ '^[A-Za-z0-9._/-]{4,40}$'),
  source_url text check (source_url is null or (source_url ~ '^https://' and length(source_url) <= 500)),
  source_name text check (source_name is null or length(source_name) <= 120),
  checked_at date check (checked_at is null or checked_at <= current_date),
  evidence text check (evidence is null or length(evidence) <= 600),
  limitations text check (limitations is null or length(limitations) <= 300),
  level text not null check (level in ('verified', 'possible', 'rejected')),
  listing_id text check (listing_id is null or listing_id ~ '^[0-9]{4,24}$'),
  listing_identity text not null default 'none' check (listing_identity in ('oem_sku_in_listing', 'admin_confirmed', 'none')),
  listing_evidence text check (listing_evidence is null or length(listing_evidence) <= 300),
  created_at timestamptz not null default now(),
  -- verified needs every piece of provenance
  constraint dp_fit_verified_needs_evidence check (level <> 'verified' or (
    part_number is not null and source_url is not null and checked_at is not null
    and evidence is not null and length(btrim(evidence)) >= 8)),
  -- a listing-level verified record needs a real identity link, never "none"
  constraint dp_fit_verified_listing_identity check (level <> 'verified' or listing_id is null or listing_identity <> 'none')
);
create index if not exists dp_fit_verifications_model_idx on public.dp_fit_verifications (model, kind);
create index if not exists dp_fit_verifications_listing_idx on public.dp_fit_verifications (listing_id) where listing_id is not null;
alter table public.dp_fit_verifications enable row level security;
revoke all on table public.dp_fit_verifications from public, anon, authenticated;
grant select, insert, update, delete on table public.dp_fit_verifications to service_role;
