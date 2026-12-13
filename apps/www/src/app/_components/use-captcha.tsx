"use client";

import { useState } from "react";
import { TurnstileWidget } from "./turnstile-widget";

/**
 * Captcha inside a form: Turnstile adds its token as a hidden field. A token
 * works only once, so every answer of the form starts a new widget.
 */
export function useCaptcha(siteKey: string | null, state: unknown) {
  const [attempt, setAttempt] = useState({ state, number: 0 });
  const [status, setStatus] = useState<"waiting" | "ready" | "error">(
    "waiting",
  );
  if (attempt.state !== state) {
    setAttempt({ state, number: attempt.number + 1 });
    setStatus("waiting");
  }

  return {
    blocked: siteKey !== null && status !== "ready",
    widget: siteKey ? (
      <div className="flex flex-col gap-2">
        <TurnstileWidget
          key={attempt.number}
          siteKey={siteKey}
          onToken={() => setStatus("ready")}
          onExpire={() => setStatus("waiting")}
          onError={() => setStatus("error")}
        />
        {status === "error" ? (
          <p role="alert" className="text-sm font-semibold text-[#b3261e]">
            Ověření, že nejste robot, se nepodařilo. Obnovte prosím stránku.
          </p>
        ) : null}
      </div>
    ) : null,
  };
}
