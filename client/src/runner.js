export const SERVER = import.meta.env.VITE_SERVER_URL || (import.meta.env.PROD ? "" : "http://localhost:5000");
const norm = (s) => String(s).trim().split("\n").map((l) => l.trimEnd()).join("\n");

// Python, C++ and Java run on Wandbox (https://wandbox.org), called directly from the browser.
const API = "https://wandbox.org/api";
const LANGS = { python: ["Python", "cpython-3"], cpp: ["C++", "gcc-"], java: ["Java", "openjdk-"] };
let list;

const getJson = async (url, opts) => {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`status ${r.status}`);
  return r.json();
};

async function runRemote(lang, code, tests) {
  const cfg = LANGS[lang];
  if (!cfg) return { error: "Language not supported" };
  // Wandbox saves Java as prog.java, so the class must not be public
  if (lang === "java") code = code.replace(/\bpublic\s+(?=(final\s+)?class\b)/g, "");
  try {
    list ||= await getJson(`${API}/list.json`);
    const compiler = list.find((c) => c.language === cfg[0] && c.name.startsWith(cfg[1]) && !c.name.includes("head"))?.name;
    if (!compiler) return { error: `No ${cfg[0]} compiler available right now` };
    const results = [];
    for (const stdin of tests) {
      const start = Date.now();
      const r = await getJson(`${API}/compile.json`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ compiler, code, stdin }) });
      const failed = String(r.status) !== "0";
      if (failed && r.compiler_error && !r.program_output && !r.program_error && !r.signal) return { error: "Compile error:\n" + r.compiler_error.slice(0, 3000) };
      results.push({
        stdout: (r.program_output || "").slice(0, 20000),
        stderr: (r.program_error || (failed ? r.signal || "Program exited with an error" : "")).slice(0, 3000),
        timedOut: r.signal === "Killed",
        ms: Date.now() - start,
      });
    }
    return { results };
  } catch (e) {
    return { error: "Code runner is not reachable right now, try again (" + e.message + ")" };
  }
}

// JavaScript runs inside a Web Worker (in the browser) with a 2 second limit.
function runJs(code, tests) {
  const src = `onmessage = ({data}) => { const out = [];
    for (const input of data.tests) { const buf = []; const t0 = performance.now();
      try { new Function("input","print","console", data.code)(input, (...a) => buf.push(a.join(" ")), { log: (...a) => buf.push(a.join(" ")) });
        out.push({ stdout: buf.join("\\n"), stderr: "", ms: Math.round(performance.now() - t0) });
      } catch (e) { out.push({ stdout: "", stderr: e.name + ": " + e.message, ms: 0 }); } }
    postMessage({ results: out }); };`;
  const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
  const worker = new Worker(url);
  return new Promise((resolve) => {
    const done = (r) => { clearTimeout(t); worker.terminate(); URL.revokeObjectURL(url); resolve(r); };
    const t = setTimeout(() => done({ error: "Time limit exceeded (2s). Possible infinite loop." }), 2000);
    worker.onmessage = (e) => done(e.data);
    worker.onerror = (e) => done({ error: "Error: " + e.message });
    worker.postMessage({ code, tests });
  });
}

export async function runTests(lang, code, problem) {
  const inputs = problem.tests.map((t) => t[0]);
  let res;
  if (lang === "javascript") res = await runJs(code, inputs);
  else {
    res = await runRemote(lang, code, inputs);
  }
  if (res.error) return { error: res.error, cases: [] };
  const cases = res.results.map((r, i) => ({
    input: problem.tests[i][0], expected: problem.tests[i][1], got: r.stdout, stderr: r.stderr, ms: r.ms,
    pass: !r.timedOut && !r.stderr.trim() && norm(r.stdout) === norm(problem.tests[i][1]),
    timedOut: r.timedOut,
  }));
  return { cases };
}

const MUTATIONS = [[/===?\s*0/, "== 1"], [/\+=/, "-="], [/<(?!=)/, "<="], [/\b0\b(?=\s*[;,)])/, "1"], [/\+(?![+=])/, "-"], [/%/, "/"]];
export async function injectBug(lang, code, problem) {
  for (const [find, swap] of MUTATIONS) {
    const bad = code.replace(find, swap);
    if (bad === code) continue;
    const r = await runTests(lang, bad, problem);
    if (!r.error && r.cases.some((c) => !c.pass)) return bad;
  }
  return null;
}

export function questionFor(code) {
  if (/reduce/.test(code)) return "What happens on an empty array if you remove the initial value of reduce?";
  if (/filter/.test(code)) return "What does the condition inside filter return, and why?";
  if (/for|while/.test(code)) return "What are the time and space complexity of the loop? Explain.";
  return "Explain your approach and one edge case.";
}

export const getToken = () => localStorage.getItem("cp_token") || "";
export const api = (path, body) =>
  fetch(SERVER + path, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", Authorization: "Bearer " + getToken() }, body: body && JSON.stringify(body) })
    .then((x) => x.json()).catch(() => ({ error: "Could not connect to the server" }));
