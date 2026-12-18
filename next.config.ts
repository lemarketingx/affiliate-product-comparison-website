import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A separate output folder lets the demo build live next to the normal one (npm run build:demo).
  distDir: process.env.DEALPILOT_DIST_DIR || ".next",
  // Demo mode builds an in-process Postgres from the repo migrations at runtime.
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: { "/**": ["./supabase/migrations/**/*.sql"] },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
