"use client";

import { useState } from "react";
import { SwellButton, SwellCard, SwellCheckbox, SwellStatus, SwellText } from "@swell/swell-ui/react";
import { parseCsv } from "@/lib/csv";
import { missingColumns, readRows, type Field, type ImportRow } from "@/lib/import-format";
import { api, Shell, Stars } from "./shared";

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

  const onFile = async (file: File | undefined) => {
    setError("");
    setParsed(null);
    setProgress(null);
    if (!file) return;
    if (file.size > 20_000_000) return setError("That file is larger than 20 MB. Split it into smaller files.");
    const table = parseCsv(await file.text());
    if (table.length < 2) return setError("That file has no reviews in it.");
    const { map, rows, problems } = readRows(table);
    setParsed({ file: file.name, headers: table[0], map, rows, problems, missing: missingColumns(map) });
  };

  const run = async () => {
    if (!parsed) return;
    setRunning(true);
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

  return (
    <Shell title="Import & export" current="/import">
      <SwellCard>
        <div className="stack" style={{ padding: 16 }}>
          <SwellText type="heading" level={2}>
            Import reviews
          </SwellText>
          <p className="muted">
            Upload a CSV export from Judge.me, Shopify Product Reviews, Yotpo, Okendo, Stamped, Loox or this app. Columns are matched by name; you see
            what will be imported before anything is saved. Products are matched by handle, SKU or id. Dates, stars, names, replies, verified flags and
            photos come along; reviews that were unpublished stay pending, and spam stays hidden. Imported reviews don&apos;t send emails.
          </p>
          <input type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={(e) => onFile(e.target.files?.[0])} disabled={running} />
          {error && <SwellStatus type="danger">{error}</SwellStatus>}
          {parsed && (
            <div className="stack">
              {parsed.missing.length ? (
                <SwellStatus type="danger">
                  This file has no column for {parsed.missing.join(", ")}. Its columns are: {parsed.headers.join(", ")}.
                </SwellStatus>
              ) : (
                <SwellStatus type="success">
                  {parsed.rows.length} {parsed.rows.length === 1 ? "review" : "reviews"} ready to import from {parsed.file}
                  {parsed.problems.length ? `, ${parsed.problems.length} rows can't be read (listed below)` : ""}.
                </SwellStatus>
              )}
              <p className="small muted">
                Columns found:{" "}
                {(Object.keys(parsed.map) as Field[]).map((f) => `${FIELD_LABELS[f]} ← “${parsed.headers[parsed.map[f]!]}”`).join(" · ") || "none"}
              </p>
              {!!parsed.rows.length && (
                <table className="list">
                  <thead>
                    <tr>
                      <th>Line</th>
                      <th>Review</th>
                      <th>Product</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.slice(0, 5).map((r) => (
                      <tr key={r.line}>
                        <td>{r.line}</td>
                        <td>
                          <Stars rating={r.rating} /> <strong>{r.title}</strong>
                          <div className="clip">{r.body}</div>
                          <div className="small muted">
                            {r.name || "A shopper"} {r.verified ? "· Verified" : ""} {r.photos.length ? `· ${r.photos.length} photos` : ""}
                          </div>
                        </td>
                        <td className="small">{r.product.handle || r.product.sku || r.product.id}</td>
                        <td className="small">{r.status === "approved" ? "Published" : r.status === "rejected" ? "Hidden" : "Pending"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {parsed.rows.length > 5 && <p className="small muted">And {parsed.rows.length - 5} more.</p>}
              {!!parsed.problems.length && (
                <details>
                  <summary>{parsed.problems.length} rows can&apos;t be read</summary>
                  <ul className="small">
                    {parsed.problems.slice(0, 100).map((p) => (
                      <li key={p.line}>
                        Line {p.line}: {p.message}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {!parsed.missing.length && !!parsed.rows.length && (
                <div className="row">
                  <SwellCheckbox label="Copy photos into your store" hint="Slower, but photos stay when the old app is removed" checked={photos} onChange={(e) => setPhotos(e.currentTarget.checked)} />
                  <SwellButton loading={running} disabled={running} onClick={run}>
                    Import {parsed.rows.length} {parsed.rows.length === 1 ? "review" : "reviews"}
                  </SwellButton>
                </div>
              )}
              {progress && (
                <div className="stack" role="status" aria-live="polite">
                  <p>
                    {running ? "Importing… " : "Done. "}
                    {progress.done} of {parsed.rows.length} checked: {progress.imported} imported, {progress.skipped} already there, {progress.failed.length} not imported.
                  </p>
                  {!!progress.failed.length && (
                    <ul className="small">
                      {progress.failed.slice(0, 100).map((f) => (
                        <li key={f.line}>
                          Line {f.line}: {f.message}
                        </li>
                      ))}
                    </ul>
                  )}
                  {!running && progress.imported > 0 && (
                    <SwellButton href="/reviews?imported=1&status=" size="small" variant="secondary" appearance="outline">
                      See imported reviews
                    </SwellButton>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </SwellCard>
      <SwellCard>
        <div className="stack" style={{ padding: 16 }}>
          <SwellText type="heading" level={2}>
            Export reviews
          </SwellText>
          <p className="muted">Every review with its status, reply, photos and reviewer email, as a CSV you can import again here or into another app.</p>
          <div>
            <SwellButton href="/app-api/admin/export" variant="secondary" appearance="outline">
              Download CSV
            </SwellButton>
          </div>
        </div>
      </SwellCard>
    </Shell>
  );
}
