"use client";

import { useEffect, useState, useTransition } from "react";
import type { GaAccount } from "@/lib/google-analytics";
import { contentInput } from "../_components/content-save-bar";
import { disconnectGoogleAction, loadStreamsAction } from "./google-actions";

export type GoogleState =
  | { status: "not-configured" }
  | { status: "disconnected"; notice?: string }
  | { status: "connected"; accounts: GaAccount[] }
  | { status: "error"; message: string };

const NOTICE_SECONDS = 20;

const button =
  "h-9 rounded-[4px] border border-[#e2ddd5] bg-white px-3 text-sm font-semibold";

/**
 * Connects the measuring code through the Google Analytics account of the admin:
 * sign in, pick the account and the site, and the measurement ID is filled in.
 * The ID itself is never shown.
 */
export function GooglePicker({
  google,
  onPick,
}: {
  google: GoogleState;
  onPick: (measurementId: string) => void;
}) {
  const [accountId, setAccountId] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [connected, setConnected] = useState(false);
  const [notice, setNotice] = useState("");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = setTimeout(() => setNotice(""), NOTICE_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [notice]);

  if (google.status === "not-configured") {
    return (
      <p className="text-xs text-[#57534e]">
        Přihlášení ke Googlu zapnete nastavením proměnných
        GOOGLE_OAUTH_CLIENT_ID a GOOGLE_OAUTH_CLIENT_SECRET (přihlašovací údaje
        OAuth z Google Cloud).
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
            Přihlásit se ke Google Analytics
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
    setMessage("");
    if (!id) {
      return;
    }
    startTransition(async () => {
      const result = await loadStreamsAction(id);
      if (result.status !== "ok") {
        setMessage(
          result.status === "expired"
            ? "Přihlášení vypršelo, přihlaste se znovu."
            : result.message,
        );
        return;
      }
      const stream = result.data[0];
      if (!stream) {
        setMessage("Tato stránka nemá žádný webový datový tok.");
        return;
      }
      onPick(stream.measurementId);
      setConnected(true);
      setNotice("Kód měření je připojen. Nezapomeňte změny uložit.");
    });
  };

  return (
    <div className="flex flex-col gap-2">
      {!connected &&
        (google.accounts.length === 0 ? (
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
                Stránka
                <select
                  className={contentInput}
                  value={propertyId}
                  onChange={(event) => selectProperty(event.target.value)}
                >
                  <option value="">Vyberte stránku</option>
                  {account.properties.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        ))}

      {isPending && <p className="text-sm">Načítám…</p>}
      {message && (
        <p role="alert" className="text-sm text-[#b91c1c]">
          {message}
        </p>
      )}
      {notice && <output className="text-sm text-[#166534]">{notice}</output>}

      <div>
        <button
          type="button"
          className={button}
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
