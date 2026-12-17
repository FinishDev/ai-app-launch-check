import { createAdminClient } from "@/lib/supabase/server";
import { TIME_SLOTS, MAX_PEOPLE } from "@/lib/validation";
import BookingForm from "./booking-form";

export const dynamic = "force-dynamic";

export default async function BookingPage() {
  // 공개 정보(클래스 이름·가격)만 필요한 컬럼으로 읽는다
  const { data: classes, error } = await createAdminClient()
    .from("classes")
    .select("id, name, price")
    .eq("active", true)
    .order("id");

  if (error) {
    // 빈 목록을 보여 주면 "클래스가 없다"로 오해한다. 장애라고 알리고 원문은 서버 로그에만 남긴다.
    console.error("class list failed", { code: error.code, message: error.message });
    return (
      <main>
        <h1>공방 클래스 예약</h1>
        <p>클래스 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
      </main>
    );
  }

  return (
    <main>
      <h1>공방 클래스 예약</h1>
      <BookingForm classes={classes ?? []} timeSlots={[...TIME_SLOTS]} maxPeople={MAX_PEOPLE} />
    </main>
  );
}
