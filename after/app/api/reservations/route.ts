import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { calcTotalPrice, todayInSeoul, validateReservation } from "@/lib/validation";

const MAX_PER_PHONE_PER_DAY = 3;

/** 공개 예약 접수. 관리자 목록 조회는 이 API에 없다 (서버 컴포넌트에서 권한 확인 후 직접 조회). */
export async function POST(req: Request) {
  const parsed = validateReservation(await req.json().catch(() => null), todayInSeoul());
  if (!parsed.ok) return NextResponse.json({ errors: parsed.errors }, { status: 400 });
  const input = parsed.value;
  const db = createAdminClient();

  // 같은 번호로 하루 3건 넘게 접수하지 못하게 한다 (장난 예약·스팸 방지 1차선)
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await db
    .from("reservations")
    .select("id", { count: "exact", head: true })
    .eq("phone", input.phone)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_PER_PHONE_PER_DAY)
    return NextResponse.json({ error: "같은 번호로는 하루 3건까지 예약할 수 있어요." }, { status: 429 });

  // 금액은 DB 단가로 서버에서 계산한다
  const { data: cls } = await db
    .from("classes")
    .select("price")
    .eq("id", input.classId)
    .eq("active", true)
    .maybeSingle();
  if (!cls) return NextResponse.json({ error: "없는 클래스예요." }, { status: 400 });
  const totalPrice = calcTotalPrice(cls.price, input.people);

  // 정원 확인은 DB 트리거(check_capacity)가 잠금을 걸고 한다. 동시에 눌러도 초과되지 않는다.
  const { error } = await db.from("reservations").insert({
    class_id: input.classId,
    date: input.date,
    time: input.time,
    people: input.people,
    name: input.name,
    phone: input.phone,
    total_price: totalPrice,
  });

  if (error) {
    if (error.message.includes("CAPACITY_EXCEEDED"))
      return NextResponse.json({ error: "선택한 시간은 정원이 마감됐어요." }, { status: 409 });
    console.error("reservation insert failed", { code: error.code, message: error.message });
    return NextResponse.json({ error: "예약을 저장하지 못했어요. 잠시 후 다시 시도해 주세요." }, { status: 500 });
  }
  return NextResponse.json({ ok: true, totalPrice }, { status: 201 });
}
