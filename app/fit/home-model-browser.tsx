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
  return <div className="fit-home-browse">
    <ModelPhotoRail models={photos} />
    <details className="fit-all-models">
      <summary>כל דגמי השואבים</summary>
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
  </div>;
}
