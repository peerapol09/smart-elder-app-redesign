import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  // ปิด cacheComponents/partialPrefetching: แอปนี้ทุกหน้าขึ้นกับ cookies ของผู้ใช้ (Supabase)
  // จึงไม่ได้ประโยชน์ และทำให้เกิด error "cookies()/Date.now() while prerendering" หลังล็อกอิน
  allowedDevOrigins: ["26.252.47.143"],
};

export default nextConfig;
