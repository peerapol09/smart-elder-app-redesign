"use client";

import { Line } from "react-chartjs-2";
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend,
  type ChartDataset,
} from "chart.js";

// ลงทะเบียน Modular Components ของ Chart.js
ChartJS.register(
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend
);

export type HealthRow = {
  recorded_at: string;
  systolic?: number | null;
  diastolic?: number | null;
  blood_sugar?: number | null;
  [key: string]: unknown;
};

/**
 * กราฟแนวโน้มความดันและน้ำตาลย้อนหลัง
 * - แกนซ้าย (y): ค่าความดัน (systolic / diastolic) หน่วย mmHg
 * - แกนขวา (y2): ค่าระดับน้ำตาลในเลือด หน่วย mg/dL
 */
export default function TrendChart({ rows }: { rows: HealthRow[] }) {
  // สร้างโครงสร้าง Dataset สำหรับ Chart.js
  const createDataset = (
    label: string,
    key: "systolic" | "diastolic" | "blood_sugar",
    color: string,
    axis = "y"
  ): ChartDataset<"line"> => ({
    label,
    data: rows.map((r) => r[key] ?? null),
    borderColor: color,
    backgroundColor: color,
    yAxisID: axis,
    tension: 0.35,
    borderWidth: 3,
    pointRadius: 4,
    pointHoverRadius: 6,
  });

  return (
    <div className="relative h-64 w-full sm:h-80 xl:h-96">
      <Line
        aria-label="กราฟแนวโน้มความดันและน้ำตาล"
        data={{
          labels: rows.map((r) =>
            new Date(r.recorded_at).toLocaleDateString("th-TH", {
              day: "numeric",
              month: "short",
              timeZone: "Asia/Bangkok",
            })
          ),
          datasets: [
            createDataset("ความดันตัวบน (Systolic)", "systolic", "#1b2559"),
            createDataset("ความดันตัวล่าง (Diastolic)", "diastolic", "#4150c8"),
            createDataset("น้ำตาลในเลือด (Blood Sugar)", "blood_sugar", "#9a5b00", "y2"),
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: "bottom",
              labels: {
                font: { size: 13, weight: "bold" },
                usePointStyle: true,
                padding: 16,
              },
            },
            tooltip: {
              padding: 12,
              titleFont: { size: 14, weight: "bold" },
              bodyFont: { size: 13 },
            },
          },
          scales: {
            x: {
              ticks: { font: { size: 12 }, maxTicksLimit: 8 },
              grid: { display: false },
            },
            y: {
              position: "left",
              title: {
                display: true,
                text: "ความดัน (mmHg)",
                font: { size: 12, weight: "bold" },
              },
              ticks: { font: { size: 12 } },
              grid: { color: "#e4e7f4" },
            },
            y2: {
              position: "right",
              title: {
                display: true,
                text: "น้ำตาล (mg/dL)",
                font: { size: 12, weight: "bold" },
              },
              ticks: { font: { size: 12 } },
              grid: { drawOnChartArea: false },
            },
          },
        }}
      />
    </div>
  );
}