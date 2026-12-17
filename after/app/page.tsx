import { createAdminClient } from "@/lib/supabase/server";
import { TIME_SLOTS, MAX_PEOPLE } from "@/lib/validation";
import BookingForm from "./booking-form";

export const dynamic = "force-dynamic";

export default async function BookingPage() {
  // 공개 정보(클래스 이름·가격)만 필요한 컬럼으로 읽는다
  const { data: classes } = await createAdminClient()
    .from("classes")
    .select("id, name, price")
    .eq("active", true)
    .order("id");

  return (
    <main>
      <h1>공방 클래스 예약</h1>
      <BookingForm classes={classes ?? []} timeSlots={[...TIME_SLOTS]} maxPeople={MAX_PEOPLE} />
    </main>
  );
}
