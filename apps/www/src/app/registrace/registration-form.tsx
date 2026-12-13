"use client";

import {
  type FormEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { track } from "@/lib/tracking";
import { TurnstileWidget } from "../_components/turnstile-widget";
import {
  type CompanyCheck,
  type CompanyQuery,
  registerCustomerAction,
  verifyCompanyAction,
} from "./actions";

/** EU member states except Česko, as VIES knows them (Greece is `EL`). */
const EU_COUNTRIES: Array<[string, string]> = [
  ["AT", "Rakousko"],
  ["BE", "Belgie"],
  ["BG", "Bulharsko"],
  ["CY", "Kypr"],
  ["DE", "Německo"],
  ["DK", "Dánsko"],
  ["EE", "Estonsko"],
  ["EL", "Řecko"],
  ["ES", "Španělsko"],
  ["FI", "Finsko"],
  ["FR", "Francie"],
  ["HR", "Chorvatsko"],
  ["HU", "Maďarsko"],
  ["IE", "Irsko"],
  ["IT", "Itálie"],
  ["LT", "Litva"],
  ["LU", "Lucembursko"],
  ["LV", "Lotyšsko"],
  ["MT", "Malta"],
  ["NL", "Nizozemsko"],
  ["PL", "Polsko"],
  ["PT", "Portugalsko"],
  ["RO", "Rumunsko"],
  ["SE", "Švédsko"],
  ["SI", "Slovinsko"],
  ["SK", "Slovensko"],
];

const ACTIVITIES: Array<[string, string]> = [
  ["custom_tailoring", "Zakázkové krejčovství & Oděvní značka"],
  ["hotel_textiles", "Hotelové textilie & Ložní prádlo"],
  ["upholstery", "Čalounictví & Bytový interiér"],
  ["fabric_retail", "Maloobchodní prodejna látek"],
  ["other", "Jiné výrobní odvětví"],
];

const VOLUMES: Array<[string, string]> = [
  ["under_500", "do 500 m / rok"],
  ["500_2000", "500–2 000 m / rok (sleva −10 % z velkoobchodních cen)"],
  ["2000_5000", "2 000–5 000 m / rok"],
  ["over_5000", "nad 5 000 m / rok"],
];

const field =
  "w-full rounded-[4px] border border-[#e2ddd5] bg-[#f4ece8] px-4 py-3 text-sm text-[#052920] placeholder:text-[#7a817d] focus:border-[#1e3f35] focus:outline-none";
const label = "flex flex-col gap-1 text-xs font-semibold text-[#414845]";

type Mode = "cz" | "eu";
type RegistrationFormProps = { siteKey: string | null };
type Step = "form" | "captcha" | "sending";

/** Returns 0 to 4: length, upper and lower case, digit and a special character. */
const passwordStrength = (value: string): number =>
  [
    value.length >= 10,
    /[a-z]/.test(value) && /[A-Z]/.test(value),
    /\d/.test(value),
    /[^A-Za-z0-9]/.test(value),
  ].filter(Boolean).length;

const STRENGTH_LABELS = [
  "",
  "Slabé heslo",
  "Slabé heslo",
  "Dobré heslo",
  "Silné heslo",
];

export function RegistrationForm({ siteKey }: RegistrationFormProps) {
  const [mode, setMode] = useState<Mode>("cz");
  const [country, setCountry] = useState("SK");
  const [ico, setIco] = useState("");
  const [vatNumber, setVatNumber] = useState("");
  const [check, setCheck] = useState<CompanyCheck | null>(null);
  const [checking, startChecking] = useTransition();

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [differentDelivery, setDifferentDelivery] = useState(false);

  const [step, setStep] = useState<Step>("form");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [formData, setFormData] = useState<FormData | null>(null);

  const query: CompanyQuery = {
    mode,
    ico: ico.trim(),
    countryCode: mode === "cz" ? "CZ" : country,
    vatNumber: vatNumber.trim(),
  };
  const canCheck =
    mode === "cz" ? /^\d{8}$/.test(query.ico) : query.vatNumber.length >= 4;
  // The register could not confirm an EU company: the details are typed in and checked by a person.
  const manual =
    mode === "eu" &&
    (check?.status === "not_found" || check?.status === "unavailable");
  // The company already has an account in the portal: only sign-in is offered.
  const exists = check?.status === "ok" && check.registered;
  const verified = check?.status === "ok" && !check.registered;
  const strength = passwordStrength(password);

  // Answers of a check that was started before the number changed are dropped.
  const latestCheck = useRef(0);

  const reset = (next: () => void) => {
    next();
    latestCheck.current += 1;
    setCheck(null);
  };

  const verify = () => {
    const id = ++latestCheck.current;
    startChecking(async () => {
      const result = await verifyCompanyAction(query);
      if (id === latestCheck.current) {
        setCheck(result);
      }
    });
  };

  // A Czech IČO is checked on its own 2.5 s after the last key press.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `verify` reads the same values that are listed
  useEffect(() => {
    if (mode !== "cz" || !/^\d{8}$/.test(ico.trim())) {
      return;
    }
    const timer = setTimeout(verify, 2500);
    return () => clearTimeout(timer);
  }, [mode, ico]);

  const send = async (captchaToken: string, data: FormData) => {
    const text = (name: string) => String(data.get(name) ?? "").trim();
    setStep("sending");
    const result = await registerCustomerAction({
      ...query,
      manual: manual
        ? {
            name: text("manualName"),
            registrationNumber: text("manualRegNo"),
            address: text("manualAddress"),
          }
        : null,
      deliveryAddress: differentDelivery ? text("deliveryAddress") : "",
      contactName: text("contactName"),
      position: text("position"),
      email: text("email"),
      phone: text("phone"),
      activity: text("activity"),
      annualVolume: text("annualVolume"),
      wantsSamples: data.get("wantsSamples") === "on",
      marketingConsent: data.get("marketingConsent") === "on",
      businessConsent: data.get("businessConsent") === "on",
      termsConsent: data.get("termsConsent") === "on",
      website: text("website"),
      captchaToken,
      password: String(data.get("password") ?? ""),
    });
    if (result.status === "ok") {
      track({ name: "sign_up" });
      setDone(true);
    } else {
      setError(result.message);
      setStep("form");
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    const data = new FormData(event.currentTarget);
    if (data.get("password") !== data.get("passwordConfirm")) {
      setError("Hesla se neshodují.");
      return;
    }
    if (!verified && !manual) {
      setError("Nejdříve prosím ověřte firmu.");
      return;
    }
    if (siteKey) {
      setFormData(data);
      setStep("captcha");
    } else {
      void send("", data);
    }
  };

  if (done) {
    return (
      <div className="flex flex-col gap-3 rounded-[8px] bg-white p-8 shadow-[0_1px_3px_rgba(0,0,0,0.08)]">
        <h2 className="font-[family-name:var(--font-newsreader)] text-2xl text-[#1e3f35]">
          Děkujeme, registrace je odeslána
        </h2>
        <p className="text-sm text-[#414845]">
          Údaje zkontrolujeme a váš B2B účet aktivujeme do 30 minut v pracovní
          době. Poté se můžete přihlásit e-mailem a heslem, které jste zadali.
        </p>
        <p className="text-sm text-[#414845]">
          Na váš e-mail jsme poslali ověřovací kód.{" "}
          <a
            href="/overeni-emailu"
            className="font-semibold text-[#1e3f35] underline"
          >
            Zadejte ho zde
          </a>
          .
        </p>
        <a
          href="/"
          className="self-start text-sm font-semibold text-[#1e3f35] underline"
        >
          Zpět na katalog
        </a>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="flex flex-col gap-8 rounded-[8px] bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.08)] sm:p-8"
    >
      <ol className="grid grid-cols-3 gap-4 text-[11px] text-[#7a817d]">
        {[
          ["Firemní identita", "ARES ověření"],
          ["Kontaktní osoba", "Profil odběru"],
          ["Dokončení", "Aktivace účtu"],
        ].map(([title, hint], index) => (
          <li key={title} className="flex flex-col gap-2">
            <span
              className={`h-[3px] rounded-full ${index === 0 ? "bg-[#1e3f35]" : "bg-[#e2ddd5]"}`}
            />
            <span className="font-semibold text-[#414845]">{title}</span>
            <span>{hint}</span>
          </li>
        ))}
      </ol>

      <section className="flex flex-col gap-4">
        <h2 className="font-[family-name:var(--font-newsreader)] text-xl text-[#052920]">
          1. Firemní údaje (Ověření v registru)
        </h2>
        <p className="text-xs text-[#414845]">
          Zvolte zemi registrace vašeho podniku. Pro české subjekty ověřujeme
          IČO automaticky přes ARES MF ČR, pro partnery z Evropské unie
          ověřujeme IČ DPH / VAT ID v celoevropském registru VIES pro
          uplatňování režimu Reverse Charge (0 % DPH).
        </p>

        <div
          className="grid gap-3 sm:grid-cols-2"
          role="radiogroup"
          aria-label="Země registrace"
        >
          {(
            [
              ["cz", "Česká republika", "Ověření IČO přes registr ARES MF ČR"],
              [
                "eu",
                "Zahraniční partner / EU",
                "Ověření DIČ / VAT ID v registru VIES Evropské komise",
              ],
            ] as const
          ).map(([value, title, hint]) => (
            <label
              key={value}
              className={`flex cursor-pointer flex-col gap-1 rounded-[8px] border-2 p-4 text-sm ${
                mode === value
                  ? "border-[#1e3f35] bg-[#e8f3ee]"
                  : "border-[#e2ddd5] bg-[#f4ece8]"
              }`}
            >
              <span className="flex items-center gap-2 font-semibold text-[#052920]">
                <input
                  type="radio"
                  name="mode"
                  checked={mode === value}
                  onChange={() => reset(() => setMode(value))}
                />
                {title}
              </span>
              <span className="text-xs text-[#414845]">{hint}</span>
            </label>
          ))}
        </div>

        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1.2fr_auto]">
          {mode === "eu" ? (
            <label className={label}>
              Země registrace v EU *
              <select
                value={country}
                onChange={(event) =>
                  reset(() => setCountry(event.target.value))
                }
                className={field}
              >
                {EU_COUNTRIES.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name} ({code})
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className={`${label} ${mode === "cz" ? "sm:col-span-2" : ""}`}>
            {mode === "cz"
              ? "IČO *"
              : "DIČ / IČ DPH / VAT ID (bez předvolby země) *"}
            <input
              value={mode === "cz" ? ico : vatNumber}
              onChange={(event) =>
                reset(() =>
                  mode === "cz"
                    ? setIco(event.target.value)
                    : setVatNumber(event.target.value),
                )
              }
              inputMode={mode === "cz" ? "numeric" : "text"}
              maxLength={mode === "cz" ? 8 : 20}
              placeholder={mode === "cz" ? "12345678" : "2023456789"}
              className={field}
            />
          </label>
          <button
            type="button"
            onClick={verify}
            disabled={!canCheck || checking}
            className="rounded-[4px] bg-[#1e3f35] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {checking
              ? "Ověřuji…"
              : mode === "cz"
                ? "Ověřit v ARES"
                : "Ověřit ve VIES (Evropská komise)"}
          </button>
        </div>

        <CheckResult check={check} mode={mode} />

        {manual ? (
          <div className="flex flex-col gap-3 rounded-[8px] border border-[#e2ddd5] bg-[#faf2ee] p-4">
            <p className="text-sm font-semibold text-[#052920]">
              Zadání údajů o subjektu a dodatečné ověření (individuální
              schválení do 24 h)
            </p>
            <label className={label}>
              Obchodní firma / právnická osoba v zahraničí *
              <input
                name="manualName"
                required
                maxLength={200}
                className={field}
              />
            </label>
            <label className={label}>
              Národní registrační číslo (IČO / Reg. No.)
              <input name="manualRegNo" maxLength={40} className={field} />
            </label>
            <label className={label}>
              Oficiální adresa sídla firmy v zahraničí *
              <input
                name="manualAddress"
                required
                maxLength={300}
                className={field}
              />
            </label>
          </div>
        ) : null}

        {exists ? null : (
          <>
            <label className="flex items-center gap-2 text-sm text-[#414845]">
              <input
                type="checkbox"
                checked={differentDelivery}
                onChange={(event) => setDifferentDelivery(event.target.checked)}
              />
              Doručovací adresa pro metráž a vzorky je jiná než oficiální sídlo
              firmy
            </label>
            {differentDelivery ? (
              <label className={label}>
                Doručovací adresa *
                <input
                  name="deliveryAddress"
                  required
                  maxLength={300}
                  className={field}
                />
              </label>
            ) : null}
          </>
        )}
      </section>

      {exists ? null : (
        <>
          <section className="flex flex-col gap-4">
            <h2 className="font-[family-name:var(--font-newsreader)] text-xl text-[#052920]">
              2. Pověřená kontaktní osoba
            </h2>
            <p className="text-xs text-[#414845]">
              Osoba s oprávněním objednávat metráž, spravovat fakturační
              podklady a schvalovat vzorky.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={label}>
                Jméno a příjmení *
                <input
                  name="contactName"
                  required
                  minLength={2}
                  maxLength={100}
                  autoComplete="name"
                  className={field}
                />
              </label>
              <label className={label}>
                Pracovní pozice / Role ve firmě
                <input
                  name="position"
                  maxLength={100}
                  autoComplete="organization-title"
                  className={field}
                />
              </label>
              <label className={label}>
                Firemní e-mail pro přihlášení *
                <input
                  name="email"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  className={field}
                />
                <span className="font-normal text-[#7a817d]">
                  Na tento e-mail zašleme potvrzení a přihlašovací údaje.
                </span>
              </label>
              <label className={label}>
                Telefonní kontakt *
                <input
                  name="phone"
                  type="tel"
                  required
                  maxLength={30}
                  autoComplete="tel"
                  className={field}
                />
                <span className="font-normal text-[#7a817d]">
                  Pro avizo kurýra při doručování balíků.
                </span>
              </label>
              <label className={label}>
                Heslo pro B2B účet *
                <span className="relative">
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={10}
                    maxLength={128}
                    autoComplete="new-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className={`${field} pr-20`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#1e3f35]"
                  >
                    {showPassword ? "Skrýt" : "Zobrazit"}
                  </button>
                </span>
                <span
                  className="mt-1 flex items-center gap-1"
                  aria-live="polite"
                >
                  {[1, 2, 3, 4].map((level) => (
                    <span
                      key={level}
                      className={`h-[3px] flex-1 rounded-full ${level <= strength ? "bg-[#1e3f35]" : "bg-[#e2ddd5]"}`}
                    />
                  ))}
                  <span className="ml-2 whitespace-nowrap font-normal text-[#7a817d]">
                    {STRENGTH_LABELS[strength]}
                  </span>
                </span>
              </label>
              <label className={label}>
                Kontrola hesla *
                <input
                  name="passwordConfirm"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                  className={field}
                />
              </label>
            </div>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="font-[family-name:var(--font-newsreader)] text-xl text-[#052920]">
              3. Zaměření výroby & Uvítací balíček
            </h2>
            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1 text-xs font-semibold text-[#414845]">
                Hlavní obor činnosti vašeho podniku *
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {ACTIVITIES.map(([value, title], index) => (
                  <label
                    key={value}
                    className="flex cursor-pointer items-center gap-2 rounded-[4px] bg-[#f4ece8] px-4 py-3 text-sm text-[#052920]"
                  >
                    <input
                      type="radio"
                      name="activity"
                      value={value}
                      required
                      defaultChecked={index === 0}
                    />
                    {title}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className={label}>
              Předpokládaný roční odběr metráže (pro přiřazení slevové
              kategorie)
              <select
                name="annualVolume"
                defaultValue="500_2000"
                className={field}
              >
                {VOLUMES.map(([value, title]) => (
                  <option key={value} value={value}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-start gap-3 rounded-[8px] bg-[#faf2ee] p-4 text-sm text-[#414845]">
              <input
                type="checkbox"
                name="wantsSamples"
                defaultChecked
                className="mt-1"
              />
              <span>
                <span className="font-semibold text-[#052920]">
                  Mám zájem o zaslání fyzické vzorkovnice látek 2025 ZDARMA na
                  adresu sídla
                </span>
                <br />
                Obsahuje reálné odstřihy prémiových bavlněných úplet, počesané
                teplákoviny a ložních saténů s technickými gramážemi a
                certifikáty OEKO-TEX®.
              </span>
            </label>
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="font-[family-name:var(--font-newsreader)] text-xl text-[#052920]">
              4. Potvrzení registrace & Souhlasy
            </h2>
            <label className="flex items-start gap-3 text-sm text-[#414845]">
              <input
                type="checkbox"
                name="businessConsent"
                required
                className="mt-1"
              />
              Prohlašuji, že jsem podnikatelským subjektem (IČO/DIČ) a nakupuji
              látky v rámci své podnikatelské nebo výrobní činnosti. *
            </label>
            <label className="flex items-start gap-3 text-sm text-[#414845]">
              <input
                type="checkbox"
                name="termsConsent"
                required
                className="mt-1"
              />
              <span>
                Souhlasím s{" "}
                <a
                  href="/podminky"
                  target="_blank"
                  className="underline"
                  rel="noopener"
                >
                  Obchodními podmínkami pro velkoobchod
                </a>{" "}
                a beru na vědomí{" "}
                <a
                  href="/soukromi"
                  target="_blank"
                  className="underline"
                  rel="noopener"
                >
                  Zásady zpracování osobních údajů
                </a>
                . *
              </span>
            </label>
            <label className="flex items-start gap-3 text-sm text-[#414845]">
              <input type="checkbox" name="marketingConsent" className="mt-1" />
              Mám zájem o zasílání informací o nových kolekcích, zvýhodněných
              šaržích a velkoobchodních akcích (maximálně 2× měsíčně).
            </label>
          </section>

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

          {step === "captcha" && siteKey && formData ? (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-[#414845]">
                Ještě ověříme, že nejste robot. Chvilku strpení…
              </p>
              <TurnstileWidget
                siteKey={siteKey}
                onToken={(token) => void send(token, formData)}
                onError={() => {
                  setError("Ověření se nepodařilo. Zkuste to prosím znovu.");
                  setStep("form");
                }}
              />
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="text-sm font-semibold text-[#b3261e]">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={step !== "form"}
            className="rounded-[4px] bg-[#1e3f35] px-6 py-4 text-sm font-semibold uppercase tracking-wide text-white disabled:opacity-60"
          >
            {step === "sending"
              ? "Odesílám…"
              : "Dokončit registraci a aktivovat B2B účet →"}
          </button>
          <p className="text-xs text-[#7a817d]">
            Registrace je bezplatná a nezavazuje k žádnému minimálnímu ročnímu
            odběru. Účet s velkoobchodním ceníkem aktivujeme do 30 minut po
            kontrole údajů.
          </p>
        </>
      )}
    </form>
  );
}

function CheckResult({
  check,
  mode,
}: {
  check: CompanyCheck | null;
  mode: Mode;
}) {
  if (!check) {
    return null;
  }

  if (check.status === "ok") {
    const { company, registered: exists, inFlexibee } = check;
    return (
      <output
        className={`flex flex-col gap-2 rounded-[8px] border p-4 text-sm ${
          exists
            ? "border-[#e0b4ae] bg-[#fdecea]"
            : "border-[#b7dcc8] bg-[#e8f3ee]"
        }`}
      >
        {exists ? (
          <p className="font-semibold text-[#b3261e]">
            Pro tuto firmu už účet existuje. Přihlaste se, nebo si nechte poslat
            odkaz pro nové heslo.
          </p>
        ) : (
          <p className="font-semibold text-[#1e3f35]">
            ✓{" "}
            {mode === "cz"
              ? "Subjekt nalezen v registru ARES"
              : "Platné DIČ v systému VIES (Reverse Charge režim)"}
          </p>
        )}
        <dl className="grid gap-2 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[#414845]">Obchodní firma</dt>
            <dd className="font-semibold text-[#052920]">
              {company.name || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#414845]">
              {company.ico ? "IČO / DIČ" : "IČ DPH"}
            </dt>
            <dd className="font-semibold text-[#052920]">
              {[company.ico, company.vatId].filter(Boolean).join(" / ") || "—"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-[#414845]">Oficiální sídlo subjektu</dt>
            <dd className="font-semibold text-[#052920]">
              {company.address || "—"}
            </dd>
          </div>
        </dl>
        {exists ? (
          <div className="flex flex-wrap gap-3 pt-1">
            <a
              href="/prihlaseni"
              className="rounded-[4px] bg-[#1e3f35] px-4 py-2 text-sm font-semibold text-white"
            >
              Přihlásit se
            </a>
            <a
              href="/zapomenute-heslo"
              className="rounded-[4px] border border-[#1e3f35] px-4 py-2 text-sm font-semibold text-[#1e3f35]"
            >
              Zapomenuté heslo
            </a>
          </div>
        ) : null}
        {inFlexibee && !exists ? (
          <p className="rounded-[4px] bg-white p-3 text-xs text-[#1e3f35]">
            Vaši firmu už u nás evidujeme jako zákazníka. Vytvořte si účet:
            obchodník ho po kontrole propojí s vaší firmou a zpřístupní vám vaše
            ceny a podmínky.
            <span className="mt-2 block text-[#414845]">
              Už máte účet?{" "}
              <a href="/prihlaseni" className="font-semibold underline">
                Přihlásit se
              </a>{" "}
              /{" "}
              <a href="/zapomenute-heslo" className="font-semibold underline">
                Zapomenuté heslo
              </a>
            </span>
          </p>
        ) : null}
        {mode === "eu" && !exists ? (
          <p className="text-xs text-[#414845]">
            Fakturace v režimu přenesené daňové povinnosti (Reverse Charge, 0 %
            DPH): doklady vám budou vystaveny v režimu intrakomunitárního
            plnění.
          </p>
        ) : null}
      </output>
    );
  }

  if (check.status === "not_found") {
    return (
      <div
        role="alert"
        className="rounded-[8px] border border-[#e0b4ae] bg-[#fdecea] p-4 text-sm"
      >
        <p className="font-semibold text-[#b3261e]">
          {mode === "cz"
            ? "IČO se nepodařilo najít v registru ARES. Zkontrolujte číslo."
            : "Zadané IČ DPH / VAT ID není platné v databázi VIES."}
        </p>
        {mode === "eu" ? (
          <p className="mt-1 text-xs text-[#414845]">
            Pokud jste plátcem DPH nově, nebo se údaje změnily, vyplňte níže
            údaje o firmě ručně. Nabídku ceníku schválíme individuálně do 24
            hodin.
          </p>
        ) : null}
      </div>
    );
  }

  if (check.status === "unavailable") {
    return (
      <div
        role="alert"
        className="rounded-[8px] border border-[#f0d19a] bg-[#fdf3e0] p-4 text-sm"
      >
        <p className="font-semibold text-[#8a5a00]">
          {mode === "cz"
            ? "Registr ARES je dočasně nedostupný. Zkuste to prosím za chvíli."
            : "Systém VIES Evropské komise je dočasně nedostupný."}
        </p>
        {mode === "eu" ? (
          <p className="mt-1 text-xs text-[#414845]">
            Vaše registrace tím není blokována: vyplňte údaje o firmě ručně a
            ověření dokončíme dodatečně.
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <p role="alert" className="text-sm font-semibold text-[#b3261e]">
      {check.message}
    </p>
  );
}
