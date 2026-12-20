# KSP: automatic catalog updates and commission reports (2026-12-03)

## Bottom line
Automation is technically possible, but it is blocked by two things that only the owner can resolve:
1. **API eligibility from KSP.** We don't have an API key yet; only CSV export is available. The eligibility limits must not be bypassed.
2. **A fixed Israeli IP.** ksp.co.il blocks non-Israeli traffic (Cloudflare 403, "country US"). The API allows up to 3 IPs on an allowlist. Vercel functions run from the US with no fixed IP, so a direct call from Vercel won't work.

Until both are in place, manual CSV import stays the source of truth. The system already protects the site from prices going stale (below).

## What KSP's terms require (from KSP's public affiliate pages; to be confirmed against the signed agreement)
- Links must be follow links: an API user must not mark them `rel=nofollow`. The site now uses `rel="sponsored noopener"` (`app/offer-card.tsx`).
- The cookie lasts 24 hours, and the last click wins.
- An account with no activity for 14 days is frozen.
- No paid search that links directly to KSP, and no use of the KSP domain or logo in ads.
- The program is in beta, so terms may change.

## Proposed architecture (after approval)
```
[Israeli host with a fixed IP: small VPS or self-hosted n8n]
   └─ once a day: KSP API → items (price, image, name, category)
   └─ POST https://<site>/api/admin/providers  (action: import, service token)
        → dp_offer_upsert  → dp_offer_publish_eligible  → revalidateTag
   └─ once a day: KSP API /orders, /clicks → dp_provider_reports → /admin/orders
```
- All writes go through the existing `dp_*` functions (upsert by provider + external_id; nothing is deleted).
- Commissions: only figures reported by KSP are shown as revenue. A click (`/admin/clicks`) is not an order.
- Cost: a VPS in Israel is about $5–10 a month. **Not purchased; requires the owner's approval.**

## Protections already in place
- SUPERSEDED (2026-12-04 listing, 2026-12-15 FIT): KSP offers are no longer hidden by price age. The stored price stays visible with its update time and the "may have changed" label; only a real import changes it. Age is reported by `/api/cron/catalog?job=freshness` and the `provider-freshness.yml` alert.
- The admin is alerted after 7 days.
- Current prices are dated 2.12.2026; nothing is hidden on 16.12 any more, but the alert fires (warn from 9.12, critical from 16.12) until a new import arrives.

## Official options for automatic updates (checked 2026-12-03)
| Option | Status | Notes |
|---|---|---|
| KSP affiliate API (feed, prices, orders) | Requires eligibility from KSP | The only official option for automatic updates. Requires a fixed IP (up to 3 on an allowlist), and KSP blocks non-Israeli traffic. Contact: aff@ksp.co.il |
| Scheduled CSV export from the affiliate dashboard | Not known to exist; ask KSP | If one exists, n8n (already connected) can download the file and post it to the import endpoint. Still needs an Israeli IP |
| Scraping the KSP website | **Not allowed** | Bypasses access restrictions and the terms. Will not be built |
| Proxy or VPN to get around the geo-block | **Not allowed** | Bypasses an access restriction |
| Manual CSV import (current) | Active | Weekly; the import warns on truncated names and normalizes gershayim |

Recommendation: an n8n workflow (the operational automation system already in use) that runs once KSP grants API eligibility and a host with an Israeli IP is approved. No server has been purchased and no cost committed.

## Product images
- KSP's terms: only the media provided in the system may be used; other media needs prior written approval from the affiliate team (aff@ksp.co.il).
- Press reports (TheMarker, Calcalist, 2026-10) say KSP replaces product photos with an ad image on sites that copy its images without authorization.
- **Decision: images are not stored locally.** The site displays the image URL that KSP supplies in the feed. If an image fails to load, a tile with the brand name is shown instead of a broken image.
- To check: ask KSP in writing (1) whether the feed images are approved for affiliate sites, and (2) whether the site's domain needs to be added to an allowlist so the ad image isn't served in place of the photo. This can only be verified from an Israeli IP.

## Owner actions
1. Ask KSP (aff@ksp.co.il) for API eligibility and documentation, including `/orders` and the commission report, plus written confirmation that the feed images may be used on the site.
2. Approve (or decline) a fixed Israeli IP host.
3. Until then: a weekly CSV import, and a settlement report import into `/admin/orders`.
