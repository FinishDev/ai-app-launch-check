"use client";

import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/browser";

/** 공용 PC에서 관리자 세션이 남지 않게 로그아웃한다 */
export default function LogoutButton() {
  const router = useRouter();
  async function logout() {
    await createBrowserSupabase().auth.signOut();
    router.push("/login");
    router.refresh();
  }
  return <button onClick={logout}>로그아웃</button>;
}
