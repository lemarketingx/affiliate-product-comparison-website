# Multi-provider architecture: adding KSP next to AliExpress

Status: design, 2026-12-02. Nothing here is built yet. Decisions marked **[owner]** need Dorian.

## Bottom line
- KSP can be added without touching the AliExpress pipeline: the catalog is already keyed by
  `(source, product_id)`; each provider gets its own client, normaliser, rules and jobs.
- The blocker is network, not code: KSP accepts calls only from up to 3 allowlisted, fixed IPs.
  Vercel (Hobby), GitHub Actions and n8n Cloud have no guaranteed fixed outbound IP.
- Build order by business value: **(1) revenue reports** (`/orders`, `/clicks`: the first
  provider-verified commission data the site has), **(2) Israeli deals section**,
  **(3) Israel-vs-abroad comparison** only with reviewed exact matches.

## 1. Outbound IP for KSP (the gate)

| Option | Fixed and guaranteed? | Cost | Verdict |
|---|---|---|---|
| n8n **Cloud** | No. Published IPs are shared by many tenants, can change without notice, and the list (26 ranges) exceeds KSP's 3-IP limit ([n8n docs](https://docs.n8n.io/deploy/use-n8n-cloud/configure-cloud/find-your-ip-addresses), [community](https://community.n8n.io/t/whitelisting-n8n-cloud-ips-on-external-database-how-stable-is-the-published-ip-list/286432)) | ₪0 | Not suitable as the KSP egress |
| n8n **self-hosted** on a server with a static IP | Yes, if the server's IP is static | existing | Best if it already exists **[owner: confirm Cloud vs self-hosted]** |
| Vercel Static IPs | Yes | Pro plan + $100/project/month + transfer ([Vercel](https://vercel.com/docs/networking/static-ips)) | Too expensive at current revenue |
| GitHub Actions / Supabase Edge | No | ₪0 | Not suitable |
| Small VPS with a static IP running the sync job | Yes | low monthly fee | Recommended fallback **[owner: purchase approval]** |

Whatever host is chosen, it is the **only** place that talks to KSP. It holds the KSP key and a
separate ingest secret, never the Supabase service key.

## 2. Data flow

```
[fixed-IP host: scheduled job]
   GET /ping, /products, /calculator, /orders, /clicks  (X-API-KEY, ≤ 60/min, paced)
        │  normalised JSON (no key, no raw errors)
        ▼
POST https://<site>/api/cron/provider-ingest?provider=ksp   (Bearer INGEST secret, fails closed)
        │  validates shape, applies KSP rules
        ▼
Supabase dp_* RPCs (service role, Vercel only) → dp_products(source='ksp'), dp_provider_reports
        ▼
Site reads from the database only. No provider call per page view.
```
Why this shape: the site keeps one database writer (Vercel, already audited), the fixed-IP host
stays dumb and replaceable, and AliExpress jobs, locks and pacing are untouched.

## 3. Separation per provider

| Concern | AliExpress (today) | KSP (new) |
|---|---|---|
| Identity | `source='aliexpress'`, product id | `source='ksp'`, KSP SKU (מק"ט) |
| Client | `lib/aliexpress/affiliate.ts`, paced ≥ 1.1 s | `lib/providers/ksp/` normaliser only; calls happen on the fixed-IP host |
| Public rules | `publicRejections` (listed brand, sales > 499, ILS, quality) | own `kspRejections`: valid SKU, ILS price from KSP, affiliate link from `/calculator`, image, active deal window |
| Price | provider field + observation time, withheld after 30 h | KSP price + observation time; withheld when the deal is no longer returned or older than its own max age |
| Commission | none shown | `/calculator` value labelled **estimated**; only `/orders` amounts are revenue |
| Links | stored affiliate URL, `/go/[id]` | same `/go` route, resolves `(source, id)`; never a visitor-supplied URL |
| Stock | never claimed | never claimed unless a KSP field states it (field name to be confirmed from a real response) |

Code shape: `lib/providers/types.ts` (shared `ProviderItem`, `ProviderRules`), with
`lib/aliexpress/*` adapted behind it later, not rewritten. Storefront components read
`source` to choose labels ("מחיר מ־KSP", "מחיר מ־AliExpress").

## 4. Database changes (additive migration, reviewed before apply)
- Relax `dp_products.source` check to `in ('aliexpress','ksp')`; no change to existing rows.
- `dp_provider_reports(source, kind 'order'|'click', external_id, occurred_at, amount, currency,
  commission, status, raw_hash)` with unique `(source, kind, external_id)`; upsert only.
- `dp_ingest_provider(jsonb)` writer RPC, service role only, RLS on, like the existing `dp_*`.

## 5. Product features
1. **Revenue truth (first):** daily `/orders` + `/clicks` → admin dashboard "הכנסות מאומתות
   (KSP)": orders, commission, payment status. Clicks ≠ conversions ≠ commissions stays enforced.
2. **"מבצעים בישראל" section:** `/products` returns 20 random current deals per call. Sample a
   few times a day within the rate limit, accumulate, expire deals not seen again. Each deal gets
   its affiliate link via `/calculator` (≤ 20 SKUs per call). Prices shown only as returned.
3. **Israel vs abroad:** only for a reviewed exact match (same manufacturer model number, same
   variant), stored like `reviewedCompatibleListings`. No title or fuzzy matching on the page.

## 6. Unknowns to verify with the first real responses (do not assume)
Response fields of each endpoint, price fields and VAT, deal end time, whether `/products` has
stock, commission rates per category, `/orders` currency and payment states, KSP terms on
caching, showing prices and linking. Phase 0 is one `/ping` and one sample of each endpoint from
the fixed-IP host, stored privately, before any code is written against them.

## 7. Next steps
1. **[owner]** Is n8n self-hosted with a static IP, or n8n Cloud? If Cloud, approve a fixed-IP host.
2. Register that IP with KSP and get the key approved; put the key only on that host.
3. Phase 0 sample → write the normaliser and rules from real fields, with fixture tests.
4. Phase 1 revenue reports, then Phase 2 deals section behind a private flag, like FIT.
