import { Globe, MapPin } from "lucide-react";
import { MARKETS, type Market } from "../lib/providers/market";

/** Where the shopper buys, and from whom. One component for every provider.
 * Short on screen ("KSP · בישראל") so it fits a two-column phone card; full label for assistive tech. */
export function MarketTag({ market, provider }: { market: Market; provider: string }) {
  const Icon = market === "il" ? MapPin : Globe;
  return (
    <span className={"tc-market is-" + market} aria-label={`${MARKETS[market].label} · ${provider}`} role="note">
      <Icon size={13} strokeWidth={2.2} aria-hidden="true" />
      <span aria-hidden="true" dir="ltr">{provider}</span>
      <span aria-hidden="true">·</span>
      <span aria-hidden="true">{MARKETS[market].short}</span>
    </span>
  );
}
