export const DASHCAM_GUIDE_PATH = "/compare/70mai-dash-cams";
export const DASHCAM_PLACEMENT = "70mai-guide";

export const DASHCAM_MODELS = [
  {
    id: "1005007867161940",
    name: "M310 Plus 2K", role: "מצלמה קדמית פשוטה",
    resolution: "1440p",
    option: "צילום קדמי",
    benefit: "למי שרוצה תיעוד קדמי בלי להוסיף מצלמה אחורית.",
    check: "בחרו במפורש בגרסת 2K. יש גם גרסאות M310 Plus ברזולוציות אחרות.",
    source: "https://www.70mai.com/global/m310plus2K/",
  },
  {
    id: "1005006665031578",
    name: "A410 Neo", role: "למי שרוצה גם צילום מאחור",
    resolution: "2.5K",
    option: "תומכת במצלמה אחורית RC21",
    benefit: "נקודת פתיחה להשוואה אם חשוב לכם לתעד גם מה שקורה מאחורי הרכב.",
    check: "בדקו אם RC21 כלולה בחבילה. מצב חניה מצריך ערכת חיבור חשמל מתאימה.",
    source: "https://www.70mai.com/global/a410neo/",
  },
  {
    id: "1005005784770916",
    name: "A810S", role: "למי שצילום קדמי ב־4K חשוב לו",
    resolution: "4K",
    option: "תומכת במצלמה אחורית RC24 או RC23",
    benefit: "מתאימה לבדיקה אם רזולוציה גבוהה מקדימה חשובה לכם יותר מהמחיר.",
    check: "חפשו דווקא A810S, לא A810 או Lite, ובדקו מה כלול לפני תשלום.",
    source: "https://www.70mai.com/global/a810s/",
  },
] as const;

export function isDashcamPlacement(id: string, placement: unknown) {
  return placement === DASHCAM_PLACEMENT && DASHCAM_MODELS.some((model) => model.id === id);
}
