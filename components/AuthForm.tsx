"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [role, setRole] = useState<"elder" | "caregiver">("elder");
  const [f, setF] = useState({ email: "", password: "", full_name: "", phone: "" });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const sb = supabaseBrowser();
    const res = mode === "register"
      ? await sb.auth.signUp({ email: f.email, password: f.password, options: { data: { full_name: f.full_name, phone: f.phone, role } } })
      : await sb.auth.signInWithPassword({ email: f.email, password: f.password });
    if (res.error) { setErr(res.error.message); setBusy(false); return; }
    const { data: p } = await sb.from("profiles").select("role").eq("id", res.data.user!.id).single();
    router.push((p?.role ?? role) === "caregiver" ? "/caregiver/dashboard" : "/elder/dashboard");
    router.refresh();
  }

  const roles = [["elder", "ผู้สูงอายุ"], ["caregiver", "ญาติ / ผู้ดูแล"]] as const;
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-navy p-12 text-white lg:flex">
        <span className="text-2xl font-bold">Smart Elder Care</span>
        <div><h2 className="text-4xl font-bold leading-snug xl:text-5xl">ดูแลสุขภาพคนที่คุณรัก<br />ได้ง่ายทุกวัน</h2>
          <p className="mt-4 max-w-md text-lg opacity-80">บันทึกความดัน น้ำตาล การกินยา และนัดหมอ ญาติเห็นข้อมูลและรับแจ้งเตือนทันที</p></div>
        <span className="text-sm opacity-60">ออกแบบให้อ่านง่าย ใช้ง่ายสำหรับทุกวัย</span>
      </aside>
      <main className="mx-auto flex w-full max-w-xl flex-col justify-center p-5 sm:p-10">
        <h1 className="mb-1 text-3xl font-bold text-navy sm:text-4xl lg:hidden">Smart Elder Care</h1>
        <p className="mb-6 text-xl font-bold sm:text-2xl">{mode === "login" ? "เข้าสู่ระบบ" : "สมัครสมาชิกใหม่"}</p>
        <form onSubmit={submit} className="card space-y-5">
          {mode === "register" && (
            <fieldset>
              <legend className="mb-2 font-bold">ฉันคือ</legend>
              <div className="grid grid-cols-2 gap-3">
                {roles.map(([v, l]) => (
                  <button type="button" key={v} aria-pressed={role === v} onClick={() => setRole(v)}
                    className={`min-h-14 rounded-xl border-2 text-base font-bold sm:text-lg ${role === v ? "border-navy bg-navy text-white" : "border-line bg-white"}`}>{l}</button>
                ))}
              </div>
            </fieldset>
          )}
          {mode === "register" && <>
            <label className="block font-bold">ชื่อ-นามสกุล<input required className="field mt-1 font-normal" value={f.full_name} onChange={set("full_name")} /></label>
            <label className="block font-bold">เบอร์โทรศัพท์<input required inputMode="tel" className="field mt-1 font-normal" value={f.phone} onChange={set("phone")} /></label>
          </>}
          <label className="block font-bold">อีเมล<input required type="email" className="field mt-1 font-normal" value={f.email} onChange={set("email")} /></label>
          <label className="block font-bold">รหัสผ่าน<input required minLength={6} type="password" className="field mt-1 font-normal" value={f.password} onChange={set("password")} /></label>
          {err && <p role="alert" className="rounded-xl bg-danger-soft p-3 font-bold text-danger">{err}</p>}
          <button disabled={busy} className="btn w-full disabled:opacity-60">{busy ? "กำลังดำเนินการ..." : mode === "login" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}</button>
        </form>
        <p className="mt-5 text-center">
          {mode === "login" ? <>ยังไม่มีบัญชี? <Link className="font-bold text-indigo underline" href="/register">สมัครสมาชิก</Link></>
            : <>มีบัญชีแล้ว? <Link className="font-bold text-indigo underline" href="/login">เข้าสู่ระบบ</Link></>}
        </p>
      </main>
    </div>
  );
}
