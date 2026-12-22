// Code runs on Wandbox (https://wandbox.org), an external sandbox, never on our own server.
const API = "https://wandbox.org/api";
const LANGS = { python: ["Python", "cpython-3"], cpp: ["C++", "gcc-"], java: ["Java", "openjdk-"] };
let list;

const getJson = async (url, opts) => {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`status ${r.status}`);
  return r.json();
};

export async function runCode(lang, code, tests) {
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
