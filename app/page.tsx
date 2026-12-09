import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

// บังคับให้หน้านี้เป็น Dynamic Route เสมอ เพื่อตรวจสอบ Session แบบเรียลไทม์ทุกครั้งที่เข้าใช้งาน
export const dynamic = "force-dynamic";

/**
- หน้าแรกของแอปพลิเคชัน (Entry Redirect Handler)
- - หากยังไม่ล็อกอิน: พาไปหน้า /login
- - หากล็อกอินแล้ว: พาไปยังแดชบอร์ดหลัก (/elder/dashboard) ทันทีโดยไม่แยกบทบาทผู้ใช้
-   (รองรับทั้งผู้ใช้งานส่วนตัว/ผู้ดูแลหลัก และผู้ดูแลร่วม/สมาชิกครอบครัว ผ่านเมนูนำทางหลัก)
 */
export default async function Home() {
  // 1. สร้าง Supabase Client ฝั่ง Server เพื่ออ่าน Cookie / Session ปัจจุบัน
  const sb = await supabaseServer();

  // 2. ตรวจสอบข้อมูลผู้ใช้ที่ล็อกอินอยู่ (ใช้ getUser() เพื่อความปลอดภัยและตรวจสอบโทเคนกับ Supabase Auth โดยตรง)
  const {
    data: { user },
  } = await sb.auth.getUser();

  // หากยังไม่มี Session ให้ส่งไปยังหน้าเข้าสู่ระบบ
  if (!user) {
    redirect("/login");
  }

  // 3. นำทางไปยังหน้าแดชบอร์ดหลัก (/elder/dashboard) ทันที
  // หมายเหตุ: คงเส้นทางเดิมไว้เพื่อให้เข้ากับโครงสร้างโฟลเดอร์ปัจจุบัน และสามารถสลับไปหน้าผู้ดูแลผ่านแถบเมนูใน Shell ได้ในอนาคต
  redirect("/elder/dashboard");
}