"use client";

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
} from "lucide-react";
import AuthButton from "@/components/AuthButton";

export type Role = "elder" | "caregiver";

const ITEMS = {
  elder: [
    { href: "/elder/dashboard", label: "หน้าหลัก", Icon: House },
    { href: "/elder/record", label: "สุขภาพ", Icon: HeartPulse },
    { href: "/elder/medications", label: "ตารางยา", Icon: Pill },
    { href: "/elder/appointments", label: "นัดหมอ", Icon: CalendarDays },
  ],
  caregiver: [
    { href: "/caregiver/dashboard", label: "ภาพรวม", Icon: House },
    { href: "/caregiver/dashboard#trends", label: "แนวโน้ม", Icon: ChartLine },
    { href: "/caregiver/dashboard#alerts", label: "ผิดปกติ", Icon: TriangleAlert },
    { href: "/caregiver/dashboard#ai", label: "AI", Icon: Sparkles },
    { href: "/caregiver/dashboard#link", label: "เพิ่มคน", Icon: UserPlus },
  ],
};

const useActive = () => {
  const p = usePathname();
  return (href: string) => !href.includes("#") && p === href;
};

export function Sidebar({ role }: { role: Role }) {
  const active = useActive();

  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-y-0 left-0 z-30 hidden w-24 flex-col gap-2 border-r border-line bg-white p-3 lg:flex xl:w-64 xl:p-5"
    >
      <div className="mb-4 flex items-center gap-3 px-1 xl:px-2">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-navy text-white">
          <HeartPulse aria-hidden />
        </span>
        <span className="hidden text-lg font-bold leading-tight xl:block">
          Smart<br />Elder Care
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {ITEMS[role].map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            title={label}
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
        ))}
      </div>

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

export function BottomBar({ role }: { role: Role }) {
  const active = useActive();
  const items = ITEMS[role];
  const totalColumns = items.length + 1;

  return (
    <nav
      aria-label="เมนูหลัก"
      style={{ gridTemplateColumns: `repeat(${totalColumns}, minmax(0, 1fr))` }}
      className="fixed inset-x-0 bottom-0 z-40 grid border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      {items.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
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
      ))}

      <div className="flex min-h-16 flex-col items-center justify-center">
        <AuthButton iconOnly className="!h-10 !w-12 !min-h-0 !p-0 !rounded-full" />
      </div>
    </nav>
  );
}