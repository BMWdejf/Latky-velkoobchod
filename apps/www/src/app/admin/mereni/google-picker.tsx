"use client";

import { useState } from "react";
import type { GaAccount } from "@/lib/google-analytics";
import { loadStreamsAction } from "./connect-actions";
import {
  ConnectFooter,
  type ConnectState,
  connectButton,
  Select,
  SignedOut,
  useConnector,
} from "./connect-panel";

/**
 * Connects the measuring code through the Google Analytics account of the admin:
 * sign in, pick the account and the site, and the measurement ID is filled in.
 * The ID itself is never shown.
 */
export function GooglePicker({
  google,
  onPick,
}: {
  google: ConnectState<GaAccount>;
  onPick: (measurementId: string) => void;
}) {
  const [accountId, setAccountId] = useState("");
  const [propertyId, setPropertyId] = useState("");
  const [connected, setConnected] = useState(false);
  const connector = useConnector();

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
      <SignedOut
        state={google}
        signIn={
          <a
            href="/admin/mereni/google"
            className={`${connectButton} inline-flex items-center`}
          >
            Přihlásit se ke Google Analytics
          </a>
        }
      />
    );
  }

  const account = google.accounts.find((item) => item.id === accountId);

  const selectProperty = (id: string) => {
    setPropertyId(id);
    if (!id) {
      return;
    }
    connector.load(
      () => loadStreamsAction(id),
      (streams) => {
        const stream = streams[0];
        if (!stream) {
          connector.setMessage("Tato stránka nemá žádný webový datový tok.");
          return;
        }
        onPick(stream.measurementId);
        setConnected(true);
        connector.done();
      },
    );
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
            <Select
              label="Účet"
              placeholder="Vyberte účet"
              value={accountId}
              options={google.accounts.map((item) => ({
                value: item.id,
                label: item.name,
              }))}
              onChange={(value) => {
                setAccountId(value);
                selectProperty("");
              }}
            />
            {account && (
              <Select
                label="Stránka"
                placeholder="Vyberte stránku"
                value={propertyId}
                options={account.properties.map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
                onChange={selectProperty}
              />
            )}
          </>
        ))}
      <ConnectFooter service="google" connector={connector} />
    </div>
  );
}
