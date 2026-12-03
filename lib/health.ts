export type Vitals = { systolic?: number | null; diastolic?: number | null; blood_sugar?: number | null };
/** คืนรายการเหตุผลที่ผิดปกติ (ว่าง = ปกติ) */
export function checkAbnormal(v: Vitals): string[] {
  const r: string[] = [];
  if (v.systolic != null && (v.systolic > 140 || v.systolic < 90)) r.push(`ความดันตัวบน ${v.systolic}`);
  if (v.diastolic != null && (v.diastolic > 90 || v.diastolic < 60)) r.push(`ความดันตัวล่าง ${v.diastolic}`);
  if (v.blood_sugar != null && (v.blood_sugar > 126 || v.blood_sugar < 70)) r.push(`น้ำตาล ${v.blood_sugar}`);
  return r;
}
