"use client";

import { AlertCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";

const MAX_ATTEMPTS = 5;
const RETRY_DELAY_MS = 3000;

/**
 * Shown when the API did not answer. Instead of an error it keeps the loading
 * placeholder on screen and asks the server for the page again, a few times.
 * Only when every attempt fails does it show a message with a manual retry.
 */
export function AutoRetry({
  placeholder,
  message,
}: {
  placeholder: ReactNode;
  message: string;
}) {
  const router = useRouter();
  const attempts = useRef(0);
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    if (gaveUp) {
      return;
    }
    const timer = setTimeout(() => {
      if (attempts.current >= MAX_ATTEMPTS) {
        setGaveUp(true);
        return;
      }
      attempts.current += 1;
      router.refresh();
    }, RETRY_DELAY_MS);
    return () => clearTimeout(timer);
  });

  if (!gaveUp) {
    return (
      <output aria-busy="true" className="block">
        <span className="sr-only">Načítám…</span>
        {placeholder}
      </output>
    );
  }

  return (
    <div
      role="alert"
      className="mt-8 flex items-start gap-3 rounded-sm border border-hairline bg-card p-6 text-sm text-foreground"
    >
      <AlertCircle
        className="mt-0.5 size-4 shrink-0 text-brand"
        aria-hidden="true"
      />
      <div className="flex flex-col gap-3">
        <p>{message}</p>
        <button
          type="button"
          onClick={() => {
            attempts.current = 0;
            setGaveUp(false);
            router.refresh();
          }}
          className="w-fit rounded-sm border border-brand px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand hover:text-primary-foreground"
        >
          Zkusit znovu
        </button>
      </div>
    </div>
  );
}
