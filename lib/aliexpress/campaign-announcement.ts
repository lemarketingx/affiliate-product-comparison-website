// The Hebrew Campaign Banner listing in AliExpress Portals reports these dates
// in Pacific Time without release or closing hours. Compare calendar days only.
export const campaignZoneLabels = {
  "America/Los_Angeles": "שעון החוף המערבי בארה״ב",
  "Asia/Jerusalem": "שעון ישראל",
  UTC: "UTC",
} as const;
export type CampaignZone = keyof typeof campaignZoneLabels;
export type CampaignAnnouncement = { title: string; firstDay: string; lastDay: string; timeZone: CampaignZone };

const cyberMonday = {
  title: "סייבר מאנדיי",
  firstDay: "2026-11-30",
  lastDay: "2026-12-03",
  timeZone: "America/Los_Angeles",
} satisfies CampaignAnnouncement;

export function isCampaignCurrent(campaign: CampaignAnnouncement, now: Date): boolean {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: campaign.timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  return today >= campaign.firstDay && today <= campaign.lastDay;
}

export function campaignPeriod(campaign: CampaignAnnouncement): string {
  const label = (date: string) => `${Number(date.slice(8, 10))}.${Number(date.slice(5, 7))}`;
  return campaign.firstDay === campaign.lastDay ? label(campaign.firstDay) : `${label(campaign.firstDay)}–${label(campaign.lastDay)}`;
}

export function currentCampaignAnnouncement(now = new Date()): CampaignAnnouncement | null {
  return isCampaignCurrent(cyberMonday, now) ? cyberMonday : null;
}
