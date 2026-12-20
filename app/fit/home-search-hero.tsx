import Link from "next/link";
import { ArrowUpLeft } from "lucide-react";
import { DASHCAM_GUIDE_PATH } from "../../lib/dealpilot/dashcam-guide";
import { Brand } from "../public-shell";
import { fitSearchOptions } from "../../lib/fit/model-search";
import { HomeModelSearch } from "./home-model-search";
import "./home-search.css";

export function HomeSearchHero() {
  return <section className="fit-home-hero" aria-labelledby="bl-hero-title">
    <div className="fit-home-hero-content">
      <Brand />
      <h1 id="bl-hero-title">מחפשים מוצר? בודקים מה שווה.</h1>
      <HomeModelSearch models={fitSearchOptions} />
      <Link href={DASHCAM_GUIDE_PATH} className="fit-home-guide-banner" prefetch={false} aria-label="בחרו מצלמת דרך 70mai">
        <span className="fit-dashcam-art" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element -- local WebP sized for this banner. */}
          <img src="/media/featured/dashcam-night-v1.webp" alt="" width={800} height={533} decoding="async" />
        </span>
        <span className="fit-guide-banner-copy"><small>מצלמות דרך <bdi>70mai</bdi></small><strong>אל תסתמכו על הזיכרון בכביש.</strong></span>
        <span className="fit-guide-banner-action">בחרו מצלמת דרך <ArrowUpLeft size={16} aria-hidden="true" /></span>
      </Link>
    </div>
  </section>;
}
