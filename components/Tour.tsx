"use client";

import { useEffect, useState } from "react";
import { CircleHelp, X } from "lucide-react";
import type { Role } from "./Nav";

// ข้อความแนะนำการใช้งานสั้นๆ 3-4 ขั้นตอน แยกตามบทบาท ปรับให้เหมาะกับทุกเพศทุกวัย
const STEPS: Record<Role, { t: string; d: string }[]> = {
  elder: [
    {
      t: "ยินดีต้อนรับสู่ Smart Health Hub",
      d: "ศูนย์รวมข้อมูลสุขภาพที่ใช้งานง่าย เมนูหลักอยู่ด้านล่างของจอ (หรือด้านซ้ายสำหรับคอมพิวเตอร์) แตะเพื่อสลับหน้าได้ทันที",
    },
    {
      t: "บันทึกสุขภาพส่วนตัว",
      d: "บันทึกค่าความดัน ระดับน้ำตาล และน้ำหนัก ระบบจะสรุปผลให้อ่านง่ายใน 3 วินาที หากมีค่าผิดปกติจะช่วยแจ้งเตือนให้อัตโนมัติ",
    },
    {
      t: "เตือนยา/วิตามิน และนัดหมอ",
      d: "ตรวจสอบรายการยา วิตามิน หรือวันนัดหมายแพทย์ที่จะถึง เพื่อไม่ให้พลาดทุกการดูแลสุขภาพ",
    },
    {
      t: "ปุ่มช่วยเหลือฉุกเฉิน (SOS)",
      d: "หากต้องการความช่วยเหลือฉุกเฉิน ปุ่มสีแดงมุมขวาล่างจะพร้อมใช้งานในทุกหน้า เพียงกดและยืนยันเพื่อส่งสัญญาณ",
    },
  ],
  caregiver: [
    {
      t: "เชื่อมต่อสมาชิกครอบครัว",
      d: "ใส่เบอร์โทรศัพท์ของสมาชิกในครอบครัวที่ต้องการดูแลร่วมกัน เพื่อขอสิทธิ์เข้าดูข้อมูลสุขภาพ",
    },
    {
      t: "ติดตามแนวโน้มสุขภาพ",
      d: "ดูกราฟสรุปความดันและน้ำตาลย้อนหลัง สลับเลือกดูข้อมูลสมาชิกในครอบครัวได้ง่ายๆ ที่ด้านบน",
    },
    {
      t: "แจ้งเตือนและระบบวิเคราะห์ AI",
      d: "ตรวจสอบประวัติค่าผิดปกติ พร้อมรับข้อสรุปคำแนะนำแนวโน้มสุขภาพเบื้องต้นจาก AI ได้ในหน้าเดียว",
    },
  ],
};

export default function Tour({ role }: { role: Role }) {
  const key = `shh-tour-${role}`;
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const steps = STEPS[role];

  // ตรวจสอบการ Mount ฝั่ง Client ป้องกัน SSR Hydration Mismatch บน Next.js
  useEffect(() => {
    setMounted(true);
    try {
      if (!localStorage.getItem(key)) {
        setOpen(true);
      }
    } catch {
      // รองรับกรณีเบราว์เซอร์ปิดกั้น localStorage (Private Mode)
    }
  }, [key]);

  const close = () => {
    setOpen(false);
    setI(0);
    try {
      localStorage.setItem(key, "1");
    } catch {
      // ดักจับ error กรณี localStorage ใช้งานไม่ได้
    }
  };

  // ดักจับปุ่ม Escape เพื่อปิด Modal (Accessibility)
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  // ซ่อนปุ่มเปิดคู่มือไว้ก่อนจนกว่าจะ Mount ฝั่ง Client สมบูรณ์
  if (!mounted) return null;

  return (
    <>
      {/* ปุ่มเปิดดูคู่มือการใช้งาน สามารถกดดูซ้ำได้ตลอดเวลา */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-soft ml-auto shrink-0"
        aria-label="ดูคู่มือวิธีใช้งาน"
        title="ดูวิธีใช้งาน"
      >
        <CircleHelp aria-hidden className="size-5 shrink-0" />
        <span className="hidden sm:inline">วิธีใช้งาน</span>
      </button>

      {/* Modal / BottomSheet แสดงขั้นตอนการใช้งาน */}
      {open && (
        <div
          className="fixed inset-0 z-[70] bg-navy/40 backdrop-blur-sm transition-opacity"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tour-title"
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-card transition-all sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[26rem] sm:rounded-3xl"
          >
            {/* ส่วนหัว: Indicator บอกลำดับขั้นตอน + ปุ่มปิด */}
            <div className="mb-4 flex items-center justify-between">
              <div
                className="flex gap-1.5"
                aria-label={`ขั้นตอนที่ ${i + 1} จาก ${steps.length}`}
              >
                {steps.map((_, n) => (
                  <span
                    key={n}
                    className={`h-2.5 rounded-full transition-all ${
                      n === i ? "w-7 bg-navy" : "w-2.5 bg-line"
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="ปิดคำแนะนำวิธีใช้งาน"
                className="grid size-10 place-items-center rounded-full text-muted transition-colors hover:bg-indigo-soft hover:text-navy"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>

            {/* หัวข้อและคำอธิบายแต่ละขั้นตอน */}
            <h2 id="tour-title" className="text-xl font-bold text-navy sm:text-2xl">
              {steps[i].t}
            </h2>
            <p className="mt-2 min-h-[5.5rem] text-base text-muted sm:text-lg">
              {steps[i].d}
            </p>

            {/* ปุ่มนำทาง ย้อนกลับ / ถัดไป / เสร็จสิ้น */}
            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                type="button"
                className="btn-soft"
                disabled={i === 0}
                onClick={() => setI(i - 1)}
              >
                ย้อนกลับ
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => (i === steps.length - 1 ? close() : setI(i + 1))}
              >
                {i === steps.length - 1 ? "เข้าใจแล้ว" : "ถัดไป"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}