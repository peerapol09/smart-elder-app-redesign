import Link from "next/link";
import { revalidatePath } from "next/cache";
import {
  HeartPulse,
  Pill,
  CalendarDays,
  Activity,
  Droplet,
  Scale,
  ChevronRight,
} from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { checkAbnormal } from "@/lib/health";
import Shell from "@/components/Shell";
import { Ring, Stat, Badge } from "@/components/ui";

// ประเภทข้อมูลเบื้องต้นของรายการบันทึกสุขภาพ เพื่อให้ต่อยอด TypeScript ในอนาคตได้ง่ายขึ้น
type HealthRecordRow = {
  id?: string;
  user_id?: string;
  systolic: number | null;
  diastolic: number | null;
  blood_sugar: number | null;
  weight: number | null;
  is_abnormal: boolean | null;
  recorded_at: string;
};

// ประเภทข้อมูลคำขอเชื่อมบัญชีผู้ดูแลที่รอการอนุมัติ
type PendingCaregiverLink = {
  id: string;
  profiles: {
    full_name: string | null;
  } | null;
};

export default async function Page({
  searchParams,
}: {
  // ใน Next.js 16 searchParams เป็น Promise จึงต้อง await ก่อนใช้งาน
  searchParams: Promise<{ sos?: string }>;
}) {
  // 1. ตรวจสอบสิทธิ์ผู้ใช้ฝั่ง Server: หากยังไม่ได้ล็อกอิน requireUser() จะ redirect ไป /login อัตโนมัติ
  const { sb, user } = await requireUser();
  const sp = await searchParams;

  // 2. ดึงข้อมูลที่จำเป็นสำหรับหน้าแดชบอร์ดพร้อมกันด้วย Promise.all เพื่อลดเวลาโหลด (Waterfall)
  // - recent: ประวัติสุขภาพย้อนหลัง 14 รายการล่าสุดของผู้สูงอายุคนนี้
  // - pending: คำขอจากผู้ดูแล (caregiver_links) ที่สถานะเป็น pending และรอการอนุญาต
  // - profile: ชื่อ-นามสกุลของผู้ใช้เพื่อนำไปทักทายบนแบนเนอร์
  const [{ data: recentData }, { data: pendingData }, { data: profile }] =
    await Promise.all([
      sb
        .from("health_records")
        .select("*")
        .eq("user_id", user.id)
        .order("recorded_at", { ascending: false })
        .limit(14),
      sb
        .from("caregiver_links")
        .select("id, profiles!caregiver_links_caregiver_id_fkey(full_name)")
        .eq("elder_id", user.id)
        .eq("status", "pending"),
      sb.from("profiles").select("full_name").eq("id", user.id).single(),
    ]);

  const recent = (recentData ?? []) as HealthRecordRow[];
  const pending = (pendingData ?? []) as unknown as PendingCaregiverLink[];

  // 3. สรุปค่าสุขภาพล่าสุด และคำนวณสัดส่วน (%) ของรายการที่ค่าปกติจากประวัติล่าสุด
  const latestRecord = recent[0];
  const normalPct =
    recent.length > 0
      ? Math.round(
          (recent.filter((item) => !item.is_abnormal).length / recent.length) *
            100
        )
      : 0;

  // 4. Server Action สำหรับกด "อนุญาต" ให้ผู้ดูแลเชื่อมบัญชี
  // หมายเหตุ: ใส่ .eq("elder_id", user.id) เพิ่มเพื่อความปลอดภัย ไม่ให้แก้ไขรายการของผู้อื่น
  async function accept(fd: FormData) {
    "use server";
    const { sb: actionSb, user: actionUser } = await requireUser();
    const linkId = fd.get("id");

    // ป้องกันกรณีค่า id ไม่ใช่ string หรือว่างเปล่า
    if (typeof linkId !== "string" || !linkId.trim()) {
      return;
    }

    await actionSb
      .from("caregiver_links")
      .update({ status: "accepted" })
      .eq("id", linkId)
      .eq("elder_id", actionUser.id);

    // ล้างแคชหน้าแดชบอร์ดเพื่อให้รายการคำขอที่อนุมัติแล้วหายไปทันที
    revalidatePath("/elder/dashboard");
  }

  // 5. ตรวจสอบความผิดปกติเฉพาะจุด (ความดัน และน้ำตาลในเลือด) สำหรับแสดงโทนสีของการ์ด Stat
  const bpAbnormal = latestRecord
    ? checkAbnormal({
        systolic: latestRecord.systolic,
        diastolic: latestRecord.diastolic,
      }).length > 0
    : false;

  const sugarAbnormal = latestRecord
    ? checkAbnormal({
        blood_sugar: latestRecord.blood_sugar,
      }).length > 0
    : false;

  // 6. รายการเมนูลัดหลักฝั่งผู้สูงอายุ (ปรับเพิ่ม/ลดหมวดหมู่ได้จากอาเรย์นี้โดยตรง)
  const menu = [
    {
      href: "/elder/record",
      label: "บันทึกสุขภาพ",
      sub: "ความดัน น้ำตาล น้ำหนัก",
      Icon: HeartPulse,
    },
    {
      href: "/elder/medications",
      label: "ตารางกินยา",
      sub: "ยาที่ต้องกินแต่ละเวลา",
      Icon: Pill,
    },
    {
      href: "/elder/appointments",
      label: "นัดหมายแพทย์",
      sub: "วันนัดและโรงพยาบาล",
      Icon: CalendarDays,
    },
  ];

  return (
    <Shell title="หน้าหลัก">
      {/* แจ้งเตือนยืนยันเมื่อส่ง SOS สำเร็จ (รับ query ?sos=1 หรือค่าใดๆ จากการกดปุ่มฉุกเฉิน) */}
      {sp.sos && (
        <p
          role="status"
          className="rounded-2xl bg-ok-soft p-4 font-bold text-ok"
        >
          ส่งแจ้งเตือนขอความช่วยเหลือไปยังญาติแล้ว
        </p>
      )}

      {/* กล่องคำขอเป็นผู้ดูแลจากญาติ/ผู้ดูแล รอผู้สูงอายุกดยืนยัน */}
      {pending.map((reqItem) => (
        <form
          key={reqItem.id}
          action={accept}
          className="card flex flex-wrap items-center justify-between gap-3 !border-warn"
        >
          <input type="hidden" name="id" value={reqItem.id} />
          <span>
            <b>{reqItem.profiles?.full_name ?? "ผู้ดูแล"}</b> ขอเป็นผู้ดูแลของคุณ
          </span>
          <button type="submit" className="btn">
            อนุญาต
          </button>
        </form>
      ))}

      {/* แบนเนอร์ทักทายหลัก + วงแหวนสัดส่วนค่าปกติ */}
      <section className="flex items-center justify-between gap-4 rounded-3xl bg-navy p-5 text-white shadow-card sm:p-8">
        <div className="min-w-0">
          <p className="text-sm opacity-80 sm:text-base">สวัสดี</p>
          <h2 className="truncate text-2xl font-bold sm:text-3xl xl:text-4xl">
            คุณ{profile?.full_name ?? ""}
          </h2>
          <p className="mt-2 text-sm sm:text-lg">
            {!latestRecord
              ? "เริ่มบันทึกสุขภาพวันนี้ได้เลย"
              : latestRecord.is_abnormal
                ? "ค่าล่าสุดผิดปกติ ควรปรึกษาแพทย์"
                : "ค่าล่าสุดอยู่ในเกณฑ์ปกติ"}
          </p>
        </div>

        {/* แสดง Ring เฉพาะเมื่อมีข้อมูลบันทึกสุขภาพอย่างน้อย 1 รายการ */}
        {latestRecord && (
          <Ring
            value={normalPct}
            label="ค่าปกติ"
            onDark
            className="size-24 sm:size-32 xl:size-36"
          />
        )}
      </section>

      {/* การ์ดสรุปตัวชี้วัดสุขภาพล่าสุด (Responsive: 2 คอลัมน์บนมือถือ, 4 คอลัมน์บนจอใหญ่) */}
      <section
        aria-label="สุขภาพล่าสุด"
        className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
      >
        <Stat
          icon={Activity}
          label="ความดัน"
          value={
            latestRecord
              ? `${latestRecord.systolic ?? "–"}/${latestRecord.diastolic ?? "–"}`
              : "–"
          }
          unit="mmHg"
          tone={!latestRecord ? "neutral" : bpAbnormal ? "danger" : "ok"}
          note={latestRecord ? (bpAbnormal ? "ผิดปกติ" : "ปกติ") : undefined}
        />

        <Stat
          icon={Droplet}
          label="น้ำตาลในเลือด"
          value={latestRecord?.blood_sugar ?? "–"}
          unit="mg/dL"
          tone={!latestRecord ? "neutral" : sugarAbnormal ? "danger" : "ok"}
          note={latestRecord ? (sugarAbnormal ? "ผิดปกติ" : "ปกติ") : undefined}
        />

        <Stat
          icon={Scale}
          label="น้ำหนัก"
          value={latestRecord?.weight ?? "–"}
          unit="กก."
        />

        <div className="card !p-4 sm:!p-5">
          <p className="text-sm text-muted sm:text-base">สถานะ</p>
          <div className="mt-2">
            {latestRecord ? (
              <Badge tone={latestRecord.is_abnormal ? "danger" : "ok"}>
                {latestRecord.is_abnormal ? "ควรพบแพทย์" : "สุขภาพดี"}
              </Badge>
            ) : (
              <Badge>ยังไม่มีข้อมูล</Badge>
            )}
          </div>
          {latestRecord && (
            <p className="mt-3 text-sm text-muted">
              บันทึกเมื่อ{" "}
              {new Date(latestRecord.recorded_at).toLocaleDateString("th-TH", {
                dateStyle: "medium",
                timeZone: "Asia/Bangkok",
              })}
            </p>
          )}
        </div>
      </section>

      {/* เมนูลัดไปหน้าย่อยต่างๆ ออกแบบให้ปุ่มใหญ่ กดง่ายทั้งบนมือถือและเดสก์ท็อป */}
      <nav aria-label="เมนูลัด" className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {menu.map(({ href, label, sub, Icon }) => (
          <Link
            key={href}
            href={href}
            className="card flex min-h-[5.5rem] items-center gap-4 transition-colors hover:bg-indigo-soft sm:flex-col sm:justify-center sm:text-center"
          >
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-navy text-white sm:size-16">
              <Icon aria-hidden className="size-7 sm:size-8" />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-lg sm:text-xl">{label}</b>
              <span className="text-sm text-muted">{sub}</span>
            </span>
            <ChevronRight aria-hidden className="text-muted sm:hidden" />
          </Link>
        ))}
      </nav>
    </Shell>
  );
}