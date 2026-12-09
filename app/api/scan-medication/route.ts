import { NextResponse } from "next/server";

// Handler สำหรับ HTTP POST เพื่อสแกนและอ่านข้อมูลฉลากยาจากรูปภาพ
export async function POST(req: Request) {
  try {
    // อ่านข้อมูล FormData ที่ส่งมาจากฝั่ง Client
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    // 1. ตรวจสอบว่ามีไฟล์แนบมาหรือไม่
    if (!file) {
      return NextResponse.json({ error: "ไม่พบไฟล์รูปภาพ" }, { status: 400 });
    }

    // 2. ตรวจสอบชนิดไฟล์ว่าต้องเป็นรูปภาพเท่านั้น (เช่น image/jpeg, image/png, image/webp)
    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "กรุณาอัปโหลดเฉพาะไฟล์รูปภาพ" },
        { status: 400 }
      );
    }

    // 3. อ่านค่า GEMINI_API_KEY และตัดช่องว่างส่วนเกินออก
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ" },
        { status: 500 }
      );
    }

    // 4. แปลงไฟล์รูปภาพเป็น Base64 เพื่อส่งแนบใน inline_data ให้ Gemini Vision วิเคราะห์
    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");

    // 5. กำหนด Prompt และโครงสร้าง JSON ที่ต้องการให้โมเดลตอบกลับ
    const prompt = `
คุณเป็นผู้ช่วยวิเคราะห์ฉลากยาและซองยาสำหรับผู้สูงอายุ
ให้ตรวจสอบรูปภาพนี้ว่า "เป็นฉลากยา ซองยา แผงยา ขวดยา หรือใบสั่งยา" หรือไม่ (เช่น รูปสัตว์ สิ่งของทั่วไป วิว อาหาร ไม่ใช่ฉลากยา)

ตอบกลับเป็น JSON เท่านั้น ตามโครงสร้างนี้:
{
  "is_medication": boolean,
  "reason": string,
  "medication_name": string,
  "dosage": string,
  "instructions": string,
  "suggested_frequency_hours": number,
  "raw_ocr_text": string
}

กติกาสำคัญ:
- ถ้า is_medication เป็น false ให้ตั้งค่า medication_name, dosage, instructions, raw_ocr_text เป็น "" และ suggested_frequency_hours เป็น 8 พร้อมระบุเหตุผลสั้นๆ ใน reason (เช่น "ภาพนี้ไม่ใช่ฉลากยาหรือซองยา")
- ถ้า is_medication เป็น true ให้ถอดข้อความตามฉลากจริงโดยไม่แต่งเติมหรือบิดเบือนเนื้อหา หากไม่มีข้อมูลช่องใดให้เว้นว่าง ""
`.trim();

    // ใช้โมเดลรุ่นใหม่แทน gemini-2.5-flash ที่เลิกใช้งานแล้ว
    const modelName = "gemini-3.8-flash";

    // 6. เรียกใช้งาน Gemini API พร้อมส่งทั้งข้อความคำสั่งและข้อมูลรูปภาพ
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                { text: prompt },
                {
                  inline_data: {
                    mime_type: file.type,
                    data: base64Data,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json", // บังคับผลลัพธ์ให้ออกมาเป็น JSON
            temperature: 0.1, // ค่าต่ำเพื่อให้ถอดตัวอักษรบนฉลากตรงตามจริงที่สุด
            maxOutputTokens: 800, // จำกัดความยาวผลลัพธ์เพื่อประหยัดโทเคน
          },
        }),
      }
    );

    // 7. จัดการกรณีเรียก Gemini API ไม่สำเร็จ
    if (!response.ok) {
      const errText = await response.text();
      console.error("Gemini API Error:", response.status, errText);
      return NextResponse.json(
        { error: "เรียกใช้บริการวิเคราะห์ภาพไม่สำเร็จ" },
        { status: 502 }
      );
    }

    // 8. ดึงข้อความ JSON จากคำตอบของ Gemini และล้าง ```json ... ``` หากมีติดมา
    const geminiJson = await response.json();
    const rawContent = String(
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? ""
    )
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    const parsed = JSON.parse(rawContent);

    // 9. กรณีรูปภาพไม่ใช่ฉลากยา/ซองยา ให้ส่งค่าเริ่มต้นกลับไป
    if (!parsed.is_medication) {
      return NextResponse.json({
        success: true,
        data: {
          is_medication: false,
          reason: parsed.reason || "รูปภาพนี้ไม่ใช่ฉลากยาหรือซองยา",
          medication_name: "",
          dosage: "",
          instructions: "",
          suggested_frequency_hours: 8,
          raw_ocr_text: "",
        },
      });
    }

    // 10. กรณีเป็นฉลากยา ให้แปลงข้อมูลแต่ละฟิลด์ให้เป็นชนิดข้อมูลที่ปลอดภัยก่อนส่งกลับ
    return NextResponse.json({
      success: true,
      data: {
        is_medication: true,
        reason: "",
        medication_name: String(parsed.medication_name || ""),
        dosage: String(parsed.dosage || ""),
        instructions: String(parsed.instructions || ""),
        suggested_frequency_hours: Number(parsed.suggested_frequency_hours) || 8,
        raw_ocr_text: String(parsed.raw_ocr_text || ""),
      },
    });
  } catch (error) {
    // 11. ดักจับ Error เช่น ไฟล์เสีย JSON แปลงไม่ได้ หรือเกิด Exception อื่นๆ
    console.error("OCR Scan Error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถประมวลผลฉลากยาได้" },
      { status: 500 }
    );
  }
}