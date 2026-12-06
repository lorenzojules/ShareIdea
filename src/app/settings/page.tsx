import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { formatDate } from "@/lib/format";
import { btnDanger, btnSecondary, card } from "@/components/ui";
import { ProfileForm } from "./profile-form";
import { cancelDeletion, requestDeletion } from "./profile-actions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { supabase, userId } = await requireUser();
  const { locale, t } = await getDictionary();
  const [{ data: deletion }, { data: donations }, { data: customer }] = await Promise.all([
    supabase.from("account_deletion_requests").select("scheduled_for").eq("user_id", userId).maybeSingle(),
    supabase.rpc("my_donations"),
    supabase.rpc("my_stripe_customer"),
  ]);
  const money = (cents: number, cur: string) => new Intl.NumberFormat(locale, { style: "currency", currency: cur }).format(cents / 100);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <h1 className="text-2xl font-bold">{t.settings.title}</h1>
      <ProfileForm userId={userId} from="settings" />
      <section className={`${card} space-y-3`}>
        <h2 className="font-semibold">{t.donate.yours}</h2>
        {donations && donations.length > 0 ? (
          <ul className="divide-y divide-slate-100 text-sm">
            {donations.map((d, i) => (
              <li key={i} className="flex justify-between py-2">
                <span>{formatDate(d.created_at, locale)}{d.recurring ? ` · ${t.donate.monthly}` : ""}</span>
                <span className="tabular-nums">{money(d.amount_cents, d.currency)}{d.status === "refunded" ? ` · ${t.donate.refunded}` : ""}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">{t.donate.none} <a href="/donate" className="text-indigo-700 hover:underline">{t.donate.nav}</a></p>
        )}
        {customer && (
          <form action="/donate/portal" method="post"><button className={btnSecondary}>{t.donate.manage}</button></form>
        )}
      </section>
      <section className={`${card} space-y-3`}>
        <h2 className="font-semibold">{t.settings.data}</h2>
        <a href="/settings/export" className={btnSecondary} download>{t.settings.export}</a>
        <p className="text-sm text-slate-600">{t.settings.deleteHint}</p>
        {deletion ? (
          <form action={cancelDeletion} className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-red-700">{t.settings.deletionScheduled} {formatDate(deletion.scheduled_for, locale)}</span>
            <button className={btnSecondary}>{t.settings.cancelDelete}</button>
          </form>
        ) : (
          <form action={requestDeletion}><button className={btnDanger}>{t.settings.deleteRequest}</button></form>
        )}
      </section>
    </div>
  );
}
