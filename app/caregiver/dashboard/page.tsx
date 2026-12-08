import Link from "next/link";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  Activity,
  Droplet,
  Scale,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  Utensils,
} from "lucide-react";
import Shell from "@/components/Shell";
import TrendChart from "@/components/TrendChart";
import EditMemberModal from "@/components/EditMemberModal";
import { Ring, Stat } from "@/components/ui";
import { checkAbnormal } from "@/lib/health";
import { requireUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type HealthRecordRow = {
  id: string | number;
  user_id: string;
  recorded_at: string;
  systolic: number | null;
  diastolic: number | null;
  blood_sugar: number | null;
  weight: number | null;
  notes?: string | null;
  is_abnormal?: boolean | null;
};

type AiReportRow = {
  id?: string | number;
  summary_text?: string | null;
  generated_at: string;
};

type ManagedMemberRow = {
  id: string;
  caregiver_id: string;
  full_name: string;
  relationship: string | null;
  phone_number: string | null;
  age: number | null;
  height: number | null;
  medical_notes: string | null;
  created_at: string;
};

const MEDICAL_RISK_KEYWORDS = [
  "งดยา",
  "หยุดยา",
  "หยุดกินยา",
  "เลิกกินยา",
  "เพิ่มยาเอง",
  "ลดยาเอง",
  "เพิ่มขนาดยา",
  "ลดขนาดยา",
  "ไม่ต้องหาหมอ",
];

function hasMedicalRiskText(text?: string | null): boolean {
  if (!text) return false;
  const normalized = text.toLowerCase();
  return MEDICAL_RISK_KEYWORDS.some((kw) =>
    normalized.includes(kw.toLowerCase())
  );
}

function getBmiGuidance(bmi: number | null): {
  label: string;
  dietTitle: string;
  dietTips: string[];
} {
  if (bmi === null || Number.isNaN(bmi)) {
    return {
      label: "รอข้อมูลน้ำหนักและส่วนสูง",
      dietTitle: "แนวทางโภชนาการทั่วไป",
      dietTips: [
        "รับประทานอาหารครบ 5 หมู่ สัดส่วนผักและโปรตีนไม่ติดมันเหมาะสม",
        "ลดเครื่องดื่มรสหวานจัด อาหารทอดจัด และอาหารแปรรูปโซเดียมสูง",
        "ดื่มน้ำเปล่าให้เพียงพอตลอดวัน",
      ],
    };
  }

  if (bmi < 18.5) {
    return {
      label: "น้ำหนักน้อยกว่าเกณฑ์ (ประเมินเบื้องต้น)",
      dietTitle: "แนวทางอาหารสำหรับผู้ที่น้ำหนักต่ำกว่าเกณฑ์",
      dietTips: [
        "เพิ่มมื้อย่อยที่มีคุณค่าทางโภชนาการ เช่น ถั่วอัลมอนด์ นม/โยเกิร์ต หรือไข่ต้ม",
        "เน้นแหล่งโปรตีนคุณภาพดี (ปลา อกไก่ เต้าหู้ ไข่) และคาร์โบไฮเดรตเชิงซ้อน เช่น ข้าวกล้อง",
        "ค่อยๆ เพิ่มปริมาณอาหารทีละน้อย ไม่เร่งปรับแบบหักโหม",
      ],
    };
  }

  if (bmi < 23) {
    return {
      label: "สมส่วน (ประเมินเบื้องต้น)",
      dietTitle: "แนวทางอาหารเพื่อรักษาน้ำหนักให้สมดุล",
      dietTips: [
        "รักษาระดับอาหารหลัก 3 มื้อ เน้นผักใบเขียว ผลไม้รสไม่หวานจัด และโปรตีนไม่ติดมัน",
        "ควบคุมปริมาณน้ำตาล โซเดียม และไขมันอิ่มตัวให้อยู่ในระดับพอดี",
        "ออกกำลังกายระดับเบาถึงปานกลางสม่ำเสมอตามความเหมาะสมของวัย",
      ],
    };
  }

  return {
    label: "เกินเกณฑ์ / ควรดูแลน้ำหนัก (ประเมินเบื้องต้น)",
    dietTitle: "แนวทางอาหารสำหรับผู้ที่ต้องการควบคุมน้ำหนัก",
    dietTips: [
      "เพิ่มสัดส่วนผักสด/ผักลวกและใยอาหารเพื่อช่วยให้อิ่มนานขึ้น",
      "เลือกโปรตีนไขมันต่ำ เช่น ปลานึ่ง อกไก่ไม่หนัง เต้าหู้ และหลีกเลี่ยงของทอด ของมัน ของหวาน",
      "ลดขนาดจานหรือลดปริมาณข้าวแป้งส่วนเกินลงเล็กน้อย พร้อมเดินออกกำลังกายสม่ำเสมอ",
    ],
  };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ member?: string; status?: string }>;
}) {
  const { sb, user } = await requireUser();
  const sp = await searchParams;

  const { data: rawMembers, error: membersError } = await sb
    .from("managed_members")
    .select("*")
    .eq("caregiver_id", user.id)
    .order("created_at", { ascending: true });

  if (membersError) {
    console.error("Failed to load managed_members:", membersError);
  }

  const members = (rawMembers ?? []) as ManagedMemberRow[];

  const selectedFromQuery = sp.member
    ? members.find((m) => m.id === sp.member)?.id
    : undefined;
  const activeMember =
    members.find((m) => m.id === (selectedFromQuery ?? members[0]?.id)) ?? null;

  let rows: HealthRecordRow[] = [];
  let ai: AiReportRow | null = null;

  if (activeMember) {
    const [recordsRes, aiRes] = await Promise.all([
      sb
        .from("health_records")
        .select("*")
        .eq("user_id", activeMember.id)
        .order("recorded_at", { ascending: false })
        .limit(30),
      sb
        .from("ai_reports")
        .select("*")
        .eq("user_id", activeMember.id)
        .order("generated_at", { ascending: false })
        .limit(1),
    ]);

    if (recordsRes.error) {
      console.error("Failed to load health_records:", recordsRes.error);
    }
    if (aiRes.error) {
      console.error("Failed to load ai_reports:", aiRes.error);
    }

    rows = ((recordsRes.data ?? []) as HealthRecordRow[]).reverse();
    ai = ((aiRes.data ?? []) as AiReportRow[])[0] ?? null;
  }

  const abnormalRows = rows.filter((r) => Boolean(r.is_abnormal)).reverse();
  const latest = rows[rows.length - 1];
  const normalPct = rows.length
    ? Math.round(((rows.length - abnormalRows.length) / rows.length) * 100)
    : 0;

  const bpAbnormal =
    latest &&
    checkAbnormal({
      systolic: latest.systolic ?? undefined,
      diastolic: latest.diastolic ?? undefined,
    }).length > 0;

  const sugarAbnormal =
    latest &&
    checkAbnormal({
      blood_sugar: latest.blood_sugar ?? undefined,
    }).length > 0;

  const aiHasRiskWarning = hasMedicalRiskText(ai?.summary_text);

  const latestWeight = latest?.weight ?? null;
  const heightCm = activeMember?.height ?? null;
  const ageYears = activeMember?.age ?? null;

  const bmiNumber =
    latestWeight && heightCm && heightCm > 0
      ? Number((latestWeight / Math.pow(heightCm / 100, 2)).toFixed(1))
      : null;

  const bmrValue =
    latestWeight && heightCm && ageYears && ageYears > 0
      ? Math.round(10 * latestWeight + 6.25 * heightCm - 5 * ageYears - 78)
      : null;

  const guidance = getBmiGuidance(bmiNumber);

  async function addMemberDirectly(formData: FormData) {
    "use server";
    const fullName = String(formData.get("full_name") ?? "").trim();
    const relationship = String(formData.get("relationship") ?? "").trim();
    const phoneNumber = String(formData.get("phone_number") ?? "").trim();
    const rawAge = Number(formData.get("age"));
    const rawHeight = Number(formData.get("height"));
    const medicalNotes = String(formData.get("medical_notes") ?? "").trim();

    const sys = Number(formData.get("systolic"));
    const dia = Number(formData.get("diastolic"));
    const sugar = Number(formData.get("blood_sugar"));
    const weight = Number(formData.get("weight"));

    if (!fullName) {
      redirect("/caregiver/dashboard?status=empty#add-member");
    }

    let insertedId: string | null = null;
    let hasError = false;

    try {
      const { sb: actionSb, user: actionUser } = await requireUser();

      const { error: profileError } = await actionSb.from("profiles").upsert(
        {
          id: actionUser.id,
          full_name:
            actionUser.user_metadata?.full_name ||
            actionUser.email?.split("@")[0] ||
            "ผู้ดูแลระบบ",
          role: "caregiver",
        },
        { onConflict: "id", ignoreDuplicates: true }
      );

      if (profileError) {
        console.error("Failed to ensure profile exists:", profileError);
      }

      const { data: memberData, error: memberError } = await actionSb
        .from("managed_members")
        .insert({
          caregiver_id: actionUser.id,
          full_name: fullName,
          relationship: relationship || null,
          phone_number: phoneNumber || null,
          age: Number.isFinite(rawAge) && rawAge > 0 ? rawAge : null,
          height: Number.isFinite(rawHeight) && rawHeight > 0 ? rawHeight : null,
          medical_notes: medicalNotes || null,
        })
        .select("id")
        .single();

      if (memberError || !memberData) {
        console.error("Failed to insert managed_members:", memberError);
        hasError = true;
      } else {
        insertedId = memberData.id;

        const hasHealthData =
          (sys > 0 && dia > 0) || sugar > 0 || weight > 0;

        if (hasHealthData) {
          const abnormalIssues = checkAbnormal({
            systolic: sys > 0 ? sys : undefined,
            diastolic: dia > 0 ? dia : undefined,
            blood_sugar: sugar > 0 ? sugar : undefined,
          });

          const { error: recordError } = await actionSb
            .from("health_records")
            .insert({
              user_id: insertedId,
              systolic: sys > 0 ? sys : null,
              diastolic: dia > 0 ? dia : null,
              blood_sugar: sugar > 0 ? sugar : null,
              weight: weight > 0 ? weight : null,
              notes: "บันทึกครั้งแรกเมื่อเพิ่มสมาชิก",
              is_abnormal: abnormalIssues.length > 0,
              recorded_at: new Date().toISOString(),
            });

          if (recordError) {
            console.error("Failed to insert initial health_record:", recordError);
            hasError = true;
          }
        }
      }
    } catch (err) {
      console.error("addMemberDirectly Server Action error:", err);
      hasError = true;
    }

    revalidatePath("/caregiver/dashboard", "page");

    if (hasError) {
      redirect("/caregiver/dashboard?status=error#add-member");
    }

    redirect(
      insertedId
        ? `/caregiver/dashboard?member=${insertedId}&status=added#add-member`
        : "/caregiver/dashboard?status=added#add-member"
    );
  }

  async function deleteMember(formData: FormData) {
    "use server";
    const memberId = String(formData.get("member_id") ?? "").trim();
    if (!memberId) {
      redirect("/caregiver/dashboard?status=delete_error#managed-list");
    }

    let deletedOk = false;

    try {
      const { sb: actionSb, user: actionUser } = await requireUser();

      await actionSb
        .from("health_records")
        .delete()
        .eq("user_id", memberId);

      const { error } = await actionSb
        .from("managed_members")
        .delete()
        .eq("id", memberId)
        .eq("caregiver_id", actionUser.id);

      if (error) {
        console.error("Failed to delete managed_member:", error);
      } else {
        deletedOk = true;
      }
    } catch (err) {
      console.error("deleteMember Server Action error:", err);
    }

    revalidatePath("/caregiver/dashboard", "page");
    redirect(
      deletedOk
        ? "/caregiver/dashboard?status=deleted#managed-list"
        : "/caregiver/dashboard?status=delete_error#managed-list"
    );
  }

  return (
    <Shell
      title="ภาพรวมการดูแลสุขภาพ"
      managedMembers={members}
      activeMemberId={activeMember?.id}
    >
      {/* แถบสถานะสมาชิกที่กำลังดูแล + ปุ่มแก้ไขข้อมูลที่เคยกรอก */}
      <div
        id="tour-member-bar"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-indigo-soft/40 px-4 py-3"
      >
        <div className="text-sm">
          <span className="font-bold text-navy">กำลังดูแล: </span>
          <span className="font-semibold text-indigo">
            {activeMember
              ? `${activeMember.full_name}${activeMember.relationship ? ` (${activeMember.relationship})` : ""}`
              : "ยังไม่ได้เลือกสมาชิก"}
          </span>
        </div>
        {activeMember && <EditMemberModal member={activeMember} />}
      </div>

      {/* กล่องรายชื่อสมาชิกที่อยู่ในการดูแล + ปุ่มลบข้อมูล */}
      <section id="tour-managed-list" className="card scroll-mt-4">
        <div id="managed-list" className="scroll-mt-4" />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users aria-hidden className="size-5 text-indigo" />
            <h2 className="h2 !mb-0">สมาชิกที่อยู่ในการดูแล ({members.length})</h2>
          </div>
          {sp.status === "deleted" && (
            <span role="status" className="text-sm font-bold text-ok">
              ลบข้อมูลสมาชิกเรียบร้อยแล้ว
            </span>
          )}
          {sp.status === "delete_error" && (
            <span role="alert" className="text-sm font-bold text-danger">
              ลบข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง
            </span>
          )}
        </div>

        {members.length > 0 ? (
          <ul className="mt-3 divide-y divide-indigo-soft">
            {members.map((member) => {
              const isSelected = member.id === activeMember?.id;
              return (
                <li
                  key={member.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                >
                  <div>
                    <Link
                      href={`?member=${member.id}`}
                      className={`font-bold ${
                        isSelected
                          ? "text-indigo underline"
                          : "text-navy hover:text-indigo"
                      }`}
                    >
                      {member.full_name}
                    </Link>
                    {member.relationship && (
                      <span className="ml-2 rounded-full bg-indigo-soft/70 px-2.5 py-0.5 text-xs font-semibold text-navy">
                        {member.relationship}
                      </span>
                    )}
                    <p className="mt-0.5 text-xs text-muted">
                      {member.age ? `อายุ ${member.age} ปี` : "ไม่ระบุอายุ"}
                      {member.height ? ` · สูง ${member.height} ซม.` : ""}
                      {member.phone_number ? ` · โทร ${member.phone_number}` : ""}
                      {member.medical_notes ? ` · ${member.medical_notes}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`?member=${member.id}`}
                      className={
                        isSelected
                          ? "btn !py-1.5 !text-xs"
                          : "btn-soft !py-1.5 !text-xs"
                      }
                    >
                      {isSelected ? "กำลังดูอยู่" : "ดูข้อมูล"}
                    </Link>

                    <form action={deleteMember}>
                      <input type="hidden" name="member_id" value={member.id} />
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1 rounded-xl border border-danger/30 bg-danger-soft px-3 py-1.5 text-xs font-bold text-danger transition hover:bg-danger hover:text-white"
                      >
                        <Trash2 aria-hidden className="size-3.5" />
                        <span>ลบข้อมูล</span>
                      </button>
                    </form>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">
            ยังไม่มีสมาชิกในความดูแล สามารถกรอกเพิ่มได้ที่ฟอร์มด้านล่าง
          </p>
        )}
      </section>

      {activeMember ? (
        <>
          <section className="card flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-navy">
                {activeMember.full_name}
              </h2>
              <p className="text-sm text-muted">
                {activeMember.relationship
                  ? `ความสัมพันธ์: ${activeMember.relationship}`
                  : "สมาชิกในความดูแล"}
                {activeMember.age ? ` · อายุ ${activeMember.age} ปี` : ""}
                {activeMember.height ? ` · ส่วนสูง ${activeMember.height} ซม.` : ""}
                {activeMember.phone_number
                  ? ` · โทร ${activeMember.phone_number}`
                  : ""}
              </p>
              {activeMember.medical_notes && (
                <p className="mt-1 text-sm font-medium text-ink">
                  ข้อมูลสุขภาพ/โรคประจำตัว: {activeMember.medical_notes}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {bmiNumber !== null && (
                <div className="rounded-2xl bg-indigo-soft/70 px-4 py-2 text-right">
                  <span className="block text-xs text-muted">
                    BMI ประเมินล่าสุด
                  </span>
                  <span className="text-lg font-bold text-navy">{bmiNumber}</span>
                </div>
              )}
              {bmrValue !== null && (
                <div className="rounded-2xl bg-indigo-soft/70 px-4 py-2 text-right">
                  <span className="block text-xs text-muted">
                    BMR ประเมินเบื้องต้น
                  </span>
                  <span className="text-lg font-bold text-navy">
                    {bmrValue} kcal
                  </span>
                </div>
              )}
            </div>
          </section>

          <section
            id="tour-stats"
            aria-label="สรุปสุขภาพล่าสุด"
            className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
          >
            <Stat
              icon={Activity}
              label="ความดันล่าสุด"
              value={
                latest?.systolic != null && latest?.diastolic != null
                  ? `${latest.systolic}/${latest.diastolic}`
                  : "–"
              }
              unit="mmHg"
              tone={!latest ? "neutral" : bpAbnormal ? "danger" : "ok"}
              note={
                latest
                  ? bpAbnormal
                    ? "ควรระวัง / ผิดปกติ"
                    : "ปกติ"
                  : undefined
              }
            />
            <Stat
              icon={Droplet}
              label="น้ำตาลล่าสุด"
              value={latest?.blood_sugar ?? "–"}
              unit="mg/dL"
              tone={!latest ? "neutral" : sugarAbnormal ? "danger" : "ok"}
              note={
                latest
                  ? sugarAbnormal
                    ? "ควรระวัง / ผิดปกติ"
                    : "ปกติ"
                  : undefined
              }
            />
            <Stat
              icon={Scale}
              label="น้ำหนัก"
              value={latest?.weight ?? "–"}
              unit="กก."
            />
            <div className="card flex items-center justify-center !p-4">
              <Ring
                value={normalPct}
                label="ค่าปกติ"
                className="size-28 sm:size-32"
              />
            </div>
          </section>

          <section className="card xl:max-w-4xl">
            <div className="flex items-center gap-2">
              <Utensils aria-hidden className="size-5 text-indigo" />
              <h2 className="h2 !mb-0">{guidance.dietTitle}</h2>
            </div>
            <p className="mt-1 text-sm font-semibold text-indigo">
              สถานะประเมิน: {guidance.label}
            </p>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink">
              {guidance.dietTips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
            <p className="mt-3 rounded-xl bg-indigo-soft/60 p-2.5 text-xs text-muted">
              หมายเหตุ: เป็นแนวทางเลือกอาหารเบื้องต้นเท่านั้น หากมีโรคประจำตัว ควรปรึกษาแพทย์หรือนักกำหนดอาหารก่อนปรับอาหาร
            </p>
          </section>

          <section id="trends" className="card scroll-mt-4">
            <h2 className="h2">แนวโน้มความดันและน้ำตาล</h2>
            {rows.length > 0 ? (
              <TrendChart rows={rows} />
            ) : (
              <p className="text-muted">ยังไม่มีข้อมูลการบันทึกสุขภาพ</p>
            )}
          </section>

          <div className="grid gap-5 sm:gap-6 xl:grid-cols-2">
            <section id="alerts" className="card scroll-mt-4">
              <h2 className="h2">ประวัติค่าผิดปกติ</h2>
              {abnormalRows.length > 0 ? (
                <ul className="space-y-3">
                  {abnormalRows.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-2xl bg-danger-soft p-3.5 font-bold text-danger"
                    >
                      {new Date(item.recorded_at).toLocaleString("th-TH", {
                        timeZone: "Asia/Bangkok",
                      })}
                      <br />
                      ความดัน {item.systolic ?? "–"}/{item.diastolic ?? "–"} ·
                      น้ำตาล {item.blood_sugar ?? "–"}
                      {item.notes && (
                        <span className="mt-1 block font-normal text-ink">
                          อาการ/หมายเหตุ: {item.notes}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="font-bold text-ok">ไม่พบค่าผิดปกติ</p>
              )}
            </section>

            <section id="ai" className="card scroll-mt-4">
              <h2 className="h2">สรุปจาก AI</h2>

              {aiHasRiskWarning && (
                <div
                  role="alert"
                  className="mb-3 flex items-start gap-2.5 rounded-2xl border border-danger/30 bg-danger-soft p-3.5 text-sm font-bold text-danger"
                >
                  <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
                  <span>
                    คำเตือนด้านความปลอดภัย: ห้ามหยุด งด หรือปรับขนาดยาด้วยตนเองโดยไม่ปรึกษาแพทย์หรือเภสัชกร
                  </span>
                </div>
              )}

              <p className="text-ink">
                {ai?.summary_text ?? "ยังไม่มีรายงานสรุปจาก AI"}
              </p>

              <p className="mt-3 rounded-xl bg-indigo-soft/60 p-2.5 text-xs text-muted">
                หมายเหตุ: ข้อสรุปจาก AI เป็นข้อมูลประกอบเบื้องต้นเท่านั้น ไม่ใช่การวินิจฉัยโรคหรือคำสั่งการรักษาแทนแพทย์
              </p>

              {ai?.generated_at && (
                <p className="mt-2 text-sm text-muted">
                  สร้างเมื่อ{" "}
                  {new Date(ai.generated_at).toLocaleDateString("th-TH", {
                    timeZone: "Asia/Bangkok",
                  })}
                </p>
              )}
            </section>
          </div>
        </>
      ) : (
        <div
          role="status"
          className="card border-warn/40 bg-warn-soft/50 text-center"
        >
          <p className="text-xl font-bold text-warn">
            กรุณาเพิ่มผู้ป่วย / ผู้สูงอายุ
          </p>
          <p className="mt-1.5 text-sm text-muted sm:text-base">
            กรอกข้อมูลผู้ที่ต้องการดูแลในแบบฟอร์มด้านล่างเพื่อบันทึกลงฐานข้อมูลและเริ่มติดตามสุขภาพ
          </p>
          <a href="#add-member" className="btn mt-4">
            <UserPlus aria-hidden className="size-5" />
            <span>ไปที่ฟอร์มเพิ่มข้อมูล</span>
          </a>
        </div>
      )}

      <form
        id="tour-add-member"
        action={addMemberDirectly}
        className="card grid scroll-mt-4 gap-4 sm:grid-cols-2 xl:max-w-3xl"
      >
        <div id="add-member" className="scroll-mt-4 sm:col-span-2">
          <h2 className="h2">เพิ่มผู้ป่วย / ผู้สูงอายุ / สมาชิกครอบครัว</h2>
          <p className="text-sm text-muted">
            กรอกข้อมูลส่วนตัวและค่าวัดสุขภาพแรกเริ่ม เพื่อบันทึกลงฐานข้อมูลโดยตรง
          </p>
        </div>

        <label className="font-bold text-navy">
          ชื่อ-นามสกุล *
          <input
            name="full_name"
            type="text"
            required
            placeholder="เช่น สมหญิง ใจดี"
            className="field mt-1.5 font-normal"
          />
        </label>

        <label className="font-bold text-navy">
          ความสัมพันธ์
          <input
            name="relationship"
            type="text"
            placeholder="เช่น มารดา, บิดา, สมาชิกครอบครัว"
            className="field mt-1.5 font-normal"
          />
        </label>

        <label className="font-bold text-navy">
          อายุ (ปี)
          <input
            name="age"
            type="number"
            min={1}
            max={130}
            placeholder="เช่น 68"
            className="field mt-1.5 font-normal"
          />
        </label>

        <label className="font-bold text-navy">
          ส่วนสูง (ซม.)
          <input
            name="height"
            type="number"
            min={50}
            max={250}
            placeholder="เช่น 160"
            className="field mt-1.5 font-normal"
          />
        </label>

        <label className="font-bold text-navy">
          เบอร์โทรศัพท์ติดต่อ
          <input
            name="phone_number"
            type="tel"
            inputMode="tel"
            placeholder="เช่น 08X-XXX-XXXX"
            className="field mt-1.5 font-normal"
          />
        </label>

        <label className="font-bold text-navy">
          โรคประจำตัว / ข้อมูลสำคัญ
          <input
            name="medical_notes"
            type="text"
            placeholder="เช่น ความดันโลหิตสูง, เบาหวาน, แพ้ยา"
            className="field mt-1.5 font-normal"
          />
        </label>

        <div className="sm:col-span-2 border-t border-indigo-soft pt-2">
          <h3 className="font-bold text-indigo">
            บันทึกค่าวัดสุขภาพเริ่มต้น (ถ้ามี)
          </h3>
          <p className="text-xs text-muted">
            ค่าวัดที่กรอกจะถูกนำไปแสดงในการ์ดสุขภาพและคำนวณ BMI/BMR ทันที
          </p>
        </div>

        <label className="font-bold text-navy">
          ความดันตัวบน (systolic)
          <input
            name="systolic"
            type="number"
            min={50}
            max={300}
            placeholder="เช่น 120 (mmHg)"
            className="field mt-1.5 font-normal"
          />
        </label>

        <label className="font-bold text-navy">
          ความดันตัวล่าง (diastolic)
          <input
            name="diastolic"
            type="number"
            min={30}
            max={200}
            placeholder="เช่น 80 (mmHg)"
            className="field mt-1.5 font-normal"
          />
        </label>

        <label className="font-bold text-navy">
          น้ำตาลในเลือด
          <input
            name="blood_sugar"
            type="number"
            min={20}
            max={700}
            placeholder="เช่น 95 (mg/dL)"
            className="field mt-1.5 font-normal"
          />
        </label>

        <label className="font-bold text-navy">
          น้ำหนัก
          <input
            name="weight"
            type="number"
            step="0.1"
            min={10}
            max={400}
            placeholder="เช่น 60.5 (กก.)"
            className="field mt-1.5 font-normal"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-2 sm:col-span-2">
          <button type="submit" className="btn w-full sm:w-auto">
            <UserPlus aria-hidden className="size-5" />
            <span>บันทึกข้อมูลสมาชิกและค่าสุขภาพ</span>
          </button>

          {sp.status === "added" && (
            <span role="status" className="text-sm font-bold text-ok">
              บันทึกข้อมูลสมาชิกเรียบร้อยแล้ว
            </span>
          )}
          {sp.status === "empty" && (
            <span role="status" className="text-sm font-bold text-warn">
              กรุณากรอกชื่อ-นามสกุลก่อนบันทึก
            </span>
          )}
          {sp.status === "error" && (
            <span role="alert" className="text-sm font-bold text-danger">
              บันทึกไม่สำเร็จ กรุณาตรวจสอบการตั้งค่าตารางใน Supabase
            </span>
          )}
        </div>
      </form>
    </Shell>
  );
}