import { spawn } from "child_process";
import fs from "fs/promises";
import os from "os";
import path from "path";

const win = process.platform === "win32";
const LANGS = {
  python: { file: "main.py", run: [win ? "python" : "python3", "main.py"] },
  cpp: { file: "main.cpp", compile: ["g++", "main.cpp", "-O2", "-o", "main.exe"], run: ["main.exe"] },
  java: { file: "Main.java", compile: ["javac", "Main.java"], run: ["java", "Main"] },
};
const NAMES = { python: "Python", cpp: "g++ (C++)", java: "Java JDK (javac)" };

function exec(cmd, args, cwd, stdin = "", timeout = 3000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const full = cmd === "main.exe" ? path.join(cwd, cmd) : cmd;
    const p = spawn(full, args, { cwd });
    let stdout = "", stderr = "", timedOut = false;
    const t = setTimeout(() => { timedOut = true; p.kill("SIGKILL"); }, timeout);
    p.stdout.on("data", (d) => { if (stdout.length < 20000) stdout += d; });
    p.stderr.on("data", (d) => { if (stderr.length < 20000) stderr += d; });
    p.stdin.on("error", () => {});
    p.stdin.end(stdin);
    p.on("error", (e) => { clearTimeout(t); resolve({ missing: e.code === "ENOENT", stdout, stderr: e.message, ms: 0 }); });
    p.on("close", () => { clearTimeout(t); resolve({ stdout, stderr, timedOut, ms: Date.now() - start }); });
  });
}

// WARNING: runs code directly on this computer. Use only for local practice.
export async function runCode(lang, code, tests) {
  const cfg = LANGS[lang];
  if (!cfg) return { error: "Language not supported" };
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "cp-"));
  try {
    await fs.writeFile(path.join(dir, cfg.file), code);
    if (cfg.compile) {
      const c = await exec(cfg.compile[0], cfg.compile.slice(1), dir, "", 15000);
      if (c.missing) return { error: `${NAMES[lang]} is not installed on this computer.` };
      if (c.stderr.trim() || c.timedOut) return { error: "Compile error:\n" + (c.stderr || "timeout") };
    }
    const results = [];
    for (const input of tests) {
      const r = await exec(cfg.run[0], cfg.run.slice(1), dir, input);
      if (r.missing) return { error: `${NAMES[lang]} is not installed on this computer.` };
      results.push(r);
    }
    return { results };
  } finally { fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}
