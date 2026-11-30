# Israeli price check: 15 candidates (2026-11-30)

Goal: show "same model in an Israeli store" next to the AliExpress price on these product pages
(`app/israel-price-compare.tsx`, data in `lib/preflight/israel-prices.ts` → `ISRAEL_PRICES`).

How they were picked (live database, 1,226 published products):
- among the best sellers (provider-reported sales),
- AliExpress price ₪40–₪170: under the $75 personal-import exemption at any realistic rate,
- a clear model name, so the exact model can be found in an Israeli store.

**Rules (CLAUDE.md, price policy):** only a price you saw yourself, from the same model and variant,
with the store, the URL and the date. No estimate, no "from" price, no different capacity or wattage.
If the store does not carry the exact model, leave the row empty. The site then shows nothing.

| # | Product page | Model to look for | AliExpress price on 30.11 | Store | Israeli price (₪) | URL | Date checked |
|---|---|---|---|---|---|---|---|
| 1 | /products/1005012274502051 | UGREEN Nexode Air 65W (GaN, 1×USB-C) | ₪81.53 | | | | |
| 2 | /products/1005003416182958 | UGREEN 65W GaN charger (2C1A) | ₪95.53 | | | | |
| 3 | /products/1005006579895295 | UGREEN 100W GaN charger (4 ports) | ₪142.90 | | | | |
| 4 | /products/1005011551096285 | Baseus 45W GaN charger | ₪43.96 | | | | |
| 5 | /products/1005012159884249 | Baseus Mini 100W GaN charger | ₪81.17 | | | | |
| 6 | /products/1005012155701410 | Baseus 160W car charger (4 ports) | ₪62.81 | | | | |
| 7 | /products/1005010724501614 | Baseus 45W 10,000mAh power bank (built-in USB-C cable) | ₪126.04 | | | | |
| 8 | /products/1005008446541075 | Baseus 20,000mAh 22.5W power bank | ₪95.43 | | | | |
| 9 | /products/1005009418411818 | Vention 20,000mAh 45W power bank | ₪123.69 | | | | |
| 10 | /products/1005010579452804 | Baseus Bass EP10 NC earbuds | ₪63.99 | | | | |
| 11 | /products/1005009894554290 | QCY T13 ANC earbuds | ₪69.69 | | | | |
| 12 | /products/1005009361746399 | QCY MeloBuds N70 earbuds | ₪141.50 | | | | |
| 13 | /products/1005007398525395 | UGREEN Uno 6-in-1 USB-C hub | ₪73.04 | | | | |
| 14 | /products/1005007867161940 | 70mai M310 Plus 2K dash cam | ₪104.20 | | | | |
| 15 | /products/1005006665031578 | 70mai A410 Neo dash cam | ₪165.67 | | | | |

Caveats:
- The AliExpress price is the listing price before shipping. It can be the cheapest variant (e.g. a shorter cable or a version
  without a memory card). Before entering an Israeli price, open the product page and check which variant the price is for.
- 70mai dash cams usually need a microSD card. Compare like for like (with or without a card).
- Prices change. The page shows the check date and "may have changed". Re-check every few weeks or remove the row.

## Entering a price
Send the filled rows (product id, store, price, URL, date) and they will be added as:

```ts
{ typeId: "charger", label: "UGREEN Nexode Air 65W", store: "<store>", priceILS: 0, url: "https://…", checkedAt: "2026-12-01", productIds: ["1005012274502051"] },
```
