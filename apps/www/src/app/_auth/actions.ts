"use server";

import { redirect } from "next/navigation";
import { currentOrigin } from "@/lib/admin-session";
import { checkCaptcha } from "@/lib/captcha";
import { captchaMessages } from "@/lib/captcha-messages";
import {
  clearCustomerSession,
  getCustomerSessionCookie,
  storeCustomerSession,
} from "@/lib/customer-session";
import {
  requestPasswordReset,
  resetPassword,
  sendVerificationCode,
  signInWithEmail,
  signOutSession,
  verifyEmailCode,
} from "@/lib/neon-auth";

export type AuthState = {
  status: "idle" | "error" | "sent";
  message?: string;
};

const MIN_PASSWORD_LENGTH = 10;

const value = (formData: FormData, name: string): string =>
  String(formData.get(name) ?? "").trim();

/** Checks the token Turnstile put into the form. Null when the form may go on. */
const captchaError = async (formData: FormData): Promise<AuthState | null> => {
  const result = await checkCaptcha(value(formData, "cf-turnstile-response"));
  return result === "ok"
    ? null
    : { status: "error", message: captchaMessages[result] };
};

export const signInCustomerAction = async (
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> => {
  const email = value(formData, "email");
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    return { status: "error", message: "Zadejte e-mail a heslo." };
  }
  const blocked = await captchaError(formData);
  if (blocked) {
    return blocked;
  }

  const result = await signInWithEmail(email, password, await currentOrigin());
  if (result.status === "unavailable") {
    return { status: "error", message: "Přihlašovací služba není dostupná." };
  }
  if (result.status === "unverified") {
    return {
      status: "error",
      message:
        "E-mail ještě není ověřen. Poslali jsme vám nový kód, zadejte ho na stránce Ověření e-mailu.",
    };
  }
  if (result.status === "invalid") {
    return { status: "error", message: "Neplatné přihlašovací údaje." };
  }

  await storeCustomerSession(result.cookie);
  redirect("/ucet");
};

/** The same answer for every e-mail, so nobody can find out who has an account. */
export const requestResetAction = async (
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> => {
  const email = value(formData, "email");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
    return { status: "error", message: "Zadejte platný e-mail." };
  }
  const blocked = await captchaError(formData);
  if (blocked) {
    return blocked;
  }

  const origin = await currentOrigin();
  const result = await requestPasswordReset(
    email,
    `${origin}/obnova-hesla`,
    origin,
  );
  if (result.status === "unavailable") {
    return {
      status: "error",
      message: "Odeslání se nepodařilo. Zkuste to prosím později.",
    };
  }
  return {
    status: "sent",
    message:
      "Pokud účet s tímto e-mailem existuje, poslali jsme na něj odkaz pro nastavení nového hesla. Platí 1 hodinu.",
  };
};

export const resetPasswordAction = async (
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> => {
  const token = value(formData, "token");
  const password = String(formData.get("password") ?? "");
  if (!token) {
    return {
      status: "error",
      message: "Odkaz není platný. Požádejte prosím o nový.",
    };
  }
  if (password !== String(formData.get("passwordConfirm") ?? "")) {
    return { status: "error", message: "Hesla se neshodují." };
  }
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 128) {
    return {
      status: "error",
      message: `Heslo musí mít alespoň ${MIN_PASSWORD_LENGTH} znaků.`,
    };
  }

  const result = await resetPassword(token, password, await currentOrigin());
  if (result.status === "invalid_token") {
    return {
      status: "error",
      message: "Odkaz už není platný. Požádejte prosím o nový.",
    };
  }
  if (result.status === "invalid_password") {
    return { status: "error", message: "Heslo nevyhovuje požadavkům." };
  }
  if (result.status === "unavailable") {
    return {
      status: "error",
      message: "Heslo se nepodařilo změnit. Zkuste to prosím později.",
    };
  }
  redirect("/prihlaseni?obnoveno=1");
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Confirms the e-mail with the code from the message, then goes to the sign-in. */
export const verifyEmailAction = async (
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> => {
  const email = value(formData, "email");
  const code = value(formData, "code");
  if (!EMAIL.test(email) || email.length > 254 || !/^\d{4,10}$/.test(code)) {
    return {
      status: "error",
      message: "Zadejte e-mail a kód z e-mailu (jen číslice).",
    };
  }

  const result = await verifyEmailCode(email, code, await currentOrigin());
  if (result.status === "invalid") {
    return {
      status: "error",
      message: "Kód není správný, nebo mu vypršela platnost (platí 15 minut).",
    };
  }
  if (result.status === "unavailable") {
    return {
      status: "error",
      message: "Ověření se nepodařilo. Zkuste to prosím později.",
    };
  }
  redirect("/prihlaseni?overeno=1");
};

/** The same answer for every e-mail, so nobody can find out who has an account. */
export const resendCodeAction = async (
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> => {
  const email = value(formData, "email");
  if (!EMAIL.test(email) || email.length > 254) {
    return { status: "error", message: "Zadejte platný e-mail." };
  }
  const result = await sendVerificationCode(email, await currentOrigin());
  return result.status === "sent"
    ? {
        status: "sent",
        message:
          "Pokud účet existuje a čeká na ověření, poslali jsme nový kód.",
      }
    : {
        status: "error",
        message: "Odeslání se nepodařilo. Zkuste to prosím později.",
      };
};

export const signOutCustomerAction = async (): Promise<void> => {
  const cookie = await getCustomerSessionCookie();
  if (cookie) {
    await signOutSession(cookie, await currentOrigin());
  }
  await clearCustomerSession();
  redirect("/");
};
