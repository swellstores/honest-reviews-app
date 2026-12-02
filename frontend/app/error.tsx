"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";

// Shown in place of a page whose data couldn't be read (the store was busy, or the connection dropped), with a way
// to try again without reloading the dashboard
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="card empty" role="alert">
      <h3>This page couldn&apos;t load</h3>
      <p className="muted">Your store didn&apos;t answer in time. Your reviews are safe; try again in a moment.</p>
      <button
        type="button"
        className="btn"
        onClick={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
      >
        Try again
      </button>
    </div>
  );
}
