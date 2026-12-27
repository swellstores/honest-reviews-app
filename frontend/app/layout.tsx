import { Suspense } from "react";
import type { Metadata } from "next";
import { Shell } from "@/components/admin/shell";
import { dashboardScheme, pageAdmin } from "@/lib/page";
import { appPath } from "@/lib/swell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Honest Reviews",
  description: "Manage your store's product reviews",
};

// Swell UI and the dashboard's look come from the Swell platform, which serves them on every app's own address:
// dashboard.css holds the dashboard's colors as --swell-dashboard-* variables, dashboard.js the Swell UI settings that
// draw the kit's elements like the dashboard's own controls. public/dashboard-theme.js sets both to what the dashboard
// shows, before the page is drawn.
const UI = "/.swell/ui/v1";

// How many reviews wait for approval, next to the "All reviews" tab. It arrives after the page's frame.
async function PendingCount() {
  const admin = await pageAdmin();
  if (!admin) return null;
  const pending = await admin.backend
    .get<{ count: number }>(appPath(admin.context, "reviews"), { where: { status: "submitted", deleted: { $ne: true } }, limit: 1, fields: "id" })
    .then(
      (r) => r?.count ?? 0,
      () => 0,
    );
  return pending > 0 ? (
    <span className="count">
      {pending}
      <span className="sr"> waiting for approval</span>
    </span>
  ) : null;
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const scheme = await dashboardScheme();
  return (
    <html lang="en" data-theme={scheme} suppressHydrationWarning>
      <head>
        <link rel="stylesheet" href={`${UI}/dashboard.css`} />
        <link rel="modulepreload" href={`${UI}/index.js`} />
        <link rel="modulepreload" href={`${UI}/dashboard.js`} />
        <script src="/dashboard-theme.js" data-cfasync="false" />
      </head>
      <body>
        <Shell
          pending={
            <Suspense fallback={null}>
              <PendingCount />
            </Suspense>
          }
        >
          {children}
        </Shell>
      </body>
    </html>
  );
}
