import { redirect } from "next/navigation";
import { getAdminUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { parsePage } from "@/lib/validation";
import CancelButton from "./cancel-button";
import LogoutButton from "./logout-button";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 50;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  if (!(await getAdminUser())) redirect("/login");

  const page = parsePage((await searchParams).page);
  const from = (page - 1) * PAGE_SIZE;
  // 같은 날짜·시간이 많아도 쪽 경계에서 겹치거나 빠지지 않게 고유한 id까지 정렬한다
  const { data: rows, count, error } = await createAdminClient()
    .from("reservations")
    .select("id, date, time, people, name, phone, total_price, status, classes(name)", { count: "exact" })
    .order("date", { ascending: false })
    .order("time", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  if (error) {
    // 빈 표를 보여 주면 "예약이 없다"로 오해한다
    console.error("admin reservation list failed", { code: error.code, message: error.message });
    return (
      <main>
        <h1>예약 목록</h1>
        <p>예약 목록을 불러오지 못했어요. 잠시 후 새로 고침해 주세요.</p>
        <LogoutButton />
      </main>
    );
  }

  const lastPage = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  return (
    <main>
      <h1>예약 목록</h1>
      <LogoutButton />
      <table>
        <tbody>
          {(rows ?? []).map((r) => (
            <tr key={r.id}>
              <td>{r.date} {r.time.slice(0, 5)}</td>
              <td>{(r.classes as unknown as { name: string } | null)?.name}</td>
              <td>{r.name}</td><td>{r.phone}</td><td>{r.people}명</td>
              <td>{r.total_price.toLocaleString()}원</td><td>{r.status}</td>
              <td>{r.status === "confirmed" && <CancelButton id={r.id} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        {page > 1 && <a href={`?page=${page - 1}`}>이전</a>} {page} / {lastPage}{" "}
        {page < lastPage && <a href={`?page=${page + 1}`}>다음</a>}
      </p>
    </main>
  );
}
