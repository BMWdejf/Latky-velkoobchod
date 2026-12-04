"use client";

import { useActionState } from "react";
import { useCaptcha } from "../_components/use-captcha";
import {
  type AuthState,
  requestResetAction,
  resendCodeAction,
  resetPasswordAction,
  signInCustomerAction,
  verifyEmailAction,
} from "./actions";

const initial: AuthState = { status: "idle" };

const field =
  "w-full rounded-[4px] border border-[#e2ddd5] bg-[#f4ece8] px-4 py-3 text-sm text-[#052920] focus:border-[#1e3f35] focus:outline-none";
const label = "flex flex-col gap-1 text-xs font-semibold text-[#414845]";
const submit =
  "rounded-[4px] bg-[#1e3f35] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60";

function Message({ state }: { state: AuthState }) {
  if (!state.message) {
    return null;
  }
  return state.status === "error" ? (
    <p role="alert" className="text-sm font-semibold text-[#b3261e]">
      {state.message}
    </p>
  ) : (
    <output className="text-sm font-semibold text-[#1e3f35]">
      {state.message}
    </output>
  );
}

type CaptchaFormProps = { siteKey: string | null };

export function LoginForm({ siteKey }: CaptchaFormProps) {
  const [state, action, pending] = useActionState(
    signInCustomerAction,
    initial,
  );
  const captcha = useCaptcha(siteKey, state);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className={label}>
        E-mail
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          maxLength={254}
          className={field}
        />
      </label>
      <label className={label}>
        Heslo
        <input
          name="password"
          type="password"
          required
          autoComplete="current-password"
          maxLength={128}
          className={field}
        />
      </label>
      {captcha.widget}
      <Message state={state} />
      <button
        type="submit"
        disabled={pending || captcha.blocked}
        className={submit}
      >
        {pending ? "Přihlašuji…" : "Přihlásit se"}
      </button>
    </form>
  );
}

export function ForgotPasswordForm({ siteKey }: CaptchaFormProps) {
  const [state, action, pending] = useActionState(requestResetAction, initial);
  const captcha = useCaptcha(siteKey, state);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className={label}>
        E-mail účtu
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          maxLength={254}
          className={field}
        />
      </label>
      {state.status === "sent" ? null : captcha.widget}
      <Message state={state} />
      <button
        type="submit"
        disabled={pending || state.status === "sent" || captcha.blocked}
        className={submit}
      >
        {pending ? "Odesílám…" : "Poslat odkaz"}
      </button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, initial);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      <label className={label}>
        Nové heslo
        <input
          name="password"
          type="password"
          required
          minLength={10}
          maxLength={128}
          autoComplete="new-password"
          className={field}
        />
      </label>
      <label className={label}>
        Kontrola hesla
        <input
          name="passwordConfirm"
          type="password"
          required
          minLength={10}
          maxLength={128}
          autoComplete="new-password"
          className={field}
        />
      </label>
      <Message state={state} />
      <button type="submit" disabled={pending} className={submit}>
        {pending ? "Ukládám…" : "Nastavit nové heslo"}
      </button>
    </form>
  );
}

export function VerifyEmailForm() {
  const [state, action, pending] = useActionState(verifyEmailAction, initial);
  const [resent, resend, resending] = useActionState(resendCodeAction, initial);
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-4">
        <label className={label}>
          E-mail
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={254}
            className={field}
          />
        </label>
        <label className={label}>
          Ověřovací kód z e-mailu
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            maxLength={10}
            pattern="\d{4,10}"
            className={field}
          />
        </label>
        <Message state={state} />
        <button type="submit" disabled={pending} className={submit}>
          {pending ? "Ověřuji…" : "Ověřit e-mail"}
        </button>
      </form>
      <form
        action={resend}
        className="flex flex-col gap-2 border-t border-[#e2ddd5] pt-4"
      >
        <p className="text-xs text-[#414845]">
          Kód nepřišel? Zadejte e-mail výše a pošleme nový.
        </p>
        <input
          name="email"
          type="email"
          required
          placeholder="E-mail"
          maxLength={254}
          className={field}
        />
        <Message state={resent} />
        <button
          type="submit"
          disabled={resending}
          className="self-start text-sm font-semibold text-[#1e3f35] underline disabled:opacity-60"
        >
          Poslat kód znovu
        </button>
      </form>
    </div>
  );
}
