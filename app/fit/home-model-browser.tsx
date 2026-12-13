import { FIT_BRANDS, modelKey, modelsOf } from "../../lib/fit/reference";
import { ModelPhotoRail, type PhotoModel } from "./model-photo-rail";

const photos: PhotoModel[] = [
  { key: "dreame/x40-ultra", label: "Dreame X40 Ultra", image: "/media/fit/dreame-x40-ultra.webp" },
  { key: "xiaomi/x20-plus", label: "Xiaomi X20+", image: "/media/fit/xiaomi-x20-plus.webp" },
  { key: "roborock/s8-pro-ultra", label: "Roborock S8 Pro Ultra", image: "/media/fit/roborock-s8-pro-ultra.webp" },
  { key: "dreame/x50-ultra", label: "Dreame X50 Ultra", image: "/media/fit/dreame-x50-ultra.webp" },
  { key: "xiaomi/s10", label: "Xiaomi S10", image: "/media/fit/xiaomi-s10.webp" },
  { key: "roborock/q-revo-s", label: "Roborock Qrevo S", image: "/media/fit/roborock-q-revo-s.webp" },
];

export function HomeModelBrowser() {
  return <section className="fit-home-browse" aria-labelledby="fit-browse-heading">
    <div className="fit-browse-intro">
      <div>
        <p className="fit-browse-kicker">חלקי חילוף ואביזרים לשואבים</p>
        <h2 id="fit-browse-heading">איזה שואב יש לכם בבית?</h2>
        <p className="fit-browse-help">בחרו את הדגם שלכם כדי למצוא פילטרים, מברשות ומטליות שמתאימים לו.</p>
      </div>
      <svg className="fit-browse-illustration" viewBox="0 0 152 74" fill="none" aria-hidden="true">
        <rect x="3" y="3" width="146" height="68" rx="20" fill="#e4f2e8" />
        <circle cx="111" cy="37" r="26" fill="#fff" stroke="#286148" strokeWidth="2" />
        <circle cx="111" cy="32" r="6" fill="#c6e4d3" stroke="#286148" strokeWidth="2" />
        <path d="M93 45c5 10 25 12 34 0M68 37h13m-7-5v10" stroke="#286148" strokeWidth="2" strokeLinecap="round" />
        <rect x="18" y="16" width="32" height="16" rx="3" fill="#fff" stroke="#286148" strokeWidth="2" />
        <path d="M24 20v8m5-8v8m5-8v8m5-8v8m5-8v8" stroke="#286148" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="21" y="37" width="39" height="7" rx="3.5" fill="#a6d5bb" stroke="#286148" strokeWidth="2" />
        <path d="m29 38 4 5m5-5 4 5m5-5 4 5" stroke="#286148" strokeWidth="1.4" />
        <path d="M21 50h32a16 16 0 0 1-32 0Z" fill="#fff" stroke="#286148" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </div>
    <ModelPhotoRail models={photos} />
    <details className="fit-all-models">
      <summary>לא רואים את שלכם? כל הדגמים</summary>
      <form action="/fit" method="get">
        <label className="sr-only" htmlFor="fit-home-all">בחרו דגם מהרשימה</label>
        <select name="model" id="fit-home-all" defaultValue="" required>
          <option value="" disabled>בחרו דגם מהרשימה</option>
          {FIT_BRANDS.map((brand) => <optgroup key={brand.slug} label={brand.name}>
            {modelsOf(brand.slug).map((model) => <option key={modelKey(model)} value={modelKey(model)}>{brand.name} {model.name}</option>)}
          </optgroup>)}
        </select>
        <button type="submit">הצג אביזרים</button>
      </form>
    </details>
  </section>;
}
