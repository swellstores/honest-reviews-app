import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages hold a store's data, so nothing may cache them; and Cloudflare must not rewrite them (it would defer every
  // script and replace the email addresses in the page, which breaks the page React expects). Not for the app's
  // scripts and styles, which browsers should keep, nor its /app-api routes, which set their own.
  async headers() {
    return [{ source: "/((?!_next/|app-api/|embed\\.js|dashboard-theme\\.js|favicon).*)", headers: [{ key: "Cache-Control", value: "private, no-store, no-transform" }] }];
  },
};

export default nextConfig;
