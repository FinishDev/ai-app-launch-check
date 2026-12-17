import "server-only";
import { createAdminClient, createSessionClient } from "@/lib/supabase/server";

/** 로그인했고 admins 테이블에 있는 사용자만 반환한다. 아니면 null. */
export async function getAdminUser() {
  const supabase = await createSessionClient();
  const { data: { user } } = await supabase.auth.getUser(); // 서버에서 토큰을 검증한다
  if (!user) return null;

  const { data, error } = await createAdminClient()
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) {
    // 확인하지 못하면 관리자로 보지 않는다(막는 쪽). 다만 장애는 기록해 "권한 없음"과 구분한다.
    console.error("admin check failed", { code: error.code, message: error.message });
    return null;
  }
  return data ? user : null;
}
