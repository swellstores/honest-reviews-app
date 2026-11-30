import { Suspense } from "react";
import type { Metadata } from "next";
import { Shell } from "@/components/admin/shell";
import { kitConfig, THEME_CSS } from "@/lib/dashboard-theme";
import { dashboardScheme, pageAdmin } from "@/lib/page";
import { appPath } from "@/lib/swell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Honest Reviews",
  description: "Manage your store's product reviews",
};

// Swell UI comes from the Swell platform, which serves it on every app's own address. Configured here, before any
// element's code arrives, so the elements first appear in the dashboard's look.
const KIT = "/.swell/ui/v1/index.js";
const ELEMENTS = ["button", "input", "select", "select-option", "radio", "radio-option", "checkbox", "popover", "textarea", "switch", "chip"].map((name) => `swell-${name}`);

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
    <span className="count" title={`${pending} waiting for approval`}>
      {pending}
    </span>
  ) : null;
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const scheme = await dashboardScheme();
  // Configure first, then fetch the elements these pages use while the page's own code loads
  const configure = `import{configure,load}from"${KIT}";configure(${JSON.stringify(kitConfig(scheme)).replace(/</g, "\\u003c")});load(${JSON.stringify(ELEMENTS)}).catch(()=>{});`;
  return (
    <html lang="en" data-theme={scheme}>
      <head>
        <style dangerouslySetInnerHTML={{ __html: THEME_CSS }} />
        <link rel="modulepreload" href={KIT} />
        <script type="module" data-cfasync="false" dangerouslySetInnerHTML={{ __html: configure }} />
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
