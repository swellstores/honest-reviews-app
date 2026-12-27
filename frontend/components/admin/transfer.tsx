"use client";

import { Fragment, useEffect, useState } from "react";
import { parseCsv } from "@/lib/csv";
import { missingColumns, readRows, type Field, type ImportRow } from "@/lib/import-format";
import { plural, Stars } from "./bits";
import { K } from "./kit";
import { api } from "./shell";

const FIELD_LABELS: Record<Field, string> = {
  ref: "Review id",
  product_id: "Product id",
  product_handle: "Product handle",
  sku: "SKU",
  rating: "Stars",
  title: "Title",
  body: "Review text",
  name: "Reviewer name",
  email: "Reviewer email",
  date: "Date",
  verified: "Verified buyer",
  status: "Published",
  reply: "Store reply",
  reply_date: "Reply date",
  reason: "Hidden reason",
  photos: "Photos",
};

interface Parsed {
  file: string;
  headers: string[];
  map: Partial<Record<Field, number>>;
  rows: ImportRow[];
  problems: { line: number; message: string }[];
  missing: string[];
}

type Outcome = { line: number; result: "imported" | "skipped" | "failed"; message?: string };

export default function TransferPage() {
  const [parsed, setParsed] = useState<Parsed | null>(null);
  const [error, setError] = useState("");
  const [photos, setPhotos] = useState(true);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; imported: number; skipped: number; failed: Outcome[] } | null>(null);
  const [over, setOver] = useState(false);

  const onFile = async (file: File | undefined) => {
    setError("");
    setParsed(null);
    setProgress(null);
    if (!file) return;
    if (file.size > 20_000_000) return setError("That file is larger than 20 MB. Split it into smaller files.");
    const text = await file.text().catch(() => null);
    if (text === null) return setError("This file couldn't be read. Choose a CSV file.");
    const table = parseCsv(text);
    if (table.length < 2) return setError("That file has no reviews in it.");
    const { map, rows, problems } = readRows(table);
    setParsed({ file: file.name, headers: table[0], map, rows, problems, missing: missingColumns(map) });
  };

  // The whole page takes a file, so one dropped beside the box isn't opened by the browser
  useEffect(() => {
    const onDrag = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      setOver(!running && e.type === "dragover");
      if (!running && e.type === "drop") onFile(e.dataTransfer.files[0]);
    };
    const onLeave = (e: DragEvent) => !e.relatedTarget && setOver(false);
    window.addEventListener("dragover", onDrag);
    window.addEventListener("drop", onDrag);
    window.addEventListener("dragleave", onLeave);
    return () => {
      window.removeEventListener("dragover", onDrag);
      window.removeEventListener("drop", onDrag);
      window.removeEventListener("dragleave", onLeave);
    };
  }, [running]);

  const run = async () => {
    if (!parsed) return;
    setRunning(true);
    setError("");
    const size = photos && parsed.rows.some((r) => r.photos.length) ? 10 : 25;
    const state = { done: 0, imported: 0, skipped: 0, failed: [] as Outcome[] };
    setProgress({ ...state });
    try {
      for (let i = 0; i < parsed.rows.length; i += size) {
        const batch = parsed.rows.slice(i, i + size);
        const res = await api<{ outcomes: Outcome[] }>("/import", { rows: batch, photos });
        for (const o of res.outcomes) {
          if (o.result === "imported") state.imported++;
          else if (o.result === "skipped") state.skipped++;
          else state.failed.push(o);
        }
        state.done += batch.length;
        setProgress({ ...state, failed: [...state.failed] });
      }
    } catch (e) {
      setError(`${(e as Error).message} You can run the import again: reviews already imported are skipped.`);
    } finally {
      setRunning(false);
    }
  };

  const total = parsed?.rows.length ?? 0;
  const ready = Boolean(parsed && !parsed.missing.length && total);
  const finished = progress && !running && progress.done === total;
  return (
    <div className="split">
      <div className="card">
        <div className="card-head">
          <h2>Import reviews</h2>
          <p className="card-sub">You see what will be imported before anything is saved.</p>
        </div>
        <div className="card-body stack" style={{ gap: 16 }}>
          <label className={`drop${over ? " over" : ""}${running ? " off" : ""}`}>
            {/* Emptied after each choice, so the same file can be chosen again once it's corrected */}
            <input
              type="file"
              className="sr"
              accept=".csv,text/csv"
              onChange={(e) => {
                onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
              disabled={running}
            />
            {parsed && <span className="strong">{parsed.file}</span>}
            <span className="row">
              <span className="btn">{parsed ? "Choose another file" : "Choose a CSV file"}</span>
              {!parsed && <span className="muted">or drop it here</span>}
            </span>
          </label>

          {error && (
            <div className="notice danger" role="alert">
              <p>{error}</p>
            </div>
          )}

          {!parsed && (
            <ul className="facts-list">
              <li>Works with exports from Judge.me, Shopify Product Reviews, Yotpo, Okendo, Stamped, Loox and this app. Columns are matched by name.</li>
              <li>Products are matched by handle, SKU or id.</li>
              <li>Dates, stars, names, replies, verified flags and photos come along.</li>
              <li>Reviews that were unpublished stay pending, and spam stays hidden.</li>
              <li>Imported reviews don&apos;t send emails.</li>
            </ul>
          )}

          {parsed && !!parsed.missing.length && (
            <div className="notice danger" role="alert">
              <p>
                This file has no column for {parsed.missing.join(", ")}. Its columns are: {parsed.headers.join(", ")}.
              </p>
            </div>
          )}

          {parsed && !progress && (
            <>
              {!parsed.missing.length && (
                <p role="status">
                  <span className="strong">{plural(total, "review")}</span> ready to import{parsed.problems.length ? `, ${plural(parsed.problems.length, "row")} can't be read` : ""}.
                </p>
              )}

              {!!total && (
                <div className="framed">
                  <table className="tbl plain">
                    <thead>
                      <tr>
                        <th style={{ width: 56 }}>Line</th>
                        <th>Review</th>
                        <th style={{ width: "28%" }}>Product</th>
                        <th style={{ width: 96 }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {parsed.rows.slice(0, 5).map((r) => (
                        <tr key={r.line}>
                          <td data-label="Line">{r.line}</td>
                          <td>
                            <div className="review-cell">
                              <div className="clip">
                                <Stars rating={r.rating} /> <span className="strong">{r.title}</span>
                              </div>
                              <div className="clip secondary">{r.body}</div>
                              <div className="clip muted small">
                                {[r.name || "A shopper", r.verified && "Verified", r.photos.length && plural(r.photos.length, "photo")].filter(Boolean).join(" · ")}
                              </div>
                            </div>
                          </td>
                          <td className="secondary">
                            <div className="clip">{r.product.handle || r.product.sku || r.product.id}</div>
                          </td>
                          <td>{r.status === "approved" ? "Published" : r.status === "rejected" ? "Hidden" : "Pending"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {total > 5 && <p className="tbl-foot">And {(total - 5).toLocaleString("en-US")} more</p>}
                </div>
              )}

              <details>
                <summary>{plural(Object.keys(parsed.map).length, "column")} found</summary>
                <dl className="facts">
                  {(Object.keys(parsed.map) as Field[]).map((f) => (
                    <Fragment key={f}>
                      <dt>{FIELD_LABELS[f]}</dt>
                      <dd>{parsed.headers[parsed.map[f]!]}</dd>
                    </Fragment>
                  ))}
                </dl>
              </details>
            </>
          )}

          {parsed && (
            <>
              {progress && (
                <div className="stack">
                  {/* Only the start and the end are read out, not every step */}
                  <p className="strong" role="status">
                    {running ? "Importing. Keep this page open." : finished ? "Import finished" : `Import stopped after ${progress.done.toLocaleString("en-US")} of ${total.toLocaleString("en-US")}`}
                  </p>
                  {running && <progress aria-label="Reviews checked" value={progress.done} max={total} />}
                  <p>
                    {progress.done.toLocaleString("en-US")} of {total.toLocaleString("en-US")} checked: {progress.imported.toLocaleString("en-US")} imported,{" "}
                    {progress.skipped.toLocaleString("en-US")} already there, {progress.failed.length.toLocaleString("en-US")} not imported.
                  </p>
                  {!!progress.failed.length && <Lines lines={progress.failed} />}
                </div>
              )}

              {!!parsed.problems.length && (
                <details>
                  <summary>{plural(parsed.problems.length, "row")} can&apos;t be read</summary>
                  <Lines lines={parsed.problems} />
                </details>
              )}

              {ready && !finished && (
                <K
                  as="swell-checkbox"
                  label="Copy photos into your store"
                  hint="Slower, but photos stay when the old app is removed"
                  checked={photos}
                  disabled={running}
                  on={{ change: (e) => setPhotos(e.currentTarget.checked) }}
                />
              )}

              {ready && (
                <div className="row">
                  {!finished && (
                    <K as="swell-button" loading={running} disabled={running} onClick={run}>
                      {progress && !running ? "Import again" : `Import ${plural(total, "review")}`}
                    </K>
                  )}
                  {!running && !!progress?.imported && (
                    <a className="btn" href="/reviews?imported=1&status=all">
                      See imported reviews
                    </a>
                  )}
                  {finished && !!progress.failed.length && (
                    <button type="button" className="btn" onClick={run}>
                      Import again
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <div className="card">
        <div className="card-head">
          <h2>Export reviews</h2>
        </div>
        <div className="card-body stack">
          <p className="secondary">
            Every review with its status, reply, photos, reviewer email and answers to your review form questions, as a CSV you can import again here or into
            another app.
          </p>
          <div>
            <a className="btn" href="/app-api/admin/export">
              Download CSV
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

// What went wrong with single lines of the file, the first 100
function Lines({ lines }: { lines: { line: number; message?: string }[] }) {
  return (
    <ul className="lines">
      {lines.slice(0, 100).map((l) => (
        <li key={l.line}>
          Line {l.line}: {l.message}
        </li>
      ))}
      {lines.length > 100 && <li className="muted">And {(lines.length - 100).toLocaleString("en-US")} more</li>}
    </ul>
  );
}
