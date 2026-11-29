"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { type InquiryKind, submitInquiryAction } from "./inquiry-actions";

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      language: string;
      callback: (token: string) => void;
      "error-callback": () => void;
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

const inputClass =
  "w-full rounded-[8px] border border-[#c1c8c4] bg-white px-4 py-3 text-base text-[#052920] focus:border-[#052920] focus:outline-none";

type Step = "form" | "captcha" | "sending" | "done";

type InquiryButtonProps = {
  productSlug: string;
  productName: string;
  /** `poptavka` when nothing is in stock ("Nezávazně poptat"), else `dotaz` ("Poslat dotaz"). */
  kind: InquiryKind;
  /** Public Turnstile site key from the admin settings; without it the captcha is skipped. */
  siteKey: string | null;
};

/**
 * Button with a pop-up inquiry form: name, phone, e-mail and the question.
 * After "Odeslat" the captcha (Cloudflare Turnstile) is shown; it usually
 * verifies on its own without any puzzle. Without a site key the form is sent
 * directly (development).
 */
export function InquiryButton({
  productSlug,
  productName,
  kind,
  siteKey,
}: InquiryButtonProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const captchaRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<Step>("form");
  const [error, setError] = useState<string | null>(null);

  const label = kind === "poptavka" ? "Nezávazně poptat" : "Poslat dotaz";
  const presetMessage =
    kind === "poptavka"
      ? `Dobrý den, mám zájem o ${productName}. Prosím o nezávaznou nabídku.`
      : "";

  const open = () => {
    setStep("form");
    setError(null);
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();

  const send = async (captchaToken: string) => {
    const form = formRef.current;
    if (!form) {
      return;
    }
    const data = new FormData(form);
    const field = (name: string) => String(data.get(name) ?? "");
    setStep("sending");
    const result = await submitInquiryAction({
      productSlug,
      kind,
      name: field("name"),
      phone: field("phone"),
      email: field("email"),
      message: field("message"),
      website: field("website"),
      captchaToken,
    });
    if (result.status === "ok") {
      setStep("done");
    } else {
      setError(result.message);
      setStep("form");
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (siteKey) {
      setStep("captcha");
    } else {
      void send("");
    }
  };

  // Shows the captcha after "Odeslat" and sends the form when it is solved.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `send` only reads the form, the widget must be rendered once per captcha step
  useEffect(() => {
    if (step !== "captcha" || !siteKey) {
      return;
    }
    let widgetId: string | null = null;
    let cancelled = false;

    const render = () => {
      const container = captchaRef.current;
      if (cancelled || !container || !window.turnstile) {
        return;
      }
      widgetId = window.turnstile.render(container, {
        sitekey: siteKey,
        language: "cs",
        callback: (token) => void send(token),
        "error-callback": () => {
          setError("Ověření se nepodařilo. Zkuste to prosím znovu.");
          setStep("form");
        },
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
  }, [step, siteKey]);

  return (
    <>
      <button
        type="button"
        onClick={open}
        className="rounded-[8px] bg-[#f4ece8] px-3 py-2 text-center text-sm font-semibold text-[#052920] hover:bg-[#ecdfd8]"
      >
        {label}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="inquiry-title"
        className="m-auto w-[min(92vw,32rem)] rounded-[16px] bg-white p-0 text-[#052920] backdrop:bg-black/50"
      >
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2
              id="inquiry-title"
              className="font-[family-name:var(--font-newsreader)] text-2xl"
            >
              {label}
            </h2>
            <button
              type="button"
              onClick={close}
              aria-label="Zavřít"
              className="text-2xl leading-none text-[#414845]"
            >
              ×
            </button>
          </div>

          {step === "done" ? (
            <div className="flex flex-col gap-4">
              <p className="text-base">
                Děkujeme, váš dotaz jsme přijali. Brzy se vám ozveme.
              </p>
              <button
                type="button"
                onClick={close}
                className="rounded-[8px] bg-[#052920] px-4 py-3 text-base font-semibold text-white"
              >
                Zavřít
              </button>
            </div>
          ) : (
            <form
              ref={formRef}
              onSubmit={onSubmit}
              className="flex flex-col gap-4"
            >
              <p className="text-sm text-[#414845]">Produkt: {productName}</p>

              <label className="flex flex-col gap-1 text-sm font-semibold">
                Vaše jméno
                <input
                  name="name"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Telefon
                <input
                  name="phone"
                  type="tel"
                  required
                  maxLength={30}
                  autoComplete="tel"
                  inputMode="tel"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                E-mail
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={200}
                  autoComplete="email"
                  className={inputClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm font-semibold">
                Váš dotaz
                <textarea
                  name="message"
                  required
                  minLength={3}
                  maxLength={2000}
                  rows={4}
                  defaultValue={presetMessage}
                  className={inputClass}
                />
              </label>

              {/* Hidden field for robots. People never see or fill it. */}
              <div
                aria-hidden="true"
                className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
              >
                <label>
                  Web
                  <input name="website" tabIndex={-1} autoComplete="off" />
                </label>
              </div>

              {step === "captcha" ? (
                <div className="flex flex-col gap-2">
                  <p className="text-sm text-[#414845]">
                    Ještě ověříme, že nejste robot. Chvilku strpení…
                  </p>
                  <div ref={captchaRef} />
                </div>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="text-sm font-semibold text-[#b3261e]"
                >
                  {error}
                </p>
              ) : null}

              <button
                type="submit"
                disabled={step === "captcha" || step === "sending"}
                className="rounded-[8px] bg-[#052920] px-4 py-3 text-base font-semibold text-white disabled:opacity-60"
              >
                {step === "sending" ? "Odesílám…" : "Odeslat"}
              </button>
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
