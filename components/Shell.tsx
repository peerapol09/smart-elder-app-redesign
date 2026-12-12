"use client";

import AppTour from "@/components/AppTour";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  ChevronDown,
  HeartPulse,
  LogOut,
  Menu,
  Pill,
  Sparkles,
  UserCog,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";

// โครงสร้างข้อมูลสมาชิกผู้สูงอายุที่ผู้ดูแลรับผิดชอบ
type ManagedMember = {
  id: string;
  full_name: string;
  relationship?: string | null;
};

// Props ที่รับเข้ามาครอบแต่ละหน้า
type ShellProps = {
  title: string;
  back?: string; // เผื่อใช้กำหนดเส้นทางย้อนกลับในอนาคต
  children: React.ReactNode;
  profile?: {
    full_name?: string | null;
    role?: string | null;
    avatar_url?: string | null;
  } | null;
  managedMembers?: ManagedMember[];
  activeMemberId?: string;
};

// เมนูย่อยที่อยู่ภายใต้หน้า "ภาพรวม" (/caregiver/dashboard)
const OVERVIEW_SUB_ITEMS = [
  { href: "/caregiver/dashboard#trends", label: "แนวโน้ม", icon: BarChart3 },
  { href: "/caregiver/dashboard#alerts", label: "ผิดปกติ", icon: AlertTriangle },
];

// รายการเมนูหลักอื่นๆ ของระบบ
const OTHER_NAV_ITEMS = [
  { href: "/caregiver/medications", label: "เตือนกินยา", icon: Pill },
  { href: "/caregiver/ai", label: "AI", icon: Sparkles },
  { href: "/caregiver/dashboard#add-member", label: "เพิ่มคน", icon: UserPlus },
];

export default function Shell({
  title,
  children,
  profile,
  managedMembers = [],
  activeMemberId,
}: ShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = supabaseBrowser();

  // สถานะเปิด-ปิดเมนู drawer บนมือถือ, สถานะกำลังออกจากระบบ, error ของรูป และสถานะกางเมนูย่อยของ "ภาพรวม"
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [overviewSubOpen, setOverviewSubOpen] = useState(
    pathname === "/caregiver/dashboard"
  );

  // เปิดเมนูย่อย "ภาพรวม" อัตโนมัติเมื่ออยู่ในหน้า /caregiver/dashboard
  useEffect(() => {
    if (pathname === "/caregiver/dashboard") {
      setOverviewSubOpen(true);
    }
  }, [pathname]);

  // กำหนดให้โลโก้ชี้กลับหน้าหลักของผู้สูงอายุ (/elder/dashboard) เสมอ
  const homeHref = "/elder/dashboard";
  const isOverviewPage = pathname === "/caregiver/dashboard";

  // ออกจากระบบฝั่ง Client เพื่อล้าง session แล้วพาไปหน้า /login
  async function handleLogout() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await supabase.auth.signOut();
      setMobileMenuOpen(false);
      router.replace("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const displayName = profile?.full_name || "ผู้ใช้งาน";
  const showAvatarImage = Boolean(profile?.avatar_url) && !avatarLoadError;

  return (
    <div className="min-h-screen bg-slate-50 text-ink">
      {/* ==================== ส่วน Header & เมนูบนมือถือ (< xl) ==================== */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur xl:hidden">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          {/* โลโก้ซ้ายบน: กดแล้วกลับไปหน้า /elder/dashboard */}
          <Link
            href={homeHref}
            className="flex items-center gap-2.5 transition hover:opacity-80"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-navy text-white shadow-sm">
              <HeartPulse aria-hidden className="size-5" />
            </span>
            <span className="font-bold text-navy">Smart Elder Care</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link href="/profile" className="btn-soft !px-3 !py-1.5 !text-xs">
              <UserCog aria-hidden className="size-4" />
              <span>Edit Profile</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label="เปิดหรือปิดเมนู"
              className="inline-flex size-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-navy hover:bg-slate-100"
            >
              {mobileMenuOpen ? (
                <X aria-hidden className="size-5" />
              ) : (
                <Menu aria-hidden className="size-5" />
              )}
            </button>
          </div>
        </div>

        {/* แถบเมนูแนวนอนบนมือถือ (กลุ่มภาพรวม + เมนูย่อย แนวโน้ม / ผิดปกติ อยู่ติดกัน) */}
        <nav
          aria-label="เมนูหลักบนมือถือ"
          className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 px-4 py-2"
        >
          <div className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-100/90 p-0.5">
            <Link
              href="/caregiver/dashboard"
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-bold transition ${
                isOverviewPage
                  ? "bg-navy text-white"
                  : "text-navy hover:bg-indigo-soft/70"
              }`}
            >
              <Activity aria-hidden className="size-3.5" />
              <span>ภาพรวม</span>
            </Link>

            {OVERVIEW_SUB_ITEMS.map((sub) => {
              const SubIcon = sub.icon;
              return (
                <Link
                  key={sub.href}
                  href={sub.href}
                  className="inline-flex shrink-0 items-center gap-1 rounded-[10px] px-2.5 py-1.5 text-[11px] font-bold text-navy transition hover:bg-white"
                >
                  <SubIcon aria-hidden className="size-3 text-indigo" />
                  <span>{sub.label}</span>
                </Link>
              );
            })}
          </div>

          {OTHER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              (item.href === "/caregiver/ai" && pathname === "/caregiver/ai") ||
              (item.href === "/caregiver/medications" &&
                pathname === "/caregiver/medications");

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  isActive
                    ? "bg-navy text-white"
                    : "bg-slate-100 text-navy hover:bg-indigo-soft/70"
                }`}
              >
                <Icon aria-hidden className="size-3.5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* เมนูย่อยที่พับเปิด-ปิดได้บนมือถือ: รายชื่อสมาชิก + ปุ่มออกจากระบบ */}
        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white p-4">
            <p className="mb-2 text-xs font-bold text-muted">
              สมาชิกที่อยู่ในการดูแล ({managedMembers.length})
            </p>
            {managedMembers.length > 0 ? (
              <ul className="space-y-1.5">
                {managedMembers.map((m) => {
                  const selected = m.id === activeMemberId;
                  return (
                    <li key={m.id}>
                      <Link
                        href={`/caregiver/dashboard?member=${m.id}`}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm ${
                          selected
                            ? "bg-navy font-bold text-white"
                            : "bg-slate-50 text-navy hover:bg-indigo-soft/60"
                        }`}
                      >
                        <span>{m.full_name}</span>
                        {m.relationship && (
                          <span className="text-xs opacity-80">
                            ({m.relationship})
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-xs text-muted">ยังไม่มีสมาชิกในความดูแล</p>
            )}

            <div className="mt-4 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-xs font-bold text-danger transition hover:bg-danger hover:text-white disabled:opacity-60"
              >
                <LogOut aria-hidden className="size-4" />
                <span>{signingOut ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ==================== โครงสร้างหลักแบบ 3 คอลัมน์บนหน้าจอใหญ่ (xl) ==================== */}
      <div className="flex min-h-screen w-full flex-col xl:flex-row">
        {/* คอลัมน์ซ้าย: Sidebar เมนูหลัก + โลโก้ + ปุ่มออกจากระบบ */}
        <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-5 xl:sticky xl:top-0 xl:flex xl:h-screen xl:flex-col xl:justify-between">
          <div>
            {/* โลโก้ซ้ายบน: กดแล้วกลับไปหน้า /elder/dashboard */}
            <Link
              href={homeHref}
              className="mb-6 flex items-center gap-3 px-2 transition hover:opacity-80"
            >
              <span className="flex size-10 items-center justify-center rounded-2xl bg-navy text-white shadow-sm">
                <HeartPulse aria-hidden className="size-5" />
              </span>
              <div>
                <p className="font-bold text-navy">Smart Elder Care</p>
                <p className="text-xs text-muted">ระบบดูแลสุขภาพ</p>
              </div>
            </Link>

            <nav aria-label="เมนูหลัก" className="space-y-1.5">
              {/* กลุ่มเมนู "ภาพรวม" พร้อม Sub-menu bar "แนวโน้ม" และ "ผิดปกติ" ด้านล่าง */}
              <div className="space-y-1">
                <div
                  className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                    isOverviewPage
                      ? "bg-navy text-white shadow-sm"
                      : "text-navy hover:bg-indigo-soft/60"
                  }`}
                >
                  <Link
                    href="/caregiver/dashboard"
                    onClick={() => setOverviewSubOpen(true)}
                    className="flex flex-1 items-center gap-3"
                  >
                    <Activity aria-hidden className="size-4" />
                    <span>ภาพรวม</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setOverviewSubOpen((prev) => !prev)}
                    aria-expanded={overviewSubOpen}
                    aria-label="เปิดหรือปิดเมนูย่อยของภาพรวม"
                    className={`rounded-lg p-1 transition ${
                      isOverviewPage ? "hover:bg-white/15" : "hover:bg-slate-200/70"
                    }`}
                  >
                    <ChevronDown
                      aria-hidden
                      className={`size-4 transition-transform ${
                        overviewSubOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>

                {overviewSubOpen && (
                  <div
                    role="group"
                    aria-label="เมนูย่อยภาพรวม"
                    className="ml-4 space-y-1 border-l-2 border-indigo-soft pl-2.5"
                  >
                    {OVERVIEW_SUB_ITEMS.map((sub) => {
                      const SubIcon = sub.icon;
                      return (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-bold text-navy transition hover:bg-indigo-soft/60"
                        >
                          <SubIcon aria-hidden className="size-3.5 text-indigo" />
                          <span>{sub.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>

              {OTHER_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  (item.href === "/caregiver/ai" && pathname === "/caregiver/ai") ||
                  (item.href === "/caregiver/medications" &&
                    pathname === "/caregiver/medications");

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold transition ${
                      isActive
                        ? "bg-navy text-white shadow-sm"
                        : "text-navy hover:bg-indigo-soft/60"
                    }`}
                  >
                    <Icon aria-hidden className="size-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="pt-6">
            <button
              type="button"
              onClick={handleLogout}
              disabled={signingOut}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-2.5 text-sm font-bold text-danger transition hover:bg-danger hover:text-white disabled:opacity-60"
            >
              <LogOut aria-hidden className="size-4.5" />
              <span>{signingOut ? "กำลังออกจากระบบ..." : "ออกจากระบบ"}</span>
            </button>
          </div>
        </aside>

        {/* คอลัมน์กลาง: พื้นที่เนื้อหาหลักของแต่ละหน้า + ปุ่มคู่มือ Tour */}
        <main className="min-w-0 flex-1 space-y-5 p-4 sm:p-6 xl:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-2xl font-extrabold text-navy sm:text-3xl">
              {title}
            </h1>
            <AppTour />
          </div>
          {children}
        </main>

        {/* คอลัมน์ขวา: โปรไฟล์ผู้ใช้งาน + รายชื่อสมาชิกในความดูแล */}
        <aside className="w-full shrink-0 space-y-5 border-t border-slate-200 bg-white p-4 sm:p-6 xl:sticky xl:top-0 xl:h-screen xl:w-80 xl:border-l xl:border-t-0">
          <div className="card !p-4">
            <div className="flex items-center gap-3">
              {showAvatarImage ? (
                <img
                  key={profile?.avatar_url}
                  src={profile?.avatar_url ?? ""}
                  alt={displayName}
                  onError={() => setAvatarLoadError(true)}
                  className="size-11 shrink-0 rounded-2xl border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-navy font-bold text-white">
                  {displayName[0] || "ผ"}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate font-bold text-navy">{displayName}</p>
                <p className="text-xs font-medium text-indigo">
                  สมาชิกครอบครัว / ผู้ดูแล
                </p>
              </div>
            </div>

            <Link
              href="/profile"
              className="btn-soft mt-3.5 w-full justify-center !py-2 !text-xs"
            >
              <UserCog aria-hidden className="size-4" />
              <span>Edit Profile</span>
            </Link>
          </div>

          <div className="card !p-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Users aria-hidden className="size-4 text-indigo" />
              <h2 className="font-bold text-navy">สมาชิกที่อยู่ในการดูแล</h2>
            </div>

            <div className="mt-3">
              {managedMembers.length > 0 ? (
                <ul className="space-y-2">
                  {managedMembers.map((m) => {
                    const isSelected = m.id === activeMemberId;
                    return (
                      <li key={m.id}>
                        <Link
                          href={`/caregiver/dashboard?member=${m.id}`}
                          className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm transition ${
                            isSelected
                              ? "bg-navy font-bold text-white"
                              : "bg-slate-50 text-navy hover:bg-indigo-soft/60"
                          }`}
                        >
                          <span className="truncate">{m.full_name}</span>
                          {m.relationship && (
                            <span
                              className={`ml-2 shrink-0 text-xs ${
                                isSelected ? "text-slate-200" : "text-muted"
                              }`}
                            >
                              ({m.relationship})
                            </span>
                          )}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-muted">ยังไม่มีสมาชิกในความดูแล</p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}