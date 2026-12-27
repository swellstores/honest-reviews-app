"use client";

import { Fragment, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AdminQuestions } from "@/lib/questions";
import { plural, ProductCell } from "./bits";
import { K } from "./kit";
import Panel, { Discard, draftSaved, useDraft, useRowFocus } from "./panel";
import { api, useToast } from "./shell";
import When from "./when";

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
type Act = (q: Row, body: Record<string, unknown>, done: string) => Promise<void>;

const restored = (q: Row) => (q.answer ? "Shown on your store again." : "Moved back to Waiting.");
const restore = (q: Row) => (q.answer ? "Show again" : "Move to Waiting");

// Questions shoppers asked about products. Answering one shows it with the answer on the product page and emails the
// shopper the answer; hiding keeps it off the store.
export default function Questions({ list, counts, status }: { list: AdminQuestions; counts: Record<string, number>; status: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, startTransition] = useTransition();
  const [pending, setPending] = useState<string | null>(null);
  const [open, setOpen] = useState<{ id: string; answering?: boolean } | null>(null);
  const go = (next: Record<string, string>) => startTransition(() => router.replace(`/questions?${new URLSearchParams({ status, ...next })}`, { scroll: false }));
  const rows = list.questions;

  const { card, place } = useRowFocus(list);

  const act: Act = async (q, body, done) => {
    if (pending) return;
    setPending(`${q.id}:${body.action}`);
    place.current = rows.indexOf(q);
    try {
      await api("/questions", { id: q.id, ...body });
      draftSaved(q.id, body.body);
      toast(done);
      // Another question may be open by now
      setOpen((now) => (now?.id === q.id ? null : now));
      startTransition(() => router.refresh());
    } catch (e) {
      toast((e as Error).message, "danger");
    } finally {
      setPending(null);
    }
  };

  const first = (list.page - 1) * 25 + 1;
  const opened = open && rows.find((q) => q.id === open.id);
  return (
    <div className="card" ref={card} tabIndex={-1}>
      <div className="toolbar">
        <K as="swell-radio" appearance="segmented" aria-label="Status" value={status} on={{ change: (e) => go({ status: e.currentTarget.value }) }}>
          {STATUSES.map((s) => (
            <K as="swell-radio-option" key={s.value} value={s.value} data-on={s.value === status}>
              {s.label} <span className="muted">{(counts[s.value] ?? 0).toLocaleString("en-US")}</span>
            </K>
          ))}
        </K>
      </div>
      {!rows.length ? (
        <div className="empty">
          <h2>{EMPTY[status]?.[0]}</h2>
          <p>{EMPTY[status]?.[1]}</p>
        </div>
      ) : (
        <table className={`tbl${busy ? " busy" : ""}`} aria-busy={busy}>
          <thead>
            <tr>
              <th>Question</th>
              <th className="wide" style={{ width: "19%" }}>
                Product
              </th>
              <th className="wide" style={{ width: "19%" }}>
                Shopper
              </th>
              <th className="wide" style={{ width: 100 }}>
                {status === "answered" ? "Answered" : "Asked"}
              </th>
              <th className="actions" style={{ width: status === "submitted" ? 140 : status === "hidden" ? 150 : 80 }}>
                <span className="sr">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((q) => {
              const date = status === "answered" ? q.dateAnswered : q.date;
              return (
                <tr key={q.id}>
                  <td>
                    <div className="review-cell">
                      <button type="button" className="title two-lines" tabIndex={0} onClick={() => setOpen({ id: q.id })}>
                        {q.body}
                      </button>
                      {q.answer && <div className="clip secondary">{q.answer}</div>}
                      <div className="muted small narrow">
                        <When iso={date} ago /> · {q.name || "A shopper"} · {q.product?.name ?? "Deleted product"}
                      </div>
                    </div>
                  </td>
                  <td className="wide">
                    <ProductCell product={q.product} />
                  </td>
                  <td className="wide">
                    <div className="clip">{q.name || "A shopper"}</div>
                    {q.email && (
                      <div className="clip muted small" title={q.email}>
                        {q.email}
                      </div>
                    )}
                  </td>
                  <td className="wide muted">
                    <When iso={date} ago />
                  </td>
                  <td className="actions">
                    {q.status === "submitted" && (
                      <K as="swell-button" size="small" variant="secondary" onClick={() => setOpen({ id: q.id, answering: true })}>
                        Answer
                      </K>
                    )}
                    {q.status === "hidden" ? (
                      <K as="swell-button" size="small" variant="secondary" loading={pending === `${q.id}:restore`} onClick={() => act(q, { action: "restore" }, restored(q))}>
                        {restore(q)}
                      </K>
                    ) : (
                      <K as="swell-button" size="small" variant="secondary" appearance="plain" loading={pending === `${q.id}:hide`} onClick={() => act(q, { action: "hide" }, "Question hidden.")}>
                        Hide
                      </K>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="tbl-foot">
        <span>{list.count ? `${first}–${first + rows.length - 1} of ${plural(list.count, "question")}` : "0 questions"}</span>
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
      {opened && <QuestionPanel key={opened.id} q={opened} answering={open.answering} pending={pending} act={act} onClose={() => setOpen(null)} />}
    </div>
  );
}

// One question: answer it or change the answer, hide it, show it again, or delete a hidden one
function QuestionPanel({ q, answering, pending, act, onClose }: { q: Row; answering?: boolean; pending: string | null; act: Act; onClose: () => void }) {
  const draft = useDraft(q.id, q.answer);
  const [deleting, setDeleting] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (answering) field.current?.querySelector("textarea")?.focus();
  }, [answering]);
  const busy = (action: string) => pending === `${q.id}:${action}`;
  return (
    <Panel
      title="Question"
      onClose={onClose}
      foot={
        <div className="panel-actions">
          {deleting ? (
            <Fragment key="delete">
              <p className="ask">Delete this question for good?</p>
              <span className="grow" />
              <K as="swell-button" data-focus variant="secondary" onClick={() => setDeleting(false)}>
                Keep it
              </K>
              <K as="swell-button" variant="destructive" loading={busy("delete")} onClick={() => act(q, { action: "delete" }, "Question deleted.")}>
                Delete for good
              </K>
            </Fragment>
          ) : q.status === "hidden" ? (
            <>
              <K as="swell-button" data-focus variant="destructive" appearance="plain" onClick={() => setDeleting(true)}>
                Delete…
              </K>
              <span className="grow" />
              <K as="swell-button" loading={busy("restore")} onClick={() => act(q, { action: "restore" }, restored(q))}>
                {restore(q)}
              </K>
            </>
          ) : (
            <>
              <K as="swell-button" variant="secondary" loading={busy("hide")} onClick={() => act(q, { action: "hide" }, "Question hidden.")}>
                Hide
              </K>
              <span className="grow" />
              <Discard draft={draft} disabled={busy("answer")} />
              <K
                as="swell-button"
                loading={busy("answer")}
                disabled={!draft.text.trim() || !draft.changed}
                onClick={() => act(q, { action: "answer", body: draft.text }, q.status === "answered" ? "Answer saved." : "Answered and published.")}
              >
                {q.status === "answered" ? "Save answer" : "Answer and publish"}
              </K>
            </>
          )}
        </div>
      }
    >
      <p className="pre strong">{q.body}</p>
      <dl className="facts">
        <dt>Product</dt>
        <dd>{q.product?.name ?? "Deleted product"}</dd>
        <dt>Shopper</dt>
        <dd>{q.name || "A shopper"}</dd>
        {q.email && (
          <>
            <dt>Email</dt>
            <dd>{q.email}</dd>
          </>
        )}
        <dt>Asked</dt>
        <dd>
          <When iso={q.date} />
        </dd>
        {q.dateAnswered && (
          <>
            <dt>Answered</dt>
            <dd>
              <When iso={q.dateAnswered} />
            </dd>
          </>
        )}
      </dl>
      {q.status !== "hidden" ? (
        <div ref={field}>
          <K
            as="swell-textarea"
            label="Your answer"
            hint={q.status === "answered" ? "Shown under the question on the product page." : "Answering shows the question with your answer on the product page, and emails the answer to the shopper."}
            rows={6}
            maxlength={5000}
            value={draft.text}
            on={{ input: (e) => draft.type(e.currentTarget.value) }}
          />
        </div>
      ) : (
        q.answer && (
          <div>
            <h3>Your answer</h3>
            <p className="pre">{q.answer}</p>
          </div>
        )
      )}
    </Panel>
  );
}
