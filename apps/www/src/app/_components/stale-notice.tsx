import { Info } from "lucide-react";

/**
 * Shown above data that comes from the last saved copy because the API did not
 * answer: prices and stock can be a little out of date.
 */
export function StaleNotice({ className }: { className?: string }) {
  return (
    <output
      className={`flex items-start gap-2 rounded-sm border border-hairline bg-card px-4 py-3 text-sm text-foreground ${className ?? ""}`}
    >
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-brand" />
      <span>
        Zobrazujeme naposledy uložené údaje, aktuální data se právě nepodařilo
        načíst. Ceny a skladová dostupnost mohou být neaktuální.
      </span>
    </output>
  );
}
