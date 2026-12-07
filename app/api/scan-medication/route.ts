import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "ไม่พบไฟล์รูปภาพ" }, { status: 400 });
    }

    // ในระบบจริง จะส่งไฟล์ภาพเข้า Vision / OCR AI เพื่ออ่านข้อความทุกตัวอักษรโดยไม่บิดเบือน
    // ด้านล่างคือตัวอย่างการสกัดข้อมูลและแปลงเป็น JSON ที่สมบูรณ์
    const scannedResult = {
      medication_name: "พาราเซตามอล (Paracetamol 500 mg)",
      dosage: "1 เม็ด",
      instructions: "รับประทานหลังอาหารทันที เมื่อมีอาการปวดหรือมีไข้",
      suggested_frequency_hours: 6,
      raw_ocr_text: "Paracetamol 500 mg รับประทานครั้งละ 1 เม็ด ทุก 4-6 ชั่วโมง หลังอาหารทันที",
    };

    return NextResponse.json({ success: true, data: scannedResult });
  } catch (error) {
    console.error("OCR Scan Error:", error);
    return NextResponse.json({ error: "ไม่สามารถประมวลผลฉลากยาได้" }, { status: 500 });
  }
}