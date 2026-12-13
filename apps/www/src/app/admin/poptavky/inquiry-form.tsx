"use client";

import { useActionState } from "react";
import type { InquirySettingsView } from "@/lib/admin-api";
import { type SaveState, saveInquirySettingsAction } from "../actions";

const initialState: SaveState = { status: "idle" };

const inputClass =
  "rounded-[4px] border border-[#e2ddd5] bg-white px-3 py-2 text-sm";

export function InquiryForm({ settings }: { settings: InquirySettingsView }) {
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
        <label className="flex flex-col gap-1 text-sm font-medium">
          Odesílatel (např. Látky &lt;poptavky@firma.cz&gt;)
          <input
            name="emailFrom"
            defaultValue={settings.emailFrom}
            autoComplete="off"
            className={inputClass}
          />
        </label>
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
