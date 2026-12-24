"use client";

import { useActionState, useState } from "react";
import type { AdsAccount } from "@/lib/google-ads";
import type { GaAccount } from "@/lib/google-analytics";
import type { MetaAccount } from "@/lib/meta-ads";
import type { TrackingSettings } from "@/lib/site-content";
import type { SklikAccount } from "@/lib/sklik";
import { ContentSaveBar, contentInput } from "../_components/content-save-bar";
import type { SaveState } from "../actions";
import { saveContentAction } from "../content-actions";
import { AdsPicker } from "./ads-picker";
import type { ConnectState } from "./connect-panel";
import { GooglePicker } from "./google-picker";
import { MetaPicker } from "./meta-picker";
import { SklikPicker } from "./sklik-picker";

const initialState: SaveState = { status: "idle" };

type Field = {
  name: Exclude<keyof TrackingSettings, "bannerTitle" | "bannerText">;
  label: string;
  placeholder: string;
};

// The IDs are filled in by signing in to each service. The fields below are a
// fallback for a server where Google or Meta sign-in is not configured.
const ADS_FIELDS: Field[] = [
  { name: "googleAdsId", label: "ID konverzí", placeholder: "AW-123456789" },
  {
    name: "googleAdsOrderLabel",
    label: "Štítek konverze „objednávka“",
    placeholder: "AbC-D_efG123",
  },
  {
    name: "googleAdsLeadLabel",
    label: "Štítek konverze „poptávka a registrace“",
    placeholder: "AbC-D_efG123",
  },
];

const META_FIELDS: Field[] = [
  { name: "metaPixelId", label: "ID pixelu", placeholder: "123456789012345" },
];

// Sklik's API does not return the retargeting ID, so it is always typed in.
const SKLIK_FIELDS: Field[] = [
  {
    name: "sklikRetargetingId",
    label: "ID retargetingu",
    placeholder: "123456",
  },
];

export type Connections = {
  google: ConnectState<GaAccount>;
  ads: ConnectState<AdsAccount>;
  meta: ConnectState<MetaAccount>;
  sklik: ConnectState<SklikAccount>;
};

const section =
  "flex flex-col gap-3 rounded-[8px] border border-[#e2ddd5] bg-white p-4";

export function TrackingForm({
  tracking,
  connections: { google, ads, meta, sklik },
}: {
  tracking: TrackingSettings;
  connections: Connections;
}) {
  const [state, formAction, isPending] = useActionState(
    saveContentAction,
    initialState,
  );
  const [values, setValues] = useState(tracking);
  const set = (name: keyof TrackingSettings, value: string) =>
    setValues((current) => ({ ...current, [name]: value }));
  const merge = (picked: Partial<TrackingSettings>) =>
    setValues((current) => ({ ...current, ...picked }));
  const inputs = (fields: Field[]) =>
    fields.map((field) => (
      <label key={field.name} className="flex flex-col gap-1 text-sm">
        {field.label}
        <input
          className={contentInput}
          value={values[field.name]}
          placeholder={field.placeholder}
          onChange={(event) => set(field.name, event.target.value.trim())}
        />
      </label>
    ));

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input
        type="hidden"
        name="content"
        value={JSON.stringify({ tracking: values })}
      />

      <section className={section}>
        <h2 className="font-semibold">Google Analytics 4</h2>
        <GooglePicker
          google={google}
          onPick={(measurementId) => set("ga4Id", measurementId)}
        />
      </section>

      <section className={section}>
        <h2 className="font-semibold">Google Ads</h2>
        {ads.status === "not-configured" ? (
          inputs(ADS_FIELDS)
        ) : (
          <AdsPicker ads={ads} onPick={merge} />
        )}
      </section>

      <section className={section}>
        <h2 className="font-semibold">Meta (Facebook, Instagram)</h2>
        {meta.status === "not-configured" ? (
          inputs(META_FIELDS)
        ) : (
          <MetaPicker meta={meta} onPick={(id) => set("metaPixelId", id)} />
        )}
      </section>

      <section className={section}>
        <h2 className="font-semibold">Sklik (Seznam)</h2>
        {inputs(SKLIK_FIELDS)}
        {sklik.status !== "not-configured" && (
          <SklikPicker sklik={sklik} onPick={merge} />
        )}
      </section>

      <section className={section}>
        <h2 className="font-semibold">Text cookie lišty</h2>
        <label className="flex flex-col gap-1 text-sm">
          Nadpis
          <input
            className={contentInput}
            value={values.bannerTitle}
            onChange={(event) => set("bannerTitle", event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Text
          <textarea
            rows={3}
            maxLength={600}
            className={contentInput}
            value={values.bannerText}
            onChange={(event) => set("bannerText", event.target.value)}
          />
        </label>
      </section>

      <ContentSaveBar state={state} isPending={isPending} />
    </form>
  );
}
