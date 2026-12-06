import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/lib/i18n";
import { setLocale } from "@/app/locale-actions";
import { btnGhost, btnPrimary } from "./ui";

export async function Nav() {
  const { locale, t } = await getDictionary();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub as string | undefined;

  let unread = 0;
  if (userId) {
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null);
    unread = count ?? 0;
  }

  const other = locale === "en" ? "es" : "en";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-1 px-4 py-3 sm:px-6">
        <Link href={userId ? "/feed" : "/"} className="mr-4 flex items-center gap-2 font-semibold text-slate-900">
          <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white">G</span>
          <span className="hidden sm:inline">{t.brandShort}</span>
        </Link>
        <Link href="/ideas" className={btnGhost}>{t.nav.ideas}</Link>
        {userId && (
          <>
            <Link href="/feed" className={btnGhost}>{t.nav.feed}</Link>
            <Link href="/teams" className={btnGhost}>{t.nav.teams}</Link>
          </>
        )}
        <Link href="/donate" className={btnGhost}>{t.donate.nav}</Link>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
          <form action={setLocale}>
            <input type="hidden" name="locale" value={other} />
            <button className={btnGhost} aria-label={`Switch language to ${other === "es" ? "Español" : "English"}`}>
              {other.toUpperCase()}
            </button>
          </form>
          {userId ? (
            <>
              <Link href="/notifications" className={`${btnGhost} relative`} aria-label={`${t.nav.notifications}${unread ? ` (${unread})` : ""}`}>
                <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
                {unread > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-indigo-600 px-1 text-[10px] font-semibold text-white">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </Link>
              <Link href="/settings" className={btnGhost}>{t.nav.settings}</Link>
              <form action="/auth/signout" method="post">
                <button className={btnGhost}>{t.nav.signOut}</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className={btnGhost}>{t.nav.signIn}</Link>
              <Link href="/signup" className={btnPrimary}>{t.nav.join}</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}
