export function ChipChecks({
  name,
  items,
  selected,
}: {
  name: string;
  items: { value: string | number; text: string }[];
  selected?: Set<string | number>;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <label key={i.value} className="cursor-pointer">
          <input type="checkbox" name={name} value={i.value} defaultChecked={selected?.has(i.value)} className="peer sr-only" />
          <span className="inline-block rounded-full border border-slate-300 px-3 py-1 text-sm text-slate-700 peer-checked:border-indigo-600 peer-checked:bg-indigo-50 peer-checked:text-indigo-800 peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500">
            {i.text}
          </span>
        </label>
      ))}
    </div>
  );
}
