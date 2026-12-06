import { createClient } from "@/lib/supabase/server";
import { getDictionary } from "@/lib/i18n";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { card, input, label } from "@/components/ui";
import { availabilities } from "@/lib/validation";
import { ChipChecks } from "@/components/chip-checks";
import { saveProfile } from "./profile-actions";

export async function ProfileForm({ userId, from }: { userId: string; from: "onboarding" | "settings" }) {
  const { locale, t } = await getDictionary();
  const supabase = await createClient();
  const [profile, priv, skills, interests, languages, mySkills, myInterests, myLangs] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).single(),
    supabase.from("profile_private").select("legal_name").eq("id", userId).maybeSingle(),
    supabase.from("skills").select("id, name_en, name_es").order("name_en"),
    supabase.from("interests").select("id, name_en, name_es").order("name_en"),
    supabase.from("languages").select("code, name_en, name_es").order("name_en"),
    supabase.from("user_skills").select("skill_id").eq("user_id", userId),
    supabase.from("user_interests").select("interest_id").eq("user_id", userId),
    supabase.from("user_languages").select("language_code").eq("user_id", userId),
  ]);
  if (profile.error) throw profile.error;
  const p = profile.data;
  const has = {
    skills: new Set(mySkills.data?.map((r) => r.skill_id)),
    interests: new Set(myInterests.data?.map((r) => r.interest_id)),
    langs: new Set(myLangs.data?.map((r) => r.language_code)),
  };
  const name = (r: { name_en: string; name_es: string }) => (locale === "es" ? r.name_es : r.name_en);

  return (
    <ActionForm action={saveProfile} className="space-y-6">
      <input type="hidden" name="from" value={from} />
      <section className={`${card} grid gap-4 sm:grid-cols-2`}>
        <div>
          <label htmlFor="display_name" className={label}>{t.auth.displayName}</label>
          <input id="display_name" name="display_name" defaultValue={p.display_name} required maxLength={80} className={input} />
        </div>
        <div>
          <label htmlFor="handle" className={label}>{t.onboarding.handle}</label>
          <input id="handle" name="handle" defaultValue={p.handle ?? ""} required pattern="[a-z0-9_]{3,30}" className={input} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="headline" className={label}>{t.onboarding.headline}</label>
          <input id="headline" name="headline" defaultValue={p.headline ?? ""} maxLength={140} className={input} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="bio" className={label}>{t.onboarding.bio}</label>
          <textarea id="bio" name="bio" defaultValue={p.bio ?? ""} maxLength={1000} rows={3} className={input} />
        </div>
        <div>
          <label htmlFor="timezone" className={label}>{t.onboarding.timezone}</label>
          <select id="timezone" name="timezone" defaultValue={p.timezone ?? ""} className={input}>
            <option value="">—</option>
            {Intl.supportedValuesOf("timeZone").map((tz) => <option key={tz} value={tz}>{tz}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="availability" className={label}>{t.onboarding.availability}</label>
          <select id="availability" name="availability" defaultValue={p.availability} className={input}>
            {availabilities.map((a) => <option key={a} value={a}>{t.availability[a]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="portfolio_url" className={label}>Portfolio URL</label>
          <input id="portfolio_url" name="portfolio_url" type="url" defaultValue={p.portfolio_url ?? ""} className={input} />
        </div>
        <div>
          <label htmlFor="locale" className={label}>{t.settings.language}</label>
          <select id="locale" name="locale" defaultValue={p.locale} className={input}>
            <option value="en">English</option>
            <option value="es">Español</option>
          </select>
        </div>
      </section>

      <section className={`${card} space-y-5`}>
        <fieldset><legend className={label}>{t.onboarding.skills}</legend>
          <ChipChecks name="skills" items={(skills.data ?? []).map((s) => ({ value: s.id, text: name(s) }))} selected={has.skills} />
        </fieldset>
        <fieldset><legend className={label}>{t.onboarding.interests}</legend>
          <ChipChecks name="interests" items={(interests.data ?? []).map((s) => ({ value: s.id, text: name(s) }))} selected={has.interests} />
        </fieldset>
        <fieldset><legend className={label}>{t.onboarding.languages}</legend>
          <ChipChecks name="languages" items={(languages.data ?? []).map((s) => ({ value: s.code, text: name(s) }))} selected={has.langs} />
        </fieldset>
      </section>

      <section className={`${card} space-y-4`}>
        <fieldset>
          <legend className={label}>{t.onboarding.visibility}</legend>
          {(["members", "public"] as const).map((v) => (
            <label key={v} className="mt-1 flex items-center gap-2 text-sm">
              <input type="radio" name="visibility" value={v} defaultChecked={p.visibility === v} /> {t.visibility[v]}
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="discoverable" defaultChecked={p.discoverable} /> {t.onboarding.discoverable}
        </label>
        {from === "settings" && (
          <div>
            <label htmlFor="legal_name" className={label}>{t.settings.legalName}</label>
            <input id="legal_name" name="legal_name" defaultValue={priv.data?.legal_name ?? ""} maxLength={160} className={input} />
          </div>
        )}
      </section>

      <SubmitButton>{from === "onboarding" ? t.onboarding.save : t.settings.save}</SubmitButton>
    </ActionForm>
  );
}
