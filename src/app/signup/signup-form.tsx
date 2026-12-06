"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/action-form";
import { card, input, label } from "@/components/ui";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import { signup } from "../login/actions";

export function SignupForm({ t }: { t: Dictionary["auth"] }) {
  const [state, action] = useActionState(signup, null);
  if (state?.ok === "check-email") {
    return <p role="status" className={`${card} mt-6 text-sm text-emerald-800`}>{t.checkEmail}</p>;
  }
  return (
    <form action={action} className={`${card} mt-6 space-y-4`}>
      <div>
        <label htmlFor="displayName" className={label}>{t.displayName}</label>
        <input id="displayName" name="displayName" required maxLength={80} autoComplete="name" className={input} />
      </div>
      <div>
        <label htmlFor="email" className={label}>{t.email}</label>
        <input id="email" name="email" type="email" required autoComplete="email" className={input} />
      </div>
      <div>
        <label htmlFor="password" className={label}>{t.password}</label>
        <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" aria-describedby="pw-hint" className={input} />
        <p id="pw-hint" className="mt-1 text-xs text-slate-500">{t.passwordHint}</p>
      </div>
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      <SubmitButton className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">{t.signup}</SubmitButton>
    </form>
  );
}
