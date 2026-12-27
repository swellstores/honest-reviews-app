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
        <h2>Ask recent buyers</h2>
        <p className="card-sub">Send requests now for orders fulfilled lately, such as those from before you added Honest Reviews. Each order gets one request, ever.</p>
      </div>
      <form
        className="card-body row ask-buyers"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <K as="swell-input" type="number" label="Orders fulfilled in the last (days)" min="1" max="90" required value={days} on={{ input: (e) => setDays(e.currentTarget.value) }} />
        <K as="swell-button" type="submit" variant="secondary" loading={busy} disabled={!enabled}>
          Send requests
        </K>
        {!enabled && <span className="muted">Turn review requests on first.</span>}
      </form>
    </div>
  );
}
