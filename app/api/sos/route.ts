import { NextResponse } from "next/server";
import { requireUser } from "@/lib/supabase/server";
import { notifyCaregivers } from "@/lib/line";

// บังคับให้ Route Handler นี้เป็น Dynamic Route เสมอ ไม่ให้แคชผลลัพธ์
export const dynamic = "force-dynamic";

/**
 * API Route Handler สำหรับส่งสัญญาณขอความช่วยเหลือฉุกเฉิน (SOS)
 * - รับคำขอแบบ POST เมื่อผู้ใช้งานหรือผู้สูงอายุกดยืนยันปุ่ม SOS
 * - ส่งการแจ้งเตือนผ่าน LINE/ระบบแจ้งเตือนไปยังผู้ดูแลและสมาชิกครอบครัวที่เชื่อมต่อไว้
 * - Redirect กลับไปยังหน้าแดชบอร์ดหลักพร้อม parameter ?sos=1
 */
export async function POST(req: Request) {
  try {
    // 1. ตรวจสอบสิทธิ์และดึงข้อมูลผู้ใช้ปัจจุบันฝั่ง Server
    const { sb, user, profile } = await requireUser();

    const fullName = profile?.full_name ?? "ผู้ใช้งานระบบ";
    const phoneNumber = profile?.phone_number ?? "ไม่ระบุเบอร์โทรศัพท์";

    // 2. สร้างข้อความแจ้งเตือนฉุกเฉิน
    const sosMessage = `🚨 [Smart Health Hub] ขอความช่วยเหลือฉุกเฉิน (SOS)!
จากคุณ: ${fullName}
เบอร์โทรติดต่อ: ${phoneNumber}
เวลาแจ้งเตือน: ${new Date().toLocaleString("th-TH", {
      timeZone: "Asia/Bangkok",
    })}`;

    // 3. เรียก ฟังก์ชันส่งแจ้งเตือนไปยังผู้ดูแล/สมาชิกครอบครัวที่รับอนุญาต
    await notifyCaregivers(sb, user.id, sosMessage);

    // 4. Redirect กลับไปยังหน้า /elder/dashboard พร้อม Query Parameter ?sos=1 (HTTP 303 See Other)
    return NextResponse.redirect(
      new URL("/elder/dashboard?sos=1", req.url),
      303
    );
  } catch (error) {
    console.error("เกิดข้อผิดพลาดในการส่งสัญญาณ SOS:", error);

    // กรณีเกิดข้อผิดพลาด ให้ Redirect กลับหน้าแดชบอร์ดพร้อมระบุ error
    return NextResponse.redirect(
      new URL("/elder/dashboard?sos=error", req.url),
      303
    );
  }
}