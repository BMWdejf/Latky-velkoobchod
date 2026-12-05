export const dynamic = "force-dynamic";

import Link from "next/link";
import {
  type AdminLog,
  type AdminLogQuery,
  type AdminLogStats,
  fetchAdminLogStats,
  fetchAdminLogs,
} from "@/lib/admin-api";
import { requireAdminUser } from "@/lib/admin-session";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const DIRECTIONS = [
  { value: "", label: "Vše" },
  { value: "in", label: "Příchozí (web → API)" },
  { value: "out", label: "Odchozí (API → Flexibee)" },
];

const OUTCOMES = [
  { value: "", label: "Vše" },
  { value: "ok", label: "Úspěšné" },
  { value: "error", label: "Chyby" },
];

/** Traffic log: every request the API handled and every call it made to Flexibee. */
export default async function AdminLogsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await requireAdminUser();

  const query = parseQuery(await searchParams);
  const [result, stats] = await Promise.all([
    fetchAdminLogs(query),
    fetchAdminLogStats(),
  ]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <header>
        <h1 className="font-[family-name:var(--font-newsreader)] text-[26px] leading-8 text-[#1c1917]">
          Provoz API
        </h1>
        <p className="mt-1 text-sm text-[#57534e]">
          Dotazy a odpovědi API a volání Flexibee. Hesla, tokeny a klíče jsou
          skryté, dlouhé odpovědi zkrácené. Záznamy se po 30 dnech mažou.
        </p>
      </header>

      {stats.status === "ok" ? <StatsRow stats={stats.data} /> : null}

      <form method="get" className="flex flex-wrap items-end gap-3 text-sm">
        <Select name="direction" label="Směr" value={query.direction} options={DIRECTIONS} />
        <Select name="outcome" label="Výsledek" value={query.outcome} options={OUTCOMES} />
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="text-xs text-[#57534e]">Hledat (URL, tělo)</span>
          <input
            type="search"
            name="q"
            defaultValue={query.q}
            maxLength={100}
            className="h-9 rounded-[4px] border border-[#e2ddd5] bg-white px-2"
          />
        </label>
        <button
          type="submit"
          className="h-9 rounded-[4px] bg-[#1c1917] px-4 text-white"
        >
          Filtrovat
        </button>
      </form>

      {result.status !== "ok" ? (
        <p
          role="alert"
          className="rounded-[4px] border border-[#e2ddd5] bg-white p-3 text-sm"
        >
          {result.status === "unauthorized"
            ? "API odmítla token. Zkontrolujte ADMIN_TOKEN ve www a v API."
            : "API nebo databáze není dostupná, nebo admin není nakonfigurovaný."}
        </p>
      ) : result.data.items.length === 0 ? (
        <p className="text-sm text-[#57534e]">Žádné záznamy.</p>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {result.data.items.map((log) => (
              <LogRow key={log.id} log={log} />
            ))}
          </ul>
          {result.data.nextBefore ? (
            <Link
              href={`/admin/logy?${toParams({ ...query, before: result.data.nextBefore })}`}
              className="self-start text-sm underline"
            >
              Starší záznamy
            </Link>
          ) : null}
        </>
      )}
    </div>
  );
}

const StatsRow = ({ stats }: { stats: AdminLogStats }) => {
  const errorRate =
    stats.total > 0 ? Math.round((stats.errors / stats.total) * 1000) / 10 : 0;
  const tiles = [
    { label: "Požadavků", value: String(stats.total) },
    {
      label: "Příchozí / odchozí",
      value: `${stats.incoming} / ${stats.outgoing}`,
    },
    {
      label: "Chyby",
      value: `${stats.errors} (${errorRate} %)`,
      alert: stats.errors > 0,
    },
    { label: "Průměrná odezva", value: `${stats.avgMs} ms` },
    { label: "95. percentil", value: `${stats.p95Ms} ms` },
  ];

  return (
    <section aria-label={`Souhrn za posledních ${stats.hours} hodin`}>
      <p className="mb-2 text-xs text-[#57534e]">
        Za posledních {stats.hours} hodin
      </p>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="rounded-[4px] border border-[#e2ddd5] bg-white p-3"
          >
            <dt className="text-xs text-[#57534e]">{tile.label}</dt>
            <dd
              className={`mt-1 text-lg font-semibold ${tile.alert ? "text-[#b91c1c]" : "text-[#1c1917]"}`}
            >
              {tile.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

const Select = ({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value?: string;
  options: Array<{ value: string; label: string }>;
}) => (
  <label className="flex flex-col gap-1">
    <span className="text-xs text-[#57534e]">{label}</span>
    <select
      name={name}
      defaultValue={value ?? ""}
      className="h-9 rounded-[4px] border border-[#e2ddd5] bg-white px-2"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </label>
);

const LogRow = ({ log }: { log: AdminLog }) => {
  const failed = log.error !== null || log.status === null || log.status >= 400;

  return (
    <li className="rounded-[4px] border border-[#e2ddd5] bg-white">
      <details>
        <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 p-3 text-sm">
          <span className="text-xs text-[#57534e]">
            {new Date(log.createdAt).toLocaleString("cs-CZ")}
          </span>
          <span className="rounded-[3px] bg-[#f3efe8] px-1.5 text-xs">
            {log.direction === "in" ? "příchozí" : "odchozí"}
          </span>
          <span className="font-mono text-xs font-semibold">{log.method}</span>
          <span className="min-w-0 flex-1 break-all font-mono text-xs">
            {log.url}
          </span>
          <span
            className={`font-mono text-xs font-semibold ${failed ? "text-[#b91c1c]" : "text-[#15803d]"}`}
          >
            {log.status ?? "—"}
          </span>
          <span className="text-xs text-[#57534e]">{log.durationMs} ms</span>
        </summary>
        <div className="flex flex-col gap-3 border-t border-[#e2ddd5] p-3">
          {log.ip ? <Detail title="IP" body={log.ip} /> : null}
          {log.error ? <Detail title="Chyba" body={log.error} /> : null}
          <Detail title="Dotaz" body={log.requestBody} />
          <Detail title="Odpověď" body={log.responseBody} />
        </div>
      </details>
    </li>
  );
};

const Detail = ({ title, body }: { title: string; body: string | null }) => (
  <div>
    <h2 className="mb-1 text-xs font-semibold text-[#57534e]">{title}</h2>
    {body ? (
      <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-[4px] bg-[#faf8f4] p-2 font-mono text-xs">
        {pretty(body)}
      </pre>
    ) : (
      <p className="text-xs text-[#57534e]">Prázdné</p>
    )}
  </div>
);

/** Indents JSON bodies; truncated or plain-text bodies are shown as they are. */
const pretty = (body: string): string => {
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
};

const toParams = (query: AdminLogQuery): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value) {
      params.set(key, value);
    }
  }
  return params.toString();
};

const parseQuery = (
  params: Record<string, string | string[] | undefined>,
): AdminLogQuery => {
  const text = (name: string): string | undefined => {
    const value = params[name];
    return typeof value === "string" && value.trim() !== ""
      ? value.trim().slice(0, 100)
      : undefined;
  };
  const direction = text("direction");
  const outcome = text("outcome");
  const before = text("before");

  return {
    direction: direction === "in" || direction === "out" ? direction : undefined,
    outcome: outcome === "ok" || outcome === "error" ? outcome : undefined,
    q: text("q"),
    before: before && /^\d+$/.test(before) ? before : undefined,
  };
};
