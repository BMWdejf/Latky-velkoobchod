"use client";

import { useState } from "react";
import type { TrackingSettings } from "@/lib/site-content";
import type { SklikAccount, SklikConversion } from "@/lib/sklik";
import { contentInput } from "../_components/content-save-bar";
import {
  connectSklikAction,
  loadSklikConversionsAction,
} from "./connect-actions";
import {
  ConnectFooter,
  type ConnectState,
  connectButton,
  Select,
  SignedOut,
  useConnector,
} from "./connect-panel";

/** `userId` of the signed-in account is empty, which a select cannot hold. */
const OWN = "own";

/** Signs in to Sklik with its API token and picks the conversions. */
export function SklikPicker({
  sklik,
  onPick,
}: {
  sklik: Exclude<ConnectState<SklikAccount>, { status: "not-configured" }>;
  onPick: (values: Partial<TrackingSettings>) => void;
}) {
  const [token, setToken] = useState("");
  const [accountId, setAccountId] = useState("");
  const [conversions, setConversions] = useState<SklikConversion[] | null>(
    null,
  );
  const [order, setOrder] = useState("");
  const [lead, setLead] = useState("");
  const connector = useConnector();

  const signIn = () =>
    connector.load(
      () => connectSklikAction(token),
      () => window.location.assign("/admin/mereni"),
    );

  if (sklik.status !== "connected") {
    return (
      <div className="flex flex-col gap-2">
        <SignedOut
          state={sklik}
          signIn={
            <div className="flex flex-col gap-2">
              <label className="flex flex-col gap-1 text-sm">
                API token ze Skliku (Nastavení → Přístup k API)
                <input
                  type="password"
                  autoComplete="off"
                  className={contentInput}
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  // Enter must not save the whole tracking form.
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      signIn();
                    }
                  }}
                />
              </label>
              <div>
                <button
                  type="button"
                  className={connectButton}
                  disabled={!token.trim() || connector.isPending}
                  onClick={signIn}
                >
                  Přihlásit se ke Skliku
                </button>
              </div>
            </div>
          }
        />
        {connector.message && (
          <p role="alert" className="text-sm text-[#b91c1c]">
            {connector.message}
          </p>
        )}
      </div>
    );
  }

  const selectAccount = (id: string) => {
    setAccountId(id);
    setConversions(null);
    setOrder("");
    setLead("");
    if (id) {
      connector.load(
        () => loadSklikConversionsAction(id === OWN ? "" : id),
        setConversions,
      );
    }
  };

  const pick = (field: "sklikOrderId" | "sklikLeadId", id: string) => {
    if (id) {
      onPick({ [field]: id });
      connector.done();
    }
  };

  const options = (conversions ?? []).map((item) => ({
    value: item.id,
    label: item.name,
  }));

  return (
    <div className="flex flex-col gap-2">
      <Select
        label="Účet"
        placeholder="Vyberte účet"
        value={accountId}
        options={sklik.accounts.map((item) => ({
          value: item.userId || OWN,
          label: item.name,
        }))}
        onChange={selectAccount}
      />
      {conversions &&
        (conversions.length === 0 ? (
          <p className="text-sm">V účtu není žádná konverze.</p>
        ) : (
          <>
            <Select
              label="Konverze „objednávka“"
              placeholder="Nevybráno"
              value={order}
              options={options}
              onChange={(value) => {
                setOrder(value);
                pick("sklikOrderId", value);
              }}
            />
            <Select
              label="Konverze „poptávka a registrace“"
              placeholder="Nevybráno"
              value={lead}
              options={options}
              onChange={(value) => {
                setLead(value);
                pick("sklikLeadId", value);
              }}
            />
          </>
        ))}
      <ConnectFooter service="sklik" connector={connector} />
    </div>
  );
}
