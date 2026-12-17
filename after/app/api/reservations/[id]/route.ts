import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";

/** 관리자만 예약을 취소할 수 있다. 기록을 지우지 않고 상태만 바꾼다. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getAdminUser())) return NextResponse.json({ error: "권한이 없어요." }, { status: 401 });

  const raw = (await params).id;
  const id = /^\d{1,15}$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });

  // 실제로 바뀐 행을 돌려받아, 없는 예약·이미 취소된 예약을 성공으로 답하지 않는다
  const { data, error } = await createAdminClient()
    .from("reservations")
    .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "confirmed")
    .select("id");
  if (error) {
    console.error("reservation cancel failed", { id, code: error.code, message: error.message });
    return NextResponse.json({ error: "취소하지 못했어요." }, { status: 500 });
  }
  if (!data || data.length === 0)
    return NextResponse.json({ error: "없는 예약이거나 이미 취소된 예약이에요." }, { status: 404 });
  return NextResponse.json({ ok: true });
}
