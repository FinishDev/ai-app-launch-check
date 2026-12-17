"use client";

import { useRouter } from "next/navigation";

export default function CancelButton({ id }: { id: number }) {
  const router = useRouter();
  async function cancel() {
    if (!confirm("이 예약을 취소할까요?")) return;
    const res = await fetch(`/api/reservations/${id}`, { method: "DELETE" });
    if (!res.ok) alert("취소하지 못했어요.");
    router.refresh();
  }
  return <button onClick={cancel}>취소</button>;
}
