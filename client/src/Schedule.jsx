import { useEffect, useState } from "react";
import { api } from "./runner";

const box = "rounded-xl border border-amber-500/20 p-3 mb-3 flex flex-col gap-2 md:flex-row md:items-center";

export default function Schedule({ list, reload }) {
  const [msg, setMsg] = useState("");
  const save = async (e, roomId) => {
    e.preventDefault();
    const f = e.target.elements;
    const r = await api("/schedule", { roomId, email: f.email.value, when: f.when.value });
    setMsg(r.error || "Saved"); reload();
  };
  const cancel = async (roomId) => { await api("/schedule", { roomId, cancel: true }); setMsg("Booking cancelled"); reload(); };
  return (
    <section>
      <p>{msg}</p>
      {list.map((i) => (
        <form key={i.roomId} className={box} onSubmit={(e) => save(e, i.roomId)}>
          <b className="flex-1">{i.candidate} · {i.title}</b>
          <input name="email" type="email" placeholder="Candidate email" defaultValue={i.candidateEmail} required />
          <input name="when" type="datetime-local" defaultValue={i.when} required />
          <button>Book</button>
          {i.candidateEmail && <button type="button" onClick={() => cancel(i.roomId)}>Cancel</button>}
        </form>
      ))}
      {!list.length && <p>Create an interview first.</p>}
    </section>
  );
}

export function CandidateDashboard({ user, onJoin, onLogout, onBack }) {
  const [list, setList] = useState([]);
  useEffect(() => { api("/my-interviews").then((r) => Array.isArray(r) && setList(r)); }, []);
  return (
    <main className="mx-auto max-w-2xl p-4">
      <div className="flex gap-2 items-center mb-4"><h2 className="flex-1">{user.name}’s interviews</h2><button onClick={onBack}>Home</button><button onClick={onLogout}>Logout</button></div>
      {list.map((i) => (
        <div key={i.roomId} className={box}>
          <div className="flex-1"><b>{i.title}</b><br /><small>{i.when ? new Date(i.when).toLocaleString() : "Time not set"} · {i.lang}</small></div>
          <button className="run" onClick={() => onJoin(i.roomId)}>Join</button>
        </div>
      ))}
      {!list.length && <p>No interview is booked for {user.email} yet.</p>}
    </main>
  );
}
