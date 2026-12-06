"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/action-form";
import { card, input } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { MAX_DOLLARS, MIN_DOLLARS, PRESETS } from "@/lib/donations";
import { startCheckout } from "./actions";

const pill =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-800 peer-checked:border-indigo-600 peer-checked:bg-indigo-50 peer-checked:text-indigo-800 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500";

export function DonateForm({ t }: { t: Dictionary["donate"] }) {
  const [state, action] = useActionState(startCheckout, null);
  const [amount, setAmount] = useState<string>("25");
  const [frequency, setFrequency] = useState<"once" | "monthly">("once");
  const suffix = frequency === "monthly" ? t.perMonth : "";

  return (
    <form action={action} className={`${card} space-y-5`}>
      <fieldset>
        <legend className="sr-only">Frequency</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["once", "monthly"] as const).map((f) => (
            <label key={f}>
              <input type="radio" name="frequency" value={f} checked={frequency === f} onChange={() => setFrequency(f)} className="peer sr-only" />
              <span className={`${pill} w-full`}>{t[f]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="sr-only">Amount in US dollars</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {PRESETS.map((p) => (
            <label key={p}>
              <input type="radio" name="amount" value={p} checked={amount === String(p)} onChange={() => setAmount(String(p))} className="peer sr-only" />
              <span className={`${pill} w-full`}>${p}{suffix}</span>
            </label>
          ))}
          <label className="col-span-2 sm:col-span-1">
            <input type="radio" name="amount" value="custom" checked={amount === "custom"} onChange={() => setAmount("custom")} className="peer sr-only" />
            <span className={`${pill} w-full`}>{t.other}</span>
          </label>
        </div>
        {amount === "custom" && (
          <div className="mt-3 flex items-center gap-2">
            <span aria-hidden className="text-slate-500">$</span>
            <input name="custom" type="number" inputMode="numeric" min={MIN_DOLLARS} max={MAX_DOLLARS} step={1} required autoFocus
              aria-label={`${t.other} (US dollars, ${MIN_DOLLARS}–${MAX_DOLLARS.toLocaleString("en-US")})`} className={`${input} max-w-40`} />
            <span className="text-sm text-slate-500">USD{suffix}</span>
          </div>
        )}
      </fieldset>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <SubmitButton className="w-full rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{t.give}</SubmitButton>
      <p className="text-xs text-slate-500">{t.secure}</p>
    </form>
  );
}
