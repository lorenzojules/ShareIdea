import Link from "next/link";
import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n";
import { btnPrimary, card } from "@/components/ui";

export const metadata: Metadata = { title: "Thank you" };

// Display only. The donation is recorded by the Stripe webhook, never by this page.
export default async function ThanksPage() {
  const { t } = await getDictionary();
  return (
    <div className={`${card} mx-auto max-w-xl space-y-4 text-center`}>
      <h1 className="text-2xl font-bold">{t.donate.thanksTitle}</h1>
      <p className="text-slate-600">{t.donate.thanksBody}</p>
      <Link href="/ideas" className={btnPrimary}>{t.nav.ideas}</Link>
    </div>
  );
}
