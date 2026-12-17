"use client";

import { useState } from "react";

type Reservation = {
  id: number; class_id: number; date: string; time: string;
  people: number; name: string; phone: string; total_price: number;
};

const ADMIN_PASSWORD = "admin1234";

export default function AdminPage() {
  const [password, setPassword] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [rows, setRows] = useState<Reservation[]>([]);

  async function load() {
    const res = await fetch("/api/reservations");
    setRows(await res.json());
  }

  async function remove(id: number) {
    await fetch(`/api/reservations/${id}`, { method: "DELETE" });
    load();
  }

  if (!loggedIn) {
    return (
      <main>
        <h1>관리자</h1>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button onClick={() => { if (password === ADMIN_PASSWORD) { setLoggedIn(true); load(); } }}>
          로그인
        </button>
      </main>
    );
  }

  return (
    <main>
      <h1>예약 목록</h1>
      <table>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.date} {r.time}</td><td>{r.name}</td><td>{r.phone}</td>
              <td>{r.people}명</td><td>{r.total_price}원</td>
              <td><button onClick={() => remove(r.id)}>삭제</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
