import type { ProductType } from "./types.ts";

// TACHLES 2.0 templates. All are DRAFTS: not approved in approvals.ts, so they are hidden from the public
// (visible only with DEALPILOT_SHOW_DRAFTS) until the owner approves each one. Claims are general knowledge only,
// with no prices, rates or numbers presented as fact.
export const EXTRA_TYPES: ProductType[] = [
  {
    id: "garden-irrigation",
    code: "GRD-01",
    name: "מערכת השקיה לגינה",
    need: "רוצים להשקות את הגינה או העציצים אוטומטית, בלי לסחוב צינור כל יום.",
    group: "בית וגינה",
    synonyms: ["השקיה", "מערכת השקיה", "השקיה אוטומטית", "טפטפות", "ממטרות", "טיימר השקיה", "משאבת מים"],
    detect: ["irrigation", "drip", "sprinkler", "water timer", "watering", "השקיה", "טפטפת"],
    exclude: ["aquarium", "fish tank", "אקווריום"],
    traits: ["app"],
    manifest: [
      { id: "timer", label: "טיימר או בקר השקיה", status: "required", why: "מפעיל ומכבה את המים לפי לוח זמנים. יש דגמים על סוללה, על חשמל ועם חיבור לאפליקציה.", search: "garden water timer irrigation controller" },
      { id: "valve", label: "ברז או שסתום סולנואיד", status: "recommended", why: "נדרש כשהבקר שולט בכמה אזורים. בטיימר פשוט הברז כבר מובנה בו.", search: "irrigation solenoid valve" },
      { id: "pipe", label: "צינור ראשי וחיבורים", status: "required", why: "הקוטר והחיבור צריכים להתאים לברז שלכם ולמוצרים שתקנו. קנו מוצרים מאותו קוטר.", search: "irrigation 16mm drip tubing connectors kit" },
      { id: "emitters", label: "טפטפות או ממטרות", status: "required", why: "טפטפות לעציצים ולשיחים, ממטרות למדשאה. אל תערבבו סוגים באותו קו." },
      { id: "filter", label: "מסנן מים", status: "recommended", why: "מונע סתימת טפטפות מחול ולכלוך." },
      { id: "pressure", label: "מווסת לחץ", status: "optional", why: "לחץ גבוה מנתק חיבורים. ודאו מה הלחץ אצלכם לפני שמחליטים." },
    ],
    rules: [
      { text: "המוצרים בקו השקיה חייבים להתאים זה לזה בקוטר ובסוג החיבור. אל תניחו שחיבור שנראה דומה מתאים.", general: true },
      { text: "בקר על סוללות מתאים לברז חיצוני. ברז סולנואיד דורש הזנת חשמל מתאימה ובדרך כלל הרחקה ממים, ולכן התקנה כזו כדאי לבצע אצל בעל מקצוע.", general: true },
      { text: "השקיית יתר פוגעת בצמחים לא פחות מחוסר מים. התחילו בהשקיה קצרה ובדקו את הקרקע.", general: true },
    ],
    search: [{ he: "טיימר השקיה", en: "garden water timer irrigation controller" }, { he: "ערכת טפטפות", en: "drip irrigation kit" }],
    pageChecks: ["בדקו את קוטר החיבור ואת סוג הברז (הברגה) לפני ההזמנה.", "ודאו אם הטיימר דורש סוללות, ואם הן כלולות."],
    questions: [{
      id: "garden-size", text: "מה מקור המים והאזור להשקיה?",
      options: [
        { id: "pots", label: "עציצים במרפסת", effect: { hide: ["valve", "pressure"], note: "לעציצים בדרך כלל מספיקים טיימר פשוט וטפטפות." } },
        { id: "garden", label: "גינה עם כמה אזורים", effect: { require: ["valve"] } },
      ],
    }],
    buyLocal: "מערכת השקיה קבועה, עם חיבור לקו מים ראשי או חשמל, עדיף לתכנן ולהתקין עם בעל מקצוע. מוצרי חיבור נפוצים (צינורות, מחברים) אפשר לבדוק גם בחנות מקומית כדי לוודא התאמה בקוטר.",
  },
  {
    id: "gaming-setup",
    code: "PCX-01",
    name: "עמדת גיימינג",
    need: "רוצים להקים עמדה נוחה למשחקים: מסך, מקלדת, עכבר, אוזניות וכיסא.",
    group: "מחשבים ומשחקים",
    synonyms: ["גיימינג", "עמדת גיימינג", "מסך גיימינג", "מקלדת מכנית", "עכבר גיימינג", "כיסא גיימינג", "אוזניות גיימינג"],
    detect: ["gaming monitor", "gaming keyboard", "gaming mouse", "gaming headset", "גיימינג"],
    exclude: ["case", "כיסוי"],
    traits: ["usb-power"],
    manifest: [
      { id: "monitor", label: "מסך", status: "required", why: "גודל, רזולוציה וקצב רענון צריכים להתאים לכרטיס המסך או לקונסולה." , search: "gaming monitor 27 inch"},
      { id: "keyboard", label: "מקלדת", status: "required", why: "מכנית או קרומית, עם פריסה בעברית אם צריך. בדקו שהאותיות העבריות מופיעות על המקשים.", search: "mechanical keyboard hebrew layout" },
      { id: "mouse", label: "עכבר", status: "required", why: "משקל וצורה לפי אחיזה. אלחוטי דורש טעינה או סוללה." , search: "gaming mouse"},
      { id: "headset", label: "אוזניות עם מיקרופון", status: "recommended", why: "אם משחקים בצוות. בדקו חיבור (USB, 3.5 מ״מ, אלחוטי) מול המכשיר שלכם." },
      { id: "cable", label: "כבל וידאו מתאים", status: "required", why: "HDMI או DisplayPort לפי המסך והכרטיס. כבל חלש מגביל רזולוציה וקצב רענון." , terms: []},
      { id: "chair", label: "כיסא", status: "optional", why: "ישיבה ארוכה: כדאי לנסות כיסא לפני קנייה. מוצר כבד, ולכן קנייה בארץ נוחה יותר." },
    ],
    rules: [
      { text: "קצב רענון גבוה דורש גם כבל, חיבור וכרטיס מסך שתומכים בו. בדקו את כל השרשרת, לא רק את המסך.", general: true },
      { text: "מקלדת ועכבר אלחוטיים צריכים מקלט USB או Bluetooth. בדקו תמיכה במכשיר שלכם.", general: true },
    ],
    search: [{ he: "מסך גיימינג", en: "gaming monitor" }, { he: "מקלדת מכנית", en: "mechanical keyboard" }],
    pageChecks: ["בדקו אילו כבלים כלולים בקופסה.", "ודאו פריסת מקלדת ושפת המקשים."],
    questions: [{
      id: "platform", text: "על מה משחקים?",
      options: [{ id: "pc", label: "מחשב" }, { id: "console", label: "קונסולה", effect: { hide: ["keyboard", "mouse"], note: "בקונסולה מקלדת ועכבר אופציונליים ותלויים במשחק ובדגם." } }],
    }],
    buyLocal: "ציוד כבד כמו מסך וכיסא קל יותר להחזיר ולקבל עליו שירות כשקונים בארץ. אביזרים קטנים כמו כבלים ועכבר פשוטים לרכישה מחו״ל.",
  },
  {
    id: "home-workstation",
    code: "PCX-02",
    name: "עמדת עבודה מהבית",
    need: "רוצים עמדה נוחה לעבודה ממושכת: מסך, מקלדת, מצלמת רשת ותאורה.",
    group: "מחשבים ומשחקים",
    synonyms: ["עמדת עבודה", "עבודה מהבית", "מסך נוסף", "מצלמת רשת", "תחנת עגינה", "מעמד למחשב נייד"],
    detect: ["docking station", "webcam", "laptop stand", "תחנת עגינה", "מצלמת רשת"],
    exclude: ["security", "אבטחה"],
    traits: ["usb-power"],
    manifest: [
      { id: "monitor", label: "מסך חיצוני", status: "recommended", why: "מרחיב את שטח העבודה. ודאו חיבור משותף בין המחשב למסך.", search: "office monitor USB-C" },
      { id: "dock", label: "תחנת עגינה או רכזת USB-C", status: "recommended", why: "חיבור יחיד למסך, מקלדת ורשת. בדקו שהמחשב תומך בפלט וידאו ב־USB-C.", search: "USB-C docking station HDMI" },
      { id: "webcam", label: "מצלמת רשת", status: "optional", why: "אם המצלמה במחשב חלשה. בדקו תאימות למערכת ההפעלה." },
      { id: "stand", label: "מעמד למחשב נייד", status: "optional", why: "מגביה את המסך לגובה העיניים. מומלץ יחד עם מקלדת חיצונית." },
    ],
    rules: [
      { text: "לא כל חיבור USB-C מעביר וידאו. בדקו בתיעוד של המחשב אם הוא תומך בפלט וידאו.", general: true },
    ],
    search: [{ he: "תחנת עגינה", en: "USB-C docking station HDMI" }],
    pageChecks: ["ודאו שהחיבורים בתחנה מתאימים להתקנים שלכם."],
    questions: [{
      id: "laptop", text: "יש לכם מחשב נייד עם חיבור USB-C שתומך בוידאו?",
      options: [{ id: "yes", label: "כן" }, { id: "unknown", label: "לא יודע", effect: { note: "בדקו בתיעוד של הדגם לפני קנייה של תחנת עגינה." } }],
    }],
    buyLocal: "תחנות עגינה ומסכים תלויים בתאימות עם המחשב. כשיש ספק, קנייה בארץ מקלה על החזרה.",
  },
];
