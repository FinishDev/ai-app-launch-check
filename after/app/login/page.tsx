"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase/browser";

// 관리자 계정은 Supabase Auth에서 만들고, admins 테이블에 user_id를 넣어야 관리자 페이지가 열린다.
export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function login() {
    const { error } = await createBrowserSupabase().auth.signInWithPassword({ email, password });
    if (error) return setMessage("이메일 또는 비밀번호를 확인해 주세요.");
    router.push("/admin");
    router.refresh();
  }

  return (
    <main>
      <h1>관리자 로그인</h1>
      <input type="email" placeholder="이메일" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input type="password" placeholder="비밀번호" value={password} onChange={(e) => setPassword(e.target.value)} />
      <button onClick={login}>로그인</button>
      <p>{message}</p>
    </main>
  );
}
