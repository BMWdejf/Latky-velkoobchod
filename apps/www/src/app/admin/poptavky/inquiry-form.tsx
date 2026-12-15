"use client";

import { useActionState } from "react";
import type { EmailDomains, InquirySettingsView } from "@/lib/admin-api";
import { parseSender } from "@/lib/sender";
import { type SaveState, saveInquirySettingsAction } from "../actions";

const initialState: SaveState = { status: "idle" };

const inputClass =
  "rounded-[4px] border border-[#e2ddd5] bg-white px-3 py-2 text-sm";

export function InquiryForm({
  settings,
  domains,
}: {
  settings: InquirySettingsView;
  domains: EmailDomains;
}) {
  const [state, formAction, isPending] = useActionState(
    saveInquirySettingsAction,
    initialState,
  );

  return (
    <form
      action={formAction}
      className="flex flex-col gap-6 rounded-[4px] border border-[#e2ddd5] bg-white p-4"
    >
      {settings.encryptionConfigured ? (
        <p className="rounded-[4px] bg-[#f4ece8] p-3 text-sm text-[#57534e]">
          Tajné klíče se ukládají zašifrované a zpět do administrace se nikdy
          nevracejí.
        </p>
      ) : (
        <p
          role="alert"
          className="rounded-[4px] border border-[#b3261e] bg-white p-3 text-sm text-[#b3261e]"
        >
          V API chybí proměnná SETTINGS_ENCRYPTION_KEY, takže tajné klíče nejde
          uložit. Vygenerujte ji příkazem <code>openssl rand -base64 32</code>,
          nastavte ji v API a znovu ho spusťte. Veřejný klíč a e-maily jde
          ukládat i bez ní.
        </p>
      )}

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold">
          Ochrana proti spamu (Cloudflare Turnstile)
        </legend>
        <p className="text-sm text-[#57534e]">
          Založte si bezplatný účet Cloudflare, vytvořte widget Turnstile a sem
          vložte oba klíče. Chrání poptávku, registraci, přihlášení (i do
          administrace) a zapomenuté heslo. Bez klíčů se captcha nekontroluje.
          Kdyby vás chybný klíč zamkl, nastavte webu proměnnou
          ADMIN_CAPTCHA_DISABLED=true. Pro vyzkoušení nabízí Cloudflare
          testovací klíče, které vždy projdou.
        </p>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Veřejný klíč (site key)
          <input
            name="turnstileSiteKey"
            defaultValue={settings.turnstileSiteKey}
            autoComplete="off"
            className={inputClass}
          />
        </label>
        <SecretField
          name="turnstileSecretKey"
          label="Tajný klíč (secret key)"
          isSet={settings.turnstileSecretKeySet}
        />
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="text-sm font-semibold">
          E-mail s poptávkou (Resend)
        </legend>
        <p className="text-sm text-[#57534e]">
          Bez těchto údajů se dotaz jen uloží do databáze a e-mail se neodešle.
          Odesílatel musí patřit k ověřené doméně ve službě Resend.
        </p>
        <SecretField
          name="resendApiKey"
          label="API klíč Resend"
          isSet={settings.resendApiKeySet}
        />
        <SenderField emailFrom={settings.emailFrom} domains={domains} />
        <label className="flex flex-col gap-1 text-sm font-medium">
          E-mail příjemce poptávek
          <input
            name="emailTo"
            type="email"
            defaultValue={settings.emailTo}
            autoComplete="off"
            className={inputClass}
          />
        </label>
      </fieldset>

      <button
        type="submit"
        disabled={isPending}
        className="self-start rounded-[4px] bg-[#1e3f35] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
      >
        {isPending ? "Ukládám…" : "Uložit"}
      </button>

      {state.status === "saved" ? (
        <output className="text-sm">Uloženo.</output>
      ) : null}
      {state.status === "error" ? (
        <p role="alert" className="text-sm">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

/** A secret is never shown. Leaving the field empty keeps the saved one. */
function SecretField({
  name,
  label,
  isSet,
}: {
  name: string;
  label: string;
  isSet: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label className="flex flex-col gap-1 font-medium">
        {label}
        <input
          name={name}
          type="password"
          autoComplete="new-password"
          placeholder={isSet ? "Uloženo – nechte prázdné pro ponechání" : ""}
          className={inputClass}
        />
      </label>
      {isSet ? (
        <label className="flex items-center gap-2 text-[#57534e]">
          <input type="checkbox" name={`clear:${name}`} />
          Odstranit uložený klíč
        </label>
      ) : null}
    </div>
  );
}

const DOMAIN_HINT: Record<Exclude<EmailDomains["status"], "ok">, string> = {
  not_set:
    "Po uložení API klíče se tady nabídnou vaše ověřené domény z Resendu.",
  restricted:
    "Uložený klíč smí jen odesílat, domény z něj nejde načíst. Pro výběr vytvořte klíč s oprávněním Full access, nebo napište odesílatele ručně.",
  error:
    "Domény se z Resendu nepodařilo načíst. Zkontrolujte API klíč, nebo napište odesílatele ručně.",
};

/** A picker of verified domains; a free text field when they cannot be listed. */
function SenderField({
  emailFrom,
  domains,
}: {
  emailFrom: string;
  domains: EmailDomains;
}) {
  if (domains.status !== "ok" || domains.domains.length === 0) {
    return (
      <label className="flex flex-col gap-1 text-sm font-medium">
        Odesílatel (např. Látky &lt;poptavky@firma.cz&gt;)
        <input
          name="emailFrom"
          defaultValue={emailFrom}
          autoComplete="off"
          className={inputClass}
        />
        <span className="font-normal text-[#57534e]">
          {domains.status === "ok"
            ? "V Resendu zatím není žádná ověřená doména."
            : DOMAIN_HINT[domains.status]}
        </span>
      </label>
    );
  }

  const sender = parseSender(emailFrom);
  const isListed = domains.domains.includes(sender.domain);

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1 text-sm font-medium">
        Jméno odesílatele
        <input
          name="senderName"
          defaultValue={sender.name}
          placeholder="Látky Velkoobchod"
          autoComplete="off"
          className={inputClass}
        />
      </label>
      <div className="flex flex-wrap items-end gap-2 text-sm">
        <label className="flex flex-col gap-1 font-medium">
          Adresa odesílatele
          <input
            name="senderLocal"
            defaultValue={sender.local}
            placeholder="poptavky"
            autoComplete="off"
            className={inputClass}
          />
        </label>
        <span className="py-2">@</span>
        <label className="flex flex-col gap-1 font-medium">
          Doména
          <select
            name="senderDomain"
            defaultValue={isListed ? sender.domain : domains.domains[0]}
            className={inputClass}
          >
            {domains.domains.map((domain) => (
              <option key={domain} value={domain}>
                {domain}
              </option>
            ))}
          </select>
        </label>
      </div>
      {sender.domain && !isListed ? (
        <p className="text-sm text-[#b3261e]">
          Uložená adresa {sender.local}@{sender.domain} nepatří k ověřené
          doméně. Uložením ji nahradíte.
        </p>
      ) : null}
    </div>
  );
}
