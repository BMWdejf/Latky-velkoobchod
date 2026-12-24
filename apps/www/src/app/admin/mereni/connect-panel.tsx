"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useState,
  useTransition,
} from "react";
import type { ApiResult } from "@/lib/api-result";
import { contentInput } from "../_components/content-save-bar";
import { disconnectAction } from "./connect-actions";

export type ConnectState<T> =
  | { status: "not-configured" }
  | { status: "disconnected"; notice?: string }
  | { status: "connected"; accounts: T[] }
  | { status: "error"; message: string };

const NOTICE_SECONDS = 20;

export const connectButton =
  "h-9 rounded-[4px] border border-[#e2ddd5] bg-white px-3 text-sm font-semibold";

/** Loading and messages shared by the pickers of all services. */
export const useConnector = () => {
  const [notice, setNotice] = useState("");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = setTimeout(() => setNotice(""), NOTICE_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [notice]);

  const load = <T,>(
    request: () => Promise<ApiResult<T>>,
    onData: (data: T) => void,
  ) => {
    setMessage("");
    startTransition(async () => {
      const result = await request();
      if (result.status === "ok") {
        onData(result.data);
      } else {
        setMessage(
          result.status === "expired"
            ? "Přihlášení vypršelo, přihlaste se znovu."
            : result.message,
        );
      }
    });
  };

  const done = useCallback(
    () => setNotice("Kód měření je připojen. Nezapomeňte změny uložit."),
    [],
  );

  return { notice, message, setMessage, isPending, load, done };
};

/** Status lines and the disconnect button under a connected service. */
export function ConnectFooter({
  service,
  connector,
}: {
  service: Parameters<typeof disconnectAction>[0];
  connector: ReturnType<typeof useConnector>;
}) {
  return (
    <>
      {connector.isPending && <p className="text-sm">Načítám…</p>}
      {connector.message && (
        <p role="alert" className="text-sm text-[#b91c1c]">
          {connector.message}
        </p>
      )}
      {connector.notice && (
        <output className="text-sm text-[#166534]">{connector.notice}</output>
      )}
      <div>
        <button
          type="button"
          className={connectButton}
          onClick={async () => {
            await disconnectAction(service);
            window.location.assign("/admin/mereni");
          }}
        >
          Odpojit účet
        </button>
      </div>
    </>
  );
}

/** What a service shows before it is connected. */
export function SignedOut<T>({
  state,
  signIn,
}: {
  state: Exclude<ConnectState<T>, { status: "connected" | "not-configured" }>;
  signIn: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div>{signIn}</div>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-[#b91c1c]">
          {state.message}
        </p>
      )}
      {state.status === "disconnected" && state.notice && (
        <p className="text-sm text-[#57534e]">{state.notice}</p>
      )}
    </div>
  );
}

export function Select({
  label,
  placeholder,
  value,
  options,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <select
        className={contentInput}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
