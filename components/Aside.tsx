import { Badge } from "./ui";
import Collapsible from "./Collapsible";
import type { Role } from "./Nav";
import AuthButton from "@/components/AuthButton";

const TZ = "Asia/Bangkok";
const ymd = (d: Date | string) =>
  new Date(d).toLocaleDateString("en-CA", { timeZone: TZ });

function Calendar({ marked }: { marked: Set<string> }) {
  const today = ymd(new Date());
  const [y, m] = today.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const title = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("th-TH", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const cells = [
    ...Array(first).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
  return (
    <div>
      <p className="mb-2 font-bold">{title}</p>
      <div className="grid grid-cols-7 gap-1 text-center text-sm">
        {["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"].map((d) => (
          <span key={d} className="text-muted">
            {d}
          </span>
        ))}
        {cells.map((d, n) => {
          if (!d) return <span key={n} />;
          const key = `${today.slice(0, 8)}${String(d).padStart(2, "0")}`;
          const has = marked.has(key);
          return (
            <span
              key={n}
              aria-label={has ? `วันที่ ${d} มีนัด` : undefined}
              className={`grid aspect-square place-items-center rounded-full ${
                has ? "bg-navy font-bold text-white" : ""
              } ${key === today ? "ring-2 ring-indigo ring-offset-1" : ""}`}
            >
              {d}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default async function Aside({
  sb,
  userId,
  role,
  profile,
}: {
  sb: any;
  userId: string;
  role: Role;
  profile: any;
}) {
  const name = profile?.full_name ?? "";
  const head = (
    <div className="card flex items-center gap-4">
      <span
        className="grid size-16 shrink-0 place-items-center rounded-full bg-navy text-2xl font-bold text-white"
        aria-hidden
      >
        {name.charAt(0) || "?"}
      </span>
      <div className="min-w-0">
        <p className="truncate text-lg font-bold">{name}</p>
        <Badge>{role === "elder" ? "ผู้สูงอายุ" : "ญาติ / ผู้ดูแล"}</Badge>
        {profile?.phone_number && (
          <p className="mt-1 text-sm text-muted">โทร {profile.phone_number}</p>
        )}
      </div>
    </div>
  );

  // 1. มุมมองฝั่งญาติ / ผู้ดูแล (Caregiver)
  if (role === "caregiver") {
    const { data: links } = await sb
      .from("caregiver_links")
      .select("status, profiles!caregiver_links_elder_id_fkey(full_name)")
      .eq("caregiver_id", userId);

    return (
      <aside
        className="flex flex-col space-y-4 lg:sticky lg:top-6 lg:self-start"
        aria-label="ข้อมูลสรุป"
      >
        {head}
        <Collapsible title="ผู้สูงอายุในความดูแล" defaultOpen>
          {links?.length ? (
            <ul className="space-y-2">
              {links.map((l: any, n: number) => (
                <li key={n} className="flex items-center justify-between gap-2">
                  <span className="truncate">{l.profiles?.full_name}</span>
                  <Badge tone={l.status === "accepted" ? "ok" : "warn"}>
                    {l.status === "accepted" ? "เชื่อมต่อแล้ว" : "รออนุญาต"}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">ยังไม่มีรายการ</p>
          )}
        </Collapsible>

        {/* ปุ่มเข้าสู่ระบบ / ออกจากระบบ (สำหรับฝั่ง Caregiver) */}
        <div className="mt-auto border-t border-slate-100 pt-4">
          <AuthButton />
        </div>
      </aside>
    );
  }

  // 2. มุมมองฝั่งผู้สูงอายุ (Elder)
  const [{ data: appts }, { data: meds }] = await Promise.all([
    sb
      .from("appointments")
      .select("*")
      .eq("user_id", userId)
      .gte("appointment_date", new Date().toISOString())
      .order("appointment_date")
      .limit(30),
    sb
      .from("medications")
      .select("*")
      .eq("user_id", userId)
      .eq("is_active", true),
  ]);

  const marked = new Set<string>(
    (appts ?? []).map((a: any) => ymd(a.appointment_date))
  );
  const doses = (meds ?? [])
    .flatMap((m: any) =>
      (m.times ?? []).map((t: string) => ({ t, n: m.medicine_name }))
    )
    .sort((a: any, b: any) => a.t.localeCompare(b.t));

  return (
    <aside
      className="flex flex-col space-y-4 lg:sticky lg:top-6 lg:self-start"
      aria-label="ข้อมูลสรุป"
    >
      {head}
      <Collapsible title="ปฏิทินนัดหมาย">
        <Calendar marked={marked} />
      </Collapsible>
      <Collapsible title="นัดหมอที่จะถึง">
        {appts?.length ? (
          <ul className="space-y-3">
            {appts.slice(0, 3).map((a: any) => (
              <li key={a.id}>
                <p className="font-bold">
                  {new Date(a.appointment_date).toLocaleString("th-TH", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: TZ,
                  })}
                </p>
                <p className="text-sm text-muted">
                  {a.hospital_name} · {a.doctor_name}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">ไม่มีนัดหมาย</p>
        )}
      </Collapsible>
      <Collapsible title="ยาที่ต้องกิน">
        {doses.length ? (
          <ul className="space-y-2">
            {doses.slice(0, 6).map((d: any, n: number) => (
              <li key={n} className="flex gap-3">
                <b className="w-14 shrink-0 text-indigo">{d.t}</b>
                <span>{d.n}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">ยังไม่มีรายการยา</p>
        )}
      </Collapsible>

      {/* ปุ่มเข้าสู่ระบบ / ออกจากระบบ (สำหรับฝั่ง Elder) */}
      <div className="mt-auto border-t border-slate-100 pt-4">
        <AuthButton />
      </div>
    </aside>
  );
}