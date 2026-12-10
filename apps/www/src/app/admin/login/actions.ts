"use server";

import { redirect } from "next/navigation";
import { isAdminCaptchaDisabled } from "@/lib/admin-captcha";
import {
  clearAdminSession,
  currentOrigin,
  isAdminRole,
  isAllowedAdmin,
  storeAdminSession,
} from "@/lib/admin-session";
import { checkCaptcha } from "@/lib/captcha";
import { captchaMessages } from "@/lib/captcha-messages";
import { signInWithEmail } from "@/lib/neon-auth";

export type LoginState = {
  status: "idle" | "error";
  message?: string;
};

export const signInAction = async (
  _previous: LoginState,
  formData: FormData,
): Promise<LoginState> => {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { status: "error", message: "Zadejte e-mail a heslo." };
  }

  if (!isAdminCaptchaDisabled()) {
    const captcha = await checkCaptcha(
      String(formData.get("cf-turnstile-response") ?? ""),
    );
    if (captcha !== "ok") {
      return { status: "error", message: captchaMessages[captcha] };
    }
  }

  const result = await signInWithEmail(email, password, await currentOrigin());

  if (result.status === "unavailable") {
    return { status: "error", message: "Přihlašovací služba není dostupná." };
  }
  if (result.status === "unverified") {
    // Neon Auth only says this for a correct password, so nothing is given away.
    return {
      status: "error",
      message:
        "E-mail účtu ještě není ověřen. Poslali jsme vám ověřovací kód, zadejte ho na stránce /overeni-emailu a pak se přihlaste.",
    };
  }
  if (
    result.status === "invalid" ||
    !isAdminRole(result.user) ||
    !isAllowedAdmin(result.user.email)
  ) {
    return { status: "error", message: "Neplatné přihlašovací údaje." };
  }

  await storeAdminSession(result.cookie);
  redirect("/admin");
};

export const signOutAction = async (): Promise<void> => {
  await clearAdminSession();
  redirect("/admin/login");
};
