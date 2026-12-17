"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CancelButton({ id }: { id: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function cancel() {
    if (!confirm("이 예약을 취소할까요?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/reservations/${id}`, { method: "DELETE" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) alert(body.error ?? "취소하지 못했어요.");
    } catch {
      alert("인터넷 연결을 확인한 뒤 다시 시도해 주세요.");
    } finally {
      setBusy(false);
      router.refresh();
    }
  }
  return <button onClick={cancel} disabled={busy}>취소</button>;
}
