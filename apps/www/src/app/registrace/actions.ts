"use server";

import { apiBaseUrl, internalHeaders } from "@/lib/internal-api";
import { currentOrigin } from "@/lib/admin-session";
import { signUpWithEmail } from "@/lib/neon-auth";

export type CompanyQuery = {
  mode: "cz" | "eu";
  ico: string;
  countryCode: string;
  vatNumber: string;
};

export type CompanyCheck =
  | {
      status: "ok";
      company: {
        name: string;
        address: string;
        ico: string | null;
        vatId: string | null;
      };
      /** A registration of this company already exists in our portal: only sign-in is offered. */
      registered: boolean;
      /** The company is in Flexibee: the account is linked to it when the shop approves it. */
      inFlexibee: boolean;
    }
  | { status: "not_found" }
  | { status: "unavailable" }
  | { status: "error"; message: string };

/** Looks the company up in ARES (Czech) or VIES (EU). Never throws. */
export const verifyCompanyAction = async (
  query: CompanyQuery,
): Promise<CompanyCheck> => {
  try {
    const response = await fetch(`${apiBaseUrl()}/customers/verify-company`, {
      method: "POST",
      headers: await internalHeaders(),
      body: JSON.stringify(query),
      cache: "no-store",
    });
    if (response.ok) {
      return (await response.json()) as CompanyCheck;
    }
    if (response.status === 429) {
      return {
        status: "error",
        message: "Příliš mnoho ověření. Zkuste to prosím za chvíli.",
      };
    }
    if (response.status === 400) {
      return {
        status: "error",
        message: "Zkontrolujte prosím zadané číslo.",
      };
    }
  } catch {
    // falls through
  }
  return { status: "unavailable" };
};

export type RegistrationPayload = CompanyQuery & {
  /** Company details typed in when the register cannot confirm the company. */
  manual: { name: string; registrationNumber: string; address: string } | null;
  deliveryAddress: string;
  contactName: string;
  position: string;
  email: string;
  phone: string;
  activity: string;
  annualVolume: string;
  wantsSamples: boolean;
  marketingConsent: boolean;
  businessConsent: boolean;
  termsConsent: boolean;
  /** Hidden field: only robots fill it in. */
  website: string;
  captchaToken: string;
  password: string;
};

export type RegistrationResult =
  | { status: "ok" }
  | { status: "error"; message: string };

const MIN_PASSWORD_LENGTH = 10;

const fail = (message: string): RegistrationResult => ({
  status: "error",
  message,
});

/**
 * Registers a new customer: the API checks the company, the duplicates and
 * the captcha and stores the registration, then the account is created in
 * Neon Auth and linked. If the account cannot be created, the stored
 * registration is removed again so the person can try once more.
 */
export const registerCustomerAction = async (
  payload: RegistrationPayload,
): Promise<RegistrationResult> => {
  const { password, ...registration } = payload;
  if (password.length < MIN_PASSWORD_LENGTH || password.length > 128) {
    return fail(`Heslo musí mít alespoň ${MIN_PASSWORD_LENGTH} znaků.`);
  }

  const base = apiBaseUrl();
  const headers = await internalHeaders();

  let id: string;
  try {
    const response = await fetch(`${base}/customers`, {
      method: "POST",
      headers,
      body: JSON.stringify(registration),
      cache: "no-store",
    });

    if (!response.ok) {
      return fail(await describeFailure(response));
    }
    const body = (await response.json()) as { id?: string; ok?: boolean };
    // A robot filled the hidden field: the API answered "ok" without an id.
    if (!body.id) {
      return { status: "ok" };
    }
    id = body.id;
  } catch {
    return fail("Registraci se nepodařilo odeslat. Zkuste to prosím později.");
  }

  const account = await signUpWithEmail(
    { name: payload.contactName, email: payload.email, password },
    await currentOrigin(),
  );

  if (account.status !== "ok") {
    await fetch(`${base}/customers/${id}`, { method: "DELETE", headers }).catch(
      () => undefined,
    );
    if (account.status === "exists") {
      return fail("Účet s tímto e-mailem už existuje. Přihlaste se.");
    }
    return fail(
      account.status === "invalid"
        ? "Heslo nebo e-mail nevyhovují požadavkům. Zkuste je prosím upravit."
        : "Účet se nepodařilo vytvořit. Zkuste to prosím později.",
    );
  }

  try {
    const linked = await fetch(`${base}/customers/${id}/link`, {
      method: "POST",
      headers,
      body: JSON.stringify({ authUserId: account.userId }),
      cache: "no-store",
    });
    if (!linked.ok) {
      return fail("Registraci se nepodařilo dokončit. Napište nám prosím.");
    }
  } catch {
    return fail("Registraci se nepodařilo dokončit. Napište nám prosím.");
  }

  return { status: "ok" };
};

const describeFailure = async (response: Response): Promise<string> => {
  const body = (await response.json().catch(() => null)) as {
    code?: string;
  } | null;

  switch (response.status) {
    case 409:
      return "Pro tuto firmu nebo e-mail už účet existuje. Přihlaste se, nebo použijte zapomenuté heslo.";
    case 422:
      return body?.code === "company_not_found"
        ? "IČO jsme v registru ARES nenašli."
        : body?.code === "vat_invalid"
          ? "DIČ se nepodařilo ověřit. Vyplňte prosím údaje o firmě ručně."
          : "Firmu se nepodařilo ověřit v registru. Zkuste to prosím za chvíli.";
    case 429:
      return "Příliš mnoho pokusů. Zkuste to prosím později.";
    case 403:
      return "Ověření, že nejste robot, se nepodařilo. Zkuste to prosím znovu.";
    case 400:
      return "Zkontrolujte prosím vyplněné údaje.";
    default:
      return "Registraci se nepodařilo odeslat. Zkuste to prosím později.";
  }
};
