"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Edit3, Save, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";

export type EditableMember = {
  id: string;
  full_name: string;
  relationship: string | null;
  phone_number: string | null;
  age: number | null;
  height: number | null;
  medical_notes: string | null;
};

export default function EditMemberModal({
  member,
}: {
  member: EditableMember;
}) {
  const router = useRouter();
  const supabase = supabaseBrowser();

  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [fullName, setFullName] = useState(member.full_name);
  const [relationship, setRelationship] = useState(member.relationship ?? "");
  const [age, setAge] = useState(member.age ? String(member.age) : "");
  const [height, setHeight] = useState(member.height ? String(member.height) : "");
  const [phoneNumber, setPhoneNumber] = useState(member.phone_number ?? "");
  const [medicalNotes, setMedicalNotes] = useState(member.medical_notes ?? "");

  useEffect(() => {
    setFullName(member.full_name);
    setRelationship(member.relationship ?? "");
    setAge(member.age ? String(member.age) : "");
    setHeight(member.height ? String(member.height) : "");
    setPhoneNumber(member.phone_number ?? "");
    setMedicalNotes(member.medical_notes ?? "");
  }, [member]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) {
      setErrorMsg("กรุณากรอกชื่อ-นามสกุล");
      return;
    }

    setSaving(true);
    setErrorMsg(null);

    const parsedAge = Number(age);
    const parsedHeight = Number(height);

    const { error } = await supabase
      .from("managed_members")
      .update({
        full_name: fullName.trim(),
        relationship: relationship.trim() || null,
        age: Number.isFinite(parsedAge) && parsedAge > 0 ? parsedAge : null,
        height:
          Number.isFinite(parsedHeight) && parsedHeight > 0 ? parsedHeight : null,
        phone_number: phoneNumber.trim() || null,
        medical_notes: medicalNotes.trim() || null,
      })
      .eq("id", member.id);

    setSaving(false);

    if (error) {
      setErrorMsg(`บันทึกไม่สำเร็จ: ${error.message}`);
      return;
    }

    setIsOpen(false);
    router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setErrorMsg(null);
          setIsOpen(true);
        }}
        className="btn-soft"
      >
        <Edit3 aria-hidden className="size-4" />
        <span>แก้ไขข้อมูล</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 p-4 backdrop-blur-sm">
          <div className="card w-full max-w-lg space-y-4 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Edit3 aria-hidden className="size-5 text-indigo" />
                <h3 className="text-lg font-bold text-navy">
                  แก้ไขข้อมูลnpm install driver.js
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="ปิดหน้าต่าง"
                className="rounded-lg p-1 text-muted hover:bg-slate-100"
              >
                <X aria-hidden className="size-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <label className="block text-xs font-bold text-navy">
                ชื่อ-นามสกุล *
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="field mt-1 font-normal"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-navy">
                  ความสัมพันธ์
                  <input
                    type="text"
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    placeholder="เช่น พ่อ, แม่"
                    className="field mt-1 font-normal"
                  />
                </label>

                <label className="block text-xs font-bold text-navy">
                  อายุ (ปี)
                  <input
                    type="number"
                    min={1}
                    max={130}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="field mt-1 font-normal"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-bold text-navy">
                  ส่วนสูง (ซม.)
                  <input
                    type="number"
                    min={50}
                    max={250}
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    className="field mt-1 font-normal"
                  />
                </label>

                <label className="block text-xs font-bold text-navy">
                  เบอร์โทรศัพท์ติดต่อ
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className="field mt-1 font-normal"
                  />
                </label>
              </div>

              <label className="block text-xs font-bold text-navy">
                ข้อมูลสุขภาพ / โรคประจำตัว
                <input
                  type="text"
                  value={medicalNotes}
                  onChange={(e) => setMedicalNotes(e.target.value)}
                  placeholder="เช่น เบาหวาน, ความดันโลหิตสูง"
                  className="field mt-1 font-normal"
                />
              </label>

              {errorMsg && (
                <p role="alert" className="text-xs font-bold text-danger">
                  {errorMsg}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="btn-soft !py-2 !text-xs"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn !py-2 !text-xs disabled:opacity-60"
                >
                  <Save aria-hidden className="size-4" />
                  <span>{saving ? "กำลังบันทึก..." : "บันทึกการแก้ไข"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}