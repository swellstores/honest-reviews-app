"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AdminQuestions } from "@/lib/questions";
import { formatDate, plural, Thumb } from "./bits";
import { K } from "./kit";
import { api, useToast } from "./shell";

const STATUSES = [
  { value: "submitted", label: "Waiting" },
  { value: "answered", label: "Answered" },
  { value: "hidden", label: "Hidden" },
] as const;

const EMPTY: Record<string, [string, string]> = {
  submitted: ["No questions are waiting", "Questions shoppers ask in the Product questions block appear here. They show on your store once you answer them."],
  answered: ["No answered questions yet", "Questions you answer show here and on their product page."],
  hidden: ["No hidden questions", "Questions you hide stay here and never show on your store."],
};

type Row = AdminQuestions["questions"][number];

// Questions shoppers asked about products. Answering one shows it with the answer on the product page and emails the
// shopper the answer; hiding keeps it off the store.
export default function Questions({ list, counts, status }: { list: AdminQuestions; counts: Record<string, number>; status: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, startTransition] = useTransition();
  const [pending, setPending] = useState<string | null>(null);
  const go = (next: Record<string, string>) => startTransition(() => router.replace(`/questions?${new URLSearchParams({ status, ...next })}`, { scroll: false }));

  const act = async (id: string, body: Record<string, unknown>, done: string) => {
    if (pending) return;
    setPending(`${id}:${body.action}`);
    try {
      await api("/questions", { id, ...body });
      toast(done);
      startTransition(() => router.refresh());
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setPending(null);
    }
  };

  const first = (list.page - 1) * 25 + 1;
  return (
    <div className="card">
      <div className="toolbar">
        <K as="swell-radio" appearance="segmented" aria-label="Status" value={status} on={{ change: (e) => go({ status: e.currentTarget.value }) }}>
          {STATUSES.map((s) => (
            <K as="swell-radio-option" key={s.value} value={s.value} data-on={s.value === status}>
              {s.label} <span className="muted">{counts[s.value] ?? 0}</span>
            </K>
          ))}
        </K>
      </div>
      {!list.questions.length ? (
        <div className="empty">
          <h3>{EMPTY[status]?.[0]}</h3>
          <p className="muted" style={{ maxWidth: 480 }}>
            {EMPTY[status]?.[1]}
          </p>
        </div>
      ) : (
        <ul className={`qa-list${busy ? " busy" : ""}`}>
          {list.questions.map((q) => (
            <QuestionRow key={q.id} q={q} pending={pending} act={act} />
          ))}
        </ul>
      )}
      <div className="tbl-foot">
        <span>{list.count ? `${first}–${first + list.questions.length - 1} of ${plural(list.count, "question")}` : "0 questions"}</span>
        {list.pages > 1 && (
          <span className="row">
            <K as="swell-button" size="small" variant="secondary" disabled={list.page <= 1} onClick={() => go({ page: String(list.page - 1) })}>
              Previous
            </K>
            <K as="swell-button" size="small" variant="secondary" disabled={list.page >= list.pages} onClick={() => go({ page: String(list.page + 1) })}>
              Next
            </K>
          </span>
        )}
      </div>
    </div>
  );
}

function QuestionRow({ q, pending, act }: { q: Row; pending: string | null; act: (id: string, body: Record<string, unknown>, done: string) => void }) {
  const [answer, setAnswer] = useState(q.answer);
  const [editing, setEditing] = useState(q.status === "submitted");
  const [deleting, setDeleting] = useState(false);
  const busy = (action: string) => pending === `${q.id}:${action}`;
  return (
    <li className="qa-item">
      <div className="product-cell">
        <Thumb src={q.product?.image} />
        <span className="strong">{q.product?.name ?? <span className="muted">Deleted product</span>}</span>
      </div>
      <p className="pre">{q.body}</p>
      <p className="muted small">
        {q.name || "A shopper"}
        {q.email ? ` · ${q.email}` : ""} · Asked {formatDate(q.date)}
        {q.dateAnswered ? ` · Answered ${formatDate(q.dateAnswered)}` : ""}
      </p>
      {editing ? (
        <div className="stack" style={{ gap: 8 }}>
          <K
            as="swell-textarea"
            label="Your answer"
            hint={q.status === "answered" ? "Shown under the question on the product page." : "Answering shows the question with your answer on the product page, and emails the answer to the shopper."}
            rows={3}
            maxlength={5000}
            value={answer}
            on={{ input: (e) => setAnswer(e.currentTarget.value) }}
          />
          <div className="row">
            <K
              as="swell-button"
              size="small"
              loading={busy("answer")}
              disabled={!answer.trim() || answer.trim() === q.answer}
              onClick={() => act(q.id, { action: "answer", body: answer }, q.status === "answered" ? "Answer saved." : "Answered and published.")}
            >
              {q.status === "answered" ? "Save answer" : "Answer and publish"}
            </K>
            {q.status === "answered" && (
              <K as="swell-button" size="small" variant="secondary" onClick={() => (setAnswer(q.answer), setEditing(false))}>
                Cancel
              </K>
            )}
            <span className="grow" />
            {q.status === "submitted" && (
              <K as="swell-button" size="small" variant="secondary" loading={busy("hide")} onClick={() => act(q.id, { action: "hide" }, "Question hidden.")}>
                Hide
              </K>
            )}
          </div>
        </div>
      ) : (
        <>
          {q.answer && (
            <div className="qa-answer">
              <p className="muted small">Your answer</p>
              <p className="pre">{q.answer}</p>
            </div>
          )}
          <div className="row">
            {q.status === "answered" && (
              <K as="swell-button" size="small" variant="secondary" onClick={() => setEditing(true)}>
                Edit answer
              </K>
            )}
            {q.status === "answered" && (
              <K as="swell-button" size="small" variant="secondary" loading={busy("hide")} onClick={() => act(q.id, { action: "hide" }, "Question hidden.")}>
                Hide
              </K>
            )}
            {q.status === "hidden" && (
              <K as="swell-button" size="small" variant="secondary" loading={busy("restore")} onClick={() => act(q.id, { action: "restore" }, q.answer ? "Shown on your store again." : "Moved back to Waiting.")}>
                {q.answer ? "Show again" : "Move to Waiting"}
              </K>
            )}
            {q.status === "hidden" &&
              (deleting ? (
                <>
                  <K as="swell-button" size="small" variant="destructive" loading={busy("delete")} onClick={() => act(q.id, { action: "delete" }, "Question deleted.")}>
                    Delete for good
                  </K>
                  <K as="swell-button" size="small" variant="secondary" appearance="plain" onClick={() => setDeleting(false)}>
                    Keep it
                  </K>
                </>
              ) : (
                <K as="swell-button" size="small" variant="destructive" appearance="plain" onClick={() => setDeleting(true)}>
                  Delete
                </K>
              ))}
          </div>
        </>
      )}
    </li>
  );
}
