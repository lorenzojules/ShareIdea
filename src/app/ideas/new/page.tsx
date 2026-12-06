import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { categories } from "@/lib/validation";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { WordLimitedTextarea } from "@/components/word-counter";
import { card, input, label } from "@/components/ui";
import { ChipChecks } from "@/components/chip-checks";
import { createIdea } from "../actions";

export const metadata: Metadata = { title: "Share an idea" };

export default async function NewIdeaPage() {
  const { supabase } = await requireUser();
  const { locale, t } = await getDictionary();
  const { data: skills } = await supabase.from("skills").select("id, name_en, name_es").order("name_en");

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">{t.ideas.new}</h1>
      <ActionForm action={createIdea} className={`${card} mt-6 space-y-4`}>
        <div>
          <label htmlFor="title" className={label}>{t.ideas.formTitle}</label>
          <input id="title" name="title" required minLength={5} maxLength={120} className={input} />
        </div>
        <WordLimitedTextarea name="description" limit={100} label={t.ideas.formDescription} wordsLabel={t.ideas.words} />
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="category" className={label}>{t.ideas.formCategory}</label>
            <select id="category" name="category" required className={input}>
              {categories.map((c) => <option key={c} value={c}>{t.categories[c]}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="language" className={label}>{t.ideas.formLanguage}</label>
            <select id="language" name="language" defaultValue={locale} className={input}>
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </div>
          <div>
            <label htmlFor="visibility" className={label}>{t.onboarding.visibility}</label>
            <select id="visibility" name="visibility" className={input}>
              <option value="public">{t.visibility.public}</option>
              <option value="members">{t.visibility.members}</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="roles" className={label}>{t.ideas.formRoles}</label>
          <textarea id="roles" name="roles" rows={3} className={input} placeholder={"Frontend developer\nCurriculum designer"} />
        </div>
        <fieldset>
          <legend className={label}>{t.ideas.formSkills}</legend>
          <ChipChecks name="skills" items={(skills ?? []).map((s) => ({ value: s.id, text: locale === "es" ? s.name_es : s.name_en }))} />
        </fieldset>
        <SubmitButton>{t.ideas.publish}</SubmitButton>
      </ActionForm>
    </div>
  );
}
