"use client";

import { useState } from "react";

type ClassItem = { id: number; name: string; price: number };

export default function BookingForm(props: { classes: ClassItem[]; timeSlots: string[]; maxPeople: number }) {
  const [classId, setClassId] = useState<number>();
  const [date, setDate] = useState("");
  const [time, setTime] = useState(props.timeSlots[0]);
  const [people, setPeople] = useState(1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);

  const selected = props.classes.find((c) => c.id === classId);
  // 화면에 보여 주기만 한다. 실제 금액은 서버가 DB 가격으로 다시 계산한다.
  const previewPrice = (selected?.price ?? 0) * people;

  async function submit() {
    setSending(true);
    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ classId, date, time, people, name, phone }),
    });
    const body = await res.json().catch(() => ({}));
    setMessage(res.ok ? `예약 완료! 결제 금액 ${body.totalPrice.toLocaleString()}원` : (body.errors ?? [body.error]).join(" "));
    setSending(false);
  }

  return (
    <div>
      <select onChange={(e) => setClassId(Number(e.target.value))} defaultValue="">
        <option value="" disabled>클래스 선택</option>
        {props.classes.map((c) => (
          <option key={c.id} value={c.id}>{c.name} ({c.price.toLocaleString()}원)</option>
        ))}
      </select>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <select value={time} onChange={(e) => setTime(e.target.value)}>
        {props.timeSlots.map((t) => <option key={t}>{t}</option>)}
      </select>
      <input type="number" min={1} max={props.maxPeople} value={people} onChange={(e) => setPeople(Number(e.target.value))} />
      <input placeholder="이름" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
      <input placeholder="휴대폰 번호" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      <p>예상 금액: {previewPrice.toLocaleString()}원</p>
      <button onClick={submit} disabled={sending}>예약하기</button>
      <p>{message}</p>
    </div>
  );
}
