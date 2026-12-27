"use client";

import { createElement, useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";

// A Swell UI element (<swell-button>, <swell-select>, …) by its tag. The kit is the copy the Swell platform serves
// (/.swell/ui/v1/index.js, loaded and configured in the layout), which defines each element when its tag appears.
//
// Several kit elements build their field inside themselves, which React's first pass over the server's HTML must not
// meet, so the server and that first pass render a stand-in of the same size and look (a span with the element's
// attributes, styled in globals.css next to the not-yet-defined elements), and the element itself follows at once.
// Pages opened by a tab switch render the elements directly.
//
// `on` listens on the element itself, where the kit's own events (change, input, toggle, remove) arrive.
type Handler = (event: Event & { currentTarget: any }) => void;

const subscribe = () => () => {};
const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);

// Stand-ins that show their content: a button's label, a segmented control's options, a popover's trigger
const SHOWS_CHILDREN = new Set(["swell-button", "swell-badge", "swell-radio", "swell-radio-option", "swell-popover"]);

export function K({
  as,
  on,
  children,
  ...props
}: {
  as: `swell-${string}`;
  on?: Record<string, Handler>;
  children?: ReactNode;
  [prop: string]: unknown;
}) {
  const hydrated = useHydrated();
  const ref = useRef<HTMLElement>(null);
  const latest = useRef(on);
  latest.current = on;
  const names = on ? Object.keys(on).sort().join(",") : "";
  useEffect(() => {
    const el = ref.current;
    if (!el || !names || !hydrated) return;
    const offs = names.split(",").map((name) => {
      const listener = (event: Event) => latest.current?.[name]?.(event as never);
      el.addEventListener(name, listener);
      return () => el.removeEventListener(name, listener);
    });
    return () => offs.forEach((off) => off());
  }, [names, hydrated]);
  // A field without a visible label: Swell UI 0.1.3 doesn't give its aria-label to the input inside. Its next version
  // does, and this can go then.
  const name = props["aria-label"] as string | undefined;
  useEffect(() => {
    if (name && hydrated) customElements.whenDefined(as).then(() => ref.current?.querySelector(`.${as}-control`)?.setAttribute("aria-label", name));
  }, [as, name, hydrated]);

  if (!hydrated) {
    const attrs: Record<string, unknown> = { "data-kit": as };
    for (const [key, value] of Object.entries(props)) {
      if (key === "className" || key === "style" || key === "slot") attrs[key] = value;
      else if (["size", "variant", "appearance", "rows"].includes(key) && value !== undefined && value !== false) attrs[key] = String(value);
      else if (key === "data-on" && value) attrs[key] = "";
    }
    return createElement("span", attrs, SHOWS_CHILDREN.has(as) ? children : null);
  }
  return createElement(as, { ref, ...props }, children);
}
