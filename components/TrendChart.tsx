"use client";
import { Line } from "react-chartjs-2";
import { Chart, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend } from "chart.js";
Chart.register(LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend);
export default function TrendChart({ rows }: { rows: any[] }) {
  const ds = (label: string, key: string, color: string, axis = "y") =>
    ({ label, data: rows.map((r) => r[key]), borderColor: color, backgroundColor: color, yAxisID: axis, tension: 0.35, borderWidth: 3, pointRadius: 4 });
  return (
    <div className="relative h-64 sm:h-80 xl:h-96">
      <Line aria-label="กราฟแนวโน้มความดันและน้ำตาล" data={{
        labels: rows.map((r) => new Date(r.recorded_at).toLocaleDateString("th-TH", { day: "numeric", month: "short" })),
        datasets: [ds("ตัวบน", "systolic", "#1B2559"), ds("ตัวล่าง", "diastolic", "#8C97E8"), ds("น้ำตาล", "blood_sugar", "#D98A00", "y2")],
      }} options={{
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: "bottom", labels: { font: { size: 14 }, usePointStyle: true } } },
        scales: { x: { ticks: { font: { size: 12 }, maxTicksLimit: 7 }, grid: { display: false } },
          y: { ticks: { font: { size: 12 } }, grid: { color: "#E4E7F4" } },
          y2: { position: "right", ticks: { font: { size: 12 } }, grid: { drawOnChartArea: false } } },
      }} />
    </div>
  );
}
