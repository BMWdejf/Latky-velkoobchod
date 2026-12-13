"use client";

import { useEffect, useRef } from "react";

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      language: string;
      callback: (token: string) => void;
      "error-callback": () => void;
      "expired-callback"?: () => void;
    },
  ) => string;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const TURNSTILE_SCRIPT =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type TurnstileWidgetProps = {
  siteKey: string;
  onToken: (token: string) => void;
  onError: () => void;
  /** The token is no longer valid; Turnstile then gets a new one by itself. */
  onExpire?: () => void;
};

/** Cloudflare Turnstile: usually verifies on its own, without a puzzle. */
export function TurnstileWidget({
  siteKey,
  onToken,
  onError,
  onExpire,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onToken, onError, onExpire });
  callbacks.current = { onToken, onError, onExpire };

  useEffect(() => {
    let widgetId: string | null = null;
    let cancelled = false;

    const render = () => {
      const container = containerRef.current;
      if (cancelled || !container || !window.turnstile) {
        return;
      }
      widgetId = window.turnstile.render(container, {
        sitekey: siteKey,
        language: "cs",
        callback: (token) => callbacks.current.onToken(token),
        "error-callback": () => callbacks.current.onError(),
        "expired-callback": () => callbacks.current.onExpire?.(),
      });
    };

    if (window.turnstile) {
      render();
    } else {
      const script = document.createElement("script");
      script.src = TURNSTILE_SCRIPT;
      script.async = true;
      script.onload = render;
      document.head.appendChild(script);
    }

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile) {
        window.turnstile.remove(widgetId);
      }
    };
  }, [siteKey]);

  return <div ref={containerRef} />;
}
