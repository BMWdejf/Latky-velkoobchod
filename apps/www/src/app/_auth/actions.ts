"use server";

import { redirect } from "next/navigation";
import { currentOrigin } from "@/lib/admin-session";
import {
  clearCustomerSession,
  getCustomerSessionCookie,
  storeCustomerSession,
} from "@/lib/customer-session";
import {
  requestPasswordReset,
  resetPassword,
  signInWithEmail,
  signOutSession,
} from "@/lib/neon-auth";

export type AuthState = {
  status: "idle" | "error" | "sent";
  message?: string;
};

const MIN_PASSWORD_LENGTH = 10;

const value = (formData: FormData, name: string): string =>
  String(formData.get(name) ?? "").trim();

export const signInCustomerAction = async (
  _previous: AuthState,
  formData: FormData,
): Promise<AuthState> => {
  const email = value(formData, "email");
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    return { status: "error", message: "Zadejte e-mail a heslo." };
  }

  const result = await signInWithEmail(email, password, await currentOrigin());
  if (result.status === "unavailable") {
    return { status: "error", message: "Přihlašovací služba není dostupná." };
  }
  if (result.status === "invalid") {
    return {
      status: "error",
      message:
        "Neplatné přihlašovací údaje, nebo e-mail ještě nebyl ověřen.",
    };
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

export const signOutCustomerAction = async (): Promise<void> => {
  const cookie = await getCustomerSessionCookie();
  if (cookie) {
    await signOutSession(cookie, await currentOrigin());
  }
  await clearCustomerSession();
  redirect("/");
};
