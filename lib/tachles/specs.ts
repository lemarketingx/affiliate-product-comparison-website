// Structured product specifications: one schema per category, strict validation, and a
// deterministic requirement check. Nothing is inferred: a missing attribute is "unknown", never "met".
// Values come from manufacturer pages, supplier data or an admin entry with a source; never from AI.

export type FieldType = "number" | "enum" | "bool" | "text" | "list";
export type SpecField = { key: string; label: string; type: FieldType; unit?: string; values?: readonly string[]; min?: number; max?: number };
export type SpecSchema = { category: string; label: string; fields: readonly SpecField[] };

const POWER = ["mains", "battery", "solar", "poe", "usb", "dc_adapter"] as const;
const LINK = ["wifi", "ethernet", "cellular_4g", "zigbee", "zwave", "bluetooth", "matter", "rf433"] as const;

export const SPEC_SCHEMAS: readonly SpecSchema[] = [
  { category: "camera-wireless", label: "מצלמה אלחוטית", fields: [
    { key: "power", label: "מקור מתח", type: "enum", values: POWER },
    { key: "connectivity", label: "חיבור", type: "enum", values: LINK },
    { key: "resolution_mp", label: "רזולוציה", type: "number", unit: "MP", min: 0.3, max: 32 },
    { key: "storage", label: "אחסון", type: "enum", values: ["sd_card", "cloud", "nvr", "none"] },
    { key: "max_sd_gb", label: "כרטיס זיכרון מקסימלי", type: "number", unit: "GB", min: 8, max: 2048 },
    { key: "needs_subscription", label: "נדרש מנוי", type: "bool" },
    { key: "waterproof_ip", label: "דירוג IP", type: "number", min: 0, max: 69 },
    { key: "night_vision", label: "ראיית לילה", type: "bool" },
    { key: "battery_mah", label: "קיבולת סוללה", type: "number", unit: "mAh", min: 100, max: 40000 },
    { key: "two_way_audio", label: "שמע דו־כיווני", type: "bool" },
  ] },
  { category: "nvr", label: "מקליט מצלמות", fields: [
    { key: "channels", label: "ערוצים", type: "number", min: 1, max: 64 },
    { key: "poe_ports", label: "יציאות PoE", type: "number", min: 0, max: 64 },
    { key: "max_resolution_mp", label: "רזולוציה מקסימלית למצלמה", type: "number", unit: "MP", min: 1, max: 32 },
    { key: "disk_bays", label: "מפרצי דיסק", type: "number", min: 0, max: 16 },
    { key: "max_disk_tb", label: "גודל דיסק מקסימלי", type: "number", unit: "TB", min: 1, max: 32 },
    { key: "disk_included", label: "דיסק כלול", type: "bool" },
    { key: "codec", label: "קודק", type: "list", values: ["h264", "h265"] },
  ] },
  { category: "smart-plug", label: "שקע חכם", fields: [
    { key: "connectivity", label: "חיבור", type: "enum", values: LINK },
    { key: "max_load_w", label: "עומס מקסימלי", type: "number", unit: "W", min: 100, max: 4000 },
    { key: "plug_type", label: "סוג תקע", type: "enum", values: ["il_type_h", "eu_type_c", "eu_type_f", "us", "uk"] },
    { key: "energy_monitoring", label: "מדידת צריכה", type: "bool" },
    { key: "needs_hub", label: "דורש גשר", type: "bool" },
    { key: "matter", label: "תומך Matter", type: "bool" },
  ] },
  { category: "smart-hub", label: "גשר / בקר בית חכם", fields: [
    { key: "protocols", label: "פרוטוקולים", type: "list", values: LINK },
    { key: "power", label: "מקור מתח", type: "enum", values: POWER },
    { key: "local_control", label: "שליטה מקומית ללא ענן", type: "bool" },
    { key: "max_devices", label: "מכשירים מקסימלי", type: "number", min: 1, max: 1000 },
  ] },
  { category: "irrigation-controller", label: "בקר השקיה", fields: [
    { key: "zones", label: "אזורי השקיה", type: "number", min: 1, max: 48 },
    { key: "valve_voltage", label: "מתח שסתומים", type: "enum", values: ["24vac", "9vdc", "12vdc", "latching_9v"] },
    { key: "power", label: "מקור מתח", type: "enum", values: POWER },
    { key: "connectivity", label: "חיבור", type: "enum", values: LINK },
    { key: "weather_aware", label: "התאמה לתחזית", type: "bool" },
  ] },
  { category: "irrigation-valve", label: "שסתום / ברז חשמלי", fields: [
    { key: "size_inch", label: "קוטר", type: "number", unit: "אינץ׳", min: 0.25, max: 4 },
    { key: "valve_voltage", label: "מתח", type: "enum", values: ["24vac", "9vdc", "12vdc", "latching_9v"] },
    { key: "thread", label: "סוג הברגה", type: "enum", values: ["bsp", "npt"] },
    { key: "min_pressure_bar", label: "לחץ מינימלי", type: "number", unit: "bar", min: 0, max: 10 },
  ] },
  { category: "dashcam", label: "מצלמת דרך", fields: [
    { key: "resolution", label: "רזולוציה", type: "enum", values: ["1080p", "1440p", "2k", "4k"] },
    { key: "channels", label: "מצלמות", type: "number", min: 1, max: 3 },
    { key: "max_sd_gb", label: "כרטיס זיכרון מקסימלי", type: "number", unit: "GB", min: 8, max: 2048 },
    { key: "gps", label: "GPS", type: "bool" },
    { key: "wifi", label: "Wi‑Fi", type: "bool" },
    { key: "parking_mode_needs_hardwire", label: "מצב חניה דורש חיבור קבוע", type: "bool" },
  ] },
  { category: "monitor", label: "מסך", fields: [
    { key: "size_inch", label: "גודל", type: "number", unit: "אינץ׳", min: 10, max: 60 },
    { key: "resolution", label: "רזולוציה", type: "enum", values: ["fhd", "qhd", "uhd"] },
    { key: "refresh_hz", label: "קצב רענון", type: "number", unit: "Hz", min: 30, max: 540 },
    { key: "ports", label: "חיבורים", type: "list", values: ["hdmi", "displayport", "usb_c", "vga"] },
    { key: "vesa", label: "תקן VESA", type: "bool" },
  ] },
  { category: "robot-vacuum-part", label: "חלק לשואב רובוטי", fields: [
    { key: "kind", label: "סוג", type: "enum", values: ["filter", "main_brush", "side_brush", "mop", "dust_bag", "maintenance_kit", "spare_part"] },
    { key: "origin", label: "מקור", type: "enum", values: ["original", "compatible"] },
    { key: "pack_qty", label: "כמות באריזה", type: "number", min: 1, max: 100 },
    { key: "compatible_models", label: "דגמים תואמים", type: "text" },
  ] },
];

export const schemaFor = (category: string) => SPEC_SCHEMAS.find((s) => s.category === category) ?? null;

export type SpecIssue = { key: string; problem: "unknown_field" | "wrong_type" | "bad_value" | "out_of_range" };

/** Strict validation: unknown keys are rejected (so nothing is invented under a free-form name). */
export function validateAttrs(category: string, attrs: Record<string, unknown>): { ok: boolean; issues: SpecIssue[]; known: number; total: number } {
  const schema = schemaFor(category);
  if (!schema) return { ok: false, issues: [{ key: "category", problem: "bad_value" }], known: 0, total: 0 };
  const issues: SpecIssue[] = [];
  for (const [key, v] of Object.entries(attrs)) {
    const f = schema.fields.find((x) => x.key === key);
    if (!f) { issues.push({ key, problem: "unknown_field" }); continue; }
    if (f.type === "number") {
      if (typeof v !== "number" || !Number.isFinite(v)) issues.push({ key, problem: "wrong_type" });
      else if ((f.min !== undefined && v < f.min) || (f.max !== undefined && v > f.max)) issues.push({ key, problem: "out_of_range" });
    } else if (f.type === "bool") { if (typeof v !== "boolean") issues.push({ key, problem: "wrong_type" }); }
    else if (f.type === "enum") { if (typeof v !== "string") issues.push({ key, problem: "wrong_type" }); else if (!f.values!.includes(v)) issues.push({ key, problem: "bad_value" }); }
    else if (f.type === "list") {
      if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) issues.push({ key, problem: "wrong_type" });
      else if (f.values && (v as string[]).some((x) => !f.values!.includes(x))) issues.push({ key, problem: "bad_value" });
    } else if (typeof v !== "string" || v.length > 300) issues.push({ key, problem: "wrong_type" });
  }
  return { ok: issues.length === 0, issues, known: Object.keys(attrs).length, total: schema.fields.length };
}

export type Requirement = { key: string; op: "eq" | "gte" | "lte" | "includes" | "is_true" | "is_false"; value?: string | number };
export type Fit = "met" | "unmet" | "unknown";

/** One requirement against one spec. A missing attribute is "unknown", never "met" and never "unmet". */
export function checkRequirement(attrs: Record<string, unknown>, r: Requirement): Fit {
  if (!(r.key in attrs) || attrs[r.key] === null || attrs[r.key] === undefined) return "unknown";
  const v = attrs[r.key];
  switch (r.op) {
    case "eq": return v === r.value ? "met" : "unmet";
    case "gte": return typeof v === "number" && typeof r.value === "number" ? (v >= r.value ? "met" : "unmet") : "unknown";
    case "lte": return typeof v === "number" && typeof r.value === "number" ? (v <= r.value ? "met" : "unmet") : "unknown";
    case "includes": return Array.isArray(v) ? (v.includes(r.value) ? "met" : "unmet") : "unknown";
    case "is_true": return v === true ? "met" : v === false ? "unmet" : "unknown";
    case "is_false": return v === false ? "met" : v === true ? "unmet" : "unknown";
  }
}

/** All requirements: any unmet = unmet; else any unknown = unknown; else met. */
export function checkAll(attrs: Record<string, unknown>, reqs: Requirement[]): Fit {
  const r = reqs.map((x) => checkRequirement(attrs, x));
  return r.includes("unmet") ? "unmet" : r.includes("unknown") ? "unknown" : "met";
}
