import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/supabase/server";
import { Sidebar, BottomBar, type Role } from "./Nav";
import Aside from "./Aside";
import SosButton from "./SosButton";
import Tour from "./Tour";

type ShellProps = {
  /** หัวข้อหลักของหน้า (แสดงใน <h1>) */
  title: string;
  /** ลิงก์ปุ่มย้อนกลับ เช่น "/elder/dashboard" (ถ้าไม่ส่งมาจะไม่แสดงปุ่มย้อนกลับ) */
  back?: string;
  /** เนื้อหาหลักเฉพาะของแต่ละหน้า */
  children: React.ReactNode;
};

/**
 * กรอบหน้าหลักร่วมกันทุกหน้า (App Shell)
 * - Desktop (lg/xl): ซ้าย = Sidebar เมนูหลัก · กลาง = เนื้อหาหลัก + Tour · ขวา = Aside สรุปข้อมูล & ปุ่ม Auth
 * - Mobile / Tablet: เมนูหลักอยู่ด้านล่าง (BottomBar), Aside ต่อท้ายเนื้อหา และมีปุ่ม SOS สำหรับผู้สูงอายุ
 */
export default async function Shell({ title, back, children }: ShellProps) {
  // 1. ตรวจสอบสิทธิ์ผู้ใช้ฝั่ง Server (หากยังไม่ล็อกอินจะถูก redirect ไป /login อัตโนมัติ)
  const { sb, user } = await requireUser();

  // 2. ดึงข้อมูลโปรไฟล์ของผู้ใช้ปัจจุบัน (ใช้ maybeSingle เพื่อไม่ให้ throw error กรณีแถวยังไม่ถูกสร้าง)
  const { data: profile } = await sb
    .from("profiles")
    .select("full_name, role, phone_number")
    .eq("id", user.id)
    .maybeSingle();

  // 3. กำหนด Role ของผู้ใช้งาน (อิงจากตาราง profiles เป็นหลัก หากไม่มีให้ดู metadata แล้ว fallback เป็น "elder")
  const rawRole = profile?.role ?? user.user_metadata?.role;
  const role: Role = rawRole === "caregiver" ? "caregiver" : "elder";

  return (
    // เว้นระยะด้านซ้ายบนจอ lg/xl ให้พอกับความกว้างของ Sidebar (w-24 / xl:w-64)
    <div className="min-h-dvh bg-canvas lg:pl-24 xl:pl-64">
      {/* แถบเมนูด้านซ้าย (แสดงเฉพาะจอ lg ขึ้นไป) */}
      <Sidebar role={role} />

      {/* คอนเทนต์หลักแบ่ง 2 คอลัมน์บนจอใหญ่ (เนื้อหาหลัก + แผงสรุปด้านขวา) และเรียงแถวเดียวบนมือถือ */}
      {/* pb-40 บนมือถือ/แท็บเล็ต เพื่อเว้นที่ให้ BottomBar และ SosButton ไม่ทับเนื้อหาส่วนล่างสุด */}
      <div className="mx-auto grid max-w-[1500px] gap-5 p-4 pb-44 sm:p-6 sm:pb-44 lg:grid-cols-[minmax(0,1fr)_18rem] lg:pb-10 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-8 xl:p-8">
        {/* คอลัมน์กลาง: ส่วนหัวของหน้า + คู่มือแนะนำการใช้งาน (Tour) + เนื้อหาเฉพาะหน้า */}
        <main className="min-w-0 space-y-5 sm:space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              {back && (
                <Link
                  href={back}
                  className="btn-soft !px-3"
                  aria-label="กลับหน้าก่อนหน้า"
                >
                  <ArrowLeft aria-hidden />
                </Link>
              )}
              <h1 className="min-w-0 truncate text-2xl font-bold sm:text-3xl xl:text-4xl">
                {title}
              </h1>
            </div>

            {/* ปุ่ม/โมดอลแนะนำการใช้งานแบบโต้ตอบ สามารถเปิดดูซ้ำได้ทุกหน้า */}
            <Tour role={role} />
          </header>

          {/* เนื้อหาหลักของแต่ละหน้า (เช่น แดชบอร์ด, ฟอร์มบันทึกสุขภาพ, ตารางยา, นัดหมาย) */}
          {children}
        </main>

        {/* คอลัมน์ขวา (หรือต่อท้ายบนมือถือ): โปรไฟล์, ปฏิทิน, นัดหมาย, รายการยา และปุ่ม Login/Logout */}
        <Aside sb={sb} userId={user.id} role={role} profile={profile} />
      </div>

      {/* แถบเมนูล่างสำหรับมือถือ/แท็บเล็ต */}
      <BottomBar role={role} />

      {/* ปุ่มขอความช่วยเหลือฉุกเฉิน (SOS) แสดงเฉพาะฝั่งผู้สูงอายุ */}
      {role === "elder" && <SosButton />}
    </div>
  );
}