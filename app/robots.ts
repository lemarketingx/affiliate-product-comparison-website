import type { MetadataRoute } from "next";
import { siteOrigin } from "../lib/site-url";
import { demoMode } from "../lib/demo-mode";

export default function robots(): MetadataRoute.Robots {
  // Public storefront may be indexed; user accounts, API and tracked
  // affiliate redirects should never appear in search results.
  if (demoMode()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/api/", "/sign-in", "/setup", "/reset-password", "/go/", "/r/"],
    },
    sitemap: siteOrigin() + "/sitemap.xml",
  };
}
