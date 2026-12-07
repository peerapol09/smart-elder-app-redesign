"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  HeartPulse,
  Pill,
  CalendarDays,
  ChartLine,
  TriangleAlert,
  Sparkles,
  UserPlus,
  Info,
  X,
} from "lucide-react";
import AuthButton from "@/components/AuthButton";

export type Role = "elder" | "caregiver";

type NavItem = {
  href: string;
  label: string;
  Icon: typeof House;
  /** เมนูที่ต้องมีการเพิ่มผู้ป่วย / ผู้สูงอายุที่เชื่อมต่อแล้วก่อนจึงจะดูข้อมูลส่วนนั้นได้ */
  requiresMember?: boolean;
};

/** รายการเมนูหลักแยกตามบทบาท ปรับคำให้เหมาะกับทุกเพศทุกวัยและใช้งานง่าย */
const ITEMS: Record<Role, NavItem[]> = {
  elder: [
    { href: "/elder/dashboard", label: "หน้าหลัก", Icon: House },
    { href: "/elder/record", label: "บันทึกสุขภาพ", Icon: HeartPulse },
    { href: "/elder/medications", label: "ตารางยา/วิตามิน", Icon: Pill },
    { href: "/elder/appointments", label: "นัดหมายแพทย์", Icon: CalendarDays },
  ],
  caregiver: [
    { href: "/caregiver/dashboard", label: "ภาพรวม", Icon: House },
    {
      href: "/caregiver/dashboard#trends",
      label: "แนวโน้ม",
      Icon: ChartLine,
      requiresMember: true,
    },
    {
      href: "/caregiver/dashboard#alerts",
      label: "ผิดปกติ",
      Icon: TriangleAlert,
      requiresMember: true,
    },
    {
      href: "/caregiver/dashboard#ai",
      label: "AI",
      Icon: Sparkles,
      requiresMember: true,
    },
    {
      href: "/caregiver/dashboard#link",
      label: "เพิ่มคน",
      Icon: UserPlus,
    },
  ],
};

const EMPTY_MEMBER_MESSAGE = "กรุณาเพิ่มผู้ป่วย / ผู้สูงอายุ";

const useActive = () => {
  const p = usePathname();
  return (href: string) => !href.includes("#") && p === href;
};

/**
 * แถบเมนูด้านข้างสำหรับหน้าจอขนาดใหญ่ (lg / xl)
 * - hasLinkedMember: ส่ง false เมื่อผู้ดูแลยังไม่ได้เพิ่มผู้ป่วย / ผู้สูงอายุ
 *   เพื่อให้แสดงข้อความ "กรุณาเพิ่มผู้ป่วย / ผู้สูงอายุ" เมื่อกดเมนูอื่น
 */
export function Sidebar({
  role,
  hasLinkedMember = true,
}: {
  role: Role;
  hasLinkedMember?: boolean;
}) {
  const active = useActive();
  const [notice, setNotice] = useState<string | null>(null);

  const handleItemClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    item: NavItem
  ) => {
    if (role === "caregiver" && item.requiresMember && !hasLinkedMember) {
      e.preventDefault();
      setNotice(EMPTY_MEMBER_MESSAGE);
      document
        .getElementById("link")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setNotice(null);
  };

  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-y-0 left-0 z-30 hidden w-24 flex-col gap-2 border-r border-line bg-white p-3 lg:flex xl:w-64 xl:p-5"
    >
      {/* โลโก้แอป: ใช้ไอคอน HeartPulse จาก lucide-react (ใบอนุญาต ISC ไม่ติดลิขสิทธิ์) */}
      <div className="mb-4 flex items-center gap-3 px-1 xl:px-2">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-navy text-white">
          <HeartPulse aria-hidden />
        </span>
        <span className="hidden text-lg font-bold leading-tight text-navy xl:block">
          Smart Health
          <br />
          Hub
        </span>
      </div>

      {/* ข้อความแจ้งเตือนเมื่อยังไม่ได้เพิ่มผู้ป่วย / ผู้สูงอายุแล้วกดเมนูอื่น */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="mb-2 flex items-start justify-between gap-2 rounded-2xl border border-warn/30 bg-warn-soft p-3 text-xs font-bold text-warn xl:text-sm"
        >
          <span className="flex items-start gap-2">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>{notice}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="ปิดข้อความแจ้งเตือน"
            className="rounded-lg p-0.5 text-warn/80 hover:bg-warn/10 hover:text-warn"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
      )}

      {/* รายการลิงก์เมนูหลัก */}
      <div className="flex flex-col gap-2">
        {ITEMS[role].map((item) => {
          const { href, label, Icon } = item;
          return (
            <Link
              key={href}
              href={href}
              title={label}
              onClick={(e) => handleItemClick(e, item)}
              aria-current={active(href) ? "page" : undefined}
              className={`flex min-h-14 items-center justify-center gap-3 rounded-2xl px-3 text-base font-bold transition-colors xl:justify-start xl:px-4 ${
                active(href)
                  ? "bg-navy text-white"
                  : "text-muted hover:bg-indigo-soft hover:text-navy"
              }`}
            >
              <Icon aria-hidden className="size-6 shrink-0" />
              <span className="sr-only xl:not-sr-only">{label}</span>
            </Link>
          );
        })}
      </div>

      {/* ปุ่มเข้าสู่ระบบ / ออกจากระบบ ด้านล่างสุดของ Sidebar */}
      <div className="mt-auto border-t border-line pt-3">
        <div className="block xl:hidden">
          <AuthButton iconOnly className="!w-full px-0" />
        </div>
        <div className="hidden xl:block">
          <AuthButton className="!w-full" />
        </div>
      </div>
    </nav>
  );
}

/**
 * แถบเมนูล่างสำหรับมือถือและแท็บเล็ต (< lg)
 */
export function BottomBar({
  role,
  hasLinkedMember = true,
}: {
  role: Role;
  hasLinkedMember?: boolean;
}) {
  const active = useActive();
  const items = ITEMS[role];
  const totalColumns = items.length + 1;
  const [notice, setNotice] = useState<string | null>(null);

  const handleItemClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    item: NavItem
  ) => {
    if (role === "caregiver" && item.requiresMember && !hasLinkedMember) {
      e.preventDefault();
      setNotice(EMPTY_MEMBER_MESSAGE);
      document
        .getElementById("link")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setNotice(null);
  };

  return (
    <>
      {/* แถบแจ้งเตือนลอยเหนือเมนูล่างบนมือถือเมื่อยังไม่ได้เพิ่มผู้ป่วย / ผู้สูงอายุ */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex items-center justify-between gap-2 rounded-2xl border border-warn/30 bg-warn-soft px-4 py-2.5 text-sm font-bold text-warn shadow-card lg:hidden"
        >
          <span className="flex items-center gap-2">
            <Info aria-hidden className="size-4 shrink-0" />
            <span>{notice}</span>
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs underline"
          >
            ปิด
          </button>
        </div>
      )}

      <nav
        aria-label="เมนูหลัก"
        style={{ gridTemplateColumns: `repeat(${totalColumns}, minmax(0, 1fr))` }}
        className="fixed inset-x-0 bottom-0 z-40 grid border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        {items.map((item) => {
          const { href, label, Icon } = item;
          return (
            <Link
              key={href}
              href={href}
              onClick={(e) => handleItemClick(e, item)}
              aria-current={active(href) ? "page" : undefined}
              className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold sm:text-sm ${
                active(href) ? "text-navy" : "text-muted"
              }`}
            >
              <span
                className={`grid h-8 w-14 place-items-center rounded-full ${
                  active(href) ? "bg-indigo-soft" : ""
                }`}
              >
                <Icon aria-hidden className="size-6" />
              </span>
              {label}
            </Link>
          );
        })}

        <div className="flex min-h-16 flex-col items-center justify-center">
          <AuthButton iconOnly className="!h-10 !w-12 !min-h-0 !p-0 !rounded-full" />
        </div>
      </nav>
    </>
  );
}