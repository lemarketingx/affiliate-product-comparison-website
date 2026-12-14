import type { MetadataRoute } from "next";
import { siteOrigin } from "../lib/site-url";
import { previewMode } from "../lib/preview-mode";

export default function robots(): MetadataRoute.Robots {
  // Public storefront may be indexed; user accounts, API and tracked
  // affiliate redirects should never appear in search results.
  if (previewMode()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/api/", "/sign-in", "/setup", "/reset-password", "/go/", "/r/"],
    },
    sitemap: siteOrigin() + "/sitemap.xml",
  };
}
