import { useEffect, useState } from "react";
import { api } from "./runner";

const CARDS = [["⚡", "Live Code Execution", "Run JavaScript in the browser against test cases and see results instantly."],
  ["🧠", "AI Understanding Check", "Hints and adaptive follow-up questions test whether you understand your own code."],
  ["📊", "Detailed Interview Reports", "Scorecards, code replay and progress analytics for the interviewer."]];
const FAQS = [["Do candidates need an account?", "No. Open the invite link, enter your name and join."],
  ["Which languages are supported?", "JavaScript works everywhere. Python, C++ and Java work when the server runs locally."],
  ["How does the AI check work?", "The interviewer starts a follow-up question, and the next one adapts to your answer. It needs an AI key."]];

export default function Landing({ form, setForm, setScreen, user }) {
  const [tab, setTab] = useState("candidate");
  const [menu, setMenu] = useState(false);
  const [open, setOpen] = useState(0);
  const [ping, setPing] = useState(null);
  useEffect(() => {
    const t = performance.now();
    api("/ai/status").then((r) => !r.error && setPing(Math.round(performance.now() - t)));
    const io = new IntersectionObserver((l) => l.forEach((e) => e.isIntersecting && e.target.classList.add("in")), { threshold: 0.15 });
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  const pick = (t) => { setTab(t); setMenu(false); document.getElementById("home").scrollIntoView({ behavior: "smooth" }); };
  const join = (e) => {
    e.preventDefault();
    if (!form.roomId.trim()) return;
    setForm({ ...form, role: "candidate", roomId: form.roomId.match(/room=(\w+)/)?.[1] || form.roomId.trim() });
    setScreen("room");
  };
  const glow = (e) => { e.currentTarget.style.setProperty("--x", e.clientX + "px"); e.currentTarget.style.setProperty("--y", e.clientY + "px"); };
  const links = <><a href="#home">Home</a><a href="#about">About</a><a href="#faq">FAQ</a></>;
  return (
    <div className="lp" onMouseMove={glow}>
      <div className="fx" aria-hidden="true"><i /><i /><i />{["</>", "{ }", "=>", "( )", "&&", "[ ]"].map((s, n) => <span key={s} style={{ left: `${8 + n * 16}%`, animationDelay: `${-n * 4}s` }}>{s}</span>)}</div>
      <nav>
        <a className="brand" href="#home"><b>&lt;/&gt;</b>CodeProof</a>
        <div className="links">{links}
          <div className="drop"><button onClick={() => setMenu(!menu)} aria-expanded={menu}>Login ▾</button>
            {menu && <div className="menu"><button onClick={() => pick("candidate")}>As a Candidate</button><button onClick={() => pick("interviewer")}>As an Interviewer</button></div>}</div>
        </div>
      </nav>
      <div id="home" className="hero">
        <div className="left">
          <span className="pill"><em />Live Technical Interviews • Powered by AI</span>
          <h1>CodeProof</h1>
          <blockquote>“Write code, then prove you understand it.”</blockquote>
          <div className="feats"><span>⚡ Real-time IDE</span><span>🧠 AI Concept Check</span><span>📊 Instant Reports</span></div>
          <div className="stats"><div><b>No Signup</b><small>for candidates</small></div><div><b>100% Live</b><small>collaboration</small></div></div>
        </div>
        <div className="right">
          <div className="status"><span><em className="g" />{ping === null ? "Connecting…" : "Room Ready"}</span><code>latency: {ping === null ? "…" : `~${ping}ms`}</code></div>
          <div className="glass">
            <div className="seg" data-tab={tab}>{["candidate", "interviewer"].map((t) => <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t[0].toUpperCase() + t.slice(1)}</button>)}</div>
            {tab === "candidate" ? <form onSubmit={join}>
              <label><span>#</span><input className="mono" placeholder="Room ID or invite link" value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })} /></label>
              <label><span>👤</span><input placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              <button className="cta" disabled={!form.roomId.trim()}>Join interview →</button>
            </form> : <div>
              <p>{user ? `Welcome, ${user.name}!` : "Welcome! Log in or sign up to create interviews."}</p>
              <button className="cta" onClick={() => setScreen("dashboard")}>Open dashboard →</button>
            </div>}
          </div>
        </div>
      </div>
      <section id="about"><h2>About</h2><div className="grid">{CARDS.map(([i, t, d]) => <article key={t} className="glass reveal"><span>{i}</span><h3>{t}</h3><p>{d}</p></article>)}</div></section>
      <section id="faq"><h2>FAQ</h2>{FAQS.map(([q, a], n) => <div key={q} className={"qa" + (open === n ? " open" : "")}>
        <button onClick={() => setOpen(open === n ? -1 : n)} aria-expanded={open === n}>{q}<span>+</span></button><div><p>{a}</p></div></div>)}</section>
      <footer><b>CodeProof</b><small>Write code, then prove you understand it.</small><div>{links}</div></footer>
    </div>
  );
}
