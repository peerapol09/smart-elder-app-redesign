"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bell,
  Camera,
  Check,
  Clock,
  Pill,
  Settings,
  Sparkles,
  Smartphone,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from "lucide-react";
import Shell from "@/components/Shell";
import { supabaseBrowser } from "@/lib/supabase/client";

// รูปแบบข้อมูลยาสำหรับแสดงผลบนหน้าจอ
type MedicationItem = {
  id: string;
  name: string;
  dosage: string;
  instructions: string;
  frequencyHours: number;
  startTime: string;
  timeSlots: string[];
  rawText?: string;
  previewUrl?: string;
};

// รูปแบบการตั้งค่าการแจ้งเตือน 3 รูปแบบ
type NotificationSettings = {
  popup: boolean;
  sound: boolean;
  vibrate: boolean;
};

// คำนวณรอบเวลา (HH:mm) ใน 1 วันจากเวลาเริ่มมื้อแรก และความถี่ทุกกี่ชั่วโมง
function buildTimeSlots(startTime: string, frequencyHours: number): string[] {
  const match = startTime.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return [startTime];

  const startHour = Number(match[1]);
  const startMin = Number(match[2]);
  const step = Math.max(1, Math.min(24, Number(frequencyHours) || 8));
  const slots: string[] = [];

  for (let h = startHour; h < 24; h += step) {
    slots.push(
      `${String(h).padStart(2, "0")}:${String(startMin).padStart(2, "0")}`
    );
  }

  return slots.length > 0
    ? slots
    : [`${String(startHour).padStart(2, "0")}:${String(startMin).padStart(2, "0")}`];
}

export default function MedicationPage() {
  const router = useRouter();
  const supabase = supabaseBrowser();

  // สถานะการสแกนรูป, สิทธิ์แจ้งเตือน, Toast, ข้อความเตือนสแกน และแผงตั้งค่า
  const [isScanning, setIsScanning] = useState(false);
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [scanWarning, setScanWarning] = useState<string | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [toastNotification, setToastNotification] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [saving, setSaving] = useState(false);

  // ค่าเริ่มต้นเปิดการแจ้งเตือนทั้ง 3 แบบ
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>({
    popup: true,
    sound: true,
    vibrate: true,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // State ของฟอร์มข้อมูลยา
  const [medName, setMedName] = useState("");
  const [dosage, setDosage] = useState("");
  const [instructions, setInstructions] = useState("");
  const [frequencyHours, setFrequencyHours] = useState(8);
  const [startTime, setStartTime] = useState("08:00");
  const [rawOcrText, setRawOcrText] = useState("");

  // รายการยาที่โหลดมาจากฐานข้อมูล
  const [medList, setMedList] = useState<MedicationItem[]>([]);

  // เรียกการแจ้งเตือนตามสวิตช์ที่เปิดอยู่ (Toast + Pop-up + Vibrate + Web Audio)
  const triggerAlarm = useCallback(
    (message: string) => {
      setToastNotification(message);
      setTimeout(() => setToastNotification(null), 8000);

      if (
        notifSettings.popup &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        new Notification("🔔 ได้เวลาทานยาแล้ว!", {
          body: message,
          icon: "/favicon.ico",
        });
      }

      if (
        notifSettings.vibrate &&
        "navigator" in window &&
        "vibrate" in navigator
      ) {
        navigator.vibrate([500, 250, 500, 250, 500]);
      }

      if (notifSettings.sound) {
        try {
          const AudioContextClass =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext })
              .webkitAudioContext;
          const audioCtx = new AudioContextClass();
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(880, audioCtx.currentTime);
          gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
          osc.connect(gain);
          gain.connect(audioCtx.destination);
          osc.start();
          osc.stop(audioCtx.currentTime + 1.2);
        } catch (e) {
          console.log("Audio play error:", e);
        }
      }
    },
    [notifSettings]
  );

  // ดึงรายการยาจากตาราง medications (ใช้คอลัมน์ medicine_name และ times ตาม Schema)
  const loadMedications = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from("medications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error || !data) return;

    const mapped: MedicationItem[] = data.map((row) => {
      const slots: string[] = Array.isArray(row.times) ? row.times : [];
      const fullName = String(row.medicine_name ?? "");
      // แยกชื่อยาหลักออกจากข้อมูลเสริมที่คั่นด้วย " — "
      const [cleanName, ...restParts] = fullName.split(" — ");
      const noteText = restParts.join(" — ");
      const freqMatch = noteText.match(/ทุก\s*(\d+)\s*ชม/);

      return {
        id: String(row.id),
        name: cleanName || fullName,
        dosage: row.dosage ?? "",
        instructions: noteText,
        frequencyHours: freqMatch ? Number(freqMatch[1]) : 8,
        startTime: slots[0] ?? "08:00",
        timeSlots: slots,
      };
    });

    setMedList(mapped);
  }, [supabase]);

  // ตรวจสอบสิทธิ์ Notification และโหลดรายการยาเมื่อเข้าหน้า
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPermissionGranted(Notification.permission === "granted");
    }
    loadMedications();
  }, [loadMedications]);

  // ขอสิทธิ์แสดง Pop-up Notification จากเบราว์เซอร์
  async function requestNotificationPermission() {
    if (!("Notification" in window)) {
      setToastNotification("เบราว์เซอร์นี้ไม่รองรับระบบ Notification");
      setTimeout(() => setToastNotification(null), 5000);
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      setPermissionGranted(true);
      triggerAlarm("เปิดการใช้งานแจ้งเตือนระบบเรียบร้อยแล้ว!");
    }
  }

  // ส่งรูปซองยาไปยัง API Route เพื่อสแกนและเติมข้อมูลลงฟอร์มอัตโนมัติ
  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    setPreviewImg(url);
    setScanWarning(null);
    setIsScanning(true);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/scan-medication", {
        method: "POST",
        body: formData,
      });
      const result = await res.json();

      if (!res.ok || !result.success || !result.data) {
        setMedName("");
        setDosage("");
        setInstructions("");
        setRawOcrText("");
        setScanWarning(
          result.error || "ไม่สามารถวิเคราะห์รูปภาพได้ กรุณาลองใหม่อีกครั้ง"
        );
        return;
      }

      if (result.data.is_medication === false) {
        setMedName("");
        setDosage("");
        setInstructions("");
        setRawOcrText("");
        setScanWarning(
          result.data.reason ||
            "รูปภาพนี้ไม่ใช่ฉลากยาหรือซองยา กรุณาเลือกรูปซองยา แผงยา หรือฉลากยา"
        );
        return;
      }

      setMedName(result.data.medication_name || "");
      setDosage(result.data.dosage || "");
      setInstructions(result.data.instructions || "");
      setFrequencyHours(result.data.suggested_frequency_hours || 8);
      setRawOcrText(result.data.raw_ocr_text || "");
    } catch (err) {
      console.error("สแกนยาไม่สำเร็จ:", err);
      setMedName("");
      setDosage("");
      setInstructions("");
      setRawOcrText("");
      setScanWarning("เกิดข้อผิดพลาดในการเชื่อมต่อระบบสแกนฉลากยา");
    } finally {
      setIsScanning(false);
    }
  }

  // บันทึกรายการยาลงตาราง medications ใน Supabase แล้วรีเฟรชหน้าให้ Dashboard อัปเดต
  async function handleAddMedication(e: React.FormEvent) {
    e.preventDefault();
    if (!medName.trim() || saving) return;

    setSaving(true);
    setScanWarning(null);
    const timeSlots = buildTimeSlots(startTime, frequencyHours);
    const todayStr = new Date().toISOString().slice(0, 10);

    const extraInfo = [`ทุก ${frequencyHours} ชม.`, instructions.trim()]
      .filter(Boolean)
      .join(" · ");

    const dbMedicineName = extraInfo
      ? `${medName.trim()} — ${extraInfo}`
      : medName.trim();

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setScanWarning("กรุณาเข้าสู่ระบบก่อนบันทึกตารางยา");
        return;
      }

      // ตรวจสอบ/สร้างแถวข้อมูลใน profiles ก่อนเพื่อป้องกัน foreign key constraint (medications_user_id_fkey)
      const fallbackName =
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "ผู้ใช้งาน";
      await supabase
        .from("profiles")
        .upsert(
          {
            id: user.id,
            full_name: fallbackName,
            role: "elder",
          },
          { onConflict: "id", ignoreDuplicates: true }
        );

      const { data, error } = await supabase
        .from("medications")
        .insert({
          user_id: user.id,
          medicine_name: dbMedicineName,
          dosage: dosage.trim() || null,
          times: timeSlots,
          start_date: todayStr,
          is_active: true,
        })
        .select("id")
        .single();

      if (error) {
        console.error("Error saving medication:", error);
        setScanWarning("เกิดข้อผิดพลาดในการบันทึกยาลงฐานข้อมูล: " + error.message);
        return;
      }

      const newItem: MedicationItem = {
        id: String(data.id),
        name: medName.trim(),
        dosage: dosage.trim(),
        instructions: extraInfo,
        frequencyHours,
        startTime,
        timeSlots,
        rawText: rawOcrText,
        previewUrl: previewImg ?? undefined,
      };

      setMedList((prev) => [newItem, ...prev]);

      triggerAlarm(
        `เพิ่มตารางยา "${medName.trim()}" เตือนทุกๆ ${frequencyHours} ชั่วโมง เรียบร้อยแล้ว`
      );

      // ล้างค่าในฟอร์มหลังบันทึกสำเร็จ
      setMedName("");
      setDosage("");
      setInstructions("");
      setPreviewImg(null);
      setRawOcrText("");

      router.refresh();
    } catch (err) {
      console.error("Unexpected error:", err);
      setScanWarning("เกิดข้อผิดพลาดไม่คาดคิดระหว่างบันทึกข้อมูล");
    } finally {
      setSaving(false);
    }
  }

  // ลบรายการยาออกจาก State และจาก Supabase
  async function handleDeleteMed(id: string) {
    setMedList((prev) => prev.filter((item) => item.id !== id));

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from("medications")
        .delete()
        .eq("id", id)
        .eq("user_id", user.id);
      router.refresh();
    }
  }

  // สลับเปิด-ปิดตัวเลือกการแจ้งเตือนแต่ละแบบ
  function toggleSetting(key: keyof NotificationSettings) {
    setNotifSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  return (
    <Shell title="ระบบตั้งเวลาเตือนกินยา & สแกนซองยาด้วย AI">
      {/* แจ้งเตือนแบบลอยมุมขวาล่าง */}
      {toastNotification && (
        <div
          role="alert"
          className="fixed bottom-4 right-4 z-50 flex animate-bounce items-center gap-2.5 rounded-xl border border-indigo/20 bg-navy p-3 text-white shadow-xl"
        >
          <div className="flex size-8 items-center justify-center rounded-lg bg-indigo">
            <Volume2 className="size-4 text-white" />
          </div>
          <div>
            <p className="text-xs font-bold">การแจ้งเตือนเตือนกินยา</p>
            <p className="text-[11px] text-slate-200">{toastNotification}</p>
          </div>
        </div>
      )}

      {/* แถบตั้งค่ารูปแบบการแจ้งเตือน (เป้าหมาย Tour #tour-med-notif-settings) */}
      <div
        id="tour-med-notif-settings"
        className="rounded-2xl bg-indigo-soft/60 p-3 text-xs transition-all"
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo text-white">
              <Bell className="size-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-navy">
                สไตล์การแจ้งเตือน:{" "}
                <span className="text-[11px] font-normal text-indigo">
                  {[
                    notifSettings.popup && "Pop-up",
                    notifSettings.sound && "เสียง",
                    notifSettings.vibrate && "สั่น",
                  ]
                    .filter(Boolean)
                    .join(" + ") || "ปิดทั้งหมด"}
                </span>
              </p>
              <p className="text-[11px] text-muted">
                {permissionGranted
                  ? "พร้อมใช้งาน สามารถปรับรูปแบบการเตือนได้ที่ปุ่มตั้งค่า"
                  : "กรุณากดเปิดสิทธิ์การแจ้งเตือนก่อนใช้งาน"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!permissionGranted && (
              <button
                type="button"
                onClick={requestNotificationPermission}
                className="btn !min-h-0 !px-2.5 !py-1.5 !text-xs"
              >
                เปิดสิทธิ์แจ้งเตือน
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                showSettings
                  ? "border-navy bg-navy text-white"
                  : "border-slate-200 bg-white text-navy hover:bg-slate-100"
              }`}
            >
              <Settings className="size-3.5" />
              <span>ตั้งค่ารูปแบบการแจ้งเตือน</span>
            </button>
          </div>
        </div>

        {showSettings && (
          <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-indigo-soft/80 pt-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => toggleSetting("popup")}
              className={`flex items-center justify-between rounded-lg border p-2 text-xs font-bold transition ${
                notifSettings.popup
                  ? "border-indigo bg-white text-navy shadow-sm"
                  : "border-slate-200 bg-slate-100/60 text-muted"
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Bell
                  className={`size-3.5 ${
                    notifSettings.popup ? "text-indigo" : "text-muted"
                  }`}
                />
                <span>การแจ้งเตือน Pop-up</span>
              </div>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  notifSettings.popup
                    ? "bg-ok/20 text-ok"
                    : "bg-slate-200 text-muted"
                }`}
              >
                {notifSettings.popup ? "เปิด" : "ปิด"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleSetting("sound")}
              className={`flex items-center justify-between rounded-lg border p-2 text-xs font-bold transition ${
                notifSettings.sound
                  ? "border-indigo bg-white text-navy shadow-sm"
                  : "border-slate-200 bg-slate-100/60 text-muted"
              }`}
            >
              <div className="flex items-center gap-1.5">
                {notifSettings.sound ? (
                  <Volume2 className="size-3.5 text-indigo" />
                ) : (
                  <VolumeX className="size-3.5 text-muted" />
                )}
                <span>เสียงแจ้งเตือน</span>
              </div>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  notifSettings.sound
                    ? "bg-ok/20 text-ok"
                    : "bg-slate-200 text-muted"
                }`}
              >
                {notifSettings.sound ? "เปิด" : "ปิด"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleSetting("vibrate")}
              className={`flex items-center justify-between rounded-lg border p-2 text-xs font-bold transition ${
                notifSettings.vibrate
                  ? "border-indigo bg-white text-navy shadow-sm"
                  : "border-slate-200 bg-slate-100/60 text-muted"
              }`}
            >
              <div className="flex items-center gap-1.5">
                <Smartphone
                  className={`size-3.5 ${
                    notifSettings.vibrate ? "text-indigo" : "text-muted"
                  }`}
                />
                <span>การสั่น (Vibrate)</span>
              </div>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  notifSettings.vibrate
                    ? "bg-ok/20 text-ok"
                    : "bg-slate-200 text-muted"
                }`}
              >
                {notifSettings.vibrate ? "เปิด" : "ปิด"}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* คอลัมน์ซ้าย-ขวา: สแกนซองยา AI + ฟอร์มตั้งเวลาเตือน */}
      <div className="grid gap-4 xl:grid-cols-2">
        {/* ส่วนสแกนซองยาด้วย AI (เป้าหมาย Tour #tour-med-ocr) */}
        <section id="tour-med-ocr" className="card space-y-3 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Sparkles className="size-4 text-indigo" />
            <h2 className="h2 !mb-0 !text-sm">
              ถ่ายภาพ / แนบรูปฉลากยาด้วย AI
            </h2>
          </div>

          <input
            type="file"
            accept="image/*"
            capture="environment"
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn flex-1 justify-center !min-h-0 !py-2 !text-xs"
            >
              <Camera className="size-3.5" />
              <span>เปิดกล้องถ่ายซองยา</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="btn-soft flex-1 justify-center !min-h-0 !py-2 !text-xs"
            >
              <Upload className="size-3.5" />
              <span>แนบรูปภาพจากคลัง</span>
            </button>
          </div>

          {previewImg && (
            <div className="relative mt-2 overflow-hidden rounded-xl border border-slate-200">
              <img
                src={previewImg}
                alt="รูปภาพซองยา"
                className="h-40 w-full object-cover"
              />
              {isScanning && (
                <div className="absolute inset-0 flex items-center justify-center bg-navy/70 text-xs font-bold text-white backdrop-blur-sm">
                  <Sparkles className="mr-1.5 size-4 animate-spin" />
                  AI กำลังวิเคราะห์ข้อความบนฉลากยาอย่างละเอียด...
                </div>
              )}
            </div>
          )}

          {/* กล่องแจ้งเตือนสีแดงเมื่อรูปภาพไม่ใช่ฉลากยาหรือสแกนไม่สำเร็จ */}
          {scanWarning && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger/30 bg-danger-soft p-3 text-xs font-bold text-danger"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-danger" />
              <span>{scanWarning}</span>
            </div>
          )}

          {rawOcrText && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-muted">
              <p className="mb-0.5 font-bold text-navy">
                ข้อความที่ AI สแกนได้จากฉลาก (ไม่บิดเบือนเนื้อหา):
              </p>
              <p className="font-mono italic text-ink">{rawOcrText}</p>
            </div>
          )}
        </section>

        {/* ฟอร์มกรอกและบันทึกตารางยา (เป้าหมาย Tour #tour-med-form) */}
        <form
          id="tour-med-form"
          onSubmit={handleAddMedication}
          className="card space-y-3 text-xs"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
            <Pill className="size-4 text-indigo" />
            <h2 className="h2 !mb-0 !text-sm">
              ข้อมูลยาและตั้งเวลาเตือน
            </h2>
          </div>

          <label className="block text-xs font-bold text-navy">
            ชื่อยา / ตัวยาสำคัญ *
            <input
              type="text"
              required
              value={medName}
              onChange={(e) => setMedName(e.target.value)}
              placeholder="เช่น พาราเซตามอล 500mg, ยาลดความดัน"
              className="field mt-1 !min-h-0 !py-2 !text-xs font-normal"
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block text-xs font-bold text-navy">
              ขนาดรับประทาน *
              <input
                type="text"
                required
                value={dosage}
                onChange={(e) => setDosage(e.target.value)}
                placeholder="เช่น 1 เม็ด, 10 ml"
                className="field mt-1 !min-h-0 !py-2 !text-xs font-normal"
              />
            </label>

            <label className="block text-xs font-bold text-navy">
              เวลาเริ่มมื้อแรก
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="field mt-1 !min-h-0 !py-2 !text-xs font-normal"
              />
            </label>
          </div>

          <label className="block text-xs font-bold text-navy">
            เตือนทุกกี่ชั่วโมง (ความถี่การกิน) *
            <select
              value={frequencyHours}
              onChange={(e) => setFrequencyHours(Number(e.target.value))}
              className="field mt-1 !min-h-0 !py-2 !text-xs font-normal"
            >
              <option value={4}>ทุก 4 ชั่วโมง (6 มื้อ/วัน)</option>
              <option value={6}>ทุก 6 ชั่วโมง (4 มื้อ/วัน)</option>
              <option value={8}>
                ทุก 8 ชั่วโมง (3 มื้อ/วัน - เช้า/กลางวัน/เย็น)
              </option>
              <option value={12}>ทุก 12 ชั่วโมง (2 มื้อ/วัน - เช้า/เย็น)</option>
              <option value={24}>ทุก 24 ชั่วโมง (วันละ 1 ครั้ง)</option>
            </select>
          </label>

          <label className="block text-xs font-bold text-navy">
            คำแนะนำเพิ่มเติม / ข้อควรระวัง
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="เช่น รับประทานหลังอาหารทันที ดื่มน้ำตามมากๆ"
              className="field mt-1 !min-h-0 !py-2 !text-xs font-normal"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="btn w-full justify-center !min-h-0 !py-2 !text-xs disabled:opacity-60"
          >
            <Check className="size-4" />
            <span>{saving ? "กำลังบันทึก..." : "บันทึกตารางเตือนกินยา"}</span>
          </button>
        </form>
      </div>

      {/* รายการยาที่ตั้งเตือนไว้ (เป้าหมาย Tour #tour-med-list) */}
      <section id="tour-med-list" className="card text-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-2">
          <Clock className="size-4 text-indigo" />
          <h2 className="h2 !mb-0 !text-sm">
            รายการยาที่ตั้งเตือนไว้ ({medList.length})
          </h2>
        </div>

        {medList.length > 0 ? (
          <div className="mt-3 space-y-2">
            {medList.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3"
              >
                <div className="flex items-start gap-2.5">
                  {item.previewUrl ? (
                    <img
                      src={item.previewUrl}
                      alt={item.name}
                      className="size-10 rounded-lg border border-slate-200 object-cover"
                    />
                  ) : (
                    <div className="flex size-10 items-center justify-center rounded-lg bg-indigo-soft text-indigo">
                      <Pill className="size-4" />
                    </div>
                  )}
                  <div>
                    <h3 className="text-xs font-bold text-navy">{item.name}</h3>
                    <p className="text-[11px] text-muted">
                      ทานครั้งละ{" "}
                      <span className="font-bold text-navy">{item.dosage}</span>{" "}
                      · เตือนทุกๆ{" "}
                      <span className="font-bold text-indigo">
                        {item.frequencyHours} ชั่วโมง
                      </span>{" "}
                      (เริ่ม {item.startTime} น.)
                    </p>
                    {item.timeSlots.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {item.timeSlots.map((slot, i) => (
                          <span
                            key={i}
                            className="rounded bg-indigo-soft px-1.5 py-0.5 text-[10px] font-bold text-navy"
                          >
                            {slot} น.
                          </span>
                        ))}
                      </div>
                    )}
                    {item.instructions && (
                      <p className="mt-1 text-[11px] font-medium text-ink">
                        คำแนะนำ: {item.instructions}
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteMed(item.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-danger/30 bg-danger-soft px-2 py-1 text-[11px] font-bold text-danger transition hover:bg-danger hover:text-white"
                >
                  <Trash2 className="size-3" />
                  <span>ลบการเตือน</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2.5 text-xs text-muted">ยังไม่มีรายการยาที่ตั้งเตือนไว้</p>
        )}
      </section>
    </Shell>
  );
}