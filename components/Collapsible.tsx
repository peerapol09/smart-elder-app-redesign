"use client";
import { useState } from "react";
import { ChevronDown } from "lucide-react";
/** มือถือ/แท็บเล็ต: ยุบ-ขยายได้ · จอ xl ขึ้นไป: แสดงเต็มตลอด */
export default function Collapsible({ title, defaultOpen = false, children }:
  { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="card !p-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex min-h-14 w-full items-center justify-between px-4 text-left text-lg font-bold sm:px-6 xl:pointer-events-none">
        {title}<ChevronDown aria-hidden className={`size-5 transition-transform xl:hidden ${open ? "rotate-180" : ""}`} />
      </button>
      <div className={`px-4 pb-4 sm:px-6 sm:pb-6 ${open ? "block" : "hidden"} xl:block`}>{children}</div>
    </section>
  );
}
