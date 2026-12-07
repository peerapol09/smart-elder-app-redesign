import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";

// โหลดฟอนต์ Noto Sans Thai รองรับทั้งภาษาไทยและละติน
// เพิ่ม weight 500 และ 600 เพื่อจัดลำดับชั้นหัวข้อ ตัวเลข และปุ่มกดให้ชัดเจนโดยไม่รก
const font = Noto_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

// ข้อมูลหลักของแอป (Metadata) ปรับให้เหมาะกับทุกเพศทุกวัยในรูปแบบ Smart Health Hub
export const metadata: Metadata = {
  title: {
    default: "Smart Health Hub",
    template: "%s | Smart Health Hub",
  },
  description:
    "แพลตฟอร์มบันทึกสุขภาพ ตารางยา/วิตามิน นัดหมายแพทย์ และดูแลสุขภาพร่วมกันได้ทุกเพศทุกวัย",
};

// การตั้งค่า Viewport สำหรับมือถือ/แท็บเล็ต รวมถึงพื้นที่ปลอดภัย (safe-area) รอบขอบจอ
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#1e293b",
};

// RootLayout หลักของแอปพลิเคชัน Next.js App Router
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th" className={font.className}>
      {/* antialiased ช่วยให้ตัวอักษรอ่านสบายตา และกำหนดพื้นหลัง/สีตัวอักษรเริ่มต้นทั้งแอป */}
      <body className="min-h-dvh bg-canvas text-ink antialiased selection:bg-indigo-soft selection:text-navy">
        {children}
      </body>
    </html>
  );
}