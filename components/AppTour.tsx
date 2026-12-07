"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { HelpCircle } from "lucide-react";
import { driver, DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

export default function AppTour() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // กำหนดขั้นตอน Tour แยกตามแต่ละหน้า
  const getStepsForPath = (path: string): DriveStep[] => {
    if (path.startsWith("/caregiver/dashboard")) {
      return [
        {
          element: "#tour-member-bar",
          popover: {
            title: "1. สมาชิกที่กำลังดูแล",
            description: "ดูชื่อสมาชิกที่เลือกอยู่ และกดปุ่มเพื่อแก้ไขข้อมูลส่วนตัว/สุขภาพที่เคยกรอกไปได้ที่นี่",
            side: "bottom",
            align: "start",
          },
        },
        {
          element: "#tour-managed-list",
          popover: {
            title: "2. รายชื่อสมาชิกในความดูแล",
            description: "สลับเลือกดูข้อมูลสุขภาพของแต่ละคน หรือกดลบสมาชิกที่ไม่ต้องการดูแลแล้ว",
            side: "bottom",
            align: "start",
          },
        },
        {
          element: "#tour-stats",
          popover: {
            title: "3. ค่าสุขภาพและสัญญาณชีพล่าสุด",
            description: "แสดงความดัน น้ำตาล น้ำหนักล่าสุด และเปอร์เซ็นต์ความปกติของร่างกาย",
            side: "top",
            align: "start",
          },
        },
        {
          element: "#tour-add-member",
          popover: {
            title: "4. ฟอร์มเพิ่มสมาชิกใหม่",
            description: "กรอกข้อมูลผู้สูงอายุ/ผู้ป่วยรายใหม่ พร้อมบันทึกค่าวัดแรกรับเข้าสู่ระบบ",
            side: "top",
            align: "start",
          },
        },
      ];
    }

    if (path.startsWith("/caregiver/medications")) {
      return [
        {
          element: "#tour-med-notif-settings",
          popover: {
            title: "1. สไตล์การแจ้งเตือนเตือนกินยา",
            description: "ตั้งค่าเปิด-ปิด ตัวเลือกการเตือนแบบ Pop-up เสียงเตือน หรือการสั่นของอุปกรณ์ได้ตามใจชอบ",
            side: "bottom",
            align: "start",
          },
        },
        {
          element: "#tour-med-ocr",
          popover: {
            title: "2. สแกนซองยาด้วย AI",
            description: "ถ่ายรูปหรือแนบภาพซองยา AI จะช่วยแกะชื่อยา วิธีทาน และความถี่ให้อัตโนมัติ",
            side: "right",
            align: "start",
          },
        },
        {
          element: "#tour-med-form",
          popover: {
            title: "3. ตั้งเวลาและรอบการเตือน",
            description: "ตรวจสอบชื่อยา ความถี่การกิน (เช่น ทุก 8 ชม.) มื้อแรก แล้วกดบันทึกตารางเตือน",
            side: "left",
            align: "start",
          },
        },
        {
          element: "#tour-med-list",
          popover: {
            title: "4. ตารางยาที่ตั้งเตือนไว้",
            description: "แสดงรายการยาที่กำลังติดตาม พร้อมปุ่มลบตารางยาเมื่อทานครบตามแพทย์สั่งแล้ว",
            side: "top",
            align: "start",
          },
        },
      ];
    }

    if (path.startsWith("/profile")) {
      return [
        {
          element: "#tour-profile-info",
          popover: {
            title: "1. โปรไฟล์ผู้ดูแล & รูปภาพ",
            description: "เปลี่ยนชื่อ-นามสกุล และเลือกอัปโหลดรูปโปรไฟล์เก็บไว้บน Supabase Storage",
            side: "right",
            align: "start",
          },
        },
        {
          element: "#tour-change-password",
          popover: {
            title: "2. เปลี่ยนรหัสผ่านเข้าใช้งาน",
            description: "กำหนดรหัสผ่านใหม่เพื่อความปลอดภัยของบัญชีผู้ใช้งาน",
            side: "left",
            align: "start",
          },
        },
      ];
    }

    return [];
  };

  function startTour() {
    const steps = getStepsForPath(pathname);
    if (steps.length === 0) {
      alert("หน้านี้ยังไม่มีบทเรียนแนะนำการใช้งาน");
      return;
    }

    const driverObj = driver({
      showProgress: true,
      animate: true,
      nextBtnText: "ถัดไป ➔",
      prevBtnText: "↵ ย้อนกลับ",
      doneBtnText: "เข้าใจแล้ว! (เสร็จสิ้น)",
      steps: steps,
    });

    driverObj.drive();
  }

  if (!mounted) return null;

  return (
    <button
      type="button"
      onClick={startTour}
      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo/20 bg-indigo-soft/80 px-3 py-1.5 text-xs font-bold text-indigo transition hover:bg-indigo hover:text-white"
      title="คู่มือแนะนำการใช้งานหน้านี้"
    >
      <HelpCircle className="size-4" />
      <span>วิธีใช้งานหน้านี้</span>
    </button>
  );
}