import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n";
import { donationConfig } from "@/lib/stripe/config";
import { card } from "@/components/ui";
import { DonateForm } from "./donate-form";

export const metadata: Metadata = { title: "Donate" };

export default async function DonatePage({ searchParams }: PageProps<"/donate">) {
  const { t } = await getDictionary();
  const { canceled } = await searchParams;
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{t.donate.title}</h1>
        <p className="mt-2 text-slate-600">{t.donate.lead}</p>
      </div>
      {canceled && <p role="status" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">{t.donate.canceled}</p>}
      {donationConfig().checkoutEnabled ? <DonateForm t={t.donate} /> : <p className={card}>{t.donate.disabled}</p>}
      <div className="space-y-2 text-sm text-slate-600">
        <p>{t.donate.noPerks}</p>
        <p>{t.donate.tax}</p>
      </div>
    </div>
  );
}
