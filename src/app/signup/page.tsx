import Link from "next/link";
import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Join" };

export default async function SignupPage() {
  const { t } = await getDictionary();
  return (
    <div className="mx-auto max-w-sm">
      <h1 className="text-2xl font-bold">{t.auth.signupTitle}</h1>
      <p className="mt-1 text-sm text-slate-600">{t.landing.eyebrow}</p>
      <SignupForm t={t.auth} />
      <p className="mt-4 text-center text-sm text-slate-600">
        {t.auth.haveAccount} <Link href="/login" className="font-medium text-indigo-700 hover:underline">{t.nav.signIn}</Link>
      </p>
    </div>
  );
}
