import type { SaveState } from "../actions";

export const contentInput =
  "w-full rounded-[4px] border border-[#e2ddd5] bg-white px-2 py-1.5 text-sm";

export function ContentSaveBar({
  state,
  isPending,
}: {
  state: SaveState;
  isPending: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="submit"
        disabled={isPending}
        className="h-10 rounded-[4px] bg-[#052920] px-4 text-sm font-semibold text-white disabled:opacity-60"
      >
        {isPending ? "Ukládám…" : "Uložit"}
      </button>
      <output className="text-sm">
        {state.status === "saved" && "Uloženo."}
        {state.status === "error" && (
          <span className="text-[#b91c1c]">{state.message}</span>
        )}
      </output>
    </div>
  );
}
