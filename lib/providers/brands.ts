// Brand detection from a product name: whole-word match against a curated list, never when the brand
// follows a compatibility phrase ("תואם ל-", "עבור", "for"). Mirrors public.dp_detect_brand in
// supabase/migrations/20261203140000_ksp_full_catalog.sql; tests/ksp-catalog-db.test.mjs keeps them equal.

export const KNOWN_BRANDS = [
  "Samsung", "Apple", "Xiaomi", "Redmi", "POCO", "Sony", "JBL", "Bosch", "Makita", "DeWalt", "Dreame", "Roborock",
  "Anker", "Soundcore", "Eufy", "Belkin", "Philips", "Tefal", "LG", "Lenovo", "ASUS", "Acer", "Dell", "MSI",
  "TP-Link", "Tapo", "Sennheiser", "Bose", "Huawei", "OnePlus", "Google", "Garmin", "Amazfit", "Logitech", "Razer", "Corsair",
  "SteelSeries", "HyperX", "Kingston", "SanDisk", "Lexar", "Seagate", "Canon", "Nikon", "Fujifilm", "GoPro", "DJI", "Insta360",
  "Marshall", "Harman Kardon", "Beats", "Jabra", "Shokz", "Nintendo", "Microsoft", "Braun", "Oral-B", "Remington", "Panasonic", "Rowenta",
  "Kenwood", "Delonghi", "Nespresso", "Ninja", "Breville", "Russell Hobbs", "Dyson", "Ecovacs", "iRobot", "Karcher", "Ryobi", "Milwaukee",
  "Stanley", "Einhell", "Metabo", "Worx", "Weber", "Napoleon", "Broil King", "Coleman", "EcoFlow", "Baseus", "Ugreen", "LEGO",
  "Playmobil", "Hasbro", "Mattel", "Chicco", "Samsonite", "Casio", "Suunto", "Netgear", "D-Link", "Ezviz", "Imou", "Reolink",
  "70mai", "Nanoleaf", "Yeelight", "Sonos", "Denon", "Yamaha", "Onkyo", "Pioneer", "Audio-Technica", "AKG", "Shure", "Rode",
  "Godox", "Elgato", "Wacom", "Epson", "Brother", "Intel", "AMD", "Gigabyte", "Cooler Master", "Thermaltake", "NZXT", "Narwal",
  "Deerma", "Kapro", "Wusthof", "Bialetti", "Tramontina", "Keter", "Brita", "Energizer", "Duracell", "Xtreme", "Oppo", "Realme",
  "Motorola", "Nokia", "Honor", "Polar", "Fitbit", "Withings", "Medisana", "Beurer", "Omron", "Gillette", "Wahl", "BaByliss",
  // Personal care and household brands (added 2026-12-03 with the pharmacy review).
  "Nivea", "Schwarzkopf", "Garnier", "Neutrogena", "Palmers", "Colgate", "Rexona", "Wella", "Gliss", "Sensodyne", "Elmex", "Pantene",
  "Head & Shoulders", "Syoss", "TRESemme", "Old Spice", "Vaseline", "Huggies", "Pampers", "Palmolive", "Maybelline", "Revlon",
  "La Roche-Posay", "Vichy", "Eucerin", "CeraVe", "Indola", "COSRX", "Careline", "Nishman", "Dr. Fischer", "Moraz", "Agiva", "Persil",
  "Lenor", "Bioderma", "Lancome", "Dove",
] as const;

const COMPAT = "תואם|תואמת|תואמים|עבור|(?:^|\\s)ל[-־]|לסוללת|לסוללות|למצלמת|למצלמות|למכשיר|למכשירי|לטלפון|לשעון|לשעוני|לרובוט|לשואב|לקונסולת|\\bfor|compatible";
const esc = (b: string) => b.replace(/[.+]/g, (c) => "\\" + c);

/** The first known brand in the name (by position, then list order), or null. */
export function detectBrand(name: string): string | null {
  let best: { brand: string; at: number; ord: number } | null = null;
  KNOWN_BRANDS.forEach((brand, ord) => {
    const b = esc(brand);
    if (!new RegExp(`(^|[^A-Za-z0-9])${b}($|[^A-Za-z0-9])`, "i").test(name)) return;
    if (new RegExp(`(${COMPAT})[^A-Za-z]{0,12}([A-Za-z0-9]+[^A-Za-z0-9]{1,3}){0,1}${b}($|[^A-Za-z0-9])`, "i").test(name)) return;
    const at = name.toLowerCase().indexOf(brand.toLowerCase());
    if (!best || at < best.at || (at === best.at && ord < best.ord)) best = { brand, at, ord };
  });
  return (best as { brand: string } | null)?.brand ?? null;
}

/** A brand given by the provider, spelled as in the list when it is a known brand. */
export function normalizeBrand(given: string | null | undefined): string | null {
  const g = given?.trim();
  if (!g) return null;
  return KNOWN_BRANDS.find((b) => b.toLowerCase() === g.toLowerCase()) ?? g;
}
