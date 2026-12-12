"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, KeyRound, User } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";

type ProfileSettingsFormProps = {
  userId: string;
  email: string;
  initialFullName: string;
  initialAvatarUrl: string | null;
};

export default function ProfileSettingsForm({
  userId,
  email,
  initialFullName,
  initialAvatarUrl,
}: ProfileSettingsFormProps) {
  const router = useRouter();
  const supabase = supabaseBrowser();

  const [fullName, setFullName] = useState(initialFullName);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(initialAvatarUrl);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // ตรวจสอบไฟล์รูปโปรไฟล์เบื้องต้น (ชนิดไฟล์และขนาดไม่เกิน 3 MB)
  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setProfileMessage({
        type: "error",
        text: "กรุณาเลือกไฟล์รูปภาพเท่านั้น",
      });
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setProfileMessage({
        type: "error",
        text: "ขนาดไฟล์รูปต้องไม่เกิน 3 MB",
      });
      return;
    }

    setAvatarFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setProfileMessage(null);
  }

  // บันทึกข้อมูลโปรไฟล์ อัปโหลดรูปลง Storage และ upsert ลงตาราง profiles พร้อม role
  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim()) {
      setProfileMessage({
        type: "error",
        text: "กรุณากรอกชื่อ-นามสกุล",
      });
      return;
    }

    setSavingProfile(true);
    setProfileMessage(null);

    try {
      let nextAvatarUrl = avatarUrl;

      // 1. หากมีการเลือกรูปใหม่ ให้อัปโหลดไปยัง bucket "avatars" แล้วดึง public URL
      if (avatarFile) {
        const ext = avatarFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(filePath, avatarFile, {
            cacheControl: "3600",
            upsert: true,
          });

        if (uploadError) {
          throw new Error(uploadError.message);
        }

        const { data: publicUrlData } = supabase.storage
          .from("avatars")
          .getPublicUrl(filePath);

        nextAvatarUrl = publicUrlData.publicUrl;
      }

      // 2. อัปเดต metadata ใน Supabase Auth
      const { error: authError } = await supabase.auth.updateUser({
        data: {
          full_name: fullName.trim(),
          avatar_url: nextAvatarUrl,
        },
      });

      if (authError) {
        throw new Error(authError.message);
      }

      // 3. คงค่า role เดิมหากมีอยู่แล้ว มิฉะนั้นใช้ "caregiver" เพื่อไม่ให้ชน NOT NULL ของคอลัมน์ role
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .maybeSingle();

      const resolvedRole = existingProfile?.role || "caregiver";

      // 4. บันทึก/อัปเดตแถวข้อมูลในตาราง profiles
      const { error: profileError } = await supabase.from("profiles").upsert(
        {
          id: userId,
          full_name: fullName.trim(),
          avatar_url: nextAvatarUrl,
          role: resolvedRole,
        },
        { onConflict: "id" }
      );

      if (profileError) {
        throw new Error(profileError.message);
      }

      setAvatarUrl(nextAvatarUrl);
      setAvatarFile(null);
      setProfileMessage({
        type: "ok",
        text: "บันทึกข้อมูลโปรไฟล์และรูปภาพเรียบร้อยแล้ว",
      });
      router.refresh();
    } catch (err) {
      setProfileMessage({
        type: "error",
        text:
          err instanceof Error
            ? `บันทึกไม่สำเร็จ: ${err.message}`
            : "เกิดข้อผิดพลาดในการบันทึกโปรไฟล์",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  // เปลี่ยนรหัสผ่านของผู้ใช้ปัจจุบันผ่าน Supabase Auth
  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordMessage(null);

    if (newPassword.length < 6) {
      setPasswordMessage({
        type: "error",
        text: "รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 6 ตัวอักษร",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage({
        type: "error",
        text: "รหัสผ่านใหม่และยืนยันรหัสผ่านไม่ตรงกัน",
      });
      return;
    }

    setSavingPassword(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        throw new Error(error.message);
      }

      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage({
        type: "ok",
        text: "เปลี่ยนรหัสผ่านเรียบร้อยแล้ว",
      });
    } catch (err) {
      setPasswordMessage({
        type: "error",
        text:
          err instanceof Error
            ? `เปลี่ยนรหัสผ่านไม่สำเร็จ: ${err.message}`
            : "เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน",
      });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <form onSubmit={handleSaveProfile} className="card space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <User className="size-5 text-indigo" />
          <h2 className="h2 !mb-0">ข้อมูลโปรไฟล์และรูปภาพ</h2>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-indigo-soft text-2xl font-bold text-navy">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="รูปโปรไฟล์"
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{fullName ? fullName[0] : "ผ"}</span>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="btn-soft cursor-pointer !py-2 !text-xs">
              <Camera className="size-4" />
              <span>เลือกรูปโปรไฟล์</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            <p className="text-xs text-muted">
              รองรับไฟล์ JPG, PNG, WEBP ขนาดไม่เกิน 3 MB
            </p>
          </div>
        </div>

        <label className="block font-bold text-navy">
          อีเมลบัญชีผู้ใช้
          <input
            type="email"
            disabled
            value={email}
            className="field mt-1.5 cursor-not-allowed bg-slate-100 font-normal text-muted"
          />
        </label>

        <label className="block font-bold text-navy">
          ชื่อ-นามสกุล ผู้ดูแล *
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="กรอกชื่อ-นามสกุลของคุณ"
            className="field mt-1.5 font-normal"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={savingProfile}
            className="btn disabled:opacity-60"
          >
            <Check className="size-4" />
            <span>{savingProfile ? "กำลังบันทึก..." : "บันทึกโปรไฟล์"}</span>
          </button>

          {profileMessage && (
            <span
              role={profileMessage.type === "error" ? "alert" : "status"}
              className={`text-sm font-bold ${
                profileMessage.type === "error" ? "text-danger" : "text-ok"
              }`}
            >
              {profileMessage.text}
            </span>
          )}
        </div>
      </form>

      <form onSubmit={handleChangePassword} className="card space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <KeyRound className="size-5 text-indigo" />
          <h2 className="h2 !mb-0">เปลี่ยนรหัสผ่าน</h2>
        </div>

        <p className="text-xs text-muted">
          กำหนดรหัสผ่านใหม่ที่มีความยาวอย่างน้อย 6 ตัวอักษร เพื่อความปลอดภัยของบัญชี
        </p>

        <label className="block font-bold text-navy">
          รหัสผ่านใหม่ *
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="อย่างน้อย 6 ตัวอักษร"
            className="field mt-1.5 font-normal"
          />
        </label>

        <label className="block font-bold text-navy">
          ยืนยันรหัสผ่านใหม่ *
          <input
            type="password"
            required
            minLength={6}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
            className="field mt-1.5 font-normal"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="submit"
            disabled={savingPassword}
            className="btn disabled:opacity-60"
          >
            <KeyRound className="size-4" />
            <span>{savingPassword ? "กำลังเปลี่ยน..." : "อัปเดตรหัสผ่าน"}</span>
          </button>

          {passwordMessage && (
            <span
              role={passwordMessage.type === "error" ? "alert" : "status"}
              className={`text-sm font-bold ${
                passwordMessage.type === "error" ? "text-danger" : "text-ok"
              }`}
            >
              {passwordMessage.text}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}