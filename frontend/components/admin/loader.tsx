"use client";

import dynamic from "next/dynamic";

// Swell UI runs in the browser only, so the admin pages load on the client. The server sends the empty shell.
const pages = {
  overview: dynamic(() => import("./overview"), { ssr: false }),
  inbox: dynamic(() => import("./inbox"), { ssr: false }),
  detail: dynamic(() => import("./detail"), { ssr: false }),
  transfer: dynamic(() => import("./transfer"), { ssr: false }),
  requests: dynamic(() => import("./requests"), { ssr: false }),
};

export default function ClientPage({ name, id }: { name: keyof typeof pages; id?: string }) {
  const Page = pages[name];
  return <Page id={id} />;
}
