"use client";

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { Icon } from "./bits";
import { ToastView } from "./shell";

// Words typed in a panel and not saved yet, by the record's id: they stay when the panel closes
export const drafts = new Map<string, string>();

// One record, in a panel over its list. Escape, a press outside or the close button closes it, and the focus goes back
// to where it was. When a press takes its own button away, the focus moves to the element marked data-focus.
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
