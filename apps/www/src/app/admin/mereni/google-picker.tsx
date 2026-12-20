"use client";

import { useState, useTransition } from "react";
import type { GaAccount, GaStream } from "@/lib/google-analytics";
import { contentInput } from "../_components/content-save-bar";
import { disconnectGoogleAction, loadStreamsAction } from "./google-actions";

export type GoogleState =
  | { status: "not-configured" }
  | { status: "disconnected"; notice?: string }
  | { status: "connected"; accounts: GaAccount[] }
  | { status: "error"; message: string };

const button =
  "h-9 rounded-[4px] border border-[#e2ddd5] bg-white px-3 text-sm font-semibold";

/** Picks a measurement ID from the Google Analytics account of the admin. */
export function GooglePicker({
  google,
  onPick,
}: {
  google: GoogleState;
  onPick: (measurementId: string) => void;
}) {
  const [accountId, setAccountId] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [streams, setStreams] = useState<GaStream[] | null>(null);
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  if (google.status === "not-configured") {
    return (
      <p className="text-xs text-[#57534e]">
        Výběr z Google Analytics zapnete nastavením proměnných
        GOOGLE_OAUTH_CLIENT_ID a GOOGLE_OAUTH_CLIENT_SECRET (přihlašovací údaje
        OAuth z Google Cloud). ID můžete mezitím vyplnit ručně.
      </p>
    );
  }

  if (google.status !== "connected") {
    return (
      <div className="flex flex-col gap-2">
        <div>
          <a
            href="/admin/mereni/google"
            className={`${button} inline-flex items-center`}
          >
            Vybrat z Google Analytics
          </a>
        </div>
        {google.status === "error" && (
          <p role="alert" className="text-sm text-[#b91c1c]">
            {google.message}
          </p>
        )}
        {google.status === "disconnected" && google.notice && (
          <p className="text-sm text-[#57534e]">{google.notice}</p>
        )}
      </div>
    );
  }

  const account = google.accounts.find((item) => item.id === accountId);

  const selectProperty = (id: string) => {
    setPropertyId(id);
    setStreams(null);
    setMessage("");
    if (!id) {
      return;
    }
    startTransition(async () => {
      const result = await loadStreamsAction(id);
      if (result.status === "ok") {
        setStreams(result.data);
        if (result.data.length === 0) {
          setMessage("Vlastnost nemá žádný webový datový tok.");
        }
      } else {
        setMessage(
          result.status === "expired"
            ? "Přihlášení vypršelo, připojte se znovu."
            : result.message,
        );
      }
    });
  };

  return (
    <div className="flex flex-col gap-2">
      {google.accounts.length === 0 ? (
        <p className="text-sm">
          V tomto Google účtu není žádný účet Google Analytics. Vytvořte ho na
          analytics.google.com a načtěte stránku znovu.
        </p>
      ) : (
        <>
          <label className="flex flex-col gap-1 text-sm">
            Účet
            <select
              className={contentInput}
              value={accountId}
              onChange={(event) => {
                setAccountId(event.target.value);
                selectProperty("");
              }}
            >
              <option value="">Vyberte účet</option>
              {google.accounts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          {account && (
            <label className="flex flex-col gap-1 text-sm">
              Vlastnost
              <select
                className={contentInput}
                value={propertyId}
                onChange={(event) => selectProperty(event.target.value)}
              >
                <option value="">Vyberte vlastnost</option>
                {account.properties.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}

      {isPending && <p className="text-sm">Načítám…</p>}
      {message && <p className="text-sm text-[#b91c1c]">{message}</p>}
      {streams && streams.length > 0 && (
        <ul className="flex flex-col gap-1">
          {streams.map((stream) => (
            <li
              key={stream.measurementId}
              className="flex flex-wrap items-center gap-2 text-sm"
            >
              <span>
                {stream.name} · <code>{stream.measurementId}</code>
                {stream.url ? ` · ${stream.url}` : ""}
              </span>
              <button
                type="button"
                className={button}
                onClick={() => onPick(stream.measurementId)}
              >
                Použít
              </button>
            </li>
          ))}
        </ul>
      )}

      <div>
        <button
          type="button"
          className="text-xs text-[#57534e] underline"
          onClick={() =>
            startTransition(async () => {
              await disconnectGoogleAction();
              window.location.assign("/admin/mereni");
            })
          }
        >
          Odpojit Google účet
        </button>
      </div>
    </div>
  );
}
