import { ActionForm, SubmitButton } from "./action-form";
import { btnGhost, input } from "./ui";
import { fileReport } from "@/app/report-actions";

type Target = "post" | "comment" | "idea" | "idea_comment" | "profile" | "group" | "message";
const reasons = ["spam", "harassment", "hate", "misinformation", "inappropriate", "impersonation", "other"] as const;

export function ReportButton({ targetType, targetId, label }: { targetType: Target; targetId: string; label: string }) {
  return (
    <details className="relative">
      <summary className={`${btnGhost} cursor-pointer list-none px-2 py-1 text-xs`}>{label}</summary>
      <div className="absolute right-0 z-10 mt-1 w-64 rounded-lg border border-slate-200 bg-white p-3 shadow-lg">
        <ActionForm action={fileReport} className="space-y-2">
          <input type="hidden" name="targetType" value={targetType} />
          <input type="hidden" name="targetId" value={targetId} />
          <select name="reason" aria-label="Reason" className={input} required>
            {reasons.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <textarea name="details" aria-label="Details" maxLength={1000} rows={2} className={input} placeholder="Optional details" />
          <SubmitButton className={`${btnGhost} w-full border border-slate-300`}>{label}</SubmitButton>
        </ActionForm>
      </div>
    </details>
  );
}
