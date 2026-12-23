import { scryptSync, randomBytes, timingSafeEqual, createHmac } from "crypto";
import { db } from "./store.js";

export const hashPw = (pw) => { const salt = randomBytes(16).toString("hex"); return salt + ":" + scryptSync(pw, salt, 64).toString("hex"); };
export const checkPw = (pw, stored) => {
  const [salt, hash] = String(stored).split(":");
  const a = Buffer.from(hash || "", "hex"), b = scryptSync(pw, salt || "", 64);
  return a.length === b.length && timingSafeEqual(a, b);
};
const mac = (p) => createHmac("sha256", db.secret).update(p).digest("base64url");
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
export const sign = (uid) => { const now = Math.floor(Date.now() / 1000); const p = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ sub: uid, iat: now, exp: now + 7 * 86400 }); return p + "." + mac(p); };
export const verify = (tok) => {
  try {
    const [h, p, s] = String(tok).split(".");
    const e = mac(h + "." + p);
    if (!s || s.length !== e.length || !timingSafeEqual(Buffer.from(s), Buffer.from(e))) return null;
    const d = JSON.parse(Buffer.from(p, "base64url"));
    return d.exp * 1000 > Date.now() ? db.users.find((u) => u.id === d.sub) || null : null;
  } catch { return null; }
};
