"use client";

import { useActionState, useState } from "react";
import type { TrackingSettings } from "@/lib/site-content";
import { ContentSaveBar, contentInput } from "../_components/content-save-bar";
import type { SaveState } from "../actions";
import { saveContentAction } from "../content-actions";
import { GooglePicker, type GoogleState } from "./google-picker";

const initialState: SaveState = { status: "idle" };

type Field = {
  name: Exclude<keyof TrackingSettings, "bannerTitle" | "bannerText">;
  label: string;
  placeholder: string;
};

const GROUPS: Array<{ title: string; fields: Field[] }> = [
  {
    title: "Google Analytics 4",
    // The measurement ID has no field: it is filled in by the Google sign-in.
    fields: [],
  },
  {
    title: "Google Ads",
    fields: [
      {
        name: "googleAdsId",
        label: "ID konverzí",
        placeholder: "AW-123456789",
      },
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
    ],
  },
  {
    title: "Meta (Facebook, Instagram)",
    fields: [
      {
        name: "metaPixelId",
        label: "ID pixelu",
        placeholder: "123456789012345",
      },
    ],
  },
  {
    title: "Sklik (Seznam)",
    fields: [
      {
        name: "sklikRetargetingId",
        label: "ID retargetingu",
        placeholder: "123456",
      },
      {
        name: "sklikOrderId",
        label: "ID konverze „objednávka“",
        placeholder: "100000000",
      },
      {
        name: "sklikLeadId",
        label: "ID konverze „poptávka a registrace“",
        placeholder: "100000001",
      },
    ],
  },
];

const section =
  "flex flex-col gap-3 rounded-[8px] border border-[#e2ddd5] bg-white p-4";

export function TrackingForm({
  tracking,
  google,
}: {
  tracking: TrackingSettings;
  google: GoogleState;
}) {
  const [state, formAction, isPending] = useActionState(
    saveContentAction,
    initialState,
  );
  const [values, setValues] = useState(tracking);
  const set = (name: keyof TrackingSettings, value: string) =>
    setValues((current) => ({ ...current, [name]: value }));

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input
        type="hidden"
        name="content"
        value={JSON.stringify({ tracking: values })}
      />

      {GROUPS.map((group) => (
        <section key={group.title} className={section}>
          <h2 className="font-semibold">{group.title}</h2>
          {group.fields.map((field) => (
            <label key={field.name} className="flex flex-col gap-1 text-sm">
              {field.label}
              <input
                className={contentInput}
                value={values[field.name]}
                placeholder={field.placeholder}
                onChange={(event) => set(field.name, event.target.value.trim())}
              />
            </label>
          ))}
          {group.title === "Google Analytics 4" && (
            <GooglePicker
              google={google}
              onPick={(measurementId) => set("ga4Id", measurementId)}
            />
          )}
        </section>
      ))}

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
