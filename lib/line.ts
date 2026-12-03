// LINE Notify ปิดบริการเมื่อ 31 มี.ค. 2025 จึงใช้ LINE Messaging API (push message) แทน
export async function pushLine(userIds: string[], text: string) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  if (!token) return;
  await Promise.all(userIds.filter(Boolean).map((to) =>
    fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ to, messages: [{ type: "text", text }] }),
    }).catch(() => null)));
}
export async function notifyCaregivers(sb: any, elderId: string, text: string) {
  const { data: links } = await sb.from("caregiver_links").select("caregiver_id").eq("elder_id", elderId).eq("status", "accepted");
  const ids = (links ?? []).map((l: any) => l.caregiver_id);
  if (!ids.length) return;
  const { data: cg } = await sb.from("profiles").select("line_user_id").in("id", ids);
  await pushLine((cg ?? []).map((p: any) => p.line_user_id), text);
}
