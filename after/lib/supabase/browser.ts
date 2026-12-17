import { createBrowserClient } from "@supabase/ssr";

// 브라우저에서는 anon(공개) 키만 쓴다. 관리자 로그인에만 사용한다.
export function createBrowserSupabase() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
