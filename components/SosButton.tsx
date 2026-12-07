"use client";

import { useEffect, useState } from "react";
import { Siren, X } from "lucide-react";

/**
 * ปุ่มขอความช่วยเหลือฉุกเฉิน (SOS) ติดมุมขวาล่าง
 * - เปิดกล่องยืนยันก่อนส่งคำขอไปยัง /api/sos เพื่อลดการกดพลาด
 * - รองรับการใช้งานทุกเพศทุกวัย และการกดปุ่ม Escape เพื่อปิดหน้าต่างยืนยัน
 */
export default function SosButton() {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ปิดหน้าต่างยืนยันเมื่อกดปุ่ม Escape (Accessibility)
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) {
        setOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, isSubmitting]);

  const handleClose = () => {
    if (isSubmitting) return;
    setOpen(false);
  };

  return (
    <>
      {/* ปุ่ม SOS ลอยมุมขวาล่าง: เผื่อระยะพ้น BottomBar บนมือถือ และชิดมุมขวาล่างบนจอใหญ่ */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="SOS ขอความช่วยเหลือฉุกเฉิน"
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-50 flex min-h-14 items-center gap-2 rounded-full bg-danger px-5 text-lg font-bold text-white shadow-[0_10px_30px_-6px_rgb(179_38_30/0.6)] transition hover:brightness-110 active:scale-[0.98] sm:min-h-16 sm:text-xl lg:bottom-6 lg:right-6"
      >
        <Siren aria-hidden className="size-6 sm:size-7" />
        <span>SOS</span>
      </button>

      {/* กล่องยืนยันการส่งสัญญาณฉุกเฉิน */}
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end bg-navy/50 backdrop-blur-[2px] sm:items-center sm:justify-center sm:p-4"
          onClick={handleClose}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="sos-title"
            aria-describedby="sos-desc"
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-3xl bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-card sm:max-w-md sm:rounded-3xl"
          >
            {/* หัวข้อและปุ่มปิด */}
            <div className="flex items-start justify-between gap-3">
              <h2 id="sos-title" className="text-2xl font-bold text-danger">
                ขอความช่วยเหลือฉุกเฉิน?
              </h2>
              <button
                type="button"
                onClick={handleClose}
                disabled={isSubmitting}
                aria-label="ปิดหน้าต่างยืนยันฉุกเฉิน"
                className="grid size-10 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-indigo-soft hover:text-navy disabled:opacity-50"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>

            {/* คำอธิบายที่เป็นกลางสำหรับทุกเพศทุกวัย */}
            <p id="sos-desc" className="mt-2 text-base text-muted">
              ระบบจะส่งสัญญาณแจ้งเตือนไปยังครอบครัวหรือผู้ดูแลที่คุณเชื่อมต่อไว้ทันที
            </p>

            {/* ฟอร์มส่งคำขอฉุกเฉินไปยัง Route Handler /api/sos */}
            <form
              action="/api/sos"
              method="post"
              onSubmit={() => setIsSubmitting(true)}
              className="mt-6 grid gap-3"
            >
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn !bg-danger hover:!bg-danger/90"
              >
                {isSubmitting ? "กำลังส่งแจ้งเตือน..." : "ใช่ ส่งแจ้งเตือนเลย"}
              </button>
              <button
                type="button"
                autoFocus
                disabled={isSubmitting}
                onClick={handleClose}
                className="btn-soft min-h-14"
              >
                ยกเลิก
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}