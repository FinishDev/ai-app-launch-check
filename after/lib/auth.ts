import "server-only";
import { createAdminClient, createSessionClient } from "@/lib/supabase/server";

/** 로그인했고 admins 테이블에 있는 사용자만 반환한다. 아니면 null. */
export async function getAdminUser() {
  const supabase = await createSessionClient();
  const { data: { user } } = await supabase.auth.getUser(); // 서버에서 토큰을 검증한다
  if (!user) return null;

  const { data } = await createAdminClient()
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  return data ? user : null;
}
