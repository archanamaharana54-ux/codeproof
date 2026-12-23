import { useEffect, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import { io } from "socket.io-client";
import { PROBLEMS, LANGS, starter } from "./problems";
import Landing from "./Landing";
import InterviewTools from "./InterviewTools";
import VideoCall from "./VideoCall";
import Schedule, { CandidateDashboard } from "./Schedule";
import Analytics from "./Analytics";
import { runTests, injectBug, questionFor, SERVER, api, getToken } from "./runner";

const socket = io(SERVER || undefined);
const MONACO = { javascript: "javascript", python: "python", cpp: "cpp", java: "java" };
const pad = (n) => String(n).padStart(2, "0");
const fmt = (s) => `${Math.floor(s / 60)}:${pad(s % 60)}`;
const clock = (s) => `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
const inviteLink = (id) => `${location.origin}/?room=${id}&role=candidate`;
const titleOf = (id) => PROBLEMS.find((p) => p.id === id)?.title || id;

export default function App() {
  const q = new URLSearchParams(location.search);
  const [screen, setScreen] = useState("home");
  const [user, setUser] = useState(null);
  const [form, setForm] = useState({ roomId: q.get("room") || "", role: "candidate", name: "" });
  useEffect(() => { if (getToken()) api("/auth/me").then((r) => !r.error && setUser(r)); }, []);
  const logout = () => { localStorage.removeItem("cp_token"); setUser(null); setScreen("home"); };
  if (screen === "room") return <Room form={form} />;
  if (screen === "dashboard" && user?.role === "candidate") return <CandidateDashboard user={user} onLogout={logout} onBack={() => setScreen("home")} onJoin={(id) => { setForm({ roomId: id, role: "candidate", name: user.name }); setScreen("room"); }} />;
  if (screen === "dashboard") return user
    ? <Dashboard user={user} onLogout={logout} onBack={() => setScreen("home")} onOpen={(id) => { setForm({ roomId: id, role: "interviewer", name: user.name }); setScreen("room"); }} />
    : <Auth onDone={setUser} onBack={() => setScreen("home")} />;
  return <Landing form={form} setForm={setForm} setScreen={setScreen} user={user} />;
}

function Auth({ onDone, onBack }) {
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [err, setErr] = useState("");
  const go = async () => {
    const r = await api("/auth/" + mode, f);
    if (r.error) return setErr(r.error);
    localStorage.setItem("cp_token", r.token); onDone(r.user);
  };
  return (
    <main className="home"><h1>Code<i>Proof</i></h1>
      <div className="hcard" style={{ maxWidth: 360, margin: "0 auto" }}>
        <div className="tabs"><button className={mode === "login" ? "on" : ""} onClick={() => setMode("login")}>Login</button>
          <button className={mode === "signup" ? "on" : ""} onClick={() => setMode("signup")}>Sign up</button></div>
        {mode === "signup" && <select value={f.role || "interviewer"} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="interviewer">I am an interviewer</option><option value="candidate">I am a candidate</option></select>}
        {mode === "signup" && <input placeholder="Naam" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}
        <input placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <input type="password" placeholder="Password (6+ characters)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} onKeyDown={(e) => e.key === "Enter" && go()} />
        {err && <p className="bad">{err}</p>}
        <button className="run" onClick={go}>{mode === "login" ? "Login" : "Create account"}</button>
        <button className="ghost" onClick={onBack}>Back</button>
      </div>
    </main>
  );
}

const EMPTY_Q = { title: "", level: "Easy", desc: "", example: "", hint: "", tests: [{ i: "", o: "" }] };
function Dashboard({ user, onOpen, onBack, onLogout }) {
  const [tab, setTab] = useState("create");
  const [list, setList] = useState([]);
  const [mine, setMine] = useState([]);
  const [f, setF] = useState({ candidate: "", when: "", pid: PROBLEMS[0].id, lang: "javascript" });
  const [q, setQ] = useState(EMPTY_Q);
  const [qs, setQs] = useState([{ pid: PROBLEMS[0].id, minutes: 10 }]);
  const setCount = (v) => { const n = Math.max(1, Math.min(10, +v || 1)); setQs(Array.from({ length: n }, (_, i) => qs[i] || { pid: PROBLEMS[i % PROBLEMS.length].id, minutes: 10 })); };
  const setRow = (n, k, v) => setQs(qs.map((x, i) => (i === n ? { ...x, [k]: v } : x)));
  const [made, setMade] = useState(null);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState("");
  const [ai, setAi] = useState(null);
  const all = [...PROBLEMS, ...mine];
  const load = () => { api("/interviews").then((r) => Array.isArray(r) && setList(r)); api("/questions").then((r) => Array.isArray(r) && setMine(r)); };
  useEffect(() => { load(); api("/ai/status").then(setAi); const t = setInterval(load, 5000); return () => clearInterval(t); }, []);
  const create = async () => {
    const r = await api("/interviews", { candidate: f.candidate, when: f.when, lang: f.lang, questions: qs.map((x) => ({ problem: all.find((p) => p.id === x.pid), minutes: x.minutes })) });
    if (r.error) return setErr(r.error);
    setErr(""); setMade({ ...r, name: f.candidate || "Candidate" }); load();
  };
  const saveQ = async () => {
    const r = await api("/questions", { ...q, tests: q.tests.filter((t) => t.i.trim() || t.o.trim()).map((t) => [t.i, t.o]) });
    if (r.error) return setErr(r.error);
    setErr(""); setQ(EMPTY_Q); load();
  };
  const setT = (n, k, v) => setQ({ ...q, tests: q.tests.map((t, i) => (i === n ? { ...t, [k]: v } : t)) });
  const copy = (id) => { navigator.clipboard.writeText(inviteLink(id)); setCopied(id); };
  return (
    <main className="dash">
      <header><b className="logo">Code<i>Proof</i></b><span className="chip">{user.name}</span>
        {ai && <span className={"chip " + (ai.enabled ? "okc" : "")}>{ai.enabled ? `AI on (${ai.provider})` : "AI off (no API key found)"}</span>}
        {ai?.lastError && <span className="chip bad" title={ai.lastError}>AI error: {ai.lastError.slice(0, 60)}</span>}
        <div><button onClick={onBack}>Back</button> <button onClick={onLogout}>Logout</button></div></header>
      <div className="tabs">{[["create", "Create interview"], ["past", `Past interviews (${list.length})`], ["stats", "Analytics"], ["schedule", "Schedule"], ["questions", `My questions (${mine.length})`]].map(([k, l]) =>
        <button key={k} className={tab === k ? "on" : ""} onClick={() => { setTab(k); setErr(""); }}>{l}</button>)}</div>
      {err && <p className="bad">{err}</p>}
      {tab === "create" && <section>
        <div className="form">
          <input placeholder="Candidate name" value={f.candidate} onChange={(e) => setF({ ...f, candidate: e.target.value })} />
          <input type="datetime-local" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })} />
          <label>Number of questions (1-10) <input type="number" min="1" max="10" value={qs.length} onChange={(e) => setCount(e.target.value)} /></label>
          {qs.map((x, n) => <div key={n} className="row">
            <b>Q{n + 1}</b>
            <select style={{ flex: 1 }} value={x.pid} onChange={(e) => setRow(n, "pid", e.target.value)}>{all.map((p) => <option key={p.id} value={p.id}>{p.title} ({p.level})</option>)}</select>
            <label><input type="number" min="1" max="180" style={{ width: 80 }} value={x.minutes} onChange={(e) => setRow(n, "minutes", e.target.value)} /> min</label>
          </div>)}
          <select value={f.lang} onChange={(e) => setF({ ...f, lang: e.target.value })}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          <button className="run" onClick={create}>Create interview</button>
        </div>
        {made && <div className="hint"><b>Interview ready: {made.name}</b><p><small>{inviteLink(made.roomId)}</small></p>
          <button onClick={() => copy(made.roomId)}>{copied === made.roomId ? "Copied" : "Copy invite link"}</button>{" "}
          <button className="run" onClick={() => onOpen(made.roomId)}>Start interview</button></div>}
      </section>}
      {tab === "past" && <section>
        {list.length === 0 && <p>No interviews yet.</p>}
        {list.map((i) => (
          <div key={i.roomId} className="case row">
            <span><b>{i.candidate}</b> <small>{i.when ? new Date(i.when).toLocaleString() : "no time set"}</small><br />
              <small>{i.title}, {LANGS[i.lang]}, {i.solved ? "solved" : i.events ? "in progress" : "not started"}</small></span>
            <span><button onClick={() => copy(i.roomId)}>{copied === i.roomId ? "Copied" : "Invite link"}</button> <button onClick={() => onOpen(i.roomId)}>Open</button></span>
          </div>))}
      </section>}
      {tab === "schedule" && <Schedule list={list} reload={load} />}
      {tab === "stats" && <Analytics list={list} />}
      {tab === "questions" && <section>
        <h3>Create a new question</h3>
        <div className="form">
          <input placeholder="Title (e.g. Sum of digits)" value={q.title} onChange={(e) => setQ({ ...q, title: e.target.value })} />
          <select value={q.level} onChange={(e) => setQ({ ...q, level: e.target.value })}><option>Easy</option><option>Medium</option><option>Hard</option></select>
          <textarea placeholder="Question description" value={q.desc} onChange={(e) => setQ({ ...q, desc: e.target.value })} />
          <input placeholder="Input format (shown in the starter code), e.g. One line: n" value={q.hint} onChange={(e) => setQ({ ...q, hint: e.target.value })} />
          <textarea placeholder={"Example (optional)\nInput:\n12\n\nOutput:\n3"} value={q.example} onChange={(e) => setQ({ ...q, example: e.target.value })} />
          <b>Test cases (input is passed through stdin)</b>
          {q.tests.map((t, n) => <div key={n} className="row"><textarea style={{ flex: 1, minHeight: 50 }} placeholder="Input" value={t.i} onChange={(e) => setT(n, "i", e.target.value)} />
            <input style={{ flex: 1 }} placeholder="Expected output" value={t.o} onChange={(e) => setT(n, "o", e.target.value)} /></div>)}
          <div className="row"><button onClick={() => q.tests.length < 10 && setQ({ ...q, tests: [...q.tests, { i: "", o: "" }] })}>+ Test case</button>
            <button className="run" onClick={saveQ}>Save question</button></div>
          <small>Note: test cases are also present in the candidate's browser, so this is meant for practice, not secure exams.</small>
        </div>
        {mine.map((p) => <div key={p.id} className="case row"><span><b>{p.title}</b> <small>{p.level}, {p.tests.length} tests</small></span>
          <button onClick={async () => { await api("/questions/delete", { id: p.id }); load(); }}>Delete</button></div>)}
      </section>}
    </main>
  );
}

function Room({ form }) {
  const candidate = form.role === "candidate";
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState(PROBLEMS[0]);
  const [mine, setMine] = useState([]);
  const [err, setErr] = useState("");
  const [lang, setLang] = useState("javascript");
  const [code, setCode] = useState("");
  const [events, setEvents] = useState([]);
  const [members, setMembers] = useState([]);
  const [out, setOut] = useState(null);
  const [running, setRunning] = useState(false);
  const [mid, setMid] = useState("problem");
  const [side, setSide] = useState("chat");
  const [challenge, setChallenge] = useState(null);
  const [followup, setFollowup] = useState(null);
  const [answer, setAnswer] = useState("");
  const [hints, setHints] = useState([]);
  const [card, setCard] = useState(null);
  const [replay, setReplay] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState(false);
  const [secs, setSecs] = useState(0);
  const [tq, setTq] = useState(null);
  const [now, setNow] = useState(Date.now());
  const started = useRef(Date.now());
  const solved = useRef(false);
  const chatEnd = useRef(null);
  const snaps = events.filter((e) => e.type === "code");
  const chats = events.filter((e) => e.type === "chat");
  const t0 = events[0]?.at || 0;
  const at = (e) => "+" + fmt(Math.max(0, Math.round((e.at - t0) / 1000)));
  const all = [...PROBLEMS, ...mine];
  if (!all.some((p) => p.id === problem.id)) all.push(problem);
  useEffect(() => { if (!candidate) api("/questions").then((r) => Array.isArray(r) && setMine(r)); }, []);
  const ctx = { roomId: form.roomId, title: problem.title, desc: problem.desc, lang };

  const reset = () => { started.current = Date.now(); solved.current = false; setOut(null); setChallenge(null); setFollowup(null); setHints([]); setReplay(null); setPlaying(false); };
  const apply = (s) => { setProblem(s.problem); setLang(s.lang); setCode(s.code ?? starter(s.lang, s.problem)); reset(); };

  useEffect(() => {
    const doJoin = () => socket.emit("join", { ...form, token: getToken() }, (room) => {
      if (room.error) return setErr(room.error);
      const p = room.setup?.problem || PROBLEMS[0], l = room.setup?.lang || "javascript";
      setProblem(p); setLang(l); setCode(room.code ?? starter(l, p));
      if (room.timer) setTq({ ...room.timer, end: Date.now() + room.timer.left * 1000 });
      setEvents(room.events); setMembers(room.members); setReady(true);
    });
    socket.on("connect", doJoin);
    if (socket.connected) doJoin();
    socket.on("code", setCode);
    socket.on("setup", apply);
    socket.on("timer", (t) => setTq({ ...t, end: Date.now() + t.left * 1000 }));
    socket.on("members", setMembers);
    socket.on("event", (e) => setEvents((l) => [...l, e]));
    socket.on("followup", (f) => { setFollowup(f); setAnswer(""); setMid("problem"); });
    socket.on("challenge", (c) => { setChallenge(c); setCode(c.code); setAnswer(""); setMid("problem"); started.current = Date.now(); socket.emit("code", c.code); });
    const tick = setInterval(() => (setNow(Date.now()), setSecs(Math.floor((Date.now() - started.current) / 1000))), 1000);
    return () => { socket.removeAllListeners(); clearInterval(tick); };
  }, []);
  useEffect(() => { chatEnd.current?.scrollIntoView({ block: "end" }); }, [chats.length, side]);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setReplay((r) => { const n = (r ?? -1) + 1; if (n >= snaps.length - 1) { setPlaying(false); return snaps.length - 1; } return n; }), 150);
    return () => clearInterval(t);
  }, [playing, snaps.length]);

  const change = (np, nl) => {
    const c = starter(nl, np);
    apply({ problem: np, lang: nl, code: c });
    socket.emit("setup", { problem: np, lang: nl, code: c });
  };
  const edit = (v) => { setCode(v); socket.emit("code", v); };
  const run = async () => {
    setRunning(true); setMid("output");
    const r = await runTests(lang, code, problem);
    setOut(r); setRunning(false);
    if (r.error) return socket.emit("note", "Run error: " + r.error.slice(0, 120));
    const passed = r.cases.filter((c) => c.pass).length;
    socket.emit("note", `Run: ${passed}/${r.cases.length} tests passed`);
    if (passed === r.cases.length) {
      if (challenge && !challenge.fixed) { socket.emit("note", `Bug fixed in ${fmt(secs)}`); setChallenge({ ...challenge, fixed: true }); }
      else if (!challenge && !solved.current) { solved.current = true; socket.emit("note", `Solved "${problem.title}" in ${fmt(secs)}`); }
    }
  };
  const prove = async () => {
    const bad = await injectBug(lang, code, problem);
    if (!bad) return socket.emit("note", "Bug round not possible: the candidate must pass all tests first");
    socket.emit("note", "Bug round started");
    socket.emit("challenge", { code: bad, question: questionFor(code) });
  };
  const getHint = async () => { setBusy("hint"); const r = await api("/ai/hint", { ...ctx, level: hints.length + 1 }); setBusy(""); setHints([...hints, r.error ? "Error: " + r.error : r.hint]); setMid("problem"); };
  const askFollowup = async () => { setBusy("fu"); await api("/ai/followup", ctx); setBusy(""); };
  const getCard = async () => { setBusy("card"); setCard(await api("/ai/scorecard", ctx)); setBusy(""); };
  const send = () => { if (msg.trim()) { socket.emit("chat", msg); setMsg(""); } };
  const onMount = (ed) => ed.onDidPaste((e) => {
    const n = ed.getModel().getValueInRange(e.range).length;
    if (candidate && n > 60) socket.emit("note", `Large paste: ${n} characters`);
  });

  if (err) return <main className="home"><h3 className="bad">{err}</h3><button onClick={() => (location.href = location.pathname)}>Back to home</button></main>;
  if (!ready) return <main className="home"><p>Connecting to the room...</p></main>;
  const total = out?.cases?.length || 0, passed = out?.cases?.filter((c) => c.pass).length || 0;
  return (
    <div className="room">
      <header>
        <b className="logo">Code<i>Proof</i></b>
        <span className="chip">Room {form.roomId}</span>
        <div className="grow" />
        {tq && <span className="chip">Question {tq.idx + 1} of {tq.total}</span>}
        <span className="timer">{tq?.started ? "⏳ " + clock(tq.expired ? 0 : Math.max(0, Math.round((tq.end - now) / 1000))) : clock(secs)}</span>
        {tq && tq.idx < tq.total - 1 && <button onClick={() => confirm("Go to the next question?") && socket.emit("next")}>Next question</button>}
        {candidate && <button disabled={hints.length >= 3 || busy === "hint"} onClick={getHint}>{hints.length >= 3 ? "No more hints" : `Hint ${hints.length + 1}`}</button>}
        {!candidate && <button onClick={() => { navigator.clipboard.writeText(inviteLink(form.roomId)); setCopied(true); }}>{copied ? "Link copied" : "Invite"}</button>}
        <button onClick={() => (location.href = location.pathname)}>Leave</button>
      </header>
      {tq?.expired && !tq.closed && <div className="modal" role="dialog"><div>
        <h2>⏰ Time's up!</h2>
        {tq.idx < tq.total - 1 ? <><p>Question {tq.idx + 1} is over. Move to the next question.</p><button className="run" onClick={() => socket.emit("next")}>Next question →</button></>
          : <><p>That was the last question.</p><button onClick={() => setTq({ ...tq, closed: true })}>Close</button></>}
      </div></div>}
      <section className="pane code">
        <div className="bar">
          <select value={lang} onChange={(e) => change(problem, e.target.value)}>{Object.entries(LANGS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          {!candidate && <select value={problem.id} onChange={(e) => change(all.find((x) => x.id === e.target.value), lang)}>{all.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>}
          {replay !== null && <span className="chip warn">Replay mode</span>}
        </div>
        <Editor theme="vs-dark" language={MONACO[lang]} path={lang} onMount={onMount}
          value={replay === null ? code : snaps[replay]?.data} onChange={replay === null ? edit : undefined}
          options={{ readOnly: replay !== null || (candidate && !!tq?.expired), minimap: { enabled: false }, bracketPairColorization: { enabled: false }, fontSize: 14, scrollBeyondLastLine: false }} />
      </section>
      <section className="pane mid">
        <div className="tabs"><button className={mid === "problem" ? "on" : ""} onClick={() => setMid("problem")}>Problem</button>
          <button className={mid === "output" ? "on" : ""} onClick={() => setMid("output")}>Output {total > 0 && `(${passed}/${total})`}</button>
          {mid === "output" && <button className="ghost" onClick={() => setOut(null)}>Clear</button>}</div>
        <div className="scroll">
          {mid === "problem" && <>
            <h2>{problem.title}</h2><span className="easy">{problem.level}</span>
            <p>{problem.desc}</p><pre>{problem.example}</pre>
            {hints.map((h, i) => <div key={i} className="hint"><b>Hint {i + 1}</b><p>{h}</p></div>)}
            {followup && <div className="challenge"><h3>Follow-up question</h3><p>{followup.question}</p>
              {candidate && <><textarea value={answer} onChange={(e) => setAnswer(e.target.value)} />
                <button onClick={() => { socket.emit("answer", answer); setAnswer(""); setFollowup(null); }}>Send answer</button></>}</div>}
            {challenge && <div className="challenge"><h3>{challenge.fixed ? "Bug fixed" : "There is a bug in the code. Find it."}</h3><p>{challenge.question}</p></div>}
          </>}
          {mid === "output" && <>
            {!out && <p className="muted">Click Run Code to see the results here.</p>}
            {out?.error && <pre className="console bad">{out.error}</pre>}
            {out?.cases.map((c, i) => (
              <div key={i} className={"case " + (c.pass ? "ok" : "bad")}>
                <b>Test {i + 1}: {c.pass ? "Passed" : c.timedOut ? "Time limit exceeded" : "Failed"}</b> <small>{c.ms} ms</small>
                {!c.pass && <pre>{`Input:    ${c.input.replace(/\n/g, " | ")}\nExpected: ${c.expected}\nGot:      ${c.got.trim() || "(nothing printed)"}`}{c.stderr && `\nError:    ${c.stderr}`}</pre>}
              </div>))}
          </>}
        </div>
        <div className="foot"><button className="run" onClick={run} disabled={running || !candidate || tq?.expired}>{running ? "Running..." : "Run Code"}</button>
          {!candidate && <small className="muted">Only the candidate can run code</small>}</div>
      </section>
      <aside className="pane side">
        <VideoCall socket={socket} />
        <InterviewTools socket={socket} candidate={candidate} events={events} code={code} lang={lang} problem={problem} />
        <h3>Participants <span className="chip">{members.length}</span></h3>
        {members.map((m, i) => <div key={i} className="who"><span className="av">{m.name[0]?.toUpperCase()}</span><span>{m.name}<br /><small className="muted">{m.role === "interviewer" ? "Interviewer" : "Candidate"}</small></span></div>)}
        <div className="tabs"><button className={side === "chat" ? "on" : ""} onClick={() => setSide("chat")}>Chat</button>
          {!candidate && <button className={side === "eval" ? "on" : ""} onClick={() => setSide("eval")}>Evaluation</button>}</div>
        {side === "chat" && <>
          <div className="scroll chat">{chats.length === 0 && <p className="muted">No messages yet.</p>}
            {chats.map((c, i) => <p key={i} className={"msg " + c.data.role}><small>{c.data.role}</small><br />{c.data.text}</p>)}<div ref={chatEnd} /></div>
          <input placeholder="Type a message and press Enter" value={msg} onChange={(e) => setMsg(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} />
        </>}
        {side === "eval" && !candidate && <div className="scroll">
          <div className="btns"><button onClick={askFollowup} disabled={busy === "fu"}>AI follow-up</button>
            <button onClick={prove}>Bug round</button>
            <button className="run" onClick={getCard} disabled={busy === "card"}>{busy === "card" ? "Wait..." : "Scorecard"}</button></div>
          {card && (card.error ? <p className="bad">{card.error}</p> : <div className="scard">
            <table><tbody>{[["Problem Solving", "problemSolving"], ["Code Quality", "codeQuality"], ["Time Complexity", "timeComplexity"], ["Edge Cases", "edgeCases"]].map(([l, k]) =>
              <tr key={k}><td>{l}</td><td>{card.scores[k] ?? "N/A"}{card.scores[k] !== null && "/10"}</td></tr>)}
              <tr><td><b>Overall</b></td><td><b>{card.overall ?? "N/A"}</b></td></tr></tbody></table>
            <p>{card.summary}</p>
            <p><small className="muted">Tests {card.facts.testsPassed}/{card.facts.testsTotal}, hints {card.facts.hintsUsed}, large pastes {card.facts.largePastes}. {card.source === "ai" ? "This is AI-assisted feedback, not objective truth." : "Basic score only, no AI feedback."}</small></p></div>)}
          <h3>Code journey</h3>
          <input type="range" min="0" max={Math.max(snaps.length - 1, 0)} value={replay ?? Math.max(snaps.length - 1, 0)} onChange={(e) => { setPlaying(false); snaps.length && setReplay(+e.target.value); }} />
          <p><small className="muted">{snaps.length} snapshots{replay !== null && snaps[replay] ? `, ${replay + 1} (${at(snaps[replay])})` : ""}</small></p>
          <button onClick={() => { setReplay(0); setPlaying(true); }} disabled={snaps.length < 2}>Play</button>{" "}
          <button onClick={() => { setPlaying(false); setReplay(null); }}>Live</button>
          <h3>Key moments</h3>
          {events.filter((e) => e.type === "note").map((e, i) => <p key={i} className="moment"><small>{at(e)}</small><br />{e.data}</p>)}
        </div>}
      </aside>
    </div>
  );
}
