import { redirect } from "next/navigation";
import { getAdminUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import CancelButton from "./cancel-button";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 50;

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  if (!(await getAdminUser())) redirect("/login");

  const page = Math.max(1, Number((await searchParams).page) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const { data: rows, count } = await createAdminClient()
    .from("reservations")
    .select("id, date, time, people, name, phone, total_price, status, classes(name)", { count: "exact" })
    .order("date", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);

  const lastPage = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));
  return (
    <main>
      <h1>예약 목록</h1>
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
