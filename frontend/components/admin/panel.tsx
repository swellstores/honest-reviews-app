"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { Icon } from "./bits";
import { K } from "./kit";
import { ToastView } from "./shell";

// Words typed in a panel and not saved yet, by the record's id: they stay when the panel closes
const drafts = new Map<string, string>();

// Saved words are no draft anymore, unless more was typed meanwhile
export function draftSaved(id: string, body: unknown) {
  if (drafts.get(id) === body) drafts.delete(id);
}

// The words in a panel's field: those typed, or else those saved. `sync` lets go of a draft that has been saved.
export function useDraft(id: string, saved: string) {
  const [draft, setDraft] = useState(drafts.get(id));
  const sync = useCallback(() => setDraft(drafts.get(id)), [id]);
  const type = (words: string) => {
    if (words === saved) drafts.delete(id);
    else drafts.set(id, words);
    sync();
  };
  const text = draft ?? saved;
  return { text, saved, changed: text.trim() !== saved, type, sync };
}

// Beside Save, while the saved words are changed: brings them back, with the focus in their field
export function Discard({ draft, ...props }: { draft: ReturnType<typeof useDraft>; size?: "small"; disabled: boolean }) {
  if (!draft.saved || !draft.changed) return null;
  const discard = (e: MouseEvent) => {
    e.currentTarget.closest("dialog")!.querySelector("textarea")!.focus();
    draft.type(draft.saved);
  };
  return (
    <K as="swell-button" variant="secondary" appearance="plain" onClick={discard} {...props}>
      Discard changes
    </K>
  );
}

// One record, in a panel over its list. Escape, a press outside or the close button closes it, and the focus goes back
// to where it was (a list's titles have a tabIndex because Safari focuses a pressed link or button only then). When a
// press takes its own button away, the focus moves to the element marked data-focus.
export default function Panel({ title, foot, onClose, children }: { title: string; foot?: ReactNode; onClose: () => void; children: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const outside = useRef(false);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.focus();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.contains(document.activeElement)) (dialog.querySelector<HTMLElement>("[data-focus]") ?? dialog).focus();
  });
  return (
    <dialog
      ref={ref}
      className="panel"
      tabIndex={-1}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => (outside.current = e.target === e.currentTarget)}
      onClick={(e) => outside.current && e.target === e.currentTarget && onClose()}
    >
      <div className="panel-head">
        <h2 id={id}>{title}</h2>
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>
      <div className="panel-body">{children}</div>
      <ToastView />
      {foot && <div className="panel-foot">{foot}</div>}
    </dialog>
  );
}

// A change can take its own row, button or panel out of the page. The focus then goes to the title now in that row's
// place (or to the card), so the keyboard carries on from there. `place` holds the row last acted on.
export function useRowFocus(list: unknown) {
  const card = useRef<HTMLDivElement>(null);
  const place = useRef<number | null>(null);
  const refocus = () => {
    if (place.current === null || document.activeElement !== document.body) return;
    const titles = card.current!.querySelectorAll<HTMLElement>(".title");
    (titles[Math.min(place.current, titles.length - 1)] ?? card.current!).focus();
    place.current = null;
  };
  useEffect(refocus, [list]);
  return { card, place, refocus };
}
