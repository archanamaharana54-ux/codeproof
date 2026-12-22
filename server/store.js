// Tiny JSON-file database (server/data.json). Good for local use, not for many users.
import fs from "fs";
import { randomBytes } from "crypto";
const FILE = new URL("./data.json", import.meta.url);
export const db = { users: [], questions: [], rooms: {}, secret: "" };
try { Object.assign(db, JSON.parse(fs.readFileSync(FILE, "utf8"))); } catch {}
if (!db.secret) db.secret = randomBytes(32).toString("hex");
let timer;
export const save = () => {
  clearTimeout(timer);
  timer = setTimeout(() => { try { fs.writeFileSync(FILE, JSON.stringify(db)); } catch (e) { console.log("Save failed:", e.message); } }, 1000);
};
save();
