export const dynamic = "force-dynamic";

import { fetchSearches } from "@/lib/admin-api";
import { requireAdminUser } from "@/lib/admin-session";

const PERIODS = [7, 30, 90] as const;

const dateFormat = new Intl.DateTimeFormat("cs-CZ", {
  dateStyle: "short",
  timeStyle: "short",
});

const TIER_LABEL = {
  anonymous: "Anonym",
  pending: "Čeká na schválení",
  approved: "Schválený",
} as const;

const CELL = "border-b border-[#e2ddd5] py-2 pr-3";

export default async function AdminSearchesPage({
  searchParams,
}: {
  searchParams: Promise<{ dny?: string }>;
}) {
  await requireAdminUser();
  const requested = Number((await searchParams).dny);
  const days = PERIODS.find((period) => period === requested) ?? 30;
  const searches = await fetchSearches(days);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Hledání
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Co návštěvníci zadávají do vyhledávání. U přihlášených zákazníků je
          vidět firma a kontakt, nepřihlášení jsou anonymní. Dotazy bez
          výsledků ukazují, co zákazníci hledají a nenajdou.
        </p>
        <nav className="mt-3 flex gap-2 text-sm" aria-label="Období">
          {PERIODS.map((period) => (
            <a
              key={period}
              href={`/admin/hledani?dny=${period}`}
              aria-current={period === days ? "page" : undefined}
              className={`rounded-[4px] border px-3 py-1 ${
                period === days
                  ? "border-[#1c1917] bg-[#1c1917] text-white"
                  : "border-[#e2ddd5] bg-white text-[#1c1917]"
              }`}
            >
              {period} dní
            </a>
          ))}
        </nav>
      </header>

      {searches.status !== "ok" ? (
        <p
          role="alert"
          className="rounded-[4px] border border-[#e2ddd5] bg-white p-3 text-sm"
        >
          {searches.status === "unauthorized"
            ? "API odmítla token. Zkontrolujte ADMIN_TOKEN ve www a v API."
            : "API nebo databáze není dostupná, nebo admin není nakonfigurovaný."}
        </p>
      ) : searches.data.recent.length === 0 ? (
        <p className="text-sm text-[#57534e]">
          Za toto období zatím nikdo nic nehledal.
        </p>
      ) : (
        <>
          <section>
            <h2 className="mb-2 text-base font-medium text-[#1c1917]">
              Nejčastější dotazy
            </h2>
            <table className="w-full border-collapse text-left text-sm">
              <thead className="text-[#57534e]">
                <tr>
                  <th className={CELL}>Dotaz</th>
                  <th className={CELL}>Počet</th>
                  <th className={CELL}>Bez výsledků</th>
                </tr>
              </thead>
              <tbody>
                {searches.data.topQueries.map((top) => (
                  <tr key={top.query}>
                    <td className={CELL}>{top.query}</td>
                    <td className={CELL}>{top.count}</td>
                    <td
                      className={`${CELL} ${
                        top.emptyCount > 0 ? "font-medium text-[#b45309]" : ""
                      }`}
                    >
                      {top.emptyCount > 0 ? `${top.emptyCount}×` : "–"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section>
            <h2 className="mb-2 text-base font-medium text-[#1c1917]">
              Poslední hledání
            </h2>
            <table className="w-full border-collapse text-left text-sm">
              <thead className="text-[#57534e]">
                <tr>
                  <th className={CELL}>Kdy</th>
                  <th className={CELL}>Dotaz</th>
                  <th className={CELL}>Nalezeno</th>
                  <th className={CELL}>Kdo</th>
                </tr>
              </thead>
              <tbody>
                {searches.data.recent.map((search) => (
                  <tr key={search.id}>
                    <td className={`${CELL} whitespace-nowrap`}>
                      {dateFormat.format(new Date(search.createdAt))}
                    </td>
                    <td className={CELL}>{search.query}</td>
                    <td
                      className={`${CELL} ${
                        search.total === 0 ? "font-medium text-[#b45309]" : ""
                      }`}
                    >
                      {search.total}
                    </td>
                    <td className={CELL}>
                      {search.companyName ? (
                        <>
                          {search.companyName}
                          <span className="block text-xs text-[#57534e]">
                            {[search.contactName, search.email]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </>
                      ) : (
                        TIER_LABEL[search.tier]
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
