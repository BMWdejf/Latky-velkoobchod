import type { ReactNode } from "react";
import { SiteFooter } from "../_components/site-footer";
import { SiteHeader } from "../_components/site-header";

/** Page frame of the customer sign-in pages: header, a narrow card, footer. */
export function AuthShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <SiteHeader />
      <main className="flex flex-1 justify-center bg-[#fff8f5] px-4 py-12">
        <div className="flex h-fit w-full max-w-md flex-col gap-5 rounded-[8px] bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.08)] sm:p-8">
          <header className="flex flex-col gap-1">
            <h1 className="font-[family-name:var(--font-newsreader)] text-[28px] leading-9 text-[#052920]">
              {title}
            </h1>
            {intro ? <p className="text-sm text-[#414845]">{intro}</p> : null}
          </header>
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
