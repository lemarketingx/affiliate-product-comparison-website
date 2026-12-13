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
      <Link href={DASHCAM_GUIDE_PATH} className="fit-home-guide-link" prefetch={false}>מדריך: מצלמות דרך 70mai <ArrowUpLeft size={14} aria-hidden="true" /></Link>
    </div>
  </section>;
}
