"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, Send, ShieldAlert, Sparkles } from "lucide-react";
import Shell from "@/components/Shell";

// โครงสร้างข้อมูลของแต่ละข้อความในห้องแชต
type ChatMessage = {
  id: string; // รหัสอ้างอิงเฉพาะของข้อความ (ใช้เป็น key ใน React)
  sender: "bear" | "user"; // ผู้ส่ง: "bear" (คุณหมีหมอ) หรือ "user" (ผู้ใช้งาน)
  text: string; // เนื้อหาข้อความ
};

// เวลารอสูงสุดฝั่ง Client ก่อนสลับไปใช้คำตอบสำรอง (Server มีงบเวลารวม 25 วินาที)
const CLIENT_TIMEOUT_MS = 28_000;

// คอมโพเนนต์วาดภาพเวกเตอร์ (SVG) มาสคอตคุณหมีสวมเสื้อกาวน์แพทย์และหูฟัง
function DoctorBearMascot({ className = "size-16" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="มาสคอตคุณหมีใส่เสื้อหมอ"
    >
      {/* หูซ้ายและหูขวาของหมี */}
      <circle cx="30" cy="30" r="15" fill="#8D5B4C" />
      <circle cx="30" cy="30" r="8" fill="#D7A892" />
      <circle cx="90" cy="30" r="15" fill="#8D5B4C" />
      <circle cx="90" cy="30" r="8" fill="#D7A892" />

      {/* ใบหน้าและศีรษะ */}
      <circle cx="60" cy="52" r="32" fill="#A46E5C" />

      {/* บริเวณปาก จมูก และรอยยิ้ม */}
      <ellipse cx="60" cy="60" rx="13" ry="10" fill="#F3D5C5" />
      <ellipse cx="60" cy="57" rx="4.5" ry="3" fill="#4A2C23" />
      <path
        d="M54 63 Q60 68 66 63"
        fill="none"
        stroke="#4A2C23"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* ดวงตาทั้งสองข้างพร้อมประกายตา */}
      <circle cx="47" cy="48" r="3.8" fill="#2B1A15" />
      <circle cx="48.2" cy="46.8" r="1.3" fill="#FFFFFF" />
      <circle cx="73" cy="48" r="3.8" fill="#2B1A15" />
      <circle cx="74.2" cy="46.8" r="1.3" fill="#FFFFFF" />

      {/* แก้มอมชมพู */}
      <circle cx="39" cy="57" r="4.5" fill="#F4978E" opacity="0.6" />
      <circle cx="81" cy="57" r="4.5" fill="#F4978E" opacity="0.6" />

      {/* ชุดเสื้อกาวน์คุณหมอและปกเสื้อ */}
      <path
        d="M28 112 C28 88, 40 80, 60 80 C80 80, 92 88, 92 112 Z"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="2.5"
      />
      <polygon points="50,82 60,96 46,102" fill="#E2E8F0" />
      <polygon points="70,82 60,96 74,102" fill="#E2E8F0" />

      {/* สายหูฟังแพทย์ (Stethoscope) */}
      <path
        d="M44 84 C44 98, 76 98, 76 84"
        fill="none"
        stroke="#1E3A8A"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle cx="60" cy="101" r="4.5" fill="#3B82F6" />
    </svg>
  );
}

// รายการคำถามตัวอย่างสำหรับให้ผู้ใช้กดเลือกถามได้ทันทีโดยไม่ต้องพิมพ์เอง
const QUICK_PROMPTS = [
  "ผู้สูงอายุความดันสูงควรเลี่ยงอาหารอะไรบ้าง?",
  "ระดับน้ำตาลในเลือดและค่าความดันทั่วไปดูยังไง?",
  "วิธีดูแลสุขภาพและชวนผู้สูงอายุขยับร่างกายเบาๆ",
  "คำนวณ BMI กับพลังงานพื้นฐาน (BMR) ต่างกันอย่างไร?",
];

// รายการคีย์เวิร์ดสำหรับคัดกรองว่าคำถามเกี่ยวข้องกับสุขภาพหรือไม่
// (ขยายให้ครอบคลุมคำถามสุขภาพทั่วไปมากขึ้น เพื่อให้ถูกส่งไปให้ Gemini ตอบ แทนที่จะถูกปฏิเสธฝั่ง Client)
const HEALTH_KEYWORDS = [
  // ภาพรวมสุขภาพและสถานพยาบาล
  "สุขภาพ",
  "โรค",
  "ยา",
  "หมอ",
  "แพทย์",
  "พยาบาล",
  "เภสัช",
  "โรงพยาบาล",
  "คลินิก",
  "อาการ",
  "ตรวจ",
  "วัคซีน",
  "ผู้ป่วย",
  "ผู้สูงอายุ",
  "คนแก่",
  "ดูแล",
  "ภูมิคุ้มกัน",
  // อาหารและโภชนาการ
  "อาหาร",
  "กิน",
  "ดื่ม",
  "น้ำ",
  "วิตามิน",
  "แคลเซียม",
  "โปรตีน",
  "ผัก",
  "ผลไม้",
  "แคลอรี",
  "พลังงาน",
  "อาหารเสริม",
  "สมุนไพร",
  "โซเดียม",
  "เค็ม",
  "น้ำตาล",
  "เบาหวาน",
  "หวาน",
  "ไขมัน",
  "คอเลสเตอรอล",
  "อ้วน",
  "ผอม",
  "ลดน้ำหนัก",
  "น้ำหนัก",
  "bmi",
  "bmr",
  // การออกกำลังกายและการพักผ่อน
  "ออกกำลัง",
  "ขยับ",
  "เดิน",
  "ยืดเหยียด",
  "กล้ามเนื้อ",
  "นอน",
  "หลับ",
  "พักผ่อน",
  "เหนื่อย",
  "อ่อนเพลีย",
  // อาการและค่าสุขภาพ
  "ปวด",
  "ไข้",
  "ไอ",
  "เวียนหัว",
  "มึนหัว",
  "เป็นลม",
  "หน้ามืด",
  "คลื่นไส้",
  "อาเจียน",
  "ท้อง",
  "ถ่าย",
  "ปัสสาวะ",
  "หายใจ",
  "หอบ",
  "ชา",
  "บวม",
  "ผื่น",
  "คัน",
  "แพ้",
  "ล้ม",
  "ความดัน",
  "ชีพจร",
  "ออกซิเจน",
  "เลือด",
  "แผล",
  // อวัยวะและระบบร่างกาย
  "หัวใจ",
  "หลอดเลือด",
  "ปอด",
  "ไต",
  "ตับ",
  "กระดูก",
  "ข้อ",
  "เข่า",
  "ตา",
  "หู",
  "ฟัน",
  "ผิว",
  "สิว",
  "ผม",
  "สมอง",
  "ความจำ",
  "ลืม",
  // สุขภาพจิต
  "เครียด",
  "กังวล",
  "ซึมเศร้า",
  "เหงา",
];

// ตรวจสอบว่าข้อความเป็นคำทักทายหรือขอบคุณสั้นๆ หรือไม่
function isGreetingOrThanks(q: string): boolean {
  return /^(สวัสดี|หวัดดี|ดีครับ|ดีค่ะ|ขอบคุณ|ขอบใจ|hello|hi|thanks|thank you)[!.\sค่ะครับนะ]*$/i.test(
    q
  );
}

// ตรวจสอบว่าคำถามมีคีย์เวิร์ดด้านสุขภาพหรือไม่
function isHealthQuestion(q: string): boolean {
  return HEALTH_KEYWORDS.some((keyword) => q.includes(keyword));
}

// ฟังก์ชันตรวจสอบและสร้างคำตอบสำรอง (Fallback) โดยรับเฉพาะเรื่องสุขภาพและปฏิเสธเรื่องอื่นอย่างสุภาพ
// ใช้ทั้งกรณีตอบทันทีแบบ 0 Token และกรณีเรียก AI ไม่สำเร็จ (ผู้ใช้จะไม่เห็นข้อความ Error ใดๆ)
function buildFallbackReply(prompt: string): string {
  const q = prompt.toLowerCase().trim();

  // กรณีทักทายหรือขอบคุณทั่วไป
  if (isGreetingOrThanks(q)) {
    return "สวัสดีครับ! คุณหมีหมอยินดีให้บริการครับ วันนี้มีคำถามเรื่องสุขภาพ โภชนาการ หรือการดูแลผู้สูงอายุส่วนไหน สอบถามได้เลยนะครับ";
  }

  // กรณีไม่เกี่ยวกับเรื่องสุขภาพ ให้ปฏิเสธอย่างสุภาพและชวนถามเรื่องสุขภาพแทน
  if (!isHealthQuestion(q)) {
    return (
      "ขออภัยด้วยนะครับ คุณหมีหมอเป็นผู้ช่วยด้านสุขภาพโดยเฉพาะ จึงไม่สามารถตอบคำถามนอกเหนือจากเรื่องสุขภาพได้ครับ " +
      "หากมีข้อสงสัยเกี่ยวกับการดูแลสุขภาพ โภชนาการ การออกกำลังกาย หรือค่าสุขภาพของผู้สูงอายุ สามารถพิมพ์ถามคุณหมีหมอได้เลยนะครับ"
    );
  }

  // กรณีถามเกี่ยวกับความดันโลหิตหรือความเค็ม
  if (q.includes("ความดัน") || q.includes("โซเดียม") || q.includes("เค็ม")) {
    return (
      "สำหรับผู้ที่ต้องระวังเรื่องความดันโลหิต ควรลดอาหารรสเค็มจัด เครื่องปรุงรสเยอะ อาหารแปรรูป และของดอง " +
      "หันมาเพิ่มผักสด/ผักต้ม ผลไม้รสไม่หวานจัด และเลือกโปรตีนไขมันต่ำอย่างปลานึ่งหรืออกไก่ครับ หากวัดค่าความดันได้สูงผิดปกติหรือมีอาการเวียนศีรษะ เจ็บหน้าอก ควรรีบพบแพทย์นะครับ"
    );
  }

  // กรณีถามเกี่ยวกับน้ำตาลในเลือดหรือโรคเบาหวาน
  if (q.includes("น้ำตาล") || q.includes("เบาหวาน") || q.includes("หวาน")) {
    return (
      "สำหรับการดูแลระดับน้ำตาลในเลือด ควรระวังเครื่องดื่มหวาน น้ำผลไม้รสหวาน ขนมหวาน และแป้งขัดขาวปริมาณมาก " +
      "ควรเลือกข้าวกล้องหรือธัญพืชไม่ขัดสีในปริมาณพอดี ทานคู่กับผักและโปรตีนเพื่อชะลอการดูดซึมน้ำตาล และจดบันทึกเวลาวัด (ก่อนอาหารหรือหลังอาหาร) ให้ชัดเจนเพื่อแจ้งแพทย์ครับ"
    );
  }

  // กรณีถามเกี่ยวกับ BMI, BMR หรือน้ำหนักตัว
  if (q.includes("bmi") || q.includes("bmr") || q.includes("น้ำหนัก")) {
    return (
      "BMI คือดัชนีมวลกายที่ใช้ดูสัดส่วนน้ำหนักเทียบกับส่วนสูงเบื้องต้น ส่วน BMR คือพลังงานขั้นต่ำที่ร่างกายใช้ต่อวันขณะพักผ่อนครับ " +
      "การปรับน้ำหนักควรค่อยเป็นค่อยไป เน้นอาหารครบ 5 หมู่ และปรับให้เหมาะกับโรคประจำตัวของแต่ละคนครับ"
    );
  }

  // กรณีถามเรื่องการนอนหลับและการพักผ่อน
  if (q.includes("นอน") || q.includes("หลับ") || q.includes("พักผ่อน")) {
    return (
      "เรื่องการนอนหลับ ลองเข้านอนและตื่นให้เป็นเวลาเดิมทุกวัน หลีกเลี่ยงชา กาแฟ และอาหารมื้อหนักช่วงเย็น " +
      "จัดห้องให้เงียบ มืด อากาศถ่ายเทสบาย และลดการใช้โทรศัพท์ก่อนนอนครับ หากนอนไม่หลับต่อเนื่องหลายสัปดาห์ ควรปรึกษาแพทย์นะครับ"
    );
  }

  // กรณีถามเรื่องผิวหนังและสิว
  if (q.includes("สิว") || q.includes("ผิว") || q.includes("ผื่น") || q.includes("คัน")) {
    return (
      "เรื่องผิวหนัง ควรล้างหน้าหรือทำความสะอาดผิวเบาๆ วันละ 2 ครั้ง หลีกเลี่ยงการบีบหรือแกะสิว ดื่มน้ำให้เพียงพอ และใช้ครีมกันแดดเมื่อออกแดดครับ " +
      "หากมีผื่นลามมาก บวมแดง เจ็บมาก หรือไม่ดีขึ้นใน 1-2 สัปดาห์ ควรพบแพทย์ผิวหนังนะครับ"
    );
  }

  // กรณีถามเรื่องอาการปวด กระดูก ข้อ เข่า
  if (
    q.includes("ปวด") ||
    q.includes("กระดูก") ||
    q.includes("เข่า") ||
    q.includes("ข้อ")
  ) {
    return (
      "เบื้องต้นให้พักการใช้งานส่วนที่ปวด หลีกเลี่ยงการยกของหนัก และขยับเบาๆ เท่าที่สบาย อาจใช้การประคบอุ่นหรือเย็นตามความเหมาะสมครับ " +
      "หากปวดรุนแรง บวมแดง ชาร่วมกับอ่อนแรง หรือมีอาการเจ็บหน้าอก หายใจลำบาก ควรรีบพบแพทย์หรือโทร 1669 ทันทีนะครับ"
    );
  }

  // กรณีถามเรื่องการออกกำลังกายและการขยับร่างกาย
  if (q.includes("ออกกำลัง") || q.includes("ขยับ") || q.includes("เดิน") || q.includes("ยืดเหยียด")) {
    return (
      "สำหรับผู้สูงอายุ แนะนำเริ่มจากการเดินเบาๆ ยืดเหยียดกล้ามเนื้อ หรือบริหารท่านั่ง ครั้งละ 15-30 นาที สัปดาห์ละหลายวัน ตามความสบายของร่างกายครับ " +
      "อบอุ่นร่างกายก่อนและหลังทุกครั้ง ดื่มน้ำให้เพียงพอ และหยุดพักทันทีหากเวียนศีรษะ เหนื่อยผิดปกติ หรือเจ็บหน้าอกนะครับ"
    );
  }

  // กรณีถามเรื่องยา
  if (q.includes("ยา") || q.includes("เภสัช")) {
    return (
      "เรื่องยา ควรรับประทานตามที่แพทย์หรือเภสัชกรสั่งอย่างสม่ำเสมอ ห้ามหยุด งด หรือปรับขนาดยาเองครับ " +
      "ควรแจ้งแพทย์หรือเภสัชกรทุกครั้งเกี่ยวกับยาและอาหารเสริมที่ใช้อยู่ เพื่อป้องกันยาตีกัน หากมีอาการแพ้ เช่น ผื่น บวม หายใจลำบาก ให้รีบพบแพทย์ทันทีนะครับ"
    );
  }

  // คำตอบสำรองทั่วไปสำหรับคำถามสุขภาพอื่นๆ (เขียนให้เป็นธรรมชาติ ไม่แจ้งว่าระบบขัดข้อง)
  return (
    "เบื้องต้นแนะนำให้สังเกตอาการและค่าสุขภาพประจำวัน เช่น ความดัน น้ำตาล และน้ำหนัก อย่างสม่ำเสมอครับ " +
    "เน้นอาหารปรุงสุก สะอาด รสไม่จัด ดื่มน้ำเปล่าให้เพียงพอ และพักผ่อนให้พอ หากมีอาการผิดปกติหรือไม่แน่ใจ ควรปรึกษาแพทย์หรือเภสัชกรนะครับ " +
    "และหากมีอาการฉุกเฉิน เช่น เจ็บหน้าอก หายใจลำบาก หมดสติ โทร 1669 ได้ทันทีครับ"
  );
}

export default function AiChatPage() {
  // State เก็บข้อความที่ผู้ใช้กำลังพิมพ์ในช่อง Input
  const [input, setInput] = useState("");
  // State บอกสถานะว่ากำลังรอคำตอบจาก AI อยู่หรือไม่ (ใช้ล็อกปุ่มส่งและแสดงข้อความกำลังพิมพ์)
  const [sending, setSending] = useState(false);
  // State เก็บรายการข้อความแชตทั้งหมด เริ่มต้นด้วยข้อความทักทายจากคุณหมีหมอ
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome-1",
      sender: "bear",
      text: "สวัสดีครับ! คุณหมีหมอประจำ Smart Elder Care ยินดีให้บริการครับ สอบถามเรื่องการดูแลสุขภาพ อาหารการกิน หรือการอ่านค่าสุขภาพเบื้องต้นได้เลยนะ",
    },
  ]);

  // ฟังก์ชันช่วยเพิ่มข้อความของคุณหมีหมอลงในรายการแชต
  function appendBearMessage(text: string) {
    setMessages((prev) => [
      ...prev,
      {
        id: `b-${Date.now() + 1}`,
        sender: "bear",
        text,
      },
    ]);
  }

  // ฟังก์ชันหลักสำหรับส่งคำถามไปยัง API (/api/chat-bot) และอัปเดตหน้าจอแชต
  async function sendPrompt(rawText: string) {
    const text = rawText.trim();
    // ป้องกันการส่งข้อความว่าง หรือส่งซ้ำขณะที่กำลังรอคำตอบเดิมอยู่
    if (!text || sending) return;

    // สร้างก้อนข้อมูลข้อความฝั่งผู้ใช้งาน
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text,
    };

    // นำข้อความใหม่ไปต่อท้ายรายการแชตเดิม เพื่อแสดงบนหน้าจอทันทีและส่งเป็นประวัติให้ AI
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput(""); // ล้างช่องพิมพ์ข้อความ

    const normalized = text.toLowerCase();
    // ประหยัดโทเคนและโควตา API (0 Token): หากเป็นคำทักทายสั้นๆ หรือคำถามนอกเรื่องที่ชัดเจน ให้ตอบทันทีโดยไม่ยิง API
    if (isGreetingOrThanks(normalized) || !isHealthQuestion(normalized)) {
      appendBearMessage(buildFallbackReply(text));
      return;
    }

    setSending(true); // เปิดสถานะกำลังโหลดคำตอบ

    // ตั้งเวลาตัดการรอฝั่ง Client (ใช้ AbortController เพื่อรองรับเบราว์เซอร์รุ่นเก่า)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

    try {
      // เรียก API Route ฝั่ง Server ที่ app/api/chat-bot/route.ts เพื่อคุยกับ Gemini
      const res = await fetch("/api/chat-bot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: text,
          // ส่งเฉพาะประวัติล่าสุดเพื่อลดขนาด Request (Server จะกรองและเก็บ 4 ข้อความล่าสุดอีกชั้น)
          history: nextHistory.slice(-6),
        }),
        signal: controller.signal,
      });

      // อ่านเป็นข้อความดิบก่อน แล้วค่อยแปลงเป็น JSON เพื่อป้องกัน Error "Unexpected token '<'" กรณี Server คืนหน้า HTML
      const rawBody = await res.text();
      let data: { reply?: string } | null = null;
      try {
        data = JSON.parse(rawBody);
      } catch {
        data = null; // ไม่ใช่ JSON: ถือว่าไม่มีคำตอบจาก AI แล้วใช้คำตอบสำรองแทน
      }

      // ใช้คำตอบจาก Gemini เมื่อสำเร็จ; หาก !res.ok (502/503/อื่นๆ) หรือคำตอบว่าง ให้สลับไปคำตอบสำรองอย่างเนียนตา
      // โดยไม่แสดงข้อความ Error ใดๆ ให้ผู้ใช้เห็น
      const aiReply =
        res.ok && typeof data?.reply === "string" ? data.reply.trim() : "";
      appendBearMessage(aiReply || buildFallbackReply(text));
    } catch (err) {
      // Timeout หรือเครือข่ายขัดข้อง: บันทึกไว้ในคอนโซลสำหรับนักพัฒนา แล้วตอบด้วยคำตอบสำรอง
      console.error("Send chat error:", err);
      appendBearMessage(buildFallbackReply(text));
    } finally {
      // ล้างตัวจับเวลา และปลดล็อกปุ่มส่งคำถามเสมอ ไม่ว่าจะสำเร็จหรือล้มเหลว
      clearTimeout(timer);
      setSending(false);
    }
  }

  // จัดการเมื่อผู้ใช้กดปุ่ม Submit ฟอร์ม (หรือกด Enter ในช่องพิมพ์)
  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendPrompt(input);
  }

  return (
    <Shell title="แชตปรึกษาสุขภาพกับคุณหมีหมอ">
      {/* แถบปุ่มนำทางกลับไปยังหน้า Dashboard */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/caregiver/dashboard" className="btn-soft !py-2 !text-xs">
          <ArrowLeft aria-hidden className="size-4" />
          <span>กลับไปหน้าภาพรวม</span>
        </Link>
      </div>

      {/* ส่วนแนะนำตัวผู้ช่วย AI และป้ายเตือนความปลอดภัย (เป้าหมายระบบแนะนำการใช้งาน Tour) */}
      <div id="tour-ai-summary" className="space-y-4">
        <section className="card flex flex-col items-center gap-4 sm:flex-row sm:items-center">
          <div className="flex size-24 shrink-0 items-center justify-center rounded-3xl bg-indigo-soft/70">
            <DoctorBearMascot className="size-20" />
          </div>
          <div className="text-center sm:text-left">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-soft px-3 py-1 text-xs font-bold text-indigo">
              <Sparkles aria-hidden className="size-3.5" />
              <span>ผู้ช่วยพูดคุยเรื่องสุขภาพทั่วไป</span>
            </div>
            <h2 className="mt-1.5 text-xl font-bold text-navy">
              คุณหมีหมอ (Dr. Bear Assistant)
            </h2>
            <p className="mt-1 text-sm text-muted">
              ถามคำถามทั่วไปเรื่องโภชนาการ การดูแลผู้สูงอายุ และความเข้าใจเบื้องต้นเกี่ยวกับค่าสุขภาพได้ตลอดเวลา
            </p>
          </div>
        </section>

        {/* กล่องข้อความแจ้งเตือนข้อจำกัดทางการแพทย์ */}
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-danger/30 bg-danger-soft p-3.5 text-sm font-bold text-danger"
        >
          <ShieldAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
          <span>
            ข้อควรระวัง: ข้อมูลจากการแชตเป็นคำแนะนำสุขภาพเบื้องต้นเท่านั้น ไม่ใช่การวินิจฉัยโรค และห้ามหยุด งด หรือปรับขนาดยาเองโดยไม่ปรึกษาแพทย์หรือเภสัชกร
          </span>
        </div>
      </div>

      {/* ส่วนปุ่มคำถามยอดฮิตสำหรับกดถามด่วน */}
      <section className="card !p-4">
        <p className="mb-2.5 text-xs font-bold text-navy">
          คำถามยอดฮิตที่ลองกดถามได้เลย:
        </p>
        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((item) => (
            <button
              key={item}
              type="button"
              disabled={sending}
              onClick={() => sendPrompt(item)}
              className="btn-soft text-left !py-1.5 !text-xs disabled:opacity-60"
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {/* กล่องพื้นที่แสดงบทสนทนาและฟอร์มพิมพ์ข้อความ */}
      <section
        id="tour-ai-chat"
        aria-label="ห้องสนทนากับคุณหมีหมอ"
        className="card flex flex-col gap-4"
      >
        {/* รายการข้อความแชตทั้งหมด (เลื่อนขึ้นลงได้เมื่อข้อความยาว) */}
        <div className="max-h-[460px] space-y-4 overflow-y-auto pr-1">
          {messages.map((msg) =>
            msg.sender === "bear" ? (
              // กล่องข้อความฝั่งคุณหมีหมอ (ชิดซ้าย)
              <div key={msg.id} className="flex items-start gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-soft/80">
                  <DoctorBearMascot className="size-10" />
                </div>
                <div className="max-w-2xl whitespace-pre-line rounded-2xl rounded-tl-sm bg-slate-100 p-3.5 text-sm leading-relaxed text-ink">
                  <p className="mb-1 text-xs font-bold text-navy">คุณหมีหมอ</p>
                  <p>{msg.text}</p>
                </div>
              </div>
            ) : (
              // กล่องข้อความฝั่งผู้ใช้งาน (ชิดขวา)
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-xl whitespace-pre-line rounded-2xl rounded-tr-sm bg-navy px-4 py-3 text-sm leading-relaxed text-white">
                  {msg.text}
                </div>
              </div>
            )
          )}

          {/* แสดงแถบสถานะขณะรอคุณหมีหมอประมวลผลคำตอบ */}
          {sending && (
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-soft/80">
                <DoctorBearMascot className="size-10" />
              </div>
              <div className="rounded-2xl rounded-tl-sm bg-slate-100 px-4 py-3 text-xs font-bold text-muted">
                คุณหมีหมอกำลังคิดคำตอบ...
              </div>
            </div>
          )}
        </div>

        {/* ฟอร์มช่องพิมพ์ข้อความและปุ่มส่งคำถาม */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="พิมพ์คำถามเรื่องสุขภาพให้คุณหมีหมอช่วยตอบ..."
            className="field flex-1"
          />
          <button
            type="submit"
            disabled={sending}
            className="btn shrink-0 disabled:opacity-60"
          >
            <Send aria-hidden className="size-4" />
            <span>{sending ? "กำลังส่ง..." : "ส่งคำถาม"}</span>
          </button>
        </form>
      </section>
    </Shell>
  );
}