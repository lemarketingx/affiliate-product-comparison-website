import type { ProductType } from "./types.ts";
import { EXTRA_TYPES } from "./product-types-extra.ts";
import { MORE_TYPES } from "./product-types-more.ts";

// Product types ("destinations"). Each one is a need, not a catalog category.
// Shared advice comes from traits; only type-specific knowledge lives here.

const BASE_TYPES: ProductType[] = [
  {
    id: "security-recorder",
    code: "SEC-01",
    name: "מערכת מצלמות אבטחה עם מקליט",
    need: "רוצים כמה מצלמות סביב הבית, עם הקלטה רציפה שנשמרת בבית.",
    group: "אבטחה ומצלמות",
    synonyms: ["מצלמות אבטחה", "מצלמות לבית", "מערכת מצלמות", "מקליט", "nvr", "dvr", "מצלמות במעגל סגור", "טמס", "cctv", "דיסק למצלמות"],
    detect: ["nvr", "dvr", "cctv", "מערכת מצלמות", "מקליט", "poe camera", "surveillance system"],
    traits: ["mains", "storage", "app"],
    manifest: [
      { id: "recorder", label: "מקליט NVR (למצלמות IP) או DVR (לאנלוגיות)", status: "in_box", why: "לב המערכת. סוג המקליט חייב להתאים לסוג המצלמות.", terms: ["nvr", "dvr", "channels"] },
      { id: "cameras", label: "המצלמות", status: "in_box", why: "בערכה (Kit) הן כלולות. כשקונים מקליט לבד, הן לא כלולות.", terms: ["ip-cam", "ahd", "ip65"] },
      { id: "hdd", label: "דיסק קשיח 3.5\" SATA", status: "required", why: "רוב המקליטים נשלחים בלי דיסק, ובלעדיו אין הקלטה. הנפח תלוי במספר המצלמות ובימי השמירה (ראו מחשבון).", search: "surveillance hard drive 3.5 SATA 2TB", terms: ["sata"] },
      { id: "poe-or-psu", label: "מתג PoE או ספקי כוח למצלמות", status: "required", why: "מצלמת IP צריכה חשמל: ממקליט עם PoE מובנה, ממתג PoE או מספק כוח ליד כל מצלמה.", search: "PoE switch 8 port", terms: ["poe"] },
      { id: "cables", label: "כבלי רשת CAT6 / קואקס, באורך מדוד", status: "required", why: "ערכות כוללות לעיתים כבלים קצרים. מדדו את המרחק מכל מצלמה למקליט, והוסיפו רזרבה.", search: "CAT6 outdoor cable 30m", terms: ["cat6"] },
      { id: "screen", label: "מסך + כבל HDMI להגדרה ראשונית", status: "optional", why: "חלק מהמקליטים דורשים מסך בהתקנה הראשונה. אחר כך עובדים דרך האפליקציה." },
      { id: "ups", label: "אל־פסק (UPS) קטן", status: "optional", why: "שומר על הקלטה בהפסקת חשמל קצרה ומגן על הדיסק.", search: "mini UPS 12V" },
    ],
    rules: [
      { text: "מצלמות IP עובדות עם NVR. מצלמות אנלוגיות (AHD/TVI/CVI) עובדות עם DVR. אי אפשר לערבב.", general: true },
      { text: "ב־DVR, המקליט צריך לתמוך גם בשיטה וגם ברזולוציה של המצלמות.", general: true },
      { text: "מצלמות ומקליט מאותו יצרן עובדים יחד בצורה הכי פשוטה. בין יצרנים שונים התאימות (ONVIF) לא תמיד מלאה.", general: true },
      { text: "בדקו את נפח הדיסק המקסימלי שהמקליט תומך בו לפני שקונים דיסק גדול.", general: true },
    ],
    search: [
      { he: "מקליט 8 ערוצים עם PoE", en: "8CH PoE NVR H.265" },
      { he: "ערכת מצלמות IP עם מקליט", en: "PoE NVR kit 4 camera 4K" },
      { he: "מצלמת IP חיצונית PoE", en: "PoE IP camera outdoor 4MP H.265" },
      { he: "ערכת DVR אנלוגית", en: "AHD DVR kit 1080P", note: "רק אם יש לכם כבר כבלי קואקס בבית" },
    ],
    pageChecks: [
      "חפשו בתיאור \"HDD not included\" או אפשרות בחירה עם דיסק או בלי.",
      "ודאו שמספר הערוצים (CH) גדול ממספר המצלמות שאתם צריכים.",
      "במקליט NVR: בדקו אם יש PoE מובנה, ובכמה יציאות.",
      "בדקו שהמצלמות מוגנות מים (IP66 או יותר) אם הן בחוץ.",
    ],
    questions: [
      {
        id: "cams",
        text: "כמה מצלמות אתם צריכים?",
        terms: ["channels"],
        options: [
          { id: "2-4", label: "2–4", effect: { search: ["PoE NVR kit 4 camera 4K"] } },
          { id: "5-8", label: "5–8", effect: { search: ["8CH PoE NVR H.265"] } },
          { id: "9+", label: "9 ומעלה", effect: { note: "במערכת גדולה כדאי להתייעץ עם מתקין. מעל 8 מצלמות צריך מקליט 16 ערוצים ומתג PoE גדול." } },
        ],
      },
      {
        id: "wiring",
        text: "יש כבר כבלים בבית?",
        terms: ["ahd", "cat6"],
        options: [
          { id: "none", label: "אין כבלים, מתחילים מאפס", effect: { note: "בהתקנה חדשה מומלץ IP עם PoE: כבל אחד לכל מצלמה." } },
          { id: "coax", label: "יש כבלי קואקס ממערכת ישנה", effect: { search: ["AHD DVR kit 1080P"], note: "אפשר לחסוך בכבילה עם DVR אנלוגי. בדקו שהמצלמות והמקליט באותה שיטה." } },
          { id: "lan", label: "יש כבלי רשת", effect: { have: ["cables"] } },
        ],
      },
      {
        id: "storage-have",
        text: "יש לכם דיסק קשיח פנוי בגודל 3.5\"?",
        terms: ["sata"],
        options: [
          { id: "no", label: "לא" },
          { id: "yes", label: "כן", effect: { have: ["hdd"] } },
        ],
      },
    ],
    buyLocal:
      "אם אתם צריכים התקנה בגובה, קידוח בקירות חיצוניים או מערכת גדולה, הפער בין המחיר כאן לבין מתקין מקומי מצטמצם: מתקין מביא ציוד, אחריות ושירות. גם כשהמערכת משמשת לביטוח או לעסק, יכול להיות שיידרשו ציוד והתקנה מוסמכים.",
  },
  {
    id: "wireless-camera",
    code: "SOL-02",
    name: "מצלמה אלחוטית לחצר (סולארית / סוללה / 4G)",
    need: "רוצים מצלמה במקום בלי חשמל ובלי כבלים: חצר, מחסן, שער או אתר בנייה.",
    group: "אבטחה ומצלמות",
    synonyms: ["מצלמה סולארית", "מצלמה סולרית", "מצלמה אלחוטית", "מצלמה בלי חשמל", "מצלמה עם סים", "מצלמה 4g", "מצלמה לחצר", "מצלמה לשער", "מצלמה למחסן"],
    detect: ["solar camera", "solar 4g", "מצלמה סולארית", "מצלמה סולרית", "4g camera", "battery camera", "מצלמה אלחוטית", "wireless camera", "מצלמת אבטחה סולארית"],
    traits: ["lithium", "storage", "app"],
    manifest: [
      { id: "camera", label: "מצלמה עם סוללה מובנית", status: "in_box", why: "בדרך כלל כוללת חיישן תנועה (PIR) שמפעיל הקלטה.", terms: ["pir", "ip65"] },
      { id: "panel", label: "פאנל סולארי", status: "in_box", why: "לעיתים כלול ולעיתים אפשרות נפרדת. בדקו מה בחרתם.", search: "solar panel for security camera 5V", terms: ["solar"] },
      { id: "sd", label: "כרטיס microSD", status: "required", why: "ברוב הדגמים הכרטיס לא כלול, ובלעדיו אין הקלטה מקומית. בדקו את הנפח המקסימלי (בדרך כלל 128GB).", search: "microSD 64GB high endurance", terms: ["microsd", "high-endurance"] },
      { id: "mount", label: "תושבת וברגים לקיר / עמוד", status: "in_box", why: "בדרך כלל כלולים. לעמוד עגול צריך לעיתים חבק נפרד." },
      { id: "cloud", label: "מנוי ענן", status: "optional", why: "שומר הקלטות גם אם המצלמה נגנבת. לעיתים בתשלום חודשי.", terms: ["cloud"] },
    ],
    rules: [
      { text: "מצלמה על סוללה מקליטה בדרך כלל רק כשמזוהה תנועה, ולא 24/7. מי שצריך הקלטה רציפה צריך חשמל קבוע.", general: true },
      { text: "WiFi מתאים אם יש קליטה טובה בנקודה. במקום מרוחק צריך 4G עם סים.", general: true },
      { text: "פאנל סולארי צריך כמה שעות של שמש ישירה ביום. בצל קבוע הסוללה תתרוקן.", general: true },
    ],
    search: [
      { he: "מצלמה סולארית WiFi", en: "solar WiFi camera PIR outdoor" },
      { he: "מצלמה סולארית עם סים", en: "solar 4G camera PIR" },
      { he: "מצלמה על סוללה לחוץ", en: "battery camera outdoor wireless PIR" },
    ],
    pageChecks: [
      "בחרו נכון בין גרסת WiFi לגרסת 4G. שתיהן נראות זהות בתמונות.",
      "בגרסת 4G: בחרו את הגרסה לפי אזור, ובדקו את התדרים.",
      "בדקו אם הפאנל הסולארי כלול או רק \"תואם\".",
      "בדקו את נפח כרטיס ה־SD המקסימלי.",
    ],
    questions: [
      {
        id: "network",
        text: "יש קליטת WiFi טובה בנקודה שבה תעמוד המצלמה?",
        terms: ["4g", "24ghz"],
        options: [
          { id: "wifi", label: "כן, WiFi טוב", effect: { addTraits: ["wifi"], search: ["solar WiFi camera PIR outdoor"] } },
          { id: "4g", label: "אין WiFi שם", effect: { addTraits: ["cellular"], search: ["solar 4G camera PIR"] } },
        ],
      },
      {
        id: "sun",
        text: "כמה שמש ישירה יש בנקודה?",
        terms: ["solar"],
        options: [
          { id: "sun", label: "שמש רוב היום" },
          { id: "shade", label: "חלקי / צל", effect: { note: "בצל, תכננו להוריד את המצלמה לטעינה מדי פעם, או למקם את הפאנל במקום מואר עם כבל מאריך." } },
        ],
      },
      {
        id: "record",
        text: "מה חשוב לכם?",
        terms: ["pir"],
        options: [
          { id: "motion", label: "הקלטה כשיש תנועה" },
          { id: "continuous", label: "הקלטה רציפה 24/7", effect: { note: "מצלמה על סוללה בדרך כלל לא מקליטה ברציפות. לצורך זה עדיפה מצלמה עם חשמל קבוע (ראו מערכת עם מקליט)." } },
        ],
      },
    ],
    israel: [],
    buyLocal:
      "אם המצלמה צריכה לעבוד עם סים, חשוב לוודא תאימות תדרים לפני הקנייה. מוכר מקומי יכול לאשר שהדגם עובד אצל הספק שלכם. מצלמה שמשמשת לאבטחה קריטית תיהנה גם מאחריות זמינה.",
  },
  {
    id: "dashcam",
    code: "CAR-03",
    name: "מצלמת דרך לרכב",
    need: "רוצים תיעוד של הנסיעה (ואולי גם של החניה) למקרה של תאונה או ויכוח.",
    group: "רכב",
    synonyms: ["מצלמת דרך", "מצלמה לרכב", "מצלמת רכב", "dashcam", "dash cam", "מצלמה לאוטו", "מצלמה קדמית ואחורית"],
    detect: ["dash cam", "dashcam", "מצלמת דרך", "car dvr", "מצלמה לרכב", "מצלמת רכב"],
    traits: ["car12v", "storage", "app"],
    manifest: [
      { id: "cam", label: "מצלמה + תושבת לשמשה", status: "in_box", why: "התושבת בדרך כלל כלולה (מדבקה או ואקום)." },
      { id: "sd", label: "כרטיס microSD מסוג High Endurance", status: "required", why: "לרוב לא כלול. מצלמת דרך כותבת כל הזמן, וכרטיס רגיל נשחק מהר.", search: "microSD high endurance 128GB", terms: ["high-endurance", "microsd"] },
      { id: "rear", label: "מצלמה אחורית", status: "optional", why: "רק בדגמים שתומכים בה (2CH). בדקו אם כלולה בגרסה שבחרתם." },
      { id: "hardwire", label: "ערכת חיווט עם הגנת מצבר", status: "optional", why: "נדרשת אם רוצים מצב חניה.", search: "dash cam hardwire kit USB C", terms: ["hardwire", "parking-mode"] },
      { id: "cpl", label: "פילטר CPL", status: "optional", why: "מפחית השתקפויות מלוח המחוונים.", terms: ["cpl"] },
    ],
    rules: [
      { text: "בדקו את הנפח המקסימלי של כרטיס הזיכרון שהמצלמה תומכת בו. כרטיס גדול מדי לא תמיד יעבוד.", general: true },
      { text: "מצלמה עם קבל (Supercapacitor) עמידה יותר לחום מאשר מצלמה עם סוללה. זה חשוב ברכב שעומד בשמש בקיץ הישראלי.", general: true },
      { text: "מצב חניה דורש חשמל גם כשהרכב כבוי: ערכת חיווט או סוללה ייעודית.", general: true },
    ],
    search: [
      { he: "מצלמת דרך קדמית ואחורית", en: "dash cam front and rear 4K supercapacitor" },
      { he: "מצלמת דרך קטנה עם WiFi", en: "mini dash cam WiFi 1080P" },
      { he: "כרטיס זיכרון למצלמת דרך", en: "microSD high endurance 128GB" },
    ],
    pageChecks: [
      "חפשו \"Supercapacitor\" במפרט, אם הרכב חונה בשמש.",
      "בדקו אם כרטיס הזיכרון כלול, ומה הנפח המקסימלי.",
      "בדקו אם הגרסה שבחרתם כוללת מצלמה אחורית או רק תומכת בה.",
      "שימו לב לסוג החיבור (USB-C / Mini-USB) כדי לקנות ערכת חיווט מתאימה.",
    ],
    questions: [
      {
        id: "parking",
        text: "צריך תיעוד גם כשהרכב חונה?",
        terms: ["parking-mode", "hardwire"],
        options: [
          { id: "no", label: "לא, רק בנסיעה", effect: { hide: ["hardwire"] } },
          { id: "yes", label: "כן, גם בחניה", effect: { require: ["hardwire"], note: "חיבור ערכת חיווט לקופסת הנתיכים מומלץ לבצע אצל חשמלאי רכב." } },
        ],
      },
      {
        id: "rear",
        text: "צריך גם תיעוד מאחור?",
        options: [
          { id: "no", label: "רק קדימה", effect: { hide: ["rear"], search: ["mini dash cam WiFi 1080P"] } },
          { id: "yes", label: "גם אחורה", effect: { require: ["rear"], search: ["dash cam front and rear 4K supercapacitor"] } },
        ],
      },
    ],
    israel: [
      { text: "הקיץ בישראל חם, ורכב שעומד בשמש מתחמם מאוד. מצלמה עם קבל עדיפה על מצלמה עם סוללה.", general: true },
      { text: "הכללים לשימוש בתיעוד ממצלמת דרך כראיה ולפרטיות לא נבדקו כאן. בררו לפני שאתם מסתמכים על כך.", needsVerification: true },
    ],
    buyLocal:
      "אם רוצים התקנה מקצועית עם חיווט נסתר ומצב חניה, ספק מקומי שמתקין ונותן אחריות יכול להיות שווה את ההפרש. בפרט ברכב חדש, שבו חיבור לא נכון עלול להשפיע על האחריות.",
  },
  {
    id: "smart-home",
    code: "HOM-04",
    name: "בית חכם: שקעים, נורות וחיישנים",
    need: "רוצים להדליק, לכבות ולקבל התראות מהטלפון, בלי חשמלאי ובלי מערכת יקרה.",
    group: "בית חכם",
    synonyms: ["בית חכם", "שקע חכם", "נורה חכמה", "חיישן", "tuya", "smart life", "מתג חכם", "חיישן דלת", "חיישן תנועה", "zigbee"],
    detect: ["tuya", "smart life", "zigbee", "smart plug", "smart bulb", "שקע חכם", "נורה חכמה", "בית חכם", "חיישן דלת", "חיישן תנועה"],
    exclude: ["camera", "מצלמה"],
    traits: ["wifi", "app"],
    manifest: [
      { id: "device", label: "המכשיר החכם", status: "in_box", why: "שקע, נורה, חיישן או מתג." },
      { id: "hub", label: "רכזת Zigbee / Bluetooth", status: "required", why: "רק אם המכשיר הוא Zigbee או Bluetooth Mesh. מכשירי WiFi לא צריכים רכזת.", search: "Tuya Zigbee gateway hub", terms: ["hub", "zigbee"] },
      { id: "battery", label: "סוללת כפתור לחיישן (CR2032 וכו')", status: "recommended", why: "לעיתים כלולה כסוללה לבדיקה בלבד." },
    ],
    rules: [
      { text: "מכשירי WiFi מתחברים ישר לראוטר. מכשירי Zigbee דורשים רכזת. ודאו שכל המכשירים עובדים עם אותה אפליקציה.", general: true },
      { text: "מתג קיר חכם מחליף מתג קיים, ולעיתים דורש חוט אפס (Neutral) בקופסה. התקנה כזו מבצעים אצל חשמלאי.", general: true },
      { text: "בדקו מראש את העומס המקסימלי של שקע חכם (באמפר), לפני שמחברים אליו מזגן, תנור או דוד.", general: true },
    ],
    search: [
      { he: "שקע חכם", en: "Tuya smart plug WiFi" },
      { he: "חיישן דלת Zigbee", en: "Tuya Zigbee door sensor" },
      { he: "רכזת Zigbee", en: "Tuya Zigbee gateway hub" },
      { he: "נורה חכמה", en: "Tuya WiFi smart bulb E27" },
    ],
    pageChecks: [
      "ודאו בכותרת: WiFi או Zigbee. התמונות זהות.",
      "שקע חכם: בחרו סוג תקע. תקע ישראלי נדיר, ותקע EU לא תמיד מתאים לכל שקע.",
      "נורה: בדקו את סוג ההברגה (E27 / E14 / GU10).",
    ],
    questions: [
      {
        id: "protocol",
        text: "יש לכם כבר רכזת בית חכם?",
        terms: ["zigbee", "hub", "tuya"],
        options: [
          { id: "none", label: "אין, ואני מתחיל", effect: { hide: ["hub"], note: "למתחילים: מכשירי WiFi הם הפשוטים ביותר. אם תרצו בהמשך הרבה חיישנים, תעברו ל־Zigbee עם רכזת." } },
          { id: "zigbee", label: "רוצה הרבה חיישנים (Zigbee)", effect: { require: ["hub"] } },
          { id: "have-hub", label: "יש לי רכזת", effect: { have: ["hub"] } },
        ],
      },
    ],
    israel: [
      { text: "שקע חכם שבמקור מיועד לשוק האירופי עשוי לא להתאים לשקע הישראלי. עדיפים שקעים עם תקע ישראלי או מתאם תקני.", general: true },
    ],
    buyLocal:
      "מתגי קיר, תריסים חשמליים וכל מה שמתחבר לחשמל בתוך הקיר: עדיף לקנות מספק שמכיר את הלוח הישראלי ולהתקין אצל חשמלאי. בשקעים, נורות וחיישנים על סוללה הסיכון נמוך יותר.",
  },
  {
    id: "charger",
    code: "PWR-05",
    name: "מטען מהיר וכבלים לטלפון",
    need: "רוצים לטעון מהר ובבטחה, בלי לקנות מטען שלא מתאים לטלפון.",
    group: "טלפון וטעינה",
    synonyms: ["מטען", "מטען מהיר", "כבל טעינה", "כבל לטלפון", "מטען לאייפון", "מטען לסמסונג", "gan", "מטען קיר", "pd"],
    detect: ["charger", "מטען", "gan charger", "usb c cable", "כבל טעינה", "fast charging"],
    exclude: ["organizer", "מארגן", "power bank", "סוללה ניידת", "car charger", "מטען לרכב", "wireless charger stand"],
    traits: ["mains", "compat"],
    manifest: [
      { id: "head", label: "ראש מטען", status: "in_box", why: "בחרו הספק שמתאים לטלפון (למשל 20W–45W). הספק גבוה יותר לא מזיק, אבל גם לא תמיד עוזר.", terms: ["pd", "gan"] },
      { id: "cable", label: "כבל USB-C / Lightning שתומך בהספק", status: "recommended", why: "לפעמים כלול ולפעמים לא. כבל חלש מגביל את המהירות.", search: "USB C cable 60W PD", terms: ["usb-c"] },
    ],
    rules: [
      { text: "לטעינה מהירה, המטען, הכבל והטלפון צריכים לתמוך באותו תקן (למשל PD).", general: true },
      { text: "\"65W\" על מטען עם כמה יציאות הוא בדרך כלל הסכום הכולל, לא ההספק בכל יציאה.", general: true },
    ],
    search: [
      { he: "מטען מהיר USB-C", en: "GaN charger 30W PD USB C" },
      { he: "כבל USB-C חזק", en: "USB C to USB C cable 100W" },
    ],
    pageChecks: [
      "בחרו תקע (Plug): EU או UK. בדרך כלל אין גרסה ישראלית.",
      "בדקו את ההספק בכל יציאה בנפרד, לא רק את הסכום.",
      "חפשו את סימון התקן PD או PPS (בטלפוני סמסונג).",
    ],
    questions: [
      {
        id: "phone",
        text: "איזה טלפון יש לכם?",
        terms: ["pd"],
        options: [
          { id: "iphone", label: "אייפון", effect: { note: "באייפון עם USB-C מספיק מטען PD של 20W–30W. לדגמים ישנים יותר צריך כבל USB-C ל־Lightning." } },
          { id: "samsung", label: "סמסונג", effect: { note: "לטעינה מהירה במיוחד בסמסונג חפשו תמיכה ב־PPS." } },
          { id: "other", label: "אחר" },
        ],
      },
    ],
    israel: [],
    buyLocal:
      "מטען שמחובר לשקע כל לילה, בפרט ליד מיטה או ילדים, הוא מוצר שבו תקן ואחריות חשובים. מטענים זולים מאוד ממוכרים לא מוכרים הם סיכון בטיחותי שלא רואים בתמונה. כאן עדיף מותג מוכר, גם אם הוא יקר יותר. אפשר להזמין אותו גם מחנות רשמית של המותג באליאקספרס.",
  },
  {
    id: "powerbank",
    code: "PWR-06",
    name: "סוללה ניידת (Power bank)",
    need: "רוצים שהטלפון יחזיק יום שלם בחוץ, בטיול או בטיסה.",
    group: "טלפון וטעינה",
    synonyms: ["סוללה ניידת", "מטען נייד", "פאוור בנק", "power bank", "powerbank", "סוללה לטלפון"],
    detect: ["power bank", "powerbank", "סוללה ניידת", "מטען נייד"],
    traits: ["lithium", "usb-power"],
    manifest: [
      { id: "bank", label: "הסוללה", status: "in_box", why: "בדרך כלל עם כבל קצר.", terms: ["mah"] },
    ],
    rules: [
      { text: "הקיבולת הכתובה (mAh) נמדדת במתח של התא, ולכן בפועל הטלפון מקבל פחות. המחשבון מראה הערכה.", general: true },
      { text: "קיבולת חריגה במיוחד במחיר נמוך מאוד היא סימן אזהרה נפוץ.", general: true },
    ],
    search: [
      { he: "סוללה ניידת 10000", en: "power bank 10000mAh PD 20W" },
      { he: "סוללה ניידת 20000", en: "power bank 20000mAh USB C PD" },
    ],
    pageChecks: [
      "חפשו את הקיבולת ב־Wh על גבי הסוללה עצמה (בתמונות).",
      "קראו ביקורות שבדקו את הקיבולת בפועל.",
    ],
    questions: [],
    israel: [
      { text: "לטיסה: חברות תעופה מגבילות סוללות ניידות לפי Wh ובדרך כלל דורשות אותן בתיק היד. בדקו את כללי חברת התעופה שלכם.", needsVerification: true },
    ],
    buyLocal: "",
  },
  {
    id: "earbuds",
    code: "AUD-07",
    name: "אוזניות אלחוטיות",
    need: "רוצים אוזניות Bluetooth טובות לנסיעות, לאימונים או לשיחות.",
    group: "אודיו ושעונים",
    synonyms: ["אוזניות", "אוזניות אלחוטיות", "אוזניות בלוטוס", "earbuds", "airpods", "אוזניות ספורט", "אוזניות עם סינון רעשים"],
    detect: ["earbuds", "earphone", "headphone", "אוזניות", "tws"],
    exclude: ["case", "כיסוי", "stand", "מעמד"],
    traits: ["lithium", "usb-power"],
    manifest: [
      { id: "buds", label: "האוזניות + קופסת טעינה", status: "in_box", why: "בדרך כלל עם כבל קצר וזוג כריות נוסף.", terms: ["anc"] },
    ],
    rules: [
      { text: "\"ANC\" בכותרת לא מבטיח סינון אפקטיבי. בדקו ביקורות שמתייחסות לכך.", general: true },
      { text: "אוזניות של מותג מוכר במחיר נמוך מאוד הן לרוב חיקוי.", general: true },
    ],
    search: [
      { he: "אוזניות עם סינון רעשים", en: "ANC TWS earbuds Bluetooth 5.3" },
      { he: "אוזניות ספורט", en: "sport earbuds ear hook Bluetooth" },
    ],
    pageChecks: [
      "בדקו גרסת Bluetooth וקודקים אם חשוב לכם (AAC לאייפון).",
      "בדקו אם יש אפליקציה ומה היא דורשת.",
    ],
    questions: [],
    israel: [],
    buyLocal: "אם אתם מחפשים מותג מסוים, כמו Apple, Sony או Samsung, קנייה מיבואן רשמי או מחנות המותג הרשמית מגינה מפני זיופים, שנפוצים מאוד בקטגוריה הזו.",
  },
  {
    id: "smartwatch",
    code: "AUD-08",
    name: "שעון חכם / צמיד כושר",
    need: "רוצים צעדים, דופק, התראות ושינה על היד, בלי לשלם על שעון יוקרה.",
    group: "אודיו ושעונים",
    synonyms: ["שעון חכם", "צמיד כושר", "smartwatch", "smart watch", "שעון ספורט", "צמיד חכם"],
    detect: ["smart watch", "smartwatch", "שעון חכם", "fitness band", "צמיד חכם", "smart band"],
    traits: ["lithium", "app"],
    manifest: [
      { id: "watch", label: "השעון + מטען ייעודי (מגנטי)", status: "in_box", why: "המטען בדרך כלל ייעודי לדגם. שמרו עליו." },
      { id: "strap", label: "רצועה במידה שלכם", status: "optional", why: "בדקו את רוחב הרצועה (mm) אם תרצו להחליף." },
    ],
    rules: [
      { text: "מדידות בריאות בשעון זול (לחץ דם, חמצן) אינן מכשיר רפואי. אל תסתמכו עליהן לאבחון.", general: true },
    ],
    search: [
      { he: "שעון חכם עם שיחות", en: "smart watch Bluetooth call AMOLED" },
      { he: "צמיד כושר", en: "fitness band heart rate sleep" },
    ],
    pageChecks: [
      "בדקו תמיכה בעברית בתצוגת ההתראות (Hebrew / RTL). לעיתים מוצגות אותיות הפוכות או ריבועים.",
      "בדקו תאימות לאייפון או לאנדרואיד.",
    ],
    questions: [],
    israel: [
      { text: "הצגת התראות בעברית אינה מובנת מאליה בשעונים זולים. חפשו ביקורות שמראות התראה בעברית.", general: true },
    ],
    buyLocal: "",
  },
  {
    id: "car-gadgets",
    code: "CAR-09",
    name: "גאדג׳טים לרכב: מחזיק, מטען, CarPlay",
    need: "רוצים ניווט, טעינה ומוזיקה נוחים ברכב.",
    group: "רכב",
    synonyms: ["מחזיק לטלפון", "מחזיק טלפון לרכב", "carplay", "אנדרואיד אוטו", "מטען לרכב", "מסך לרכב", "משדר fm"],
    detect: ["car holder", "phone holder", "carplay", "android auto", "car charger", "מחזיק לטלפון", "מטען לרכב"],
    traits: ["car12v", "compat"],
    manifest: [
      { id: "item", label: "המוצר + תושבת", status: "in_box", why: "בדקו את סוג התושבת: פתח מיזוג, שמשה או לוח מחוונים." },
    ],
    rules: [
      { text: "מתאם CarPlay אלחוטי עובד רק ברכב שכבר תומך ב־CarPlay חוטי.", general: true },
      { text: "מחזיק מגנטי (MagSafe) דורש טלפון או כיסוי מגנטי.", general: true },
    ],
    search: [
      { he: "מחזיק טלפון מגנטי לרכב", en: "magnetic car phone holder MagSafe" },
      { he: "מתאם CarPlay אלחוטי", en: "wireless CarPlay adapter" },
    ],
    pageChecks: ["בדקו את שיטת ההרכבה ברכב שלכם (תמונה של פתח המיזוג)."],
    questions: [],
    israel: [
      { text: "השימוש בטלפון בזמן נהיגה מוגבל בחוק. מחזיק מאפשר ניווט בלי להחזיק את הטלפון ביד. את הכללים המדויקים בדקו מול משרד התחבורה.", needsVerification: true },
    ],
    buyLocal: "",
  },
  {
    id: "led-lighting",
    code: "HOM-10",
    name: "תאורת לד: פסים, מנורות וסולארי לגינה",
    need: "רוצים אווירה, תאורה מתחת לארונות או תאורה לגינה בלי חפירות.",
    group: "בית חכם",
    synonyms: ["פס לד", "תאורת לד", "לד", "תאורה לגינה", "מנורה סולארית", "led strip", "תאורה מתחת לארון"],
    detect: ["led strip", "פס לד", "solar light", "garden light", "תאורת לד", "מנורה סולארית", "מנורת לד"],
    traits: ["mains"],
    manifest: [
      { id: "strip", label: "פס הלד / המנורה", status: "in_box", why: "בדקו את האורך הכולל ואם אפשר לחתוך." },
      { id: "psu", label: "ספק כוח (12V / 24V / USB)", status: "required", why: "פסי לד נמכרים לעיתים בלי ספק. המתח והספק חייבים להתאים לפס ולאורך שלו.", search: "LED strip power supply 12V 5A" },
      { id: "clips", label: "קליפסים / פרופיל אלומיניום", status: "optional", why: "הדבק המקורי לא תמיד מחזיק לאורך זמן." },
    ],
    rules: [
      { text: "ספק הכוח צריך להיות במתח של הפס (12V או 24V) ובהספק גבוה מהצריכה הכוללת.", general: true },
      { text: "לחוץ צריך דירוג IP65 ומעלה.", general: true },
    ],
    search: [
      { he: "פס לד עם ספק", en: "LED strip 12V with power supply 5m" },
      { he: "מנורה סולארית לגינה", en: "solar garden light outdoor IP65" },
    ],
    pageChecks: ["בדקו מה כלול: פס בלבד, או גם ספק ושלט."],
    questions: [],
    israel: [],
    buyLocal: "",
  },
  {
    id: "grooming",
    code: "BTY-11",
    name: "מכשירי טיפוח חשמליים",
    need: "מכונת תספורת, גוזם, מברשת שיניים חשמלית או מסלסל.",
    group: "טיפוח",
    synonyms: ["מכונת תספורת", "מכונת גילוח", "גוזם", "מברשת שיניים חשמלית", "מחליק שיער", "מסלסל", "מייבש שיער", "trimmer"],
    detect: ["trimmer", "clipper", "shaver", "מכונת תספורת", "מכונת גילוח", "hair dryer", "מייבש שיער", "מחליק", "toothbrush"],
    traits: ["usb-power", "lithium", "mains"],
    manifest: [
      { id: "device", label: "המכשיר", status: "in_box", why: "" },
      { id: "heads", label: "ראשים או מסרקים להחלפה", status: "optional", why: "בדקו שאפשר להשיג ראשים חלופיים לדגם." },
    ],
    rules: [
      { text: "מכשירים שמתחממים (מחליק, מייבש) צורכים הספק גבוה. בדקו מתח 220–240V.", general: true },
    ],
    search: [
      { he: "מכונת תספורת נטענת", en: "cordless hair clipper USB C" },
      { he: "מברשת שיניים חשמלית", en: "sonic electric toothbrush rechargeable" },
    ],
    pageChecks: ["בדקו את סוג הטעינה: USB, או בסיס עם תקע."],
    questions: [],
    israel: [],
    buyLocal:
      "מוצרים שמתחממים מאוד ונוגעים בשיער ובעור, כמו מחליק או מייבש עוצמתי, הם מקרה שבו כדאי לשקול מותג מוכר עם אחריות מקומית.",
  },
  {
    id: "clothing",
    code: "FSH-12",
    name: "בגדים, נעליים ותיקים",
    need: "רוצים פריט ספציפי במחיר טוב, בלי הפתעות במידה.",
    group: "אופנה",
    synonyms: ["בגדים", "נעליים", "שמלה", "חולצה", "מכנסיים", "תיק", "מעיל", "סניקרס", "אופנה"],
    detect: ["dress", "t-shirt", "shoes", "sneakers", "jacket", "handbag", "שמלה", "חולצה", "נעלי", "תיק צד", "תיק גב", "מעיל", "מכנסי"],
    exclude: ["organizer", "מארגן", "makeup bag"],
    traits: ["sizing"],
    manifest: [{ id: "item", label: "הפריט", status: "in_box", why: "" }],
    rules: [{ text: "צבע בתמונה יכול להיות שונה מהמציאות. חפשו ביקורות עם תמונות של קונים.", general: true }],
    search: [{ he: "חפשו לפי חומר וסגנון", en: "cotton oversized t-shirt men", note: "החליפו במילים של הפריט שלכם" }],
    pageChecks: ["מדדו בסנטימטרים והשוו לטבלה.", "בדקו את החומר (Material) ולא רק את התמונה."],
    questions: [],
    israel: [],
    buyLocal: "",
  },
  {
    id: "kids-toys",
    code: "KID-13",
    name: "צעצועים ומשחקים לילדים",
    need: "רוצים צעצוע או משחק לגיל מסוים, בטוח ומתאים.",
    group: "ילדים ופנאי",
    synonyms: ["צעצוע", "צעצועים", "משחק לילדים", "לגו", "פאזל", "בובה", "מכונית על שלט", "צעצוע לתינוק"],
    detect: ["toy", "צעצוע", "puzzle", "פאזל", "building blocks", "rc car", "משחק לילדים"],
    traits: ["kids"],
    manifest: [{ id: "toy", label: "הצעצוע", status: "in_box", why: "" }],
    rules: [{ text: "צעצוע על שלט כולל לרוב שתי סוללות נפרדות: אחת לצעצוע ואחת לשלט.", general: true }],
    search: [{ he: "פאזל עץ לפעוטות", en: "wooden puzzle toddler Montessori" }, { he: "מכונית על שלט", en: "RC car rechargeable kids" }],
    pageChecks: [],
    questions: [],
    israel: [],
    buyLocal: "",
  },
  {
    id: "safety-gear",
    code: "SAF-14",
    name: "קסדות, כיסאות בטיחות וציוד מגן",
    need: "קסדה לאופניים או לקורקינט, כיסא בטיחות, ציוד מגן לילדים.",
    group: "ילדים ופנאי",
    synonyms: ["קסדה", "קסדה לקורקינט", "קסדה לאופניים", "כיסא בטיחות", "בוסטר", "מגני ברכיים", "ציוד מגן"],
    detect: ["helmet", "קסדה", "car seat", "כיסא בטיחות", "booster"],
    traits: ["safety"],
    manifest: [{ id: "item", label: "המוצר", status: "in_box", why: "" }],
    rules: [{ text: "קסדה שספגה מכה צריך להחליף, גם אם לא נראה עליה נזק.", general: true }],
    search: [{ he: "מגני ברכיים לילדים", en: "kids knee pads elbow pads set", note: "ציוד מגן משלים. לקסדה ולכיסא בטיחות ראו את ההמלצה" }],
    pageChecks: [],
    questions: [],
    israel: [],
    buyLocal:
      "זו טיסה שאנחנו ממליצים לבטל. בקסדה ובכיסא בטיחות לרכב התפקיד הוא להגן על חיים. אי אפשר לבדוק מתמונה אם התקן אמיתי, וההבדל במחיר קטן ביחס לסיכון. קנו בחנות בישראל שמציגה את התקן הנדרש.",
  },
];

export const PRODUCT_TYPES: ProductType[] = [...BASE_TYPES, ...EXTRA_TYPES, ...MORE_TYPES];
