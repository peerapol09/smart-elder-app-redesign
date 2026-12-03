"use client";
import { useState } from "react";
import { Siren } from "lucide-react";
/** ปุ่ม SOS ติดมุมขวาล่างทุกหน้า — กดแล้วยืนยันก่อน แล้ว POST ไป /api/sos เหมือนเดิม */
export default function SosButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="SOS ขอความช่วยเหลือฉุกเฉิน"
        className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-50 flex min-h-16 items-center gap-2 rounded-full bg-danger px-5 text-xl font-bold text-white shadow-[0_10px_30px_-6px_rgb(179_38_30/0.6)] hover:brightness-110 lg:bottom-6 lg:right-6">
        <Siren aria-hidden className="size-7" />SOS
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end bg-navy/50 sm:items-center sm:justify-center" onClick={() => setOpen(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="sos-t" onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-3xl">
            <h2 id="sos-t" className="text-2xl font-bold text-danger">ขอความช่วยเหลือฉุกเฉิน?</h2>
            <p className="mt-2 text-muted">ระบบจะแจ้งญาติ/ผู้ดูแลของคุณทันที</p>
            <form action="/api/sos" method="post" className="mt-5 grid gap-3">
              <button className="btn !bg-danger">ใช่ ส่งแจ้งเตือนเลย</button>
              <button type="button" autoFocus className="btn-soft min-h-14" onClick={() => setOpen(false)}>ยกเลิก</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
