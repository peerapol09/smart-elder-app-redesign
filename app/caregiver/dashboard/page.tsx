import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Activity, Droplet, Scale, UserPlus } from "lucide-react";
import Shell from "@/components/Shell";
import TrendChart from "@/components/TrendChart";
import { Ring, Stat } from "@/components/ui";
import { checkAbnormal } from "@/lib/health";
import { requireUser } from "@/lib/supabase/server";

export default async function Page({ searchParams }: { searchParams: Promise<{ elder?: string }> }) {
  const { sb, user } = await requireUser();
  const sp = await searchParams;
  const { data: links } = await sb.from("caregiver_links")
    .select("elder_id, status, profiles!caregiver_links_elder_id_fkey(full_name)").eq("caregiver_id", user.id);
  const accepted = links?.filter((l) => l.status === "accepted") ?? [];
  const elderId = sp.elder ?? accepted[0]?.elder_id;

  let rows: any[] = [], ai: any = null;
  if (elderId) {
    const [r, a] = await Promise.all([
      sb.from("health_records").select("*").eq("user_id", elderId).order("recorded_at", { ascending: false }).limit(30),
      sb.from("ai_reports").select("*").eq("user_id", elderId).order("generated_at", { ascending: false }).limit(1),
    ]);
    rows = (r.data ?? []).reverse(); ai = a.data?.[0];
  }
  const abnormal = rows.filter((r) => r.is_abnormal).reverse();
  const last = rows[rows.length - 1];
  const normalPct = rows.length ? Math.round(((rows.length - abnormal.length) / rows.length) * 100) : 0;
  const bpBad = last && checkAbnormal({ systolic: last.systolic, diastolic: last.diastolic }).length > 0;
  const sugarBad = last && checkAbnormal({ blood_sugar: last.blood_sugar }).length > 0;

  async function request(fd: FormData) {
    "use server";
    const { sb } = await requireUser();
    await sb.rpc("request_link", { elder_phone: fd.get("phone") });
    revalidatePath("/caregiver/dashboard");
  }
  return (
    <Shell title="ดูแลผู้สูงอายุ">
      {accepted.length > 0 && (
        <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label="เลือกผู้สูงอายุ">
          {accepted.map((l: any) => (
            <Link key={l.elder_id} href={`?elder=${l.elder_id}`} aria-current={l.elder_id === elderId ? "page" : undefined}
              className={`${l.elder_id === elderId ? "btn" : "btn-soft"} shrink-0`}>{l.profiles?.full_name}</Link>
          ))}
        </nav>
      )}
      {links?.some((l) => l.status === "pending") && <p className="card !border-warn !bg-warn-soft font-bold text-warn">มีคำขอที่รอผู้สูงอายุอนุญาต</p>}

      {elderId ? <>
        <section aria-label="สรุปล่าสุด" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <Stat icon={Activity} label="ความดันล่าสุด" value={last ? `${last.systolic}/${last.diastolic}` : "–"} unit="mmHg" tone={!last ? "neutral" : bpBad ? "danger" : "ok"} note={last ? (bpBad ? "ผิดปกติ" : "ปกติ") : undefined} />
          <Stat icon={Droplet} label="น้ำตาลล่าสุด" value={last?.blood_sugar ?? "–"} unit="mg/dL" tone={!last ? "neutral" : sugarBad ? "danger" : "ok"} note={last ? (sugarBad ? "ผิดปกติ" : "ปกติ") : undefined} />
          <Stat icon={Scale} label="น้ำหนัก" value={last?.weight ?? "–"} unit="กก." />
          <div className="card flex items-center justify-center !p-4"><Ring value={normalPct} label="ค่าปกติ" className="size-28 sm:size-32" /></div>
        </section>
        <section id="trends" className="card scroll-mt-4"><h2 className="h2">แนวโน้มความดันและน้ำตาล</h2>
          {rows.length ? <TrendChart rows={rows} /> : <p className="text-muted">ยังไม่มีข้อมูลบันทึก</p>}</section>
        <div className="grid gap-5 sm:gap-6 xl:grid-cols-2">
          <section id="alerts" className="card scroll-mt-4"><h2 className="h2">ประวัติค่าผิดปกติ</h2>
            {abnormal.length ? <ul className="space-y-3">{abnormal.map((r) => (
              <li key={r.id} className="rounded-xl bg-danger-soft p-3 font-bold text-danger">
                {new Date(r.recorded_at).toLocaleString("th-TH", { timeZone: "Asia/Bangkok" })}<br />
                ความดัน {r.systolic}/{r.diastolic} · น้ำตาล {r.blood_sugar}
                {r.notes && <span className="block font-normal text-ink">อาการ: {r.notes}</span>}</li>))}</ul>
              : <p className="font-bold text-ok">ไม่พบค่าผิดปกติ</p>}</section>
          <section id="ai" className="card scroll-mt-4"><h2 className="h2">สรุปจาก AI</h2>
            <p>{ai?.summary_text ?? "ยังไม่มีรายงาน"}</p>
            {ai && <p className="mt-2 text-sm text-muted">สร้างเมื่อ {new Date(ai.generated_at).toLocaleDateString("th-TH")}</p>}</section>
        </div>
      </> : <p className="card text-muted">ยังไม่มีผู้สูงอายุในความดูแล ส่งคำขอด้านล่างได้เลย</p>}

      <form id="link" action={request} className="card flex scroll-mt-4 flex-wrap items-end gap-3 xl:max-w-3xl">
        <label className="min-w-0 grow basis-60 font-bold">เพิ่มผู้สูงอายุ (เบอร์โทรที่ลงทะเบียน)<input name="phone" required inputMode="tel" className="field mt-1 font-normal" /></label>
        <button className="btn w-full sm:w-auto"><UserPlus aria-hidden className="size-5" />ส่งคำขอ</button>
      </form>
    </Shell>
  );
}
