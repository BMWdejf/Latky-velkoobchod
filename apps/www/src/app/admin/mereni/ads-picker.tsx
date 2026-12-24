"use client";

import { useState } from "react";
import type { AdsAccount, AdsConversion } from "@/lib/google-ads";
import type { TrackingSettings } from "@/lib/site-content";
import { loadAdsConversionsAction } from "./connect-actions";
import {
  ConnectFooter,
  type ConnectState,
  connectButton,
  Select,
  SignedOut,
  useConnector,
} from "./connect-panel";

/** Picks the Google Ads account and which conversion measures what. */
export function AdsPicker({
  ads,
  onPick,
}: {
  ads: Exclude<ConnectState<AdsAccount>, { status: "not-configured" }>;
  onPick: (values: Partial<TrackingSettings>) => void;
}) {
  const [accountId, setAccountId] = useState("");
  const [conversions, setConversions] = useState<AdsConversion[] | null>(null);
  const [order, setOrder] = useState("");
  const [lead, setLead] = useState("");
  const connector = useConnector();

  if (ads.status !== "connected") {
    return (
      <SignedOut
        state={ads}
        signIn={
          <a
            href="/admin/mereni/google?sluzba=ads"
            className={`${connectButton} inline-flex items-center`}
          >
            Přihlásit se ke Google Ads
          </a>
        }
      />
    );
  }

  const selectAccount = (id: string) => {
    setAccountId(id);
    setConversions(null);
    setOrder("");
    setLead("");
    const account = ads.accounts.find((item) => item.id === id);
    if (account) {
      connector.load(() => loadAdsConversionsAction(account), setConversions);
    }
  };

  const pick = (
    field: "googleAdsOrderLabel" | "googleAdsLeadLabel",
    label: string,
  ) => {
    const conversion = conversions?.find((item) => item.label === label);
    if (conversion) {
      onPick({
        googleAdsId: conversion.conversionId,
        [field]: conversion.label,
      });
      connector.done();
    }
  };

  const options = (conversions ?? []).map((item) => ({
    value: item.label,
    label: item.name,
  }));

  return (
    <div className="flex flex-col gap-2">
      {ads.accounts.length === 0 ? (
        <p className="text-sm">
          V tomto Google účtu není žádný aktivní účet Google Ads.
        </p>
      ) : (
        <Select
          label="Účet"
          placeholder="Vyberte účet"
          value={accountId}
          options={ads.accounts.map((item) => ({
            value: item.id,
            label: item.name,
          }))}
          onChange={selectAccount}
        />
      )}
      {conversions &&
        (conversions.length === 0 ? (
          <p className="text-sm">
            V účtu není žádná webová konverze. Vytvořte ji v Google Ads v sekci
            Cíle → Konverze.
          </p>
        ) : (
          <>
            <Select
              label="Konverze „objednávka“"
              placeholder="Nevybráno"
              value={order}
              options={options}
              onChange={(value) => {
                setOrder(value);
                pick("googleAdsOrderLabel", value);
              }}
            />
            <Select
              label="Konverze „poptávka a registrace“"
              placeholder="Nevybráno"
              value={lead}
              options={options}
              onChange={(value) => {
                setLead(value);
                pick("googleAdsLeadLabel", value);
              }}
            />
          </>
        ))}
      <ConnectFooter service="ads" connector={connector} />
    </div>
  );
}
