export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { SiteFooter } from "../_components/site-footer";
import { SiteHeader } from "../_components/site-header";
import { fetchRegistrationConfig } from "./config";
import { RegistrationForm } from "./registration-form";

export const metadata: Metadata = {
  title: "Registrace velkoobchodního partnera | Látky Velkoobchod",
  robots: { index: false },
};

const BENEFITS: Array<[string, string, string]> = [
  [
    "Velkoobchodní ceník bez DPH",
    "až −25 %",
    "Okamžité odměření velkoobchodních marží, rolí poloroli bez maloobchodních přirážek.",
  ],
  [
    "Fyzická vzorkovnice zdarma",
    "Hodnota 1 500 Kč",
    "Uvítací swatch box se 120 vzorky látek (úplety, teplákoviny, len) doručíme kurýrem do vašeho ateliéru.",
  ],
  [
    "Splatnost faktur až 60 dní",
    "NET 30 / 60",
    "Individuální B2B revolvingový limit po prvním úspěšně uhrazené objednávce.",
  ],
  [
    "Ověření přes ARES do 30 s",
    "Online API",
    "Bleskové načtení oficiálních údajů ze státního rejstříku bez zbytečného papírování.",
  ],
];

export default async function RegistrationPage() {
  const { turnstileSiteKey } = await fetchRegistrationConfig();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex-1 bg-[#fff8f5]">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-8 sm:px-8 lg:px-12">
          <nav
            aria-label="Drobečková navigace"
            className="text-[11px] uppercase tracking-[0.55px] text-[#414845]"
          >
            <a href="/">Domů</a> / <span>B2B Partnerství</span> /{" "}
            <span>Registrace nového partnera</span>
          </nav>
          <header className="flex flex-col gap-2">
            <p className="w-fit rounded-full bg-[#e8f3ee] px-3 py-1 text-[11px] font-semibold text-[#1e3f35]">
              Oficiální velkoobchodní portál pro výrobce & ateliéry
            </p>
            <h1 className="font-[family-name:var(--font-newsreader)] text-[32px] leading-10 text-[#052920]">
              Registrace nového velkoobchodního partnera
            </h1>
            <p className="max-w-2xl text-base text-[#414845]">
              Přímé napojení na centrální sklad metráže. Zadejte své
              identifikační číslo (IČO) a systém automaticky ověří subjekt v
              registru MF ČR (ARES).
            </p>
          </header>

          <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
            <aside className="flex flex-col gap-4">
              <div className="flex flex-col gap-4 rounded-[8px] bg-[#faf2ee] p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.55px] text-[#414845]">
                  Výhody velkoobchodního účtu
                </p>
                <h2 className="font-[family-name:var(--font-newsreader)] text-xl text-[#052920]">
                  Získejte přístup k velkoobchodním cenám a vzorníkům zdarma
                </h2>
                <ul className="flex flex-col gap-3">
                  {BENEFITS.map(([title, badge, text]) => (
                    <li
                      key={title}
                      className="rounded-[8px] bg-white p-3 text-sm"
                    >
                      <p className="flex items-center justify-between gap-2 font-semibold text-[#052920]">
                        {title}
                        <span className="rounded-sm bg-[#e8f3ee] px-2 py-0.5 text-[10px] text-[#1e3f35]">
                          {badge}
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-[#414845]">{text}</p>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-[8px] bg-[#faf2ee] p-5 text-sm text-[#414845]">
                <p className="font-semibold text-[#052920]">
                  Potřebujete poradit s registrací?
                </p>
                <p className="mt-1 text-xs">
                  Náš B2B tým pro schvalování velkoobchodních partnerů je
                  připraven zodpovědět jakýkoliv dotaz k ceníkům a odběrům.
                </p>
                <p className="mt-2 font-semibold text-[#052920]">
                  +420 222 333 444
                </p>
                <p className="text-xs">registrace@latky-b2b.cz</p>
              </div>
            </aside>

            <RegistrationForm siteKey={turnstileSiteKey} />
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
