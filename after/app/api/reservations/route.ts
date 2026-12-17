import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { validateReservation } from "@/lib/validation";

/** DB 함수가 올리는 오류 코드 → 사용자 안내 */
const DB_ERRORS: Record<string, { status: number; message: string }> = {
  PHONE_LIMIT: { status: 429, message: "같은 번호로는 하루 3건까지 예약할 수 있어요." },
  CLASS_NOT_FOUND: { status: 400, message: "지금 예약할 수 없는 클래스예요." },
  CAPACITY_EXCEEDED: { status: 409, message: "선택한 시간은 정원이 마감됐어요." },
};

/** 공개 예약 접수. 관리자 목록 조회는 이 API에 없다 (서버 컴포넌트에서 권한 확인 후 직접 조회). */
export async function POST(req: Request) {
  const parsed = validateReservation(await req.json().catch(() => null), new Date());
  if (!parsed.ok) return NextResponse.json({ errors: parsed.errors }, { status: 400 });
  const input = parsed.value;

  // 번호별 하루 3건 제한(F-11), 클래스 확인과 DB 단가로 금액 계산(F-06), 정원 확인(F-07)을
  // DB 함수 create_reservation 이 한 트랜잭션 안에서 잠금을 걸고 처리한다.
  // (API가 건수를 따로 세고 따로 저장하면 동시에 들어온 요청이 둘 다 통과한다)
  const { data, error } = await createAdminClient().rpc("create_reservation", {
    p_class_id: input.classId,
    p_date: input.date,
    p_time: input.time,
    p_people: input.people,
    p_name: input.name,
    p_phone: input.phone,
  });

  if (error) {
    const known = Object.keys(DB_ERRORS).find((code) => error.message.includes(code));
    if (known) return NextResponse.json({ error: DB_ERRORS[known].message }, { status: DB_ERRORS[known].status });
    console.error("reservation insert failed", { code: error.code, message: error.message });
    return NextResponse.json({ error: "예약을 저장하지 못했어요. 잠시 후 다시 시도해 주세요." }, { status: 500 });
  }

  const row = (data as { reservation_id: number; total_price: number }[] | null)?.[0];
  if (!row) {
    console.error("reservation insert returned no row");
    return NextResponse.json({ error: "예약을 저장하지 못했어요. 잠시 후 다시 시도해 주세요." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, totalPrice: row.total_price }, { status: 201 });
}
