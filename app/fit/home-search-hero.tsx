import { Brand } from "../public-shell";
import { fitSearchOptions } from "../../lib/fit/model-search";
import { HomeModelSearch } from "./home-model-search";
import "./home-search.css";

export function HomeSearchHero() {
  return <section className="fit-home-hero" aria-labelledby="bl-hero-title">
    <div className="fit-home-hero-content">
      <Brand />
      <h1 className="sr-only" id="bl-hero-title">מצאו אביזרים לפי דגם השואב</h1>
      <HomeModelSearch models={fitSearchOptions} />
    </div>
  </section>;
}
