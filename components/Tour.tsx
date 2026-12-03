"use client";
import { useEffect, useState } from "react";
import { CircleHelp, X } from "lucide-react";
import type { Role } from "./Nav";

const STEPS: Record<Role, { t: string; d: string }[]> = {
  elder: [
    { t: "ยินดีต้อนรับ", d: "เมนูหลักอยู่ด้านล่างของจอ (บนคอมพิวเตอร์อยู่ด้านซ้าย) แตะที่ไอคอนเพื่อเปลี่ยนหน้า" },
    { t: "บันทึกสุขภาพ", d: "แตะ “สุขภาพ” กรอกความดัน น้ำตาล และน้ำหนัก ถ้าค่าผิดปกติ ระบบจะแจ้งญาติให้ทันที" },
    { t: "ตารางยา และนัดหมอ", d: "ดูยาที่ต้องกินในแต่ละเวลา และวันนัดแพทย์ที่จะถึง เพิ่มรายการใหม่ได้ที่ท้ายหน้า" },
    { t: "ปุ่ม SOS", d: "ปุ่มสีแดงมุมขวาล่างอยู่ทุกหน้า กดเมื่อต้องการความช่วยเหลือ แล้วยืนยันอีกครั้ง" },
  ],
  caregiver: [
    { t: "เพิ่มผู้สูงอายุ", d: "ใส่เบอร์โทรที่ผู้สูงอายุลงทะเบียนไว้ แล้วรอให้ท่านกด “อนุญาต”" },
    { t: "ดูแนวโน้ม", d: "กราฟแสดงความดันและน้ำตาลย้อนหลัง เลือกชื่อผู้สูงอายุด้านบนเพื่อสลับคน" },
    { t: "แจ้งเตือนและ AI", d: "ดูประวัติค่าผิดปกติ และสรุปแนวโน้มสุขภาพจาก AI ได้ในหน้าเดียวกัน" },
  ],
};

export default function Tour({ role }: { role: Role }) {
  const key = `sec-tour-${role}`;
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const steps = STEPS[role];

  useEffect(() => { try { if (!localStorage.getItem(key)) setOpen(true); } catch {} }, [key]);
  const close = () => { setOpen(false); setI(0); try { localStorage.setItem(key, "1"); } catch {} };
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [open]);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="btn-soft ml-auto shrink-0" aria-label="ดูวิธีใช้งาน">
        <CircleHelp aria-hidden className="size-5" /><span className="hidden sm:inline">วิธีใช้</span>
      </button>
      {open && (
        <div className="fixed inset-0 z-[60] bg-navy/40" onClick={close}>
          <div role="dialog" aria-modal="true" aria-labelledby="tour-t" onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 rounded-t-3xl bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-card sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[26rem] sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex gap-1.5" aria-label={`ขั้นที่ ${i + 1} จาก ${steps.length}`}>
                {steps.map((_, n) => <span key={n} className={`h-2 rounded-full ${n === i ? "w-6 bg-navy" : "w-2 bg-line"}`} />)}
              </div>
              <button type="button" onClick={close} aria-label="ปิดวิธีใช้" className="grid size-11 place-items-center rounded-full hover:bg-indigo-soft"><X aria-hidden /></button>
            </div>
            <h2 id="tour-t" className="text-2xl font-bold">{steps[i].t}</h2>
            <p className="mt-2 min-h-[5.5rem] text-lg text-muted">{steps[i].d}</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button type="button" className="btn-soft" disabled={i === 0} onClick={() => setI(i - 1)}>ย้อนกลับ</button>
              <button type="button" className="btn" onClick={() => (i === steps.length - 1 ? close() : setI(i + 1))}>
                {i === steps.length - 1 ? "เสร็จสิ้น" : "ถัดไป"}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
