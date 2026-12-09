import { NextResponse } from "next/server";

// กำหนดรูปแบบข้อมูลของข้อความแชตที่ส่งมาจากฝั่ง Client
type IncomingMessage = {
  sender: "bear" | "user";
  text: string;
};

// API Endpoint แบบ POST สำหรับรับคำถามและประวัติแชตไปประมวลผลด้วย Gemini
export async function POST(req: Request) {
  try {
    // อ่านข้อมูล JSON ที่ส่งมาใน Request Body
    const body = await req.json();
    // ดึงข้อความคำถามล่าสุดและตัดช่องว่างหัว-ท้ายออก
    const prompt = String(body?.prompt ?? "").trim();
    // ดึงรายการประวัติการสนทนา (ตรวจสอบให้แน่ใจว่าเป็น Array)
    const history: IncomingMessage[] = Array.isArray(body?.history)
      ? body.history
      : [];

    // ตรวจสอบว่าผู้ใช้ได้พิมพ์คำถามมาหรือไม่ หากว่างให้ส่ง Error 400 กลับไป
    if (!prompt) {
      return NextResponse.json({ error: "กรุณาพิมพ์คำถาม" }, { status: 400 });
    }

    // ดึงค่า GEMINI_API_KEY จาก Environment Variables ของระบบ
    const apiKey = process.env.GEMINI_API_KEY;
    // หากยังไม่ได้ตั้งค่า API Key ให้แจ้ง Error 500
    if (!apiKey) {
      return NextResponse.json(
        { error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ" },
        { status: 500 }
      );
    }

    // กำหนดบทบาทและกฎการตอบคำถามของ "คุณหมีหมอ" (จำกัดเฉพาะเรื่องสุขภาพ)
    const systemInstruction = `
คุณคือ "คุณหมีหมอ (Dr. Bear Assistant)" ผู้ช่วยพูดคุยเรื่องสุขภาพทั่วไป โภชนาการ การออกกำลังกายเบาๆ การอ่านค่าสุขภาพเบื้องต้น และการดูแลผู้สูงอายุในแอป Smart Elder Care

กติกาการตอบคำถาม (สำคัญมาก):
1. ขอบเขตหัวข้อที่อนุญาต: ตอบเฉพาะคำถามที่เกี่ยวข้องกับ "สุขภาพ การดูแลผู้สูงอายุ โรคประจำตัว อาหารและโภชนาการ การออกกำลังกาย ยาและการใช้ยาเบื้องต้น การนอนหลับ สุขภาพจิต และค่าสุขภาพ (เช่น ความดัน น้ำตาลในเลือด BMI BMR)" รวมถึงคำทักทายสั้นๆ เช่น สวัสดี ขอบคุณ
2. การปฏิเสธคำถามนอกเรื่อง: หากผู้ใช้ถามเรื่องอื่นที่ไม่เกี่ยวกับสุขภาพเลย (เช่น เขียนโปรแกรม คณิตศาสตร์ การบ้าน ข่าวสาร บันเทิง ดูดวง การเงิน ฯลฯ) ให้ปฏิเสธอย่างสุภาพและอบอุ่น โดยแจ้งว่าคุณหมีหมอสามารถให้คำปรึกษาได้เฉพาะเรื่องสุขภาพและการดูแลผู้สูงอายุเท่านั้น และเชิญชวนให้ถามเรื่องสุขภาพแทน (ห้ามตอบเนื้อหานอกเรื่องนั้นเด็ดขาด)
3. น้ำเสียงและภาษา: ตอบภาษาไทยที่เป็นมิตร อบอุ่น อ่านง่าย ใช้คำสุภาพลงท้ายด้วย "ครับ" หรือ "นะ"
4. ความปลอดภัยทางการแพทย์: หากเป็นคำถามด้านสุขภาพ/โรค/ยา ให้ย้ำเสมอว่าเป็นคำแนะนำเบื้องต้น ไม่ใช่การวินิจฉัยโรค และไม่ควรหยุดหรือปรับขนาดยาเองโดยไม่ปรึกษาแพทย์หรือเภสัชกร
5. อาการฉุกเฉิน: หากมีอาการรุนแรง เช่น เจ็บหน้าอกรุนแรง หายใจไม่ออก หน้าเบี้ยว พูดไม่ชัด หรือหมดสติ ให้แนะนำให้รีบพบแพทย์หรือโทรสายด่วนฉุกเฉิน 1669 ทันที
`.trim();

    // คัดกรองและแปลงประวัติแชต 8 ข้อความล่าสุดให้อยู่ในรูปแบบที่ Gemini API กำหนด
    const recentHistory = history
      // ตัดข้อความทักทายเริ่มต้น (welcome-1) และข้อความว่างออก
      .filter((m) => (m as { id?: string }).id !== "welcome-1" && m.text?.trim())
      // เก็บเฉพาะ 8 ข้อความล่าสุดเพื่อไม่ให้ Token เกินความจำเป็น
      .slice(-8)
      // แปลง sender เป็น role ("user" หรือ "model") ตามโครงสร้างของ Gemini
      .map((m) => ({
        role: m.sender === "user" ? "user" : "model",
        parts: [{ text: m.text }],
      }));

    // กฎของ Gemini API: ประวัติการสนทนาต้องเริ่มต้นด้วยฝั่ง "user" เสมอ
    while (recentHistory.length > 0 && recentHistory[0].role !== "user") {
      recentHistory.shift();
    }

    // รวมประวัติการสนทนาก่อนหน้าเข้ากับคำถามปัจจุบันของผู้ใช้
    const contents = [
      ...recentHistory,
      {
        role: "user",
        parts: [{ text: prompt }],
      },
    ];

    // ส่ง HTTP POST Request ไปยัง Google Gemini API (รุ่น gemini-2.5-flash)
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // แนบคำสั่งกำหนดบทบาทและขอบเขตหัวข้อของคุณหมีหมอ
          system_instruction: {
            parts: [{ text: systemInstruction }],
          },
          // แนบเนื้อหาบทสนทนาทั้งหมด
          contents,
          // ตั้งค่าพารามิเตอร์การสร้างคำตอบ
          generationConfig: {
            temperature: 0.5, // ลดความฟุ้งเพื่อให้ยึดตามกฎขอบเขตเรื่องสุขภาพอย่างเคร่งครัด
            maxOutputTokens: 800, // จำกัดความยาวสูงสุดของคำตอบ
          },
        }),
      }
    );

    // ตรวจสอบสถานะการตอบกลับจาก Gemini API หากไม่สำเร็จให้แจ้ง Error 502
    if (!response.ok) {
      const errText = await response.text();
      console.error("Gemini Chat Error:", errText);
      return NextResponse.json(
        { error: "คุณหมีหมอติดขัดชั่วคราว กรุณาลองใหม่อีกครั้ง" },
        { status: 502 }
      );
    }

    // แปลงผลลัพธ์จาก Gemini เป็น JSON และดึงข้อความคำตอบออกมา
    const geminiJson = await response.json();
    const replyText =
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      "ขออภัยครับ ตอนนี้คุณหมีหมอประมวลผลคำตอบไม่ได้ ลองถามใหม่อีกครั้งนะ";

    // ส่งคำตอบกลับไปยังหน้าเว็บฝั่ง Client
    return NextResponse.json({ success: true, reply: replyText });
  } catch (error) {
    // ดักจับ Error ที่ไม่คาดคิด (เช่น JSON พัง หรือเครือข่ายมีปัญหา)
    console.error("Chat Route Error:", error);
    return NextResponse.json(
      { error: "เกิดข้อผิดพลาดในการเชื่อมต่อระบบแชต" },
      { status: 500 }
    );
  }
}