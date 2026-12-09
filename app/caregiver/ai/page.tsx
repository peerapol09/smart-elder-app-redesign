"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Send, ShieldAlert, Sparkles } from "lucide-react";
import Shell from "@/components/Shell";

// โครงสร้างข้อความแชตระหว่างผู้ใช้งานกับคุณหมีหมอ
type ChatMessage = {
  id: string;
  sender: "bear" | "user";
  text: string;
};

// มาสคอตคุณหมีสวมเสื้อกาวน์แพทย์และหูฟัง
function DoctorBearMascot({ className = "size-16" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="มาสคอตคุณหมีใส่เสื้อหมอ"
    >
      {/* หูหมี */}
      <circle cx="30" cy="30" r="15" fill="#8D5B4C" />
      <circle cx="30" cy="30" r="8" fill="#D7A892" />
      <circle cx="90" cy="30" r="15" fill="#8D5B4C" />
      <circle cx="90" cy="30" r="8" fill="#D7A892" />

      {/* หัวหมี */}
      <circle cx="60" cy="52" r="32" fill="#A46E5C" />

      {/* จมูกและปาก */}
      <ellipse cx="60" cy="60" rx="13" ry="10" fill="#F3D5C5" />
      <ellipse cx="60" cy="57" rx="4.5" ry="3" fill="#4A2C23" />
      <path
        d="M54 63 Q60 68 66 63"
        fill="none"
        stroke="#4A2C23"
        strokeWidth="2.5"
        strokeLinecap="round"
      />

      {/* ตา */}
      <circle cx="47" cy="48" r="3.8" fill="#2B1A15" />
      <circle cx="48.2" cy="46.8" r="1.3" fill="#FFFFFF" />
      <circle cx="73" cy="48" r="3.8" fill="#2B1A15" />
      <circle cx="74.2" cy="46.8" r="1.3" fill="#FFFFFF" />

      {/* แก้มอมชมพู */}
      <circle cx="39" cy="57" r="4.5" fill="#F4978E" opacity="0.6" />
      <circle cx="81" cy="57" r="4.5" fill="#F4978E" opacity="0.6" />

      {/* เสื้อกาวน์คุณหมอ */}
      <path
        d="M28 112 C28 88, 40 80, 60 80 C80 80, 92 88, 92 112 Z"
        fill="#FFFFFF"
        stroke="#CBD5E1"
        strokeWidth="2.5"
      />
      <polygon points="50,82 60,96 46,102" fill="#E2E8F0" />
      <polygon points="70,82 60,96 74,102" fill="#E2E8F0" />

      {/* หูฟังแพทย์ */}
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

// คำถามแนะนำให้กดส่งได้ทันที
const QUICK_PROMPTS = [
  "ผู้สูงอายุความดันสูงควรเลี่ยงอาหารอะไรบ้าง?",
  "ระดับน้ำตาลในเลือดและค่าความดันทั่วไปดูยังไง?",
  "วิธีดูแลสุขภาพและชวนผู้สูงอายุขยับร่างกายเบาๆ",
  "คำนวณ BMI กับพลังงานพื้นฐาน (BMR) ต่างกันอย่างไร?",
];

// สร้างคำตอบสุขภาพเบื้องต้นตามคีย์เวิร์ดของคำถาม
function buildBearReply(prompt: string): string {
  const q = prompt.toLowerCase();

  if (q.includes("ความดัน") || q.includes("โซเดียม") || q.includes("เค็ม")) {
    return (
      "คุณหมีหมอแนะนำว่าสำหรับผู้ที่ต้องระวังเรื่องความดันโลหิต ควรลดอาหารรสเค็มจัด เครื่องปรุงรสเยอะ อาหารแปรรูป และของดอง " +
      "หันมาเพิ่มผักสด/ผักต้ม ผลไม้รสไม่หวานจัด และเลือกโปรตีนไขมันต่ำอย่างปลานึ่งหรืออกไก่ครับ หากวัดค่าความดันได้สูงผิดปกติหรือมีอาการเวียนศีรษะ เจ็บหน้าอก ควรรีบพบแพทย์นะครับ"
    );
  }

  if (q.includes("น้ำตาล") || q.includes("เบาหวาน") || q.includes("หวาน")) {
    return (
      "สำหรับการดูแลระดับน้ำตาลในเลือด คุณหมีหมอแนะนำให้ระวังเครื่องดื่มหวาน น้ำผลไม้รสหวาน ขนมหวาน และแป้งขัดขาวปริมาณมาก " +
      "ควรเลือกข้าวกล้องหรือธัญพืชไม่ขัดสีในปริมาณพอดี ทานคู่กับผักและโปรตีนเพื่อชะลอการดูดซึมน้ำตาล และจดบันทึกเวลาวัด (ก่อนอาหารหรือหลังอาหาร) ให้ชัดเจนเพื่อแจ้งแพทย์ครับ"
    );
  }

  if (q.includes("bmi") || q.includes("bmr") || q.includes("น้ำหนัก")) {
    return (
      "BMI คือดัชนีมวลกายที่ใช้ดูสัดส่วนน้ำหนักเทียบกับส่วนสูงเบื้องต้น ส่วน BMR คือพลังงานขั้นต่ำที่ร่างกายใช้ต่อวันขณะพักผ่อนครับ " +
      "การปรับน้ำหนักควรค่อยเป็นค่อยไป เน้นอาหารครบ 5 หมู่ และปรับให้เหมาะกับโรคประจำตัวของแต่ละคนครับ"
    );
  }

  return (
    "คุณหมีหมอรับฟังแล้วครับ! สำหรับการดูแลผู้สูงอายุหรือสมาชิกในครอบครัว แนะนำให้สังเกตอาการประจำวันร่วมกับค่าความดัน น้ำตาล และน้ำหนักอย่างสม่ำเสมอ " +
    "เน้นอาหารปรุงสุก สะอาด รสไม่จัด ดื่มน้ำเปล่าเพียงพอ และพักผ่อนให้เพียงพอครับ หากต้องการดูสรุปข้อมูลของสมาชิกแต่ละคน สามารถกลับไปดูที่หน้าภาพรวมได้เลยนะ"
  );
}

export default function AiChatPage() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome-1",
      sender: "bear",
      text: "สวัสดีครับ! คุณหมีหมอประจำ Smart Elder Care ยินดีให้บริการครับ สอบถามเรื่องการดูแลสุขภาพ อาหารการกิน หรือการอ่านค่าสุขภาพเบื้องต้นได้เลยนะ",
    },
  ]);

  // เพิ่มข้อความผู้ใช้และคำตอบของคุณหมีหมอลงในรายการแชต
  function sendPrompt(rawText: string) {
    const text = rawText.trim();
    if (!text) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text,
    };
    const bearMsg: ChatMessage = {
      id: `b-${Date.now() + 1}`,
      sender: "bear",
      text: buildBearReply(text),
    };

    setMessages((prev) => [...prev, userMsg, bearMsg]);
    setInput("");
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendPrompt(input);
  }

  return (
    <Shell title="แชตปรึกษาสุขภาพกับคุณหมีหมอ">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/caregiver/dashboard" className="btn-soft !py-2 !text-xs">
          <ArrowLeft aria-hidden className="size-4" />
          <span>กลับไปหน้าภาพรวม</span>
        </Link>
      </div>

      {/* ส่วนสรุปผู้ช่วยและคำเตือนความปลอดภัย (เป้าหมาย Tour #tour-ai-summary) */}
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

      {/* ปุ่มคำถามยอดฮิต */}
      <section className="card !p-4">
        <p className="mb-2.5 text-xs font-bold text-navy">
          คำถามยอดฮิตที่ลองกดถามได้เลย:
        </p>
        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => sendPrompt(item)}
              className="btn-soft text-left !py-1.5 !text-xs"
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {/* กล่องสนทนาและช่องพิมพ์ข้อความ (เป้าหมาย Tour #tour-ai-chat) */}
      <section
        id="tour-ai-chat"
        aria-label="ห้องสนทนากับคุณหมีหมอ"
        className="card flex flex-col gap-4"
      >
        <div className="max-h-[460px] space-y-4 overflow-y-auto pr-1">
          {messages.map((msg) =>
            msg.sender === "bear" ? (
              <div key={msg.id} className="flex items-start gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-soft/80">
                  <DoctorBearMascot className="size-10" />
                </div>
                <div className="max-w-2xl rounded-2xl rounded-tl-sm bg-slate-100 p-3.5 text-sm leading-relaxed text-ink">
                  <p className="mb-1 text-xs font-bold text-navy">คุณหมีหมอ</p>
                  <p>{msg.text}</p>
                </div>
              </div>
            ) : (
              <div key={msg.id} className="flex justify-end">
                <div className="max-w-xl rounded-2xl rounded-tr-sm bg-navy px-4 py-3 text-sm leading-relaxed text-white">
                  {msg.text}
                </div>
              </div>
            )
          )}
        </div>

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
          <button type="submit" className="btn shrink-0">
            <Send aria-hidden className="size-4" />
            <span>ส่งคำถาม</span>
          </button>
        </form>
      </section>
    </Shell>
  );
}