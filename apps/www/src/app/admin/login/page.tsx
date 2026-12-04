export const dynamic = "force-dynamic";

import { isAdminCaptchaDisabled } from "@/lib/admin-captcha";
import { fetchRegistrationConfig } from "../../registrace/config";
import { LoginForm } from "./login-form";

export default async function AdminLoginPage() {
  const siteKey = isAdminCaptchaDisabled()
    ? null
    : (await fetchRegistrationConfig()).turnstileSiteKey;

  return (
    <main className="mx-auto flex w-full max-w-sm flex-col gap-6 p-6">
      <header>
        <h1 className="text-2xl font-semibold">Admin – přihlášení</h1>
      </header>
      <LoginForm siteKey={siteKey} />
    </main>
  );
}
