import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "ไม่พบไฟล์รูปภาพ" }, { status: 400 });
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "กรุณาอัปโหลดเฉพาะไฟล์รูปภาพ" },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ" },
        { status: 500 }
      );
    }

    // แปลงไฟล์รูปเป็น base64 เพื่อส่งให้ Gemini Vision วิเคราะห์
    const arrayBuffer = await file.arrayBuffer();
    const base64Data = Buffer.from(arrayBuffer).toString("base64");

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

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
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
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error("Gemini API Error:", errText);
      return NextResponse.json(
        { error: "เรียกใช้บริการวิเคราะห์ภาพไม่สำเร็จ" },
        { status: 502 }
      );
    }

    const geminiJson = await response.json();
    const rawContent =
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    const parsed = JSON.parse(rawContent);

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
    console.error("OCR Scan Error:", error);
    return NextResponse.json(
      { error: "ไม่สามารถประมวลผลฉลากยาได้" },
      { status: 500 }
    );
  }
}