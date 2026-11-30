begin;

create table public.dp_campaign_announcements (
  id text primary key check (id ~ '^[a-z][a-z0-9-]{2,79}$'),
  title text not null check (char_length(title) between 3 and 72 and title !~ '[<>%[:cntrl:]]'),
  first_day date not null,
  last_day date not null check (last_day >= first_day),
  time_zone text not null check (time_zone in ('America/Los_Angeles', 'Asia/Jerusalem', 'UTC')),
  source_url text not null check (
    char_length(source_url) <= 500 and
    source_url ~ '^https://([a-z0-9-]+\.)*(aliexpress\.com|alibaba\.com)(/[^[:space:]]*)?$'
  ),
  updated_at timestamptz not null default now()
);

alter table public.dp_campaign_announcements enable row level security;
revoke all on public.dp_campaign_announcements from public, anon, authenticated, service_role;

-- Only this vetted, idempotent write operation is available through the API.
create function public.dp_publish_campaign(p jsonb) returns jsonb
language sql security definer set search_path = '' as $$
  insert into public.dp_campaign_announcements as campaign (id, title, first_day, last_day, time_zone, source_url)
  values (p->>'id', btrim(p->>'title'), (p->>'first_day')::date, (p->>'last_day')::date, p->>'time_zone', p->>'source_url')
  on conflict (id) do update set title = excluded.title, first_day = excluded.first_day,
    last_day = excluded.last_day, time_zone = excluded.time_zone, source_url = excluded.source_url, updated_at = now()
  where (campaign.title, campaign.first_day, campaign.last_day, campaign.time_zone, campaign.source_url)
    is distinct from (excluded.title, excluded.first_day, excluded.last_day, excluded.time_zone, excluded.source_url)
  returning jsonb_build_object('id', campaign.id, 'first_day', campaign.first_day, 'last_day', campaign.last_day);
$$;

create function public.dp_active_campaign(p jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title', title, 'first_day', first_day, 'last_day', last_day, 'time_zone', time_zone)
  from public.dp_campaign_announcements
  where (now() at time zone time_zone)::date between first_day and last_day
  order by first_day desc, id
  limit 1;
$$;

revoke all on function public.dp_publish_campaign(jsonb), public.dp_active_campaign(jsonb) from public, anon, authenticated;
grant execute on function public.dp_publish_campaign(jsonb), public.dp_active_campaign(jsonb) to service_role;

notify pgrst, 'reload schema';
commit;
