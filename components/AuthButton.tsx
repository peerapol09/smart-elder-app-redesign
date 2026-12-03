"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, LogOut } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";

type AuthButtonProps = {
  /** ปรับสไตล์เพิ่มเติมจากภายนอก เช่น ใช้ใน Sidebar หรือแถบเมนูมือถือ */
  className?: string;
  /** ซ่อนข้อความ เหลือเฉพาะไอคอน (เหมาะกับแถบเมนูแคบหรือมือถือ) */
  iconOnly?: boolean;
};

/**
 * ปุ่มจัดการสถานะการเข้าสู่ระบบ / ออกจากระบบ (Client Component)
 * - หากล็อกอินอยู่: แสดงปุ่ม "ออกจากระบบ" และเรียก sb.auth.signOut()
 * - หากยังไม่ได้ล็อกอิน: แสดงลิงก์ไปหน้า "/login"
 */
export default function AuthButton({
  className = "",
  iconOnly = false,
}: AuthButtonProps) {
  const router = useRouter();

  // สร้าง Supabase browser client เพียงครั้งเดียวต่อการ mount คอมโพเนนต์นี้
  const [sb] = useState(() => supabaseBrowser());

  // null = กำลังตรวจสอบสถานะ session, true = ล็อกอินแล้ว, false = ยังไม่ได้ล็อกอิน
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);
  // ป้องกันการกดปุ่มออกจากระบบซ้ำระหว่างกำลังส่งคำขอ
  const [isSigningOut, setIsSigningOut] = useState(false);
  // เก็บข้อความผิดพลาดกรณีออกจากระบบไม่สำเร็จ (ใช้สำหรับอนาคต/ดีบัก)
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    // 1. ตรวจสอบผู้ใช้งานปัจจุบันเมื่อเปิดหน้าหรือ mount คอมโพเนนต์
    async function loadSession() {
      const {
        data: { user },
      } = await sb.auth.getUser();

      if (isMounted) {
        setIsLoggedIn(Boolean(user));
      }
    }

    loadSession();

    // 2. ติดตามการเปลี่ยนแปลงสถานะ Auth แบบ Real-time (SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED)
    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((_event, session) => {
      if (isMounted) {
        setIsLoggedIn(Boolean(session?.user));
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [sb]);

  // 3. ออกจากระบบ ล้าง session และพาไปยังหน้า /login
  async function handleLogout() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setErrorMsg(null);

    try {
      const { error } = await sb.auth.signOut();
      if (error) {
        setErrorMsg("ออกจากระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
        return;
      }

      setIsLoggedIn(false);
      router.push("/login");
      // รีเฟรช Server Components / middleware ให้รับรู้ว่า session ถูกยกเลิกแล้ว
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  }

  // Skeleton คงขนาดไว้ขณะรอเช็ค session เพื่อลดอาการ Layout Shift
  if (isLoggedIn === null) {
    return (
      <div
        aria-hidden="true"
        className={`h-12 w-full animate-pulse rounded-2xl bg-slate-100 ${className}`}
      />
    );
  }

  // สถานะ: ล็อกอินแล้ว -> แสดงปุ่มออกจากระบบ
  if (isLoggedIn) {
    return (
      <div className="w-full">
        <button
          type="button"
          onClick={handleLogout}
          disabled={isSigningOut}
          aria-label="ออกจากระบบ"
          title="ออกจากระบบ"
          className={`flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 sm:text-base ${className}`}
        >
          <LogOut aria-hidden className="size-5 shrink-0" />
          {!iconOnly && (
            <span>{isSigningOut ? "กำลังออก..." : "ออกจากระบบ"}</span>
          )}
        </button>

        {/* แสดงข้อความแจ้งเตือนเฉพาะตอนมี error และไม่ได้ซ่อนข้อความ */}
        {!iconOnly && errorMsg && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
            {errorMsg}
          </p>
        )}
      </div>
    );
  }

  // สถานะ: ยังไม่ได้ล็อกอิน -> แสดงลิงก์ไปหน้า /login
  return (
    <Link
      href="/login"
      aria-label="เข้าสู่ระบบ"
      title="เข้าสู่ระบบ"
      className={`flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-2xl bg-navy px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 active:scale-[0.99] sm:text-base ${className}`}
    >
      <LogIn aria-hidden className="size-5 shrink-0" />
      {!iconOnly && <span>เข้าสู่ระบบ</span>}
    </Link>
  );
}