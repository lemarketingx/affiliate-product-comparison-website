import "server-only";
import { unstable_cache } from "next/cache";
import { rpc, storeConfigured } from "../catalog-store/server";
import { campaignZoneLabels, isCampaignCurrent, type CampaignAnnouncement, type CampaignZone } from "./campaign-announcement";

async function readCampaign(): Promise<CampaignAnnouncement | null> {
  const value = await rpc("dp_active_campaign", {});
  if (!value || typeof value !== "object") return null;
  const { title, first_day: firstDay, last_day: lastDay, time_zone: timeZone } = value as Record<string, unknown>;
  if (typeof title !== "string" || typeof firstDay !== "string" || typeof lastDay !== "string" || typeof timeZone !== "string"
    || !Object.hasOwn(campaignZoneLabels, timeZone)) return null;
  return { title, firstDay, lastDay, timeZone: timeZone as CampaignZone };
}

const cachedRead = unstable_cache(readCampaign.bind(null), ["dealpilot-current-campaign-v1", process.env.DEALPILOT_CACHE_NAMESPACE ?? "default"], { revalidate: 120 });

export async function getStoredCampaignAnnouncement(): Promise<CampaignAnnouncement | null> {
  if (!storeConfigured()) return null;
  try {
    const campaign = await cachedRead();
    return campaign && isCampaignCurrent(campaign, new Date()) ? campaign : null;
  } catch {
    return null;
  }
}
