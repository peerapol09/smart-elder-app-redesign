import type { LucideIcon } from "lucide-react";
type Tone = "neutral" | "ok" | "warn" | "danger";
const TONE: Record<Tone, string> = {
  neutral: "bg-indigo-soft text-indigo", ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn", danger: "bg-danger-soft text-danger",
};
export const Badge = ({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) =>
  <span className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-bold ${TONE[tone]}`}>{children}</span>;

export function Stat({ icon: Icon, label, value, unit, tone = "neutral", note }:
  { icon: LucideIcon; label: string; value: React.ReactNode; unit?: string; tone?: Tone; note?: string }) {
  return (
    <div className="card !p-4 sm:!p-5">
      <span className={`mb-3 grid size-10 place-items-center rounded-xl sm:size-12 ${TONE[tone]}`}><Icon aria-hidden className="size-5 sm:size-6" /></span>
      <p className="text-sm text-muted sm:text-base">{label}</p>
      <p className="text-2xl font-bold leading-tight sm:text-3xl xl:text-4xl">{value}<span className="ml-1 text-sm font-normal text-muted sm:text-base">{unit}</span></p>
      {note && <p className={`mt-1 text-sm font-bold ${tone === "danger" ? "text-danger" : tone === "ok" ? "text-ok" : "text-muted"}`}>{note}</p>}
    </div>
  );
}

export function Ring({ value, label, onDark = false, className = "size-24 sm:size-28" }:
  { value: number; label: string; onDark?: boolean; className?: string }) {
  const r = 42, c = 2 * Math.PI * r;
  return (
    <div className={`relative shrink-0 ${className}`} role="img" aria-label={`${label} ${value}%`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" className={onDark ? "stroke-white/20" : "stroke-indigo-soft"} />
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={c}
          strokeDashoffset={c * (1 - value / 100)} className={onDark ? "stroke-white" : "stroke-indigo"} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center leading-tight">
        <span><b className="block text-xl sm:text-2xl">{value}%</b><span className="text-xs opacity-80">{label}</span></span>
      </div>
    </div>
  );
}
