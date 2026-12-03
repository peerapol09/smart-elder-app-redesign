import { NextResponse } from "next/server";
import { requireUser } from "@/lib/supabase/server";
import { notifyCaregivers } from "@/lib/line";
export async function POST(req: Request) {
  const { sb, user, profile } = await requireUser();
  await notifyCaregivers(sb, user.id, `🚨 SOS: คุณ${profile?.full_name} ขอความช่วยเหลือฉุกเฉิน โทร ${profile?.phone_number ?? "-"}`);
  return NextResponse.redirect(new URL("/elder/dashboard?sos=1", req.url), 303);
}
