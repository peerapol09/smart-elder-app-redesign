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
  ShieldCheck,
} from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { checkAbnormal } from "@/lib/health";
import Shell from "@/components/Shell";
import { Ring, Stat, Badge } from "@/components/ui";

// บังคับให้เป็น Dynamic Route เพื่อดึงข้อมูลสุขภาพและคำขอเชื่อมต่อล่าสุดเสมอ
export const dynamic = "force-dynamic";

// ประเภทข้อมูลเบื้องต้นของรายการบันทึกสุขภาพ
type HealthRecordRow = {
  id?: string | number;
  user_id?: string;
  systolic: number | null;
  diastolic: number | null;
  blood_sugar: number | null;
  weight: number | null;
  is_abnormal: boolean | null;
  recorded_at: string;
};

// ประเภทข้อมูลคำขอเชื่อมบัญชีจากผู้ดูแล/สมาชิกครอบครัว
type PendingCaregiverLink = {
  id: string;
  profiles: {
    full_name: string | null;
  } | {
    full_name: string | null;
  }[] | null;
};

function getRequesterName(profiles: PendingCaregiverLink["profiles"]): string {
  if (!profiles) return "สมาชิกครอบครัว / ผู้ดูแล";
  if (Array.isArray(profiles)) {
    return profiles[0]?.full_name || "สมาชิกครอบครัว / ผู้ดูแล";
  }
  return profiles.full_name || "สมาชิกครอบครัว / ผู้ดูแล";
}

export default async function Page({
  searchParams,
}: {
  // ใน Next.js 15+ searchParams เป็น Promise จึงต้อง await ก่อนใช้งาน
  searchParams: Promise<{ sos?: string }>;
}) {
  // 1. ตรวจสอบสิทธิ์ผู้ใช้ฝั่ง Server
  const { sb, user } = await requireUser();
  const sp = await searchParams;

  // 2. ดึงข้อมูลประวัติสุขภาพ คำขอเชื่อมต่อที่รอการตอบรับ และโปรไฟล์ผู้ใช้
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
      sb.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    ]);

  const recent = (recentData ?? []) as HealthRecordRow[];
  const pending = (pendingData ?? []) as unknown as PendingCaregiverLink[];

  // 3. สรุปค่าสุขภาพล่าสุด และคำนวณสัดส่วน (%) ของรายการที่ค่าปกติ
  const latestRecord = recent[0];
  const normalPct =
    recent.length > 0
      ? Math.round(
          (recent.filter((item) => !item.is_abnormal).length / recent.length) *
            100
        )
      : 0;

  // 4. Server Action สำหรับกด "อนุญาต" ให้ผู้ดูแล/สมาชิกครอบครัวเชื่อมต่อบัญชี
  async function accept(fd: FormData) {
    "use server";
    const { sb: actionSb, user: actionUser } = await requireUser();
    const linkId = fd.get("id");

    if (typeof linkId !== "string" || !linkId.trim()) {
      return;
    }

    await actionSb
      .from("caregiver_links")
      .update({ status: "accepted" })
      .eq("id", linkId)
      .eq("elder_id", actionUser.id);

    revalidatePath("/elder/dashboard");
  }

  // 5. ตรวจสอบความผิดปกติเฉพาะจุด (ความดัน และน้ำตาลในเลือด)
  const bpAbnormal = latestRecord
    ? checkAbnormal({
        systolic: latestRecord.systolic ?? undefined,
        diastolic: latestRecord.diastolic ?? undefined,
      }).length > 0
    : false;

  const sugarAbnormal = latestRecord
    ? checkAbnormal({
        blood_sugar: latestRecord.blood_sugar ?? undefined,
      }).length > 0
    : false;

  // 6. เมนูลัดหลัก ปรับคำให้เป็นกลาง เหมาะสำหรับทุกเพศทุกวัย
  const menu = [
    {
      href: "/elder/record",
      label: "บันทึกสุขภาพ",
      sub: "ความดัน น้ำตาล น้ำหนัก",
      Icon: HeartPulse,
    },
    {
      href: "/elder/medications",
      label: "ตารางยา/วิตามิน",
      sub: "รายการยาที่ต้องทานตามเวลา",
      Icon: Pill,
    },
    {
      href: "/elder/appointments",
      label: "นัดหมายแพทย์",
      sub: "วันนัดและสถานที่พบแพทย์",
      Icon: CalendarDays,
    },
  ];

  return (
    <Shell title="หน้าหลัก">
      {/* แจ้งเตือนเมื่อส่ง SOS ขอความช่วยเหลือสำเร็จ */}
      {sp.sos && (
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl bg-ok-soft p-4 font-bold text-ok"
        >
          ส่งแจ้งเตือนขอความช่วยเหลือไปยังผู้ดูแลและครอบครัวแล้ว
        </div>
      )}

      {/* กล่องคำขอเป็นผู้ดูแล/เชื่อมต่อบัญชี รอผู้ใช้งานกดยืนยัน */}
      {pending.map((reqItem) => (
        <form
          key={reqItem.id}
          action={accept}
          className="card flex flex-wrap items-center justify-between gap-3 !border-warn !bg-warn-soft/40"
        >
          <input type="hidden" name="id" value={reqItem.id} />
          <span className="text-navy">
            <b>{getRequesterName(reqItem.profiles)}</b> ขอเชื่อมต่อเพื่อร่วมดูแลสุขภาพของคุณ
          </span>
          <button type="submit" className="btn">
            <ShieldCheck aria-hidden className="size-5" />
            <span>อนุญาต</span>
          </button>
        </form>
      ))}

      {/* แบนเนอร์ทักทายหลัก + วงแหวนเปอร์เซ็นต์ค่าปกติ */}
      <section className="flex items-center justify-between gap-4 rounded-3xl bg-navy p-5 text-white shadow-card sm:p-8">
        <div className="min-w-0">
          <p className="text-sm opacity-80 sm:text-base">สวัสดี</p>
          <h2 className="truncate text-2xl font-bold sm:text-3xl xl:text-4xl">
            คุณ{profile?.full_name ?? "ผู้ใช้งาน"}
          </h2>
          <p className="mt-2 text-sm sm:text-lg">
            {!latestRecord
              ? "เริ่มบันทึกสุขภาพวันนี้เพื่อติดตามแนวโน้มได้อย่างต่อเนื่อง"
              : latestRecord.is_abnormal
                ? "ค่าล่าสุดพบจุดควรระวัง ควรปฏิบัติตามคำแนะนำของแพทย์"
                : "ค่าล่าสุดอยู่ในเกณฑ์ปกติ สุขภาพแข็งแรงดี"}
          </p>
        </div>

        {/* แสดง Ring เฉพาะเมื่อมีข้อมูลอย่างน้อย 1 รายการ */}
        {latestRecord && (
          <Ring
            value={normalPct}
            label="ค่าปกติ"
            onDark
            className="size-24 sm:size-32 xl:size-36"
          />
        )}
      </section>

      {/* สรุป KPI สุขภาพล่าสุด */}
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
          note={
            latestRecord ? (bpAbnormal ? "ควรระวัง / ผิดปกติ" : "ปกติ") : undefined
          }
        />

        <Stat
          icon={Droplet}
          label="น้ำตาลในเลือด"
          value={latestRecord?.blood_sugar ?? "–"}
          unit="mg/dL"
          tone={!latestRecord ? "neutral" : sugarAbnormal ? "danger" : "ok"}
          note={
            latestRecord
              ? sugarAbnormal
                ? "ควรระวัง / ผิดปกติ"
                : "ปกติ"
              : undefined
          }
        />

        <Stat
          icon={Scale}
          label="น้ำหนัก"
          value={latestRecord?.weight ?? "–"}
          unit="กก."
        />

        <div className="card flex flex-col justify-between !p-4 sm:!p-5">
          <div>
            <p className="text-sm font-medium text-muted sm:text-base">สถานะสุขภาพ</p>
            <div className="mt-2">
              {latestRecord ? (
                <Badge tone={latestRecord.is_abnormal ? "danger" : "ok"}>
                  {latestRecord.is_abnormal ? "ควรเฝ้าระวัง" : "สุขภาพดี"}
                </Badge>
              ) : (
                <Badge>ยังไม่มีข้อมูล</Badge>
              )}
            </div>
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

      {/* เมนูลัด 3 ช่องหลัก */}
      <nav aria-label="เมนูลัด" className="grid gap-3 sm:grid-cols-3 sm:gap-4">
        {menu.map(({ href, label, sub, Icon }) => (
          <Link
            key={href}
            href={href}
            className="card flex min-h-[5.5rem] items-center gap-4 transition-all hover:bg-indigo-soft/60 active:scale-[0.99] sm:flex-col sm:justify-center sm:text-center"
          >
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-navy text-white sm:size-16">
              <Icon aria-hidden className="size-7 sm:size-8" />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-lg font-bold text-navy sm:text-xl">
                {label}
              </b>
              <span className="text-sm text-muted">{sub}</span>
            </span>
            <ChevronRight aria-hidden className="text-muted sm:hidden" />
          </Link>
        ))}
      </nav>
    </Shell>
  );
}