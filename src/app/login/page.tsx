import Link from "next/link";
import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { card, input, label } from "@/components/ui";
import { safeNext } from "@/lib/validation";
import { login } from "./actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { t } = await getDictionary();
  const { next, error } = await searchParams;
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-bold">{t.auth.loginTitle}</h1>
      {error === "confirm" && <p role="alert" className="mt-3 text-sm text-red-700">That confirmation link is invalid or expired.</p>}
      <ActionForm action={login} className={`${card} mt-6 space-y-4`}>
        <input type="hidden" name="next" value={safeNext(next)} />
        <div>
          <label htmlFor="email" className={label}>{t.auth.email}</label>
          <input id="email" name="email" type="email" autoComplete="email" required className={input} />
        </div>
        <div>
          <label htmlFor="password" className={label}>{t.auth.password}</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className={input} />
        </div>
        <SubmitButton className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">{t.auth.login}</SubmitButton>
      </ActionForm>
      <p className="mt-4 text-center text-sm text-slate-600">
        {t.auth.noAccount} <Link href="/signup" className="font-medium text-indigo-700 hover:underline">{t.nav.join}</Link>
      </p>
    </div>
  );
}
