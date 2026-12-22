import { useState } from "react";
import { runTests } from "./runner";

export default function InterviewTools({ socket, candidate, events, code, lang, problem }) {
  const [text, setText] = useState("");
  const [big, setBig] = useState("O(n)");
  const [hidden, setHidden] = useState("");
  const [result, setResult] = useState("");
  const [report, setReport] = useState(null);
  const speak = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return alert("Voice is not supported in this browser. Please type.");
    const r = new SR(); r.lang = "en-IN";
    r.onresult = (e) => setText((t) => (t + " " + e.results[0][0].transcript).trim());
    r.start();
  };
  const runHidden = async () => {
    const tests = hidden.split("\n").filter((l) => l.includes("=>")).map((l) => l.split("=>").map((x) => x.trim().replace(/\\n/g, "\n")));
    if (!tests.length) return setResult("Write one test per line: input => expected");
    setResult("Running...");
    const r = await runTests(lang, code, { ...problem, tests });
    setResult(r.error || `${r.cases.filter((c) => c.pass).length}/${r.cases.length} hidden tests passed`);
  };
  const start = events[0]?.at || 0;
  const marks = events.filter((e) => e.type === "note" && /paste|Run|Hint|Solved|Time out|Follow-up|Big-O|Explanation|Question/i.test(e.data))
    .map((e) => ({ time: Math.floor((e.at - start) / 60000) + ":" + String(Math.floor((e.at - start) / 1000) % 60).padStart(2, "0"), text: e.data }));

  if (candidate) return (
    <details className="tools"><summary>Explain your solution</summary>
      <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Explain your approach" />
      <button onClick={speak}>🎤 Speak</button>
      <button disabled={!text.trim()} onClick={() => { socket.emit("explain", text); setText(""); }}>Send explanation</button>
      <select value={big} onChange={(e) => setBig(e.target.value)}>{["O(1)", "O(log n)", "O(n)", "O(n log n)", "O(n²)", "O(2ⁿ)"].map((o) => <option key={o}>{o}</option>)}</select>
      <button onClick={() => socket.emit("bigo", big)}>Check my Big-O</button>
    </details>
  );
  return (
    <details className="tools"><summary>Interviewer tools</summary>
      <button onClick={() => socket.emit("whatif")}>What-if challenge</button>
      <textarea value={hidden} onChange={(e) => setHidden(e.target.value)} placeholder="Hidden tests, one per line: input => expected" />
      <button onClick={runHidden}>Run hidden tests</button>
      {result && <small>{result}</small>}
      <button onClick={() => socket.emit("report", setReport)}>Open report</button>
      {report && <div className="modal"><div className="report">
        <h2>CodeProof Report</h2>
        <p>{report.candidate} · {report.title}</p>
        <p><b>Understanding score (AI estimate): {report.understanding ?? "N/A"}/10</b><br />Code score: {report.score ?? "N/A"}/10</p>
        {result && <p>{result}</p>}
        <h3>Coding journey</h3>
        {marks.map((m, i) => <div key={i}><code>{m.time}</code> {m.text}</div>)}
        <button className="noprint" onClick={() => window.print()}>Download PDF</button>
        <button className="noprint" onClick={() => setReport(null)}>Close</button>
      </div></div>}
    </details>
  );
}
