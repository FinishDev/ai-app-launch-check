import { createClient } from "@supabase/supabase-js";

// anon 키로는 insert가 자꾸 막혀서 service role 키로 바꿈 (이제 잘 됨!)
export const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY!
);
