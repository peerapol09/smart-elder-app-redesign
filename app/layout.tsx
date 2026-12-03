import "./globals.css";
import type { Viewport } from "next";
import { Noto_Sans_Thai } from "next/font/google";
const font = Noto_Sans_Thai({ subsets: ["thai", "latin"], weight: ["400", "700"] });
export const metadata = { title: "Smart Elder Care", description: "ระบบดูแลสุขภาพผู้สูงอายุแบบครบวงจร" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="th"><body className={font.className}>{children}</body></html>;
}
