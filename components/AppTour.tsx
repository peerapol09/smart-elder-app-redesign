"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { HelpCircle } from "lucide-react";
import { driver, DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

export default function AppTour() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  // ป้องกัน hydration mismatch โดยรอให้ mount บน client ก่อน
  useEffect(() => {
    setMounted(true);
  }, []);

  // กำหนดขั้นตอน (DriveStep) แยกตามเส้นทางของแต่ละหน้า
  const getStepsForPath = (path: string): DriveStep[] => {
    if (path.startsWith("/caregiver/dashboard")) {
      return [
        {
          element: "#tour-member-bar",
          popover: {
            title: "1. สมาชิกที่กำลังดูแล",
            description:
              "ดูชื่อสมาชิกที่เลือกอยู่ และกดปุ่มเพื่อแก้ไขข้อมูลส่วนตัวหรือสุขภาพที่เคยกรอกไว้ได้ที่นี่",
            side: "bottom",
            align: "start",
          },
        },
        {
          element: "#tour-managed-list",
          popover: {
            title: "2. รายชื่อสมาชิกในความดูแล",
            description:
              "สลับเลือกดูข้อมูลสุขภาพของแต่ละคน หรือกดลบสมาชิกที่ไม่ต้องการดูแลแล้ว",
            side: "bottom",
            align: "start",
          },
        },
        {
          element: "#tour-stats",
          popover: {
            title: "3. ค่าสุขภาพและสัญญาณชีพล่าสุด",
            description:
              "แสดงความดัน น้ำตาล น้ำหนักล่าสุด และเปอร์เซ็นต์ความปกติของร่างกาย",
            side: "top",
            align: "start",
          },
        },
        {
          element: "#tour-add-member",
          popover: {
            title: "4. ฟอร์มเพิ่มสมาชิกใหม่",
            description:
              "กรอกข้อมูลผู้สูงอายุหรือผู้ป่วยรายใหม่ พร้อมบันทึกค่าวัดแรกรับเข้าสู่ระบบ",
            side: "top",
            align: "start",
          },
        },
      ];
    }

    if (path.startsWith("/elder/dashboard")) {
      return [
        {
          element: "#tour-elder-welcome",
          popover: {
            title: "1. ยินดีต้อนรับ",
            description:
              "ส่วนแสดงข้อความต้อนรับและภาพรวมการใช้งานประจำวันของคุณ",
            side: "bottom",
            align: "start",
          },
        },
        {
          element: "#tour-elder-stats",
          popover: {
            title: "2. สรุปการทานยาและนัดหมาย",
            description:
              "เช็กมื้อยาถัดไป จำนวนมื้อที่ทานแล้ววันนี้ ยานัดพิเศษ และวันนัดหมอที่ใกล้ที่สุด",
            side: "bottom",
            align: "start",
          },
        },
        {
          element: "#tour-elder-actions",
          popover: {
            title: "3. เมนูลัดการใช้งานหลัก",
            description:
              "กดเข้าสู่หน้าบันทึกสุขภาพ ดูตารางยาและวิตามิน หรือตรวจสอบนัดหมายแพทย์ได้ทันที",
            side: "top",
            align: "start",
          },
        },
        {
          element: "#tour-elder-meds-preview",
          popover: {
            title: "4. รายการยาและวิตามินวันนี้",
            description:
              "ดูรายการยาและช่วงเวลาที่ต้องทานในแต่ละวัน พร้อมลิงก์ไปจัดการตารางยา",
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
            title: "1. สไตล์การแจ้งเตือนกินยา",
            description:
              "เปิดหรือปิดการแจ้งเตือนแบบ Pop-up เสียงเตือน หรือการสั่นของอุปกรณ์ได้ตามต้องการ",
            side: "bottom",
            align: "start",
          },
        },
        {
          element: "#tour-med-ocr",
          popover: {
            title: "2. สแกนซองยาด้วย AI",
            description:
              "ถ่ายรูปหรือแนบภาพซองยา เพื่อให้ AI ช่วยอ่านชื่อยา วิธีทาน และความถี่ให้อัตโนมัติ",
            side: "right",
            align: "start",
          },
        },
        {
          element: "#tour-med-form",
          popover: {
            title: "3. ตั้งเวลาและรอบการเตือน",
            description:
              "ตรวจสอบชื่อยา ความถี่การกิน และมื้อแรก แล้วกดบันทึกตารางเตือน",
            side: "left",
            align: "start",
          },
        },
        {
          element: "#tour-med-list",
          popover: {
            title: "4. ตารางยาที่ตั้งเตือนไว้",
            description:
              "ดูรายการยาที่กำลังติดตามอยู่ และลบรายการออกได้เมื่อทานครบตามคำแนะนำ",
            side: "top",
            align: "start",
          },
        },
      ];
    }

    if (path.startsWith("/caregiver/ai")) {
      return [
        {
          element: "#tour-ai-summary",
          popover: {
            title: "1. รายงานสรุปสุขภาพจาก AI",
            description:
              "แสดงบทวิเคราะห์แนวโน้มสุขภาพ คำแนะนำโภชนาการ และการเฝ้าระวังความเสี่ยง",
            side: "bottom",
            align: "start",
          },
        },
        {
          element: "#tour-ai-chat",
          popover: {
            title: "2. สอบถามข้อมูลกับ AI Assistant",
            description:
              "พิมพ์ข้อสอบถามเกี่ยวกับการดูแลผู้ป่วย อาหาร หรือคำแนะนำด้านสุขภาพได้ตลอดเวลา",
            side: "top",
            align: "start",
          },
        },
      ];
    }

    if (path.startsWith("/elder/record") || path.startsWith("/elder/health-input")) {
      return [
        {
          element: "#tour-elder-input-form",
          popover: {
            title: "1. ฟอร์มบันทึกค่าวัดสุขภาพ",
            description:
              "กรอกค่าวัดความดันโลหิต ระดับน้ำตาลในเลือด หรือน้ำหนักตัวประจำวัน",
            side: "bottom",
            align: "start",
          },
        },
        {
          element: "#tour-elder-history",
          popover: {
            title: "2. ประวัติการบันทึกย้อนหลัง",
            description:
              "ตรวจสอบค่าวัดย้อนหลังเพื่อดูแนวโน้มการเปลี่ยนแปลงของร่างกาย",
            side: "top",
            align: "start",
          },
        },
      ];
    }

    if (path.startsWith("/elder/appointments")) {
      return [
        {
          element: "#tour-appointment-list",
          popover: {
            title: "1. ตารางนัดหมายแพทย์ที่กำลังจะถึง",
            description:
              "แสดงรายการวันนัดหมอ สถานที่พบแพทย์ และคำแนะนำก่อนไปพบแพทย์",
            side: "bottom",
            align: "start",
          },
        },
        {
          element: "#tour-appointment-add",
          popover: {
            title: "2. เพิ่มนัดหมายแพทย์ใหม่",
            description:
              "บันทึกวันนัด ชื่อหมอ/แผนก และชื่อโรงพยาบาล เพื่อตั้งเตือนความจำ",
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
            title: "1. โปรไฟล์ผู้ใช้งานและรูปภาพ",
            description:
              "แก้ไขชื่อ-นามสกุล และอัปโหลดรูปโปรไฟล์เก็บไว้บน Supabase Storage",
            side: "right",
            align: "start",
          },
        },
        {
          element: "#tour-change-password",
          popover: {
            title: "2. เปลี่ยนรหัสผ่านเข้าใช้งาน",
            description:
              "ตั้งรหัสผ่านใหม่เพื่อความปลอดภัยของบัญชีผู้ใช้งาน",
            side: "left",
            align: "start",
          },
        },
      ];
    }

    return [];
  };

  // เริ่มต้น Tour โดยกรองเฉพาะ element ที่เรนเดอร์อยู่จริงใน DOM ปัจจุบัน
  function startTour() {
    const rawSteps = getStepsForPath(pathname);
    const availableSteps = rawSteps.filter((step) => {
      if (!step.element || typeof step.element !== "string") return false;
      return Boolean(document.querySelector(step.element));
    });

    if (availableSteps.length === 0) {
      alert("หน้านี้ยังไม่มีบทเรียนแนะนำการใช้งาน");
      return;
    }

    const driverObj = driver({
      showProgress: true,
      animate: true,
      nextBtnText: "ถัดไป ➔",
      prevBtnText: "↵ ย้อนกลับ",
      doneBtnText: "เข้าใจแล้ว! (เสร็จสิ้น)",
      steps: availableSteps,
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