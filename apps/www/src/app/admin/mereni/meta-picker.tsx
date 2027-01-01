"use client";

import { useState } from "react";
import type { MetaAccount } from "@/lib/meta-ads";
import {
  ConnectFooter,
  type ConnectState,
  connectButton,
  Select,
  SignedOut,
  useConnector,
} from "./connect-panel";

/** Picks the Meta ad account and its pixel. */
export function MetaPicker({
  meta,
  onPick,
}: {
  meta: Exclude<ConnectState<MetaAccount>, { status: "not-configured" }>;
  onPick: (pixelId: string) => void;
}) {
  const [accountId, setAccountId] = useState("");
  const [pixelId, setPixelId] = useState("");
  const connector = useConnector();

  if (meta.status !== "connected") {
    return (
      <SignedOut
        state={meta}
        signIn={
          <a
            href="/admin/mereni/meta"
            className={`${connectButton} inline-flex items-center`}
          >
            Přihlásit se k Facebooku
          </a>
        }
      />
    );
  }

  const account = meta.accounts.find((item) => item.id === accountId);

  return (
    <div className="flex flex-col gap-2">
      {meta.accounts.length === 0 ? (
        <p className="text-sm">
          Na tomto účtu není žádný reklamní účet s pixelem. Vytvořte pixel v
          Meta Events Manageru.
        </p>
      ) : (
        <Select
          label="Účet"
          placeholder="Vyberte účet"
          value={accountId}
          options={meta.accounts.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
          onChange={(value) => {
            setAccountId(value);
            setPixelId("");
          }}
        />
      )}
      {account && (
        <Select
          label="Pixel"
          placeholder="Vyberte pixel"
          value={pixelId}
          options={account.pixels.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
          onChange={(value) => {
            setPixelId(value);
            if (value) {
              onPick(value);
              connector.done();
            }
          }}
        />
      )}
      <ConnectFooter service="meta" connector={connector} />
    </div>
  );
}
