// The Hebrew Campaign Banner listing in AliExpress Portals reports these dates
// in Pacific Time without release or closing hours. Compare calendar days only.
const cyberMonday = {
  title: "סייבר מאנדיי",
  merchant: "ב־AliExpress",
  firstDay: "2026-11-30",
  lastDay: "2026-12-03",
  period: "30.11–3.12",
};

const pacificDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
});

export function currentCampaignAnnouncement(now = new Date()) {
  const today = pacificDate.format(now);
  return today >= cyberMonday.firstDay && today <= cyberMonday.lastDay ? cyberMonday : null;
}
