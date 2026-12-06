"use client";

import { useState } from "react";
import { input } from "./ui";

export function WordLimitedTextarea({ name, limit, label, wordsLabel }: { name: string; limit: number; label: string; wordsLabel: string }) {
  const [count, setCount] = useState(0);
  const over = count > limit;
  return (
    <div>
      <label htmlFor={name} className="mb-1 flex justify-between text-sm font-medium text-slate-700">
        <span>{label}</span>
        <span className={over ? "text-red-700" : "text-slate-500"} aria-live="polite">
          {count}/{limit} {wordsLabel}
        </span>
      </label>
      <textarea
        id={name}
        name={name}
        rows={5}
        required
        maxLength={1200}
        aria-invalid={over}
        className={input}
        onChange={(e) => {
          const t = e.target.value.trim();
          setCount(t === "" ? 0 : t.split(/\s+/).length);
        }}
      />
    </div>
  );
}
