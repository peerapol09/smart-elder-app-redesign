import { NextResponse } from "next/server";

type IncomingMessage = {
  id?: string;
  sender: "bear" | "user";
  text: string;
};

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const prompt = String(body?.prompt ?? "").trim();
    const history: IncomingMessage[] = Array.isArray(body?.history)
      ? body.history
      : [];

    if (!prompt) {
      return NextResponse.json({ error: "กรุณาพิมพ์คำถาม" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "ไม่พบตัวแปร GEMINI_API_KEY ในระบบ" },
        { status: 500 }
      );
    }

    // System prompt แบบสั้นกระชับ เพื่อลด Input Token ต่อครั้ง
    const systemInstruction = `
คุณคือ "คุณหมีหมอ" ผู้ช่วยด้านสุขภาพและการดูแลผู้สูงอายุในแอป Smart Elder Care
- ตอบเฉพาะเรื่องสุขภาพ โภชนาการ การออกกำลังกาย ยาเบื้องต้น ค่าสุขภาพ และคำทักทายสั้นๆ
- ถ้าถามเรื่องอื่นที่ไม่เกี่ยวกับสุขภาพ ให้ปฏิเสธสุภาพและชวนถามเรื่องสุขภาพแทน
- ตอบภาษาไทยสุภาพ กระชับ อ่านง่าย ลงท้ายด้วย "ครับ" หรือ "นะ"
- ย้ำว่าเป็นคำแนะนำเบื้องต้น ไม่ใช่วินิจฉัยโรค และห้ามปรับยาเองโดยไม่ปรึกษาแพทย์/เภสัชกร หากฉุกเฉินให้พบแพทย์หรือโทร 1669
`.trim();

    // เก็บเฉพาะ 4 ข้อความล่าสุดเพื่อลด Input Token
    const recentHistory = history
      .filter((m) => m.id !== "welcome-1" && m.text?.trim())
      .slice(-4)
      .map((m) => ({
        role: m.sender === "user" ? "user" : "model",
        parts: [{ text: m.text }],
      }));

    while (recentHistory.length > 0 && recentHistory[0].role !== "user") {
      recentHistory.shift();
    }

    const contents = [
      ...recentHistory,
      {
        role: "user",
        parts: [{ text: prompt }],
      },
    ];

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: {
            parts: [{ text: systemInstruction }],
          },
          contents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 500, // จำกัดความยาวคำตอบให้กระชับและประหยัดโทเคน
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error("Gemini Chat Error:", response.status, errText);
      return NextResponse.json(
        {
          // แสดงสถานะ Error ชั่วคราวเพื่อให้รู้สาเหตุจริงจาก Google API
          error: `คุณหมีหมอติดขัดชั่วคราว (HTTP ${response.status}): ${errText.slice(0, 150)}`,
        },
        { status: 502 }
      );
    }

    const geminiJson = await response.json();
    const replyText =
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      "ขออภัยครับ ตอนนี้คุณหมีหมอประมวลผลคำตอบไม่ได้ ลองถามใหม่อีกครั้งนะ";

    return NextResponse.json({ success: true, reply: replyText });
  } catch (error) {
    console.error("Chat Route Error:", error);
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในระบบแชต" },
      { status: 500 }
    );
  }
}