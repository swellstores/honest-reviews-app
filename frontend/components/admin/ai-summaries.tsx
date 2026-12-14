"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SummariesOverview } from "@/lib/ai";
import { plural } from "./bits";
import { K } from "./kit";
import { api, useToast } from "./shell";

// The Overview's AI summaries card: a switch, and what stops summaries from being written when something does
export default function AiSummaries({ data }: { data: NonNullable<SummariesOverview> }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const toggle = async (enabled: boolean) => {
    setBusy(true);
    try {
      await api("/ai", { enabled });
      toast(enabled ? "AI summaries turned on." : "AI summaries turned off.");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card">
      <div className="card-head">
        <h2>AI summaries</h2>
      </div>
      <div className="card-body stack" style={{ gap: 10 }}>
        <K
          as="swell-switch"
          label="Summarize reviews with AI"
          hint="Products with 3 or more reviews get a short summary of what shoppers say, in each of your store's languages, above their reviews. Uses your store's AI credits."
          checked={data.enabled}
          disabled={busy}
          on={{ change: (e) => toggle(e.currentTarget.checked) }}
        />
        {data.enabled && !data.allowed && (
          <p className="small">Allow AI for Honest Reviews in its app settings, so it can write summaries.</p>
        )}
        {data.enabled && data.allowed && !data.canSpend && <p className="small">Summaries are paused until your store has AI credits.</p>}
        {data.enabled && data.allowed && data.canSpend && (
          <p className="muted small">
            {data.summarized ? `${plural(data.summarized, "product")} summarized. ` : ""}New summaries are written within about ten minutes, and again as more reviews come in.
          </p>
        )}
      </div>
    </div>
  );
}
