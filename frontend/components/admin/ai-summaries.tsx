"use client";

import { useRouter } from "next/navigation";
import type { SummariesOverview } from "@/lib/ai";
import { plural } from "./bits";
import { K } from "./kit";
import { api, useToast } from "./shell";

// The Overview's AI summaries: a switch, and what stops summaries from being written when something does
export default function AiSummaries({ data }: { data: NonNullable<SummariesOverview> }) {
  const router = useRouter();
  const toast = useToast();
  const toggle = async (field: { checked: boolean }) => {
    const enabled = field.checked;
    try {
      await api("/ai", { enabled });
      toast(enabled ? "AI summaries turned on." : "AI summaries turned off.");
      router.refresh();
    } catch (e) {
      field.checked = !enabled;
      toast((e as Error).message, "danger");
    }
  };
  return (
    <div>
      <div>
        <h3>AI summaries</h3>
        <p className="muted">
          Products with 3 or more reviews get a short summary of what shoppers say, in each of your store&apos;s languages, above their reviews. Uses your store&apos;s AI
          credits.
        </p>
      </div>
      <div className="stack">
        <K as="swell-switch" label="Summarize reviews with AI" checked={data.enabled} on={{ change: (e) => toggle(e.currentTarget) }} />
        {data.enabled && (
          <p className={data.allowed && data.canSpend ? "muted" : undefined}>
            {!data.allowed
              ? "Allow AI for Honest Reviews in its app settings, so it can write summaries."
              : !data.canSpend
                ? "Summaries are paused until your store has AI credits."
                : `${data.summarized ? `${plural(data.summarized, "product")} summarized. ` : ""}New summaries are written within about ten minutes, and again as more reviews come in.`}
          </p>
        )}
      </div>
    </div>
  );
}
