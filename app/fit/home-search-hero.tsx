import Link from "next/link";
import { Brand } from "../public-shell";
import { fitSearchOptions } from "../../lib/fit/model-search";
import { HomeModelSearch } from "./home-model-search";
import "./home-search.css";

const popular = ["dreame/x40-ultra", "xiaomi/x20-plus", "roborock/s5"];
export function HomeSearchHero() {
  return <section className="fit-home-hero" aria-labelledby="bl-hero-title">
    <div className="fit-home-hero-content">
      <Brand />
      <h1 id="bl-hero-title">מצאו אביזרים לפי דגם השואב</h1>
      <HomeModelSearch models={fitSearchOptions} />
      <nav className="fit-home-popular" aria-label="דגמים פופולריים">
        {popular.map((key) => {
          const model = fitSearchOptions.find((m) => m.key === key)!;
          return <Link key={key} href={"/fit/" + key} prefetch={false}><bdi>{model.label}</bdi></Link>;
        })}
      </nav>
      <p className="fit-home-hint">פילטרים, מברשות ושקיות. ליד כל הצעה מצוין מקור ההתאמה.</p>
      <Link className="fit-home-catalog" href="/deals">לכל המוצרים</Link>
    </div>
  </section>;
}
