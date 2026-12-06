import { initials } from "@/lib/format";

export function Avatar({ name, size = 36 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      className="inline-grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-sky-500 font-semibold text-white"
    >
      {initials(name) || "?"}
    </span>
  );
}
