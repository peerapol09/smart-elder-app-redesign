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
// ชื่อโมเดลอ่านจาก env ก่อน (GEMINI_PRIMARY_MODEL / GEMINI_BACKUP_MODEL) หากไม่ตั้งไว้จะใช้ค่าเริ่มต้นตามที่กำหนด
// หมายเหตุ: โปรดตรวจชื่อโมเดลใน Google AI Studio ว่ามีอยู่จริง ถ้าไม่มี API จะตอบ 404 แล้วระบบจะข้ามไปโมเดลถัดไปเอง
const PRIMARY_MODEL = process.env.GEMINI_PRIMARY_MODEL?.trim() || "gemini-3.8-flash";
const BACKUP_MODEL = process.env.GEMINI_BACKUP_MODEL?.trim() || "gemini-3.5-flash-lite";
const PER_CALL_TIMEOUT_MS = 10_000; // เวลารอสูงสุดต่อการเรียก 1 ครั้ง (10 วินาที)
const TOTAL_BUDGET_MS = 25_000; // เวลารวมสูงสุดของทุกความพยายาม กันไม่ให้ผู้ใช้รอนานเกินไป
const RETRY_DELAY_MS = 500; // หน่วงเวลาก่อนลองซ้ำ (500ms)
const FATAL_STATUSES = [400, 401, 403]; // request/คีย์ผิด ลองโมเดลอื่นก็ไม่ช่วย จึงหยุดทันที

// ข้อความ Error ที่ปลอดภัยต่อการแสดงผล (ไม่มีรายละเอียดเชิงเทคนิค)
const PUBLIC_ERROR_MESSAGE = "ตอนนี้ระบบ AI หลักมีผู้ใช้งานหนาแน่นชั่วคราว";

// ฟังก์ชันช่วยหน่วงเวลา (มิลลิวินาที)
function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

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
        // ส่งคีย์ผ่าน Header แทนการต่อท้าย URL เพื่อไม่ให้คีย์หลุดลง Log
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(payload),
      // ตัดการเชื่อมต่อเมื่อเกินเวลา ป้องกัน API ค้างรอนานเป็นนาที
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      // บันทึกรายละเอียดไว้ฝั่ง Server เท่านั้น ไม่ส่งไปให้ผู้ใช้
      console.error(`Gemini error (${modelName}):`, res.status, errText.slice(0, 300));
      return {
        ok: false,
        status: res.status,
        // 503 (High Demand), 429 (โควตา/ถี่เกินไป), 500 ถือว่าลองซ้ำได้
        retryable: res.status === 503 || res.status === 429 || res.status === 500,
      };
    }

    const json = await res.json();
    // รวมทุก part ของคำตอบเข้าด้วยกัน เผื่อโมเดลแบ่งข้อความเป็นหลายส่วน
    const parts: { text?: string }[] = json?.candidates?.[0]?.content?.parts ?? [];
    const text = parts.map((p) => p?.text ?? "").join("").trim();

    if (!text) {
      // ตอบกลับว่าง (เช่น ถูกบล็อกด้วย Safety) ไม่ต้องลองซ้ำ แต่ให้ไปโมเดลถัดไปได้
      console.error(`Gemini empty reply (${modelName})`);
      return { ok: false, status: 200, retryable: false };
    }

    return { ok: true, text };
  } catch (err) {
    // Timeout หรือเครือข่ายขัดข้อง (status 0) ถือว่าลองซ้ำได้
    console.error(`Gemini fetch failed (${modelName}):`, err);
    return { ok: false, status: 0, retryable: true };
  }
}

// Handler สำหรับ HTTP POST ที่ Route /api/chat-bot
export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const prompt = String(body?.prompt ?? "").trim().slice(0, 1000);
    const history: IncomingMessage[] = Array.isArray(body?.history) ? body.history : [];

    // 1. ตรวจสอบว่ามีคำถามส่งมาหรือไม่
    if (!prompt) {
      return NextResponse.json({ error: "กรุณาพิมพ์คำถาม" }, { status: 400 });
    }

    // 2. อ่าน API Key และตัดช่องว่างส่วนเกินด้วย trim()
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      console.error("Missing GEMINI_API_KEY");
      // ไม่บอกชื่อตัวแปรให้ผู้ใช้เห็น ใช้ข้อความสุภาพกลางๆ แทน
      return NextResponse.json({ error: PUBLIC_ERROR_MESSAGE }, { status: 502 });
    }

    // 3. System Instruction แบบกระชับ คุมขอบเขตหัวข้อและลด Input Token
    const systemInstruction = `
คุณคือ "คุณหมีหมอ" ผู้ช่วยด้านสุขภาพ โภชนาการ การออกกำลังกาย ยาเบื้องต้น ค่าสุขภาพ และการดูแลผู้สูงอายุในแอป Smart Elder Care
- ตอบภาษาไทยสุภาพ อบอุ่น กระชับ อ่านง่าย ลงท้ายด้วย "ครับ" หรือ "นะ"
- หากถามนอกเรื่องสุขภาพ ให้ปฏิเสธอย่างสุภาพและชวนถามเรื่องสุขภาพแทน
- ย้ำว่าเป็นคำแนะนำเบื้องต้น ไม่ใช่การวินิจฉัยโรค และห้ามปรับยาเองโดยไม่ปรึกษาแพทย์หรือเภสัชกร
- หากมีอาการฉุกเฉิน ให้แนะนำโทร 1669
`.trim();

    // 4. กรองประวัติแชต: ตัดข้อความต้อนรับ (welcome-1) และข้อความว่างออก
    const cleaned = history.filter(
      (m) =>
        m &&
        m.id !== "welcome-1" &&
        typeof m.text === "string" &&
        m.text.trim().length > 0
    );

    // ฝั่ง Client ส่งคำถามล่าสุดมาอยู่ท้าย history อยู่แล้ว จึงตัดทิ้งเพื่อไม่ให้ซ้ำกับ prompt (ประหยัด Token)
    const last = cleaned[cleaned.length - 1];
    if (last && last.sender === "user" && last.text?.trim() === prompt) {
      cleaned.pop();
    }

    // เก็บเฉพาะ 4 ข้อความล่าสุด และจำกัดความยาวต่อข้อความ
    const recentHistory: GeminiContent[] = cleaned.slice(-4).map((m) => {
      const role: GeminiContent["role"] = m.sender === "user" ? "user" : "model";
      return { role, parts: [{ text: (m.text ?? "").trim().slice(0, 800) }] };
    });

    // กฎของ Gemini: ข้อความแรกใน contents ต้องเป็น role "user" เสมอ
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
      // จำกัดความยาวคำตอบเพื่อประหยัดโควตาและตอบไว
      generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
    };

    // 5. ลำดับการเรียก: โมเดลหลัก (ลองซ้ำได้ 1 ครั้ง) -> โมเดลสำรอง (ไม่ลองซ้ำเพื่อลดเวลารอ)
    const plan = [
      { name: PRIMARY_MODEL, retries: 1 },
      { name: BACKUP_MODEL, retries: 0 },
    ];
    const startedAt = Date.now();

    outer: for (const { name, retries } of plan) {
      for (let attempt = 0; attempt <= retries; attempt++) {
        // คำนวณเวลาที่เหลือจากงบรวม ถ้าน้อยเกินไปให้หยุดแล้วตอบ 502 เลย
        const remaining = TOTAL_BUDGET_MS - (Date.now() - startedAt);
        if (remaining < 1500) break outer;

        const result = await callGeminiOnce(
          name,
          apiKey,
          payload,
          Math.min(PER_CALL_TIMEOUT_MS, remaining)
        );

        // สำเร็จ: ส่งคำตอบกลับทันที
        if (result.ok) {
          return NextResponse.json({ success: true, reply: result.text });
        }

        // ข้อผิดพลาดที่ลองโมเดลอื่นก็ไม่ช่วย (เช่น คีย์ผิด) ให้หยุดทั้งหมด
        if (FATAL_STATUSES.includes(result.status)) break outer;

        // ถ้าลองซ้ำไม่ได้ หรือครบจำนวนครั้งแล้ว ให้ข้ามไปโมเดลถัดไป (404 ก็มาลงทางนี้)
        if (!result.retryable || attempt === retries) break;

        // หน่วงสั้นๆ 500ms แล้วลองใหม่
        await sleep(RETRY_DELAY_MS);
      }
    }

    // 6. ล้มเหลวทุกช่องทาง: ส่งข้อความสุภาพสั้นๆ พร้อม 502 (ไม่ส่งรายละเอียดเชิงเทคนิค)
    return NextResponse.json({ error: PUBLIC_ERROR_MESSAGE }, { status: 502 });
  } catch (error) {
    // ข้อผิดพลาดที่ไม่คาดคิด: บันทึกไว้ฝั่ง Server และตอบข้อความสุภาพเช่นเดียวกัน
    console.error("Chat Route Error:", error);
    return NextResponse.json({ error: PUBLIC_ERROR_MESSAGE }, { status: 502 });
  }
}