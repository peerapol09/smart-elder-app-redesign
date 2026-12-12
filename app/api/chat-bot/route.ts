import { NextResponse } from "next/server";

// โครงสร้างข้อความแชตที่รับเข้ามาใน Request Body (ฝั่ง Client ส่งมาเป็น sender: "bear" | "user")
type IncomingMessage = {
  id?: string;
  sender?: "bear" | "user";
  text?: string;
};

// โครงสร้าง contents ตามรูปแบบที่ Gemini API ต้องการ
type GeminiContent = {
  role: "user" | "model";
  parts: { text: string }[];
};

// ผลลัพธ์ของการเรียก Gemini 1 ครั้ง (สำเร็จ พร้อมข้อความ หรือ ล้มเหลว พร้อมสถานะ)
type GeminiResult =
  | { ok: true; text: string }
  | { ok: false; status: number; retryable: boolean };

// ===== ค่าคงที่ที่ปรับได้ง่ายจากด้านบนไฟล์ =====
const PRIMARY_MODEL =
  process.env.GEMINI_PRIMARY_MODEL?.trim() || "gemini-3.8-flash";
const BACKUP_MODEL =
  process.env.GEMINI_BACKUP_MODEL?.trim() || "gemini-3.5-flash-lite";
const PER_CALL_TIMEOUT_MS = 8_000; // เวลารอสูงสุดต่อการเรียก 1 ครั้ง (8 วินาที)
const TOTAL_BUDGET_MS = 18_000; // เวลารวมสูงสุดของทุกความพยายาม ลดเวลารอสะสมเมื่อเกิด error
const FATAL_STATUSES = [400, 401, 403]; // request/คีย์ผิด ลองโมเดลอื่นก็ไม่ช่วย จึงหยุดทันที

// ข้อความ Error ที่ปลอดภัยต่อการแสดงผล (ไม่มีรายละเอียดเชิงเทคนิค)
const PUBLIC_ERROR_MESSAGE = "ตอนนี้ระบบ AI หลักมีผู้ใช้งานหนาแน่นชั่วคราว";

// เรียก Gemini 1 ครั้ง พร้อม Timeout และสรุปผลเป็นรูปแบบเดียวกันเสมอ (ไม่ throw ออกไปข้างนอก)
async function callGeminiOnce(
  modelName: string,
  apiKey: string,
  payload: Record<string, unknown>,
  timeoutMs: number
): Promise<GeminiResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelName
  )}:generateContent`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error(
        `Gemini error (${modelName}):`,
        res.status,
        errText.slice(0, 300)
      );
      return {
        ok: false,
        status: res.status,
        retryable:
          res.status === 503 || res.status === 429 || res.status === 500,
      };
    }

    const json = await res.json();
    const parts: { text?: string }[] =
      json?.candidates?.[0]?.content?.parts ?? [];
    const text = parts
      .map((p) => p?.text ?? "")
      .join("")
      .trim();

    if (!text) {
      console.error(`Gemini empty reply (${modelName})`);
      return { ok: false, status: 200, retryable: false };
    }

    return { ok: true, text };
  } catch (err) {
    console.error(`Gemini fetch failed (${modelName}):`, err);
    return { ok: false, status: 0, retryable: true };
  }
}

// Handler สำหรับ HTTP POST ที่ Route /api/chat-bot
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const prompt = String(body?.prompt ?? "")
      .trim()
      .slice(0, 1000);
    const history: IncomingMessage[] = Array.isArray(body?.history)
      ? body.history
      : [];

    if (!prompt) {
      return NextResponse.json({ error: "กรุณาพิมพ์คำถาม" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      console.error("Missing GEMINI_API_KEY");
      return NextResponse.json(
        { error: PUBLIC_ERROR_MESSAGE },
        { status: 502 }
      );
    }

    const systemInstruction = `
คุณคือ "คุณหมีหมอ" ผู้ช่วยด้านสุขภาพ โภชนาการ การออกกำลังกาย ยาเบื้องต้น ค่าสุขภาพ และการดูแลผู้สูงอายุในแอป Smart Elder Care
- ตอบภาษาไทยสุภาพ อบอุ่น กระชับ อ่านง่าย ลงท้ายด้วย "ครับ" หรือ "นะ"
- หากถามนอกเรื่องสุขภาพ ให้ปฏิเสธอย่างสุภาพและชวนถามเรื่องสุขภาพแทน
- ย้ำว่าเป็นคำแนะนำเบื้องต้น ไม่ใช่การวินิจฉัยโรค และห้ามปรับยาเองโดยไม่ปรึกษาแพทย์หรือเภสัชกร
- หากมีอาการฉุกเฉิน ให้แนะนำโทร 1669
`.trim();

    const cleaned = history.filter(
      (m) =>
        m &&
        m.id !== "welcome-1" &&
        typeof m.text === "string" &&
        m.text.trim().length > 0
    );

    const last = cleaned[cleaned.length - 1];
    if (last && last.sender === "user" && last.text?.trim() === prompt) {
      cleaned.pop();
    }

    const recentHistory: GeminiContent[] = cleaned.slice(-4).map((m) => {
      const role: GeminiContent["role"] =
        m.sender === "user" ? "user" : "model";
      return {
        role,
        parts: [{ text: (m.text ?? "").trim().slice(0, 800) }],
      };
    });

    while (recentHistory.length > 0 && recentHistory[0].role !== "user") {
      recentHistory.shift();
    }

    const contents: GeminiContent[] = [
      ...recentHistory,
      { role: "user", parts: [{ text: prompt }] },
    ];

    const payload = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents,
      generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
    };

    const plan = [
      { name: PRIMARY_MODEL, retries: 1 },
      { name: BACKUP_MODEL, retries: 0 },
    ];
    const startedAt = Date.now();

    outer: for (const { name, retries } of plan) {
      for (let attempt = 0; attempt <= retries; attempt++) {
        const remaining = TOTAL_BUDGET_MS - (Date.now() - startedAt);
        if (remaining < 1200) break outer;

        const outcome: GeminiResult = await callGeminiOnce(
          name,
          apiKey,
          payload,
          Math.min(PER_CALL_TIMEOUT_MS, remaining)
        );

        switch (outcome.ok) {
          case true:
            return NextResponse.json({ success: true, reply: outcome.text });
          case false:
            if (FATAL_STATUSES.includes(outcome.status)) break outer;
            if (!outcome.retryable || attempt === retries) break;
            break;
        }
      }
    }

    return NextResponse.json(
      { error: PUBLIC_ERROR_MESSAGE },
      { status: 502 }
    );
  } catch (error) {
    console.error("Chat Route Error:", error);
    return NextResponse.json(
      { error: PUBLIC_ERROR_MESSAGE },
      { status: 502 }
    );
  }
}