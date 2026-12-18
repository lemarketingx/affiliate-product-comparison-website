# 39 · פערי קטלוג PROJECT↔שווקים (נוצר ע"י scripts/catalog-gaps.mjs --md)

כלל = כלל התאמה מדויק קיים (AliExpress: LINE_MATCHERS; KSP: lib/tachles/ksp-lines.ts). `no_rule` = אין היום דרך מדויקת להציע הצעה לרכיב; לא מייבאים מוצרים אקראיים — מוסיפים כלל + מונח גילוי ממוקד רק לרכיבי חובה. הספירות בפרודקשן לא נמדדו בכלל-אחד-לאחד (כותרות AliExpress בעברית; ביטויי הגילוי באנגלית). נוסף חיבור PROJECT↔KSP ל-25 רכיבים (נבדק בשמות אמיתיים מהקטלוג).

| תבנית | רכיב | סטטוס | AliExpress | KSP | פער | ביטוי גילוי (EN) |
|---|---|---|---|---|---|---|
| smart-home | hub (רכזת Zigbee / Bluetooth) | required | — | — | no_rule | Tuya Zigbee gateway hub |
| led-lighting | psu (ספק כוח (12V / 24V / USB)) | required | — | — | no_rule | LED strip power supply 12V 5A |
| garden-irrigation | emitters (טפטפות או ממטרות) | required | — | — | no_rule |  |
| gaming-setup | cable (כבל וידאו מתאים) | required | — | — | no_rule |  |
| home-workstation | inputs (מקלדת ועכבר חיצוניים) | required | — | — | no_rule | wireless keyboard mouse |
| hand-tools | battery (סוללה ומטען תואמים) | required | — | — | no_rule |  |
| pets | feed (קערת אוכל או מאכיל) | required | — | — | no_rule |  |
| pets | water (מתקן מים) | required | — | — | no_rule |  |
| home-maintenance | consumables (מתכלים לפי המכשירים שבבית) | required | — | — | no_rule |  |
| home-maintenance | kit (ערכת כלי יד בסיסית) | required | — | — | no_rule |  |
| car-accessories | holder (מחזיק טלפון) | required | — | — | no_rule |  |
| car-accessories | charger (מטען לשקע המצת) | required | — | — | no_rule |  |
| robot-vacuum | robot (שואב רובוטי) | required | — | — | no_rule |  |
| robot-vacuum | filters (מסננים) | required | — | — | no_rule |  |
| security-recorder | screen (מסך + כבל HDMI להגדרה ראשונית) | optional | — | — | no_rule |  |
| wireless-camera | cloud (מנוי ענן) | optional | — | — | no_rule |  |
| dashcam | rear (מצלמה אחורית) | optional | — | — | no_rule |  |
| dashcam | hardwire (ערכת חיווט עם הגנת מצבר) | optional | — | — | no_rule | dash cam hardwire kit USB C |
| dashcam | cpl (פילטר CPL) | optional | — | — | no_rule |  |
| smart-home | battery (סוללת כפתור לחיישן (CR2032 וכו')) | recommended | — | — | no_rule |  |
| smartwatch | strap (רצועה במידה שלכם) | optional | — | — | no_rule |  |
| led-lighting | clips (קליפסים / פרופיל אלומיניום) | optional | — | — | no_rule |  |
| grooming | heads (ראשים או מסרקים להחלפה) | optional | — | — | no_rule |  |
| garden-irrigation | valve (ברז או שסתום סולנואיד) | recommended | — | — | no_rule | irrigation solenoid valve |
| garden-irrigation | pressure (מווסת לחץ) | optional | — | — | no_rule |  |
| home-workstation | monitor (מסך חיצוני) | recommended | — | — | no_rule | office monitor USB-C |
| printers | cable (כבל USB או חיבור רשת) | recommended | — | — | no_rule |  |
| printers | paper (נייר מתאים) | recommended | — | — | no_rule |  |
| moving-home | labels (מדבקות או טושים לסימון חדרים) | recommended | — | — | no_rule |  |
| moving-home | tools (ערכת כלים בסיסית לפירוק והרכבה) | recommended | — | — | no_rule |  |
| moving-home | new-home (פריטים בסיסיים לדירה החדשה) | optional | — | — | no_rule |  |
| hand-tools | safety (משקפי מגן וכפפות) | recommended | — | — | no_rule |  |
| pets | bed (מיטה או מקום שינה) | recommended | — | — | no_rule |  |
| pets | walk (רצועה ורתמה (לכלבים)) | recommended | — | — | no_rule |  |
| pets | groom (מברשת וטיפוח) | optional | — | — | no_rule |  |
| home-maintenance | clean (חומרי ניקוי מתאימים לחומר) | recommended | — | — | no_rule |  |
| home-maintenance | seal (חומר איטום וסיליקון) | optional | — | — | no_rule |  |
| car-accessories | mats (שטיחונים) | optional | — | — | no_rule |  |
| car-accessories | organizer (מארגן לתא המטען או למושב) | optional | — | — | no_rule |  |
| robot-vacuum | mops (מטליות מגב) | optional | — | — | no_rule |  |
| robot-vacuum | bags (שקיות אבק לתחנה) | optional | — | — | no_rule |  |
| security-recorder | hdd (דיסק קשיח 3.5" SATA) | required | כלל | כלל | rule_unmeasured | surveillance hard drive 3.5 SATA 2TB |
| security-recorder | poe-or-psu (מתג PoE או ספקי כוח למצלמות) | required | כלל | כלל | rule_unmeasured | PoE switch 8 port |
| security-recorder | cables (כבלי רשת CAT6 / קואקס, באורך מדוד) | required | כלל | כלל | rule_unmeasured | CAT6 outdoor cable 30m |
| wireless-camera | sd (כרטיס microSD) | required | כלל | כלל | rule_unmeasured | microSD 64GB high endurance |
| dashcam | sd (כרטיס microSD מסוג High Endurance) | required | כלל | כלל | rule_unmeasured | microSD high endurance 128GB |
| garden-irrigation | timer (טיימר או בקר השקיה) | required | — | כלל | rule_unmeasured | garden water timer irrigation controller |
| garden-irrigation | pipe (צינור ראשי וחיבורים) | required | — | כלל | rule_unmeasured | irrigation 16mm drip tubing connectors kit |
| gaming-setup | monitor (מסך) | required | — | כלל | rule_unmeasured | gaming monitor 27 inch |
| gaming-setup | keyboard (מקלדת) | required | — | כלל | rule_unmeasured | mechanical keyboard hebrew layout |
| gaming-setup | mouse (עכבר) | required | — | כלל | rule_unmeasured | gaming mouse |
| home-workstation | stand (מעמד למחשב נייד) | required | — | כלל | rule_unmeasured |  |
| printers | printer (מדפסת) | required | — | כלל | rule_unmeasured | printer |
| printers | supplies (דיו או טונר לדגם המדויק) | required | — | כלל | rule_unmeasured | ink cartridge toner |
| moving-home | boxes (ארגזי אריזה וסרט הדבקה) | required | — | כלל | rule_unmeasured |  |
| moving-home | protect (חומרי הגנה לשבירים) | required | — | כלל | rule_unmeasured |  |
| hand-tools | driver (מקדחה או מברגה נטענת) | required | — | כלל | rule_unmeasured |  |
| hand-tools | bits (סט ביטים ומקדחים) | required | — | כלל | rule_unmeasured |  |
| security-recorder | ups (אל־פסק (UPS) קטן) | optional | כלל | כלל | rule_unmeasured | mini UPS 12V |
| charger | cable (כבל USB-C / Lightning שתומך בהספק) | recommended | — | כלל | rule_unmeasured | USB C cable 60W PD |
| garden-irrigation | filter (מסנן מים) | recommended | — | כלל | rule_unmeasured |  |
| gaming-setup | headset (אוזניות עם מיקרופון) | recommended | — | כלל | rule_unmeasured |  |
| gaming-setup | chair (כיסא) | optional | — | כלל | rule_unmeasured |  |
| home-workstation | dock (תחנת עגינה או רכזת USB-C) | recommended | — | כלל | rule_unmeasured | USB-C docking station HDMI |
| home-workstation | webcam (מצלמת רשת) | optional | — | כלל | rule_unmeasured |  |
| hand-tools | level (פלס ומד) | recommended | — | כלל | rule_unmeasured |  |
| robot-vacuum | brushes (מברשות ראשית וצדדיות) | recommended | — | כלל | rule_unmeasured |  |
