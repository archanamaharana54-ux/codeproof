import { scryptSync, randomBytes, timingSafeEqual, createHmac } from "crypto";
import { db } from "./store.js";

export const hashPw = (pw) => { const salt = randomBytes(16).toString("hex"); return salt + ":" + scryptSync(pw, salt, 64).toString("hex"); };
export const checkPw = (pw, stored) => {
  const [salt, hash] = String(stored).split(":");
  const a = Buffer.from(hash || "", "hex"), b = scryptSync(pw, salt || "", 64);
  return a.length === b.length && timingSafeEqual(a, b);
};
const mac = (p) => createHmac("sha256", db.secret).update(p).digest("base64url");
export const sign = (uid) => { const p = Buffer.from(JSON.stringify({ uid, exp: Date.now() + 7 * 864e5 })).toString("base64url"); return p + "." + mac(p); };
export const verify = (tok) => {
  try {
    const [p, s] = String(tok).split(".");
    const e = mac(p);
    if (!s || s.length !== e.length || !timingSafeEqual(Buffer.from(s), Buffer.from(e))) return null;
    const d = JSON.parse(Buffer.from(p, "base64url"));
    return d.exp > Date.now() ? db.users.find((u) => u.id === d.uid) || null : null;
  } catch { return null; }
};
