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
      <h1 id="bl-hero-title">מחפשים מוצר? בודקים תכל׳ס.</h1>
      <HomeModelSearch models={fitSearchOptions} />
      <Link href={DASHCAM_GUIDE_PATH} className="fit-home-guide-banner" prefetch={false} aria-label="מצלמות דרך 70mai: להשוואת הדגמים">
        <svg className="fit-dashcam-art" viewBox="0 0 116 70" fill="none" aria-hidden="true" focusable="false">
          <path d="M1 61C28 61 36 48 50 34 63 21 78 15 115 15" stroke="#8cbb9d" strokeOpacity=".30" strokeWidth="1.5" />
          <path d="M2 68C37 67 44 52 57 40 69 29 83 24 115 24" stroke="#b2d4bb" strokeOpacity=".48" strokeWidth="1.5" strokeDasharray="5 5" />
          <rect x="17" y="20" width="65" height="33" rx="12" fill="#17372e" stroke="#c7e4cc" strokeWidth="1.6" />
          <path d="M29 20v-5a5 5 0 0 1 5-5h20" stroke="#c7e4cc" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="63" cy="36.5" r="9" fill="#31624c" stroke="#c7e4cc" strokeWidth="1.6" />
          <circle cx="63" cy="36.5" r="3.4" fill="#b9dfbe" /><circle cx="29" cy="36.5" r="2.2" fill="#ffba7c" />
          <path d="M34 43h10" stroke="#8cbb9d" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span className="fit-guide-banner-copy"><small>מדריך קנייה</small><strong>מצלמות דרך <bdi>70mai</bdi></strong><span>שלושה דגמים, שלושה צרכים</span></span>
        <span className="fit-guide-banner-action">להשוואת הדגמים <ArrowUpLeft size={16} aria-hidden="true" /></span>
      </Link>
    </div>
  </section>;
}
