"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type ClassItem = { id: number; name: string; price: number; capacity: number };

export default function BookingPage() {
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [classId, setClassId] = useState<number>();
  const [date, setDate] = useState("");
  const [time, setTime] = useState("14:00");
  const [people, setPeople] = useState(1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    supabase.from("classes").select("*").then(({ data }) => setClasses(data ?? []));
  }, []);

  const selected = classes.find((c) => c.id === classId);
  const totalPrice = (selected?.price ?? 0) * people;

  async function submit() {
    // 정원 확인
    const { data: existing } = await supabase
      .from("reservations")
      .select("people")
      .eq("class_id", classId)
      .eq("date", date)
      .eq("time", time);
    const booked = (existing ?? []).reduce((sum, r) => sum + r.people, 0);
    if (selected && booked + people > selected.capacity) {
      setMessage("정원이 가득 찼어요");
      return;
    }

    const { error } = await supabase.from("reservations").insert({
      class_id: classId,
      date,
      time,
      people,
      name,
      phone,
      total_price: totalPrice,
    });
    setMessage(error ? `오류: ${error.message} (${error.details})` : "예약 완료!");
  }

  return (
    <main>
      <h1>공방 클래스 예약</h1>
      <select onChange={(e) => setClassId(Number(e.target.value))} defaultValue="">
        <option value="" disabled>클래스 선택</option>
        {classes.map((c) => (
          <option key={c.id} value={c.id}>{c.name} ({c.price.toLocaleString()}원)</option>
        ))}
      </select>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
      <input type="number" value={people} onChange={(e) => setPeople(Number(e.target.value))} />
      <input placeholder="이름" value={name} onChange={(e) => setName(e.target.value)} />
      <input placeholder="전화번호" value={phone} onChange={(e) => setPhone(e.target.value)} />
      <p>결제 금액: {totalPrice.toLocaleString()}원</p>
      <button onClick={submit}>예약하기</button>
      <p>{message}</p>
    </main>
  );
}
