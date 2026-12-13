"use client";

import { useActionState, useRef, useState } from "react";
import type { ContentLink, FooterContent } from "@/lib/site-content";
import { ContentSaveBar, contentInput } from "../_components/content-save-bar";
import { RichTextEditor } from "../_components/rich-text-editor";
import type { SaveState } from "../actions";
import { saveContentAction } from "../content-actions";

const initialState: SaveState = { status: "idle" };
const section =
  "flex flex-col gap-3 rounded-[8px] border border-[#e2ddd5] bg-white p-4";
const smallButton =
  "rounded-[4px] bg-[#f4ece8] px-3 py-1.5 text-sm font-semibold text-[#414845] disabled:opacity-40";

/** Rows get an id so that removing one does not move editor text to another. */
type Keyed<T> = T & { id: number };

export function FooterForm({ footer }: { footer: FooterContent }) {
  const [state, formAction, isPending] = useActionState(
    saveContentAction,
    initialState,
  );
  const nextId = useRef(footer.columns.length + footer.links.length);
  const newId = () => {
    nextId.current += 1;
    return nextId.current;
  };
  const [cta, setCta] = useState(footer.cta);
  const [columns, setColumns] = useState<
    Keyed<FooterContent["columns"][number]>[]
  >(() => footer.columns.map((column, id) => ({ ...column, id })));
  const [links, setLinks] = useState<Keyed<ContentLink>[]>(() =>
    footer.links.map((link, index) => ({
      ...link,
      id: footer.columns.length + index,
    })),
  );
  const [bottomHtml, setBottomHtml] = useState(footer.bottomHtml);
  const [showCurrency, setShowCurrency] = useState(footer.showCurrency);

  const patchColumn = (
    id: number,
    patch: Partial<FooterContent["columns"][number]>,
  ) =>
    setColumns((rows) =>
      rows.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  const moveColumn = (index: number, step: -1 | 1) =>
    setColumns((rows) => {
      const next = [...rows];
      const [moved] = next.splice(index, 1);
      if (moved) {
        next.splice(index + step, 0, moved);
      }
      return next;
    });
  const patchLink = (id: number, patch: Partial<ContentLink>) =>
    setLinks((rows) =>
      rows.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  const patchButton = (index: number, patch: Partial<ContentLink>) =>
    setCta((current) => ({
      ...current,
      buttons: current.buttons.map((button, i) =>
        i === index ? { ...button, ...patch } : button,
      ),
    }));

  const content = JSON.stringify({
    footer: {
      cta,
      columns: columns.map(({ title, html }) => ({ title, html })),
      bottomHtml,
      showCurrency,
      links: links.map(({ label, href }) => ({ label, href })),
    },
  });

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <input type="hidden" name="content" value={content} />

      <section className={section}>
        <h2 className="font-semibold">Horní blok s tlačítky</h2>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={cta.visible}
            onChange={(event) =>
              setCta({ ...cta, visible: event.target.checked })
            }
          />
          Zobrazovat
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Nadtitulek
          <input
            className={contentInput}
            value={cta.eyebrow}
            onChange={(event) =>
              setCta({ ...cta, eyebrow: event.target.value })
            }
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Nadpis
          <input
            className={contentInput}
            value={cta.title}
            onChange={(event) => setCta({ ...cta, title: event.target.value })}
          />
        </label>
        <RichTextEditor
          label="Text bloku"
          value={footer.cta.text}
          onChange={(text) => setCta((current) => ({ ...current, text }))}
        />
        {cta.buttons.map((button, index) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: always the same two buttons
            key={index}
            className="grid gap-2 sm:grid-cols-2"
          >
            <input
              aria-label={`Text tlačítka ${index + 1}`}
              className={contentInput}
              value={button.label}
              onChange={(event) =>
                patchButton(index, { label: event.target.value })
              }
            />
            <input
              aria-label={`Odkaz tlačítka ${index + 1}`}
              placeholder="Odkaz (prázdné = neaktivní tlačítko)"
              className={contentInput}
              value={button.href}
              onChange={(event) =>
                patchButton(index, { href: event.target.value })
              }
            />
          </div>
        ))}
      </section>

      {columns.map((column, index) => (
        <section key={column.id} className={section}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Sloupec {index + 1}</h2>
            <div className="flex gap-2">
              <button
                type="button"
                className={smallButton}
                disabled={index === 0}
                onClick={() => moveColumn(index, -1)}
              >
                Posunout vlevo
              </button>
              <button
                type="button"
                className={smallButton}
                disabled={index === columns.length - 1}
                onClick={() => moveColumn(index, 1)}
              >
                Posunout vpravo
              </button>
              <button
                type="button"
                className={smallButton}
                onClick={() =>
                  setColumns((rows) =>
                    rows.filter((row) => row.id !== column.id),
                  )
                }
              >
                Odebrat
              </button>
            </div>
          </div>
          <input
            aria-label={`Nadpis sloupce ${index + 1}`}
            className={contentInput}
            value={column.title}
            onChange={(event) =>
              patchColumn(column.id, { title: event.target.value })
            }
          />
          <RichTextEditor
            label={`Obsah sloupce ${index + 1}`}
            value={column.html}
            onChange={(html) => patchColumn(column.id, { html })}
          />
        </section>
      ))}
      <button
        type="button"
        className={`${smallButton} self-start`}
        disabled={columns.length >= 6}
        onClick={() =>
          setColumns((rows) => [...rows, { id: newId(), title: "", html: "" }])
        }
      >
        Přidat sloupec
      </button>

      <section className={section}>
        <h2 className="font-semibold">Spodní řádek</h2>
        <p className="text-sm text-[#57534e]">
          Zápis {"{rok}"} se na webu nahradí aktuálním rokem.
        </p>
        <RichTextEditor
          label="Spodní řádek"
          value={footer.bottomHtml}
          onChange={setBottomHtml}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={showCurrency}
            onChange={(event) => setShowCurrency(event.target.checked)}
          />
          Zobrazovat přepínač měny
        </label>
        <h3 className="text-sm font-semibold">Odkazy</h3>
        {links.map((link, index) => (
          <div key={link.id} className="flex flex-col gap-2 sm:flex-row">
            <input
              aria-label={`Text odkazu ${index + 1}`}
              className={contentInput}
              value={link.label}
              onChange={(event) =>
                patchLink(link.id, { label: event.target.value })
              }
            />
            <input
              aria-label={`Adresa odkazu ${index + 1}`}
              className={contentInput}
              value={link.href}
              onChange={(event) =>
                patchLink(link.id, { href: event.target.value })
              }
            />
            <button
              type="button"
              className={smallButton}
              onClick={() =>
                setLinks((rows) => rows.filter((row) => row.id !== link.id))
              }
            >
              Odebrat
            </button>
          </div>
        ))}
        <button
          type="button"
          className={`${smallButton} self-start`}
          disabled={links.length >= 8}
          onClick={() =>
            setLinks((rows) => [...rows, { id: newId(), label: "", href: "/" }])
          }
        >
          Přidat odkaz
        </button>
      </section>

      <ContentSaveBar state={state} isPending={isPending} />
    </form>
  );
}
