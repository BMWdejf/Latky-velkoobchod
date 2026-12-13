"use client";

import { useActionState, useState } from "react";
import type { LegalPage } from "@/lib/site-content";
import { ContentSaveBar, contentInput } from "../_components/content-save-bar";
import { RichTextEditor } from "../_components/rich-text-editor";
import type { SaveState } from "../actions";
import { saveContentAction } from "../content-actions";

const initialState: SaveState = { status: "idle" };

export function LegalPageForm({
  part,
  name,
  page,
}: {
  part: "privacy" | "terms";
  name: string;
  page: LegalPage;
}) {
  const [state, formAction, isPending] = useActionState(
    saveContentAction,
    initialState,
  );
  const [title, setTitle] = useState(page.title);
  const [html, setHtml] = useState(page.html);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input
        type="hidden"
        name="content"
        value={JSON.stringify({ [part]: { title, html } })}
      />
      <input
        aria-label={`Nadpis stránky ${name}`}
        className={contentInput}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <RichTextEditor
        label={`Text stránky ${name}`}
        value={page.html}
        onChange={setHtml}
        tall
      />
      <ContentSaveBar state={state} isPending={isPending} />
    </form>
  );
}
