import { cache } from "react";
import { headers } from "next/headers";
import { requireStoreUser, SwellBackendAPI, verifySwellContext } from "@swell/apps-sdk";
import type { Scheme } from "./dashboard-theme";

// Who is looking at a page: the store user the dashboard opened it for, with the app's Backend API client. Verified
// once per request (the layout and the page share it). null when the page wasn't opened from the dashboard, or by
// someone who isn't a store user: the page then says so and shows no store data.
export const pageAdmin = cache(async () => {
  const incoming = await headers();
  if (incoming.get("Swell-Context") === null) return null;
  try {
    const context = await verifySwellContext(incoming);
    if (context.surface === "storefront") return null;
    const user = requireStoreUser(context);
    return { context, user, backend: new SwellBackendAPI({ context }) };
  } catch (error) {
    console.error("Page opened without a valid store user", error);
    return null;
  }
});

// The dashboard's theme when it opened the page (it also tells the page when the theme changes: components/admin/shell)
export async function dashboardScheme(): Promise<Scheme> {
  return (await headers()).get("Swell-Dashboard-Scheme") === "dark" ? "dark" : "light";
}
