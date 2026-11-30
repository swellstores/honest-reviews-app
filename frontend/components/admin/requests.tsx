"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { K } from "./kit";
import { api, useToast } from "./shell";

// "Ask recent buyers": requests for orders fulfilled lately that never got one. For a store that just installed the app.
export default function AskBuyers({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [days, setDays] = useState("30");
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  const send = async () => {
    setBusy(true);
    try {
      const res = await api<{ queued: number }>("/requests", { days: Number(days) });
      toast(res.queued ? `${res.queued} review ${res.queued === 1 ? "request" : "requests"} scheduled.` : "Every fulfilled order in that time already has a request.");
      startTransition(() => router.refresh());
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <h2>Ask recent buyers</h2>
          <p className="card-sub">New to Honest Reviews? Send requests now for orders fulfilled lately. Each order gets one request, ever.</p>
        </div>
      </div>
      <div className="card-body row" style={{ alignItems: "flex-end" }}>
        <div style={{ width: 220 }}>
          <K as="swell-input" type="number" label="Orders fulfilled in the last (days)" min="1" max="90" value={days} on={{ input: (e) => setDays(e.currentTarget.value) }} />
        </div>
        <K as="swell-button" loading={busy} disabled={busy || !enabled} onClick={send}>
          Send requests
        </K>
      </div>
    </div>
  );
}
