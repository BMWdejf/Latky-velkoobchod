"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  type LucideIcon,
  Redo2,
  Underline,
  Undo2,
} from "lucide-react";
import { useState } from "react";

/**
 * WYSIWYG editor for the texts of the web. It offers only the formatting that
 * the web keeps when it sanitizes the HTML.
 */
export function RichTextEditor({
  label,
  value,
  onChange,
  tall = false,
}: {
  label: string;
  /** HTML used when the editor opens; later changes come only from typing. */
  value: string;
  onChange: (html: string) => void;
  tall?: boolean;
}) {
  const [linkDraft, setLinkDraft] = useState<string | null>(null);
  const editor = useEditor({
    immediatelyRender: false,
    content: value,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        link: { openOnClick: false, defaultProtocol: "https" },
      }),
    ],
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-label": label,
        "aria-multiline": "true",
        class: `rich-text rich-text-document p-3 text-sm outline-none ${
          tall ? "min-h-80" : "min-h-24"
        }`,
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor?.isActive("bold"),
      italic: editor?.isActive("italic"),
      underline: editor?.isActive("underline"),
      h2: editor?.isActive("heading", { level: 2 }),
      h3: editor?.isActive("heading", { level: 3 }),
      bulletList: editor?.isActive("bulletList"),
      orderedList: editor?.isActive("orderedList"),
      link: editor?.isActive("link"),
    }),
  });

  const chain = () => editor?.chain().focus();

  const tools: Array<{
    name: string;
    icon: LucideIcon;
    pressed?: boolean;
    run: () => void;
  }> = [
    {
      name: "Tučné",
      icon: Bold,
      pressed: active?.bold,
      run: () => chain()?.toggleBold().run(),
    },
    {
      name: "Kurzíva",
      icon: Italic,
      pressed: active?.italic,
      run: () => chain()?.toggleItalic().run(),
    },
    {
      name: "Podtržené",
      icon: Underline,
      pressed: active?.underline,
      run: () => chain()?.toggleUnderline().run(),
    },
    {
      name: "Nadpis",
      icon: Heading2,
      pressed: active?.h2,
      run: () => chain()?.toggleHeading({ level: 2 }).run(),
    },
    {
      name: "Podnadpis",
      icon: Heading3,
      pressed: active?.h3,
      run: () => chain()?.toggleHeading({ level: 3 }).run(),
    },
    {
      name: "Odrážky",
      icon: List,
      pressed: active?.bulletList,
      run: () => chain()?.toggleBulletList().run(),
    },
    {
      name: "Číslovaný seznam",
      icon: ListOrdered,
      pressed: active?.orderedList,
      run: () => chain()?.toggleOrderedList().run(),
    },
    {
      name: "Odkaz",
      icon: Link2,
      pressed: active?.link,
      run: () => setLinkDraft(editor?.getAttributes("link").href ?? ""),
    },
    { name: "Zpět", icon: Undo2, run: () => chain()?.undo().run() },
    { name: "Znovu", icon: Redo2, run: () => chain()?.redo().run() },
  ];

  const applyLink = () => {
    const href = linkDraft?.trim() ?? "";
    const range = chain()?.extendMarkRange("link");
    if (href === "") {
      range?.unsetLink().run();
    } else {
      range?.setLink({ href }).run();
    }
    setLinkDraft(null);
  };

  return (
    <div className="rounded-[4px] border border-[#e2ddd5] bg-white">
      <div
        role="toolbar"
        aria-label={`Formátování – ${label}`}
        className="flex flex-wrap gap-1 border-b border-[#e2ddd5] p-1"
      >
        {tools.map(({ name, icon: Icon, pressed, run }) => (
          <button
            key={name}
            type="button"
            title={name}
            aria-label={name}
            aria-pressed={pressed}
            disabled={!editor}
            onClick={run}
            className="flex size-8 items-center justify-center rounded-[4px] hover:bg-[#f4ece8] aria-pressed:bg-[#052920] aria-pressed:text-white"
          >
            <Icon className="size-4" aria-hidden="true" />
          </button>
        ))}
      </div>
      {linkDraft !== null && (
        <div className="flex gap-2 border-b border-[#e2ddd5] p-2">
          <input
            aria-label="Adresa odkazu"
            value={linkDraft}
            onChange={(event) => setLinkDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyLink();
              }
            }}
            placeholder="https://…, /soukromi, mailto:…, tel:… (prázdné = zrušit)"
            className="min-w-0 flex-1 rounded-[4px] border border-[#e2ddd5] px-2 py-1 text-sm"
          />
          <button
            type="button"
            onClick={applyLink}
            className="rounded-[4px] bg-[#052920] px-3 text-sm font-semibold text-white"
          >
            Použít
          </button>
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
