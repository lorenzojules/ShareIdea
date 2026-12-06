import type { Metadata } from "next";
import { Nav } from "@/components/nav";
import { getDictionary } from "@/lib/i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "GCN — Global Collaboration Network", template: "%s · GCN" },
  description: "Find collaborators, form teams, and turn ideas into meaningful projects. Free, ad-free, privacy-first.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { locale, t } = await getDictionary();
  return (
    <html lang={locale} className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Skip to content
        </a>
        <Nav />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
          {children}
        </main>
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs text-slate-500 sm:px-6">
            <span>© {new Date().getFullYear()} {t.brand}</span>
            <span>{t.landing.eyebrow}</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
