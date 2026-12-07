import { Badge } from "./ui";
import Collapsible from "./Collapsible";
import type { Role } from "./Nav";
import AuthButton from "@/components/AuthButton";

const TZ = "Asia/Bangkok";

/** แปลงวันที่ให้อยู่ในรูปแบบ YYYY-MM-DD ตาม Timezone ไทย */
const ymd = (d: Date | string) => {
  const dateObj = typeof d === "string" ? new Date(d) : d;
  return dateObj.toLocaleDateString("en-CA", { timeZone: TZ });
};

type AppointmentRow = {
  id: string | number;
  appointment_date: string;
  hospital_name?: string | null;
  doctor_name?: string | null;
};

type MedicationRow = {
  id: string | number;
  medicine_name: string;
  times?: string[] | null;
  is_active?: boolean | null;
};

type ProfileType = {
  full_name?: string | null;
  phone_number?: string | null;
  role?: string | null;
} | null;

/**
 * คอมโพเนนต์ปฏิทินแสดงนัดหมายประจำเดือน
 */
function Calendar({ marked }: { marked: Set<string> }) {
  const today = ymd(new Date());
  const [yStr, mStr] = today.split("-");
  const year = Number(yStr);
  const month = Number(mStr); // 1 - 12

  // หาวันแรกของเดือน และจำนวนวันทั้งหมดในเดือนนั้น
  const firstDayOfWeek = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const title = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(
    "th-TH",
    {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }
  );

  const cells = [
    ...Array(firstDayOfWeek).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div>
      <p className="mb-2 font-bold text-navy">{title}</p>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map((d) => (
          <span key={d} className="font-semibold text-muted">
            {d}
          </span>
        ))}
        {cells.map((dayNum, index) => {
          if (!dayNum) return <span key={index} />;
          const dayFormatted = String(dayNum).padStart(2, "0");
          const dateKey = `${today.slice(0, 8)}${dayFormatted}`;
          const hasAppt = marked.has(dateKey);
          const isToday = dateKey === today;

          return (
            <span
              key={index}
              aria-label={hasAppt ? `วันที่ ${dayNum} มีนัดหมาย` : undefined}
              className={`grid aspect-square place-items-center rounded-full text-xs font-semibold sm:text-sm ${
                hasAppt
                  ? "bg-navy font-bold text-white shadow-sm"
                  : "text-ink hover:bg-indigo-soft"
              } ${isToday ? "ring-2 ring-indigo ring-offset-1" : ""}`}
            >
              {dayNum}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/**
 * แผงสรุปข้อมูลด้านขวา (Aside Sidebar)
 * - แสดงส่วนหัวโปรไฟล์
 * - สรุปรายชื่อสมาชิกในความดูแล (สำหรับ caregiver)
 * - สรุปปฏิทิน นัดหมายแพทย์ และตารางยา (สำหรับ elder)
 */
export default async function Aside({
  sb,
  userId,
  role,
  profile,
}: {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sb: any;
  userId: string;
  role: Role;
  profile: ProfileType;
}) {
  const name = profile?.full_name ?? "ผู้ใช้งาน";
  const head = (
    <div className="card flex items-center gap-4">
      <span
        className="grid size-14 shrink-0 place-items-center rounded-2xl bg-navy text-xl font-bold text-white sm:size-16 sm:text-2xl"
        aria-hidden
      >
        {name.charAt(0) || "?"}
      </span>
      <div className="min-w-0">
        <p className="truncate text-base font-bold text-navy sm:text-lg">
          {name}
        </p>
        <Badge tone="neutral">
          {role === "elder"
            ? "สมาชิกทั่วไป / ผู้ป่วย / ผู้สูงอายุ"
            : "สมาชิกครอบครัว / ผู้ดูแล"}
        </Badge>
        {profile?.phone_number && (
          <p className="mt-1 text-xs text-muted sm:text-sm">
            โทร {profile.phone_number}
          </p>
        )}
      </div>
    </div>
  );

  // 1. มุมมองฝั่งสมาชิกครอบครัว / ผู้ดูแล (Caregiver)
  if (role === "caregiver") {
    const { data: rawLinks } = await sb
      .from("caregiver_links")
      .select("status, profiles!caregiver_links_elder_id_fkey(full_name)")
      .eq("caregiver_id", userId);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const links = (rawLinks ?? []) as any[];

    return (
      <aside
        className="flex flex-col space-y-4 lg:sticky lg:top-6 lg:self-start"
        aria-label="ข้อมูลสรุป"
      >
        {head}
        <Collapsible title="สมาชิกที่อยู่ในการดูแล" defaultOpen>
          {links.length > 0 ? (
            <ul className="space-y-2">
              {links.map((linkItem, index) => {
                const memberName =
                  linkItem.profiles?.full_name || "สมาชิกที่เชื่อมต่อ";
                const isAccepted = linkItem.status === "accepted";
                return (
                  <li
                    key={index}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <span className="truncate font-semibold text-navy">
                      {memberName}
                    </span>
                    <Badge tone={isAccepted ? "ok" : "warn"}>
                      {isAccepted ? "เชื่อมต่อแล้ว" : "รออนุญาต"}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted">ยังไม่มีสมาชิกในความดูแล</p>
          )}
        </Collapsible>

        {/* ปุ่มเข้าสู่ระบบ / ออกจากระบบ */}
        <div className="mt-auto border-t border-line pt-4">
          <AuthButton />
        </div>
      </aside>
    );
  }

  // 2. มุมมองฝั่งสมาชิกทั่วไป / ผู้ป่วย / ผู้สูงอายุ (Elder)
  const [{ data: rawAppts }, { data: rawMeds }] = await Promise.all([
    sb
      .from("appointments")
      .select("*")
      .eq("user_id", userId)
      .gte("appointment_date", new Date().toISOString())
      .order("appointment_date", { ascending: true })
      .limit(30),
    sb
      .from("medications")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true),
  ]);

  const appts = (rawAppts ?? []) as AppointmentRow[];
  const meds = (rawMeds ?? []) as MedicationRow[];

  const marked = new Set<string>(
    appts.map((a) => ymd(a.appointment_date))
  );

  const doses = meds
    .flatMap((m) =>
      (m.times ?? []).map((timeStr: string) => ({
        t: timeStr,
        n: m.medicine_name,
      }))
    )
    .sort((a, b) => a.t.localeCompare(b.t));

  return (
    <aside
      className="flex flex-col space-y-4 lg:sticky lg:top-6 lg:self-start"
      aria-label="ข้อมูลสรุป"
    >
      {head}
      <Collapsible title="ปฏิทินนัดหมาย">
        <Calendar marked={marked} />
      </Collapsible>
      <Collapsible title="นัดหมายแพทย์ที่จะถึง">
        {appts.length > 0 ? (
          <ul className="space-y-3">
            {appts.slice(0, 3).map((item) => (
              <li key={item.id} className="text-sm">
                <p className="font-bold text-navy">
                  {new Date(item.appointment_date).toLocaleString("th-TH", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: TZ,
                  })}
                </p>
                <p className="text-xs text-muted sm:text-sm">
                  {item.hospital_name || "ไม่ระบุสถานที่"}
                  {item.doctor_name ? ` · ${item.doctor_name}` : ""}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">ไม่มีนัดหมายแพทย์ล่วงหน้า</p>
        )}
      </Collapsible>
      <Collapsible title="ตารางยา/วิตามิน">
        {doses.length > 0 ? (
          <ul className="space-y-2">
            {doses.slice(0, 6).map((item, index) => (
              <li key={index} className="flex gap-3 text-sm">
                <b className="w-14 shrink-0 font-bold text-indigo">{item.t}</b>
                <span className="truncate text-navy">{item.n}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">ยังไม่มีรายการยา/วิตามิน</p>
        )}
      </Collapsible>

      {/* ปุ่มเข้าสู่ระบบ / ออกจากระบบ */}
      <div className="mt-auto border-t border-line pt-4">
        <AuthButton />
      </div>
    </aside>
  );
}