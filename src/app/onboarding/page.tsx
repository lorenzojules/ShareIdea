import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { ProfileForm } from "../settings/profile-form";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function OnboardingPage() {
  const { userId } = await requireUser();
  const { t } = await getDictionary();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold">{t.onboarding.title}</h1>
      <p className="mt-1 text-slate-600">{t.onboarding.subtitle}</p>
      <div className="mt-6"><ProfileForm userId={userId} from="onboarding" /></div>
    </div>
  );
}
