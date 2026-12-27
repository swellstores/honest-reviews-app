"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { plural } from "./bits";
import { K } from "./kit";
import { api, useToast } from "./shell";

// "Ask recent buyers": requests for orders fulfilled lately that never got one. For a store that just installed the app.
export default function AskBuyers({ enabled }: { enabled: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [days, setDays] = useState("30");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Set at once, so a second press in the same moment doesn't send twice
  const sending = useRef(false);
  const [, startTransition] = useTransition();

  const send = async () => {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      const res = await api<{ queued: number }>("/requests", { days: Number(days) });
      toast(res.queued ? `${plural(res.queued, "review request")} scheduled.` : "Every fulfilled order in that time already has a request.");
      startTransition(() => router.refresh());
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      sending.current = false;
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
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (e.currentTarget.checkValidity()) return send();
          setError("Choose from 1 to 90 days.");
          e.currentTarget.querySelector("input")!.focus();
        }}
      >
        <K
          as="swell-input"
          type="number"
          label="Orders fulfilled in the last (days)"
          min="1"
          max="90"
          required
          invalid={Boolean(error)}
          error={error}
          value={days}
          on={{
            input: (e) => {
              setError("");
              setDays(e.currentTarget.value);
            },
          }}
        />
        <K as="swell-button" type="submit" variant="secondary" loading={busy} disabled={!enabled}>
          Send requests
        </K>
      </form>
    </div>
  );
}
