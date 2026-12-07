import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

// บังคับให้หน้านี้เป็น Dynamic Route เสมอ เพื่อตรวจสอบ Session และ Role แบบเรียลไทม์ทุกครั้งที่เข้าใช้งาน
export const dynamic = "force-dynamic";

/**
 * หน้าแรกของแอปพลิเคชัน (Entry Redirect Handler)
 * - หากยังไม่ล็อกอิน: พาไปหน้า /login
 * - หากล็อกอินแล้ว: ตรวจสอบบทบาท (role) แล้วพาไปยังแดชบอร์ดที่สอดคล้องกับการใช้งาน
 *   (รองรับทั้งผู้ใช้งานส่วนตัว/ผู้ดูแลหลัก และผู้ดูแลร่วม/สมาชิกครอบครัว)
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

  // 3. ดึงข้อมูลบทบาทจากตาราง profiles (ใช้ maybeSingle() เพื่อไม่ให้ error หากยังไม่มีแถวข้อมูล)
  const { data: profile } = await sb
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  // อ่าน role จากตาราง profiles เป็นหลัก หากไม่มีให้ลองดูจาก user_metadata สำรอง
  const resolvedRole = profile?.role ?? user.user_metadata?.role;

  // 4. นำทางไปยังหน้าแดชบอร์ดตามบทบาท
  // หมายเหตุ: คงเส้นทางเดิมไว้เพื่อให้เข้ากับโครงสร้างโฟลเดอร์ปัจจุบัน และสามารถขยายเพิ่มเส้นทาง/บทบาทใหม่ในอนาคตได้
  if (resolvedRole === "caregiver") {
    redirect("/caregiver/dashboard");
  }

  redirect("/elder/dashboard");
}