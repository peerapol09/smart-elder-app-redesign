"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase/client";

// แปลงข้อความ Error จาก Supabase Auth เป็นภาษาไทยให้เข้าใจง่าย
function formatAuthError(message: string): string {
  const msg = message.toLowerCase();
  if (msg.includes("invalid login credentials")) {
    return "อีเมลหรือรหัสผ่านไม่ถูกต้อง (หรือยังไม่ได้สมัครสมาชิกในระบบ)";
  }
  if (msg.includes("email not confirmed")) {
    return "กรุณายืนยันอีเมลในกล่องข้อความก่อนเข้าสู่ระบบ";
  }
  if (msg.includes("user already registered")) {
    return "อีเมลนี้ถูกสมัครสมาชิกไว้แล้ว กรุณากดเข้าสู่ระบบ";
  }
  if (msg.includes("password should be at least")) {
    return "รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร";
  }
  return message;
}

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  // กำหนด role เริ่มต้นเป็น "elder" โดยไม่ต้องมีปุ่มให้เลือกบนหน้าจอ
  const role = "elder" as const;
  const [f, setF] = useState({ email: "", password: "", full_name: "", phone: "" });
  const [err, setErr] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr("");
    setInfo("");

    try {
      const sb = supabaseBrowser();
      const cleanEmail = f.email.trim();

      const res =
        mode === "register"
          ? await sb.auth.signUp({
              email: cleanEmail,
              password: f.password,
              options: {
                data: {
                  full_name: f.full_name.trim(),
                  phone: f.phone.trim(),
                  role,
                },
              },
            })
          : await sb.auth.signInWithPassword({
              email: cleanEmail,
              password: f.password,
            });

      if (res.error) {
        setErr(formatAuthError(res.error.message));
        return;
      }

      const user = res.data.user;
      if (user) {
        // กรณีสมัครสมาชิก: บันทึก/อัปเดตข้อมูลลงตาราง profiles ให้พร้อมใช้งานทันที
        if (mode === "register") {
          await sb.from("profiles").upsert({
            id: user.id,
            full_name: f.full_name.trim(),
            role,
          });
        } else {
          // กรณีเข้าสู่ระบบ: ตรวจสอบข้อมูลโปรไฟล์เบื้องต้น
          await sb.from("profiles").select("role").eq("id", user.id).maybeSingle();
        }
      }

      // หากระบบ Supabase เปิดบังคับยืนยันอีเมลไว้ จะยังไม่มี session ทันทีหลังสมัคร
      if (mode === "register" && !res.data.session) {
        setInfo("สมัครสมาชิกสำเร็จ! กรุณายืนยันอีเมลในกล่องข้อความ แล้วจึงเข้าสู่ระบบ");
        return;
      }

      // นำทางไปยังหน้าหลัก /elder/dashboard
      router.push("/elder/dashboard");
      router.refresh();
    } catch {
      setErr("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <aside className="hidden flex-col justify-between bg-navy p-12 text-white lg:flex">
        <span className="text-2xl font-bold">Smart Elder Care</span>
        <div>
          <h2 className="text-4xl font-bold leading-snug xl:text-5xl">
            ดูแลสุขภาพคนที่คุณรัก
            <br />
            ได้ง่ายทุกวัน
          </h2>
          <p className="mt-4 max-w-md text-lg opacity-80">
            บันทึกความดัน น้ำตาล การกินยา และนัดหมอ ญาติเห็นข้อมูลและรับแจ้งเตือนทันที
          </p>
        </div>
        <span className="text-sm opacity-60">ออกแบบให้อ่านง่าย ใช้ง่ายสำหรับทุกวัย</span>
      </aside>

      <main className="mx-auto flex w-full max-w-xl flex-col justify-center p-5 sm:p-10">
        <h1 className="mb-1 text-3xl font-bold text-navy sm:text-4xl lg:hidden">
          Smart Elder Care
        </h1>
        <p className="mb-6 text-xl font-bold sm:text-2xl">
          {mode === "login" ? "เข้าสู่ระบบ" : "สมัครสมาชิกใหม่"}
        </p>

        <form onSubmit={submit} className="card space-y-5">
          {mode === "register" && (
            <>
              <label className="block font-bold">
                ชื่อ-นามสกุล
                <input
                  required
                  className="field mt-1 font-normal"
                  value={f.full_name}
                  onChange={set("full_name")}
                />
              </label>
              <label className="block font-bold">
                เบอร์โทรศัพท์
                <input
                  required
                  inputMode="tel"
                  className="field mt-1 font-normal"
                  value={f.phone}
                  onChange={set("phone")}
                />
              </label>
            </>
          )}

          <label className="block font-bold">
            อีเมล
            <input
              required
              type="email"
              className="field mt-1 font-normal"
              value={f.email}
              onChange={set("email")}
            />
          </label>

          <label className="block font-bold">
            รหัสผ่าน
            <input
              required
              minLength={6}
              type="password"
              className="field mt-1 font-normal"
              value={f.password}
              onChange={set("password")}
            />
          </label>

          {err && (
            <p role="alert" className="rounded-xl bg-danger-soft p-3 font-bold text-danger">
              {err}
            </p>
          )}

          {info && (
            <p role="status" className="rounded-xl bg-indigo-soft p-3 font-bold text-navy">
              {info}
            </p>
          )}

          <button disabled={busy} className="btn w-full disabled:opacity-60">
            {busy
              ? "กำลังดำเนินการ..."
              : mode === "login"
              ? "เข้าสู่ระบบ"
              : "สมัครสมาชิก"}
          </button>
        </form>

        <p className="mt-5 text-center">
          {mode === "login" ? (
            <>
              ยังไม่มีบัญชี?{" "}
              <Link className="font-bold text-indigo underline" href="/register">
                สมัครสมาชิก
              </Link>
            </>
          ) : (
            <>
              มีบัญชีแล้ว?{" "}
              <Link className="font-bold text-indigo underline" href="/login">
                เข้าสู่ระบบ
              </Link>
            </>
          )}
        </p>
      </main>
    </div>
  );
}