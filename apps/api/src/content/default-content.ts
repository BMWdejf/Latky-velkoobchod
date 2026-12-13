import type { SiteContent } from "./site-content";

/**
 * Texts shown until the admin saves their own. The footer matches the design.
 * The legal pages are a draft: places marked [DOPLŇTE] need real company data
 * and the whole text needs a check by a lawyer.
 */
export const DEFAULT_SITE_CONTENT: SiteContent = {
  tracking: {
    bannerTitle: "Cookies na našem webu",
    bannerText:
      "Technické cookies potřebujeme k provozu webu. S vaším souhlasem použijeme také cookies pro měření návštěvnosti a reklamu.",
    ga4Id: "",
    googleAdsId: "",
    googleAdsOrderLabel: "",
    googleAdsLeadLabel: "",
    metaPixelId: "",
    sklikRetargetingId: "",
    sklikOrderId: "",
    sklikLeadId: "",
  },
  footer: {
    cta: {
      visible: true,
      eyebrow: "B2B zakázkový servis & vzorky zdarma",
      title:
        "Potřebujete vzorník metráže nebo nabídku na míru pro váš projekt?",
      text: "<p>Zašleme vám kompletní sadu vzorků všech látek, technické listy a individuální velkoobchodní ceník pro váš výrobní objem.</p>",
      buttons: [
        { label: "Vyžádat B2B vzorník zdarma", href: "" },
        { label: "Domluvit konzultaci", href: "" },
      ],
    },
    columns: [
      {
        title: "Sortiment pro výrobce",
        html: "<ul><li><p>Teplákoviny počesané i nepočesané</p></li><li><p>Single jersey úplety</p></li><li><p>Saténové ložní prádlo</p></li><li><p>Lněné plátno</p></li></ul>",
      },
      {
        title: "Podmínky spolupráce",
        html: "<ul><li><p>Rámcové smlouvy</p></li><li><p>Množstevní slevy až 25 %</p></li><li><p>Možnost konsignačního skladu</p></li><li><p>EDI a XML/CSV feedy</p></li></ul>",
      },
      {
        title: "Distribuce a sklady",
        html: "<ul><li><p>Expedice 24h</p></li><li><p>Vlastní závozový plán</p></li><li><p>Pravidelné linky ČR &amp; SR</p></li><li><p>Osobní odběr pro registrované partnery</p></li><li><p>Po–Pá 7:00–16:30</p></li></ul>",
      },
      {
        title: "B2B helpdesk",
        html: '<p>Přímá linka pro výrobce oděvů a hotelový textil:</p><p><strong><a href="tel:+420222333444">+420 222 333 444</a></strong></p><p>Po–Pá 8:00–17:00 (dedikovaný tým)</p><p>E-mail pro velkoobchodní objednávky:</p><p><strong><a href="mailto:objednavky@latky-b2b.cz">objednavky@latky-b2b.cz</a></strong></p>',
      },
    ],
    bottomHtml:
      "<p>© {rok} Látky Velkoobchod s.r.o. · Velkoobchodní B2B licence CZ28491024 (pouze pro registrované IČO / DIČ subjekty) · OEKO-TEX® Standard 100 certifikováno</p>",
    showCurrency: true,
    links: [
      { label: "Podmínky", href: "/podminky" },
      { label: "Soukromí", href: "/soukromi" },
    ],
  },
  privacy: {
    title: "Zásady zpracování osobních údajů a cookies",
    html: [
      "<h2>1. Správce údajů</h2>",
      "<p>Správcem osobních údajů je [DOPLŇTE obchodní firmu, IČO a sídlo]. Kontakt pro otázky k osobním údajům: [DOPLŇTE e-mail a telefon].</p>",
      "<h2>2. Jaké údaje zpracováváme a proč</h2>",
      "<ul>",
      "<li><p><strong>Registrace a zákaznický účet:</strong> údaje o firmě (název, sídlo, IČO, DIČ), kontaktní osoba, pozice, e-mail, telefon, dodací adresa, obor činnosti, předpokládaný odběr a IP adresa. Účel: ověření podnikatele, vedení účtu a plnění smlouvy.</p></li>",
      "<li><p><strong>Objednávky a fakturace:</strong> údaje potřebné k dodání zboží a vystavení dokladů. Účel: plnění smlouvy a zákonných povinností (účetnictví, daně).</p></li>",
      "<li><p><strong>Poptávky a dotazy:</strong> jméno, e-mail, telefon a text zprávy. Účel: vyřízení vašeho požadavku.</p></li>",
      "<li><p><strong>Obchodní sdělení:</strong> e-mail, pokud jste o novinky požádali. Souhlas můžete kdykoli odvolat.</p></li>",
      "<li><p><strong>Vyhledávání a provozní záznamy:</strong> hledané výrazy (u přihlášených zákazníků spojené s účtem), IP adresa a technické záznamy požadavků. Účel: zabezpečení, odstraňování chyb a zlepšování nabídky na základě oprávněného zájmu.</p></li>",
      "</ul>",
      "<h2>3. Komu údaje předáváme</h2>",
      "<p>Údaje zpracovávají pro nás poskytovatelé služeb: [DOPLŇTE poskytovatele hostingu], Neon (databáze a přihlašování), Resend (odesílání e-mailů), Cloudflare (ochrana formulářů proti robotům), dodavatel účetního systému ABRA Flexi a dopravci. Se souhlasem v cookie liště dostávají údaje o návštěvě také Google, Meta a Seznam.cz. Identifikační údaje firmy ověřujeme ve veřejných registrech (ARES, VIES). U poskytovatelů mimo EU se předání opírá o rozhodnutí o odpovídající ochraně nebo standardní smluvní doložky.</p>",
      "<h2>4. Jak dlouho údaje uchováváme</h2>",
      "<ul>",
      "<li><p>Zákaznický účet po dobu trvání spolupráce a [DOPLŇTE dobu] po jejím ukončení.</p></li>",
      "<li><p>Účetní a daňové doklady po dobu stanovenou zákonem (obvykle 10 let).</p></li>",
      "<li><p>Provozní záznamy požadavků 30 dní.</p></li>",
      "<li><p>Poptávky a historii vyhledávání [DOPLŇTE dobu].</p></li>",
      "<li><p>Údaje pro obchodní sdělení do odvolání souhlasu.</p></li>",
      "</ul>",
      "<h2>5. Vaše práva</h2>",
      "<p>Máte právo na přístup k údajům, jejich opravu, výmaz, omezení zpracování, přenositelnost a právo vznést námitku. Souhlas můžete kdykoli odvolat. Stížnost můžete podat u Úřadu pro ochranu osobních údajů (uoou.gov.cz).</p>",
      "<h2>6. Cookies a podobné technologie</h2>",
      "<p>Technické cookies jsou pro provoz webu nezbytné a nepotřebujeme k nim váš souhlas. Analytické a reklamní nástroje spouštíme jen tehdy, když k tomu dáte souhlas v cookie liště. Souhlas můžete kdykoli změnit nebo odvolat odkazem „Nastavení cookies“ v patičce.</p>",
      "<h3>Technické</h3>",
      "<ul>",
      "<li><p><strong>customer_session:</strong> udržuje přihlášení zákazníka, nejdéle 7 dní.</p></li>",
      "<li><p><strong>cc_cookie:</strong> pamatuje si vaši volbu v cookie liště, 6 měsíců.</p></li>",
      "<li><p><strong>Cloudflare Turnstile:</strong> ochrana formulářů proti robotům; při ověření se Cloudflare předávají technické údaje o prohlížeči a IP adresa.</p></li>",
      "</ul>",
      "<p><strong>Evidence souhlasů:</strong> abychom uměli souhlas doložit, ukládáme při každé volbě v cookie liště náhodné číslo souhlasu, čas, povolené kategorie a znění lišty. Jméno, e-mail ani IP adresu v této evidenci nevedeme. Záznamy mažeme po 1460 dnech.</p>",
      "<h3>Analytické (jen se souhlasem)</h3>",
      "<ul><li><p><strong>Google Analytics</strong> (Google Ireland Limited): měření návštěvnosti, cookies _ga, nejdéle 2 roky.</p></li></ul>",
      "<h3>Reklamní (jen se souhlasem)</h3>",
      "<ul>",
      "<li><p><strong>Google Ads</strong> (Google Ireland Limited): měření a cílení reklamy, cookies _gcl, obvykle 90 dní.</p></li>",
      "<li><p><strong>Meta Pixel</strong> (Meta Platforms Ireland Limited): měření a cílení reklamy na Facebooku a Instagramu, cookies _fbp a _fbc, obvykle 90 dní.</p></li>",
      "<li><p><strong>Sklik</strong> (Seznam.cz, a.s.): měření konverzí a retargeting, cookies sid a udid.</p></li>",
      "</ul>",
      "<p>Cookies můžete také smazat nebo zablokovat v nastavení prohlížeče. Bez přihlašovací cookie se ale nelze přihlásit.</p>",
    ].join(""),
  },
  terms: {
    title: "Obchodní podmínky pro velkoobchod",
    html: [
      "<h2>1. Úvodní ustanovení</h2>",
      "<p>Tyto podmínky vydává [DOPLŇTE obchodní firmu, IČO, DIČ, sídlo a zápis v obchodním rejstříku] (dále „prodávající“). Platí výhradně pro podnikatele, kteří nakupují v rámci své podnikatelské činnosti. Neslouží pro prodej spotřebitelům.</p>",
      "<h2>2. Registrace</h2>",
      "<p>Ceny a objednávání jsou dostupné jen schváleným zákazníkům. Zájemce uvede pravdivé údaje o firmě; prodávající může registraci odmítnout bez udání důvodu.</p>",
      "<h2>3. Objednávka a uzavření smlouvy</h2>",
      "<p>Odesláním objednávky v košíku činí kupující návrh na uzavření kupní smlouvy. Smlouva vzniká potvrzením objednávky prodávajícím.</p>",
      "<h2>4. Ceny a platba</h2>",
      "<p>Ceny jsou uvedeny v Kč bez DPH, není-li výslovně uvedeno jinak. K ceně se připočte DPH a cena dopravy zvolené v objednávce. Způsoby platby jsou nabídnuty v košíku, splatnost faktur je [DOPLŇTE].</p>",
      "<h2>5. Dodání zboží</h2>",
      "<p>Způsoby dopravy a jejich ceny jsou uvedeny v košíku. Dodací lhůta je [DOPLŇTE]. Nebezpečí škody na zboží přechází na kupujícího převzetím.</p>",
      "<h2>6. Vady a reklamace</h2>",
      "<p>Kupující zboží po převzetí bez zbytečného odkladu zkontroluje. Zjevné vady oznámí do [DOPLŇTE] dnů, a to před dalším zpracováním (zejména před nastříháním látky). Reklamace se zasílají na [DOPLŇTE e-mail].</p>",
      "<h2>7. Závěrečná ustanovení</h2>",
      "<p>Smluvní vztahy se řídí právem České republiky, zejména občanským zákoníkem. Zpracování osobních údajů popisují Zásady zpracování osobních údajů. Tyto podmínky jsou účinné od [DOPLŇTE datum].</p>",
    ].join(""),
  },
};
