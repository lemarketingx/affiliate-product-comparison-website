import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { allowedAdminId, authConfigured } from "./lib/dealpilot/auth-policy";
import { allowRequest } from "./lib/dealpilot/rate-limit";
import { fitRoute } from "./lib/fit/route";
import { previewMode } from "./lib/preview-mode";
const legacy = [
  "/join",
  "/setup",
  "/sign-in",
  "/reset-password",
  "/r",
  "/auth",
  "/api/website-import",
  "/api/setup",
  "/api/campaign",
  "/api/referral-visit",
  "/api/referrals",
  "/api/portal",
];
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  // Preview environments (demo / read-only catalog): no admin, no cron, no writes, never indexed.
  if (previewMode()) {
    const noindex = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow, noarchive" };
    if (path === "/admin" || path.startsWith("/admin/") || path.startsWith("/api/admin") || path.startsWith("/api/dealpilot") || path.startsWith("/api/cron"))
      return new NextResponse("Not available in preview", { status: 404, headers: noindex });
    if (request.method !== "GET" && request.method !== "HEAD")
      return NextResponse.json({ preview: true, recorded: false }, { status: 202, headers: noindex });
  }
  if (legacy.some((p) => path === p || path.startsWith(p + "/")))
    return new NextResponse("Not available in DealPilot", { status: 404 });
  // TACHLES FIT: the finder's GET form becomes a real redirect to the model page, and paths for
  // brands, models or accessory kinds we do not list are a real 404 (pages stream after loading.tsx).
  if (path === "/fit" || path.startsWith("/fit/")) {
    const r = fitRoute(path, request.nextUrl.searchParams);
    if (r.redirect) return NextResponse.redirect(new URL(r.redirect, request.url), 307);
    if (r.notFound) return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
  }
  if (
    ((path === "/admin" || path.startsWith("/admin/")) &&
      path !== "/admin/login") ||
    path.startsWith("/api/admin/") ||
    path.startsWith("/api/dealpilot/")
  ) {
    const token = authConfigured()
      ? await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET })
      : null;
    if (
      !allowedAdminId(
        token?.adminGithubId,
        process.env.DEALPILOT_ADMIN_GITHUB_IDS,
      )
    ) {
      if (path.startsWith("/api/"))
        return NextResponse.json(
          { code: "UNAUTHORIZED" },
          { status: 401, headers: { "Cache-Control": "no-store" } },
        );
      return NextResponse.redirect(new URL("/admin/login", request.url));
    }
  }
  // TACHLES FIT is public (2026-12-07): it shows only matches with a stated basis and indexes
  // only model pages with enough fitting products (see lib/fit/listing.ts SEO_MIN_PRODUCTS).
  if (path === "/admin/login" && !allowRequest("login-page", 120))
    return new NextResponse("Too many attempts", {
      status: 429,
      headers: { "Retry-After": "60" },
    });
  const response = NextResponse.next();
  if (previewMode()) response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  if (path === "/admin" || path.startsWith("/admin/") || path === "/api" || path.startsWith("/api/") || path === "/go" || path.startsWith("/go/")) {
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|fonts/).*)"],
};
