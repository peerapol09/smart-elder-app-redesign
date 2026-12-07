import type { LucideIcon } from "lucide-react";

/** โทนสีแจ้งสถานะสุขภาพสากล (ใช้ได้ทั้งระบบ) */
export type Tone = "neutral" | "ok" | "warn" | "danger";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-indigo-soft text-indigo",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
};

/**
 * 1. Badge Component - ป้ายกำกับสถานะ
 * เหมาะสำหรับใช้แสดงสถานะสุขภาพ, การเชื่อมต่อ, หรือหมวดหมู่
 */
export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: Tone;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-bold transition-colors ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}

/**
 * 2. Stat Component - การ์ดแสดงผลค่าสุขภาพเบื้องต้น (At-a-Glance KPI)
 * รองรับการใส่ไอคอน, ชื่อตัววัด, ค่าปัจจุบัน, หน่วย, และข้อความแนะนำ/เตือน
 */
export function Stat({
  icon: Icon,
  label,
  value,
  unit,
  tone = "neutral",
  note,
}: {
  icon: LucideIcon;
  label: string;
  value: React.ReactNode;
  unit?: string;
  tone?: Tone;
  note?: string;
}) {
  return (
    <div className="card flex flex-col justify-between !p-4 sm:!p-5">
      <div>
        {/* ไอคอนและโทนสีนำสายตา */}
        <span
          className={`mb-3 grid size-10 place-items-center rounded-2xl sm:size-12 ${TONE_CLASSES[tone]}`}
        >
          <Icon aria-hidden className="size-5 sm:size-6" />
        </span>
        {/* ชื่อตัววัดสุขภาพ */}
        <p className="text-sm font-medium text-muted sm:text-base">{label}</p>
        {/* ค่าปัจจุบัน + หน่วย */}
        <p className="mt-1 text-2xl font-bold leading-tight text-navy sm:text-3xl xl:text-4xl">
          {value}
          {unit && (
            <span className="ml-1 text-sm font-normal text-muted sm:text-base">
              {unit}
            </span>
          )}
        </p>
      </div>

      {/* ข้อความแจ้งสถานะหรือคำแนะนำเบื้องต้น */}
      {note && (
        <p
          className={`mt-2 text-sm font-semibold ${
            tone === "danger"
              ? "text-danger"
              : tone === "warn"
              ? "text-warn"
              : tone === "ok"
              ? "text-ok"
              : "text-muted"
          }`}
        >
          {note}
        </p>
      )}
    </div>
  );
}

/**
 * 3. Ring Component - กราฟวงแหวนแสดงความคืบหน้า (Progress Ring)
 * เหมาะสำหรับใช้แสดงเปอร์เซ็นต์ทานยาครบ, กิจกรรมประจำวัน, หรือเป้าหมายสุขภาพ
 */
export function Ring({
  value,
  label,
  onDark = false,
  className = "size-24 sm:size-28",
}: {
  /** ค่าความคืบหน้า (0 - 100) */
  value: number;
  /** ข้อความอธิบายสั้นๆ ใต้เปอร์เซ็นต์ */
  label: string;
  /** สลับธีมแสดงผลบนพื้นหลังสีเข้ม */
  onDark?: boolean;
  /** คลาสปรับขนาดตัววงแหวน */
  className?: string;
}) {
  const r = 42;
  const c = 2 * Math.PI * r;
  // ควบคุมเปอร์เซ็นต์ให้อยู่ในกลุ่ม 0 - 100 เพื่อความปลอดภัยของ SVG
  const clampedValue = Math.min(100, Math.max(0, value));
  const strokeDashoffset = c * (1 - clampedValue / 100);

  return (
    <div
      className={`relative shrink-0 ${className}`}
      role="img"
      aria-label={`${label} ${clampedValue}%`}
    >
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        {/* วงแหวนพื้นหลัง */}
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="10"
          className={onDark ? "stroke-white/20" : "stroke-indigo-soft"}
        />
        {/* วงแหวนแสดงความคืบหน้า */}
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={strokeDashoffset}
          className={`transition-all duration-500 ${
            onDark ? "stroke-white" : "stroke-indigo"
          }`}
        />
      </svg>
      {/* ตัวเลขเปอร์เซ็นต์ตรงกลาง */}
      <div className="absolute inset-0 grid place-items-center text-center leading-tight">
        <span>
          <b className={`block text-xl font-bold sm:text-2xl ${onDark ? "text-white" : "text-navy"}`}>
            {clampedValue}%
          </b>
          <span className={`text-xs font-medium ${onDark ? "text-white/80" : "text-muted"}`}>
            {label}
          </span>
        </span>
      </div>
    </div>
  );
}