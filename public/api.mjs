import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { getDatabase } from "@netlify/database";

const env = process.env;
const db = getDatabase(env.DATABASE_URL ? { connectionString: env.DATABASE_URL } : undefined);
const q = (text, params) => db.pool.query(text, params);

const USER_RE = /^[A-Za-z0-9_.-]{3,24}$/;
const MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DUMMY = bcrypt.hashSync("dummy-password", 12);
const sha = t => crypto.createHash("sha256").update(t).digest("hex");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sign = (id, pv = 0) => jwt.sign({ uid: id, pv }, env.JWT_SECRET, { expiresIn: "30d" });
const passOk = p => typeof p === "string" && p.length >= 8 && p.length <= 128;

const json = (status, body, headers = {}) => new Response(JSON.stringify(body), {
  status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers },
});
const err = (status, msg) => json(status, { error: msg });
const cookieStr = (req, value, maxAge) =>
  `sid=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}` + (new URL(req.url).protocol === "https:" ? "; Secure" : "");
const login = (req, u, body) => json(200, body, { "Set-Cookie": cookieStr(req, sign(u.id, u.pv), 30 * 86400) });
const getCookie = (req, name) => {
  for (const part of (req.headers.get("cookie") || "").split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) return part.slice(i + 1);
  }
  return "";
};

async function authUser(req) {
  try {
    const { uid, pv } = jwt.verify(getCookie(req, "sid"), env.JWT_SECRET);
    const { rows } = await q("SELECT id, username, email, pv FROM users WHERE id = $1", [uid]);
    const u = rows[0];
    return u && u.pv === (pv || 0) ? u : null;
  } catch { return null; }
}

// IP başına deneme sınırı (veritabanında tutulur; sunucusuz ortamda bellek paylaşılmaz)
async function limited(key, max, windowMs) {
  const now = Date.now();
  if (Math.random() < 0.05) await q("DELETE FROM attempts WHERE ts < $1", [now - 3600e3]);
  const { rows } = await q("SELECT count(*)::int AS n FROM attempts WHERE k = $1 AND ts > $2", [key, now - windowMs]);
  if (rows[0].n >= max) return true;
  await q("INSERT INTO attempts(k, ts) VALUES($1, $2)", [key, now]);
  return false;
}

async function sendMail(to, subject, text) {
  if (!env.RESEND_API_KEY) {
    console.warn("RESEND_API_KEY tanımlı değil, e-posta gönderilmedi.");
    return;
  }
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }),
  });
  if (!r.ok) throw new Error("E-posta gönderilemedi: " + r.status);
}

const okList = a => Array.isArray(a) && a.length <= 20000 && a.every(x => x && typeof x === "object" && typeof x.n === "string" && x.n.length <= 80);

export default async (req, context) => {
  if (!env.JWT_SECRET) return err(500, "Sunucu ayarı eksik (JWT_SECRET).");
  const path = new URL(req.url).pathname.replace(/\/+$/, "");
  const route = `${req.method} ${path}`;
  const ip = context?.ip || req.headers.get("x-nf-client-connection-ip") || "bilinmiyor";

  let body = {};
  if (["POST", "PUT"].includes(req.method)) {
    if (!(req.headers.get("content-type") || "").includes("application/json")) return err(415, "Geçersiz istek.");
    const raw = await req.text();
    if (raw.length > 1_000_000) return err(413, "Veri çok büyük.");
    try { body = JSON.parse(raw || "{}") || {}; } catch { return err(400, "Geçersiz istek."); }
  }

  try {
    switch (route) {
      case "POST /api/register": {
        if (await limited("auth:" + ip, 30, 15 * 60e3)) return err(429, "Çok fazla deneme. Biraz bekleyip tekrar dene.");
        const { username, email, password } = body;
        if (typeof username !== "string" || !USER_RE.test(username)) return err(400, "Kullanıcı adı 3-24 karakter olmalı; harf, rakam, _ . - kullanabilirsin.");
        if (typeof email !== "string" || email.length > 254 || !MAIL_RE.test(email)) return err(400, "Geçerli bir e-posta gir.");
        if (!passOk(password)) return err(400, "Şifre en az 8 karakter olmalı.");
        const hash = await bcrypt.hash(password, 12);
        try {
          const { rows } = await q("INSERT INTO users(username, email, hash) VALUES($1,$2,$3) RETURNING id, pv", [username, email.trim(), hash]);
          return login(req, rows[0], { user: { username } });
        } catch (e) {
          if (e.code === "23505") return err(409, "Bu kullanıcı adı veya e-posta zaten kayıtlı.");
          throw e;
        }
      }

      case "POST /api/login": {
        if (await limited("auth:" + ip, 30, 15 * 60e3)) return err(429, "Çok fazla deneme. Biraz bekleyip tekrar dene.");
        const { login: id, password } = body;
        if (typeof id !== "string" || typeof password !== "string") return err(400, "Bilgileri doldur.");
        const { rows } = await q("SELECT * FROM users WHERE lower(username) = lower($1) OR lower(email) = lower($1)", [id.trim()]);
        const u = rows[0];
        const ok = await bcrypt.compare(password, u ? u.hash : DUMMY);
        if (!u || !ok) return err(401, "Kullanıcı adı/e-posta veya şifre hatalı.");
        return login(req, u, { user: { username: u.username } });
      }

      case "POST /api/logout":
        return json(200, { ok: true }, { "Set-Cookie": cookieStr(req, "", 0) });

      case "POST /api/forgot": {
        if (await limited("forgot:" + ip, 5, 15 * 60e3)) return err(429, "Çok fazla istek. 15 dakika sonra tekrar dene.");
        const generic = json(200, { ok: true });
        const email = body.email;
        if (typeof email !== "string" || !MAIL_RE.test(email.trim())) return generic;
        const { rows } = await q("SELECT id, username, email FROM users WHERE lower(email) = lower($1)", [email.trim()]);
        const u = rows[0];
        if (!u) { await sleep(400 + Math.random() * 400); return generic; } // süre farkından hesap var mı anlaşılmasın
        const token = crypto.randomBytes(32).toString("hex");
        await q("DELETE FROM reset_tokens WHERE user_id = $1 OR expires <= $2", [u.id, Date.now()]);
        await q("INSERT INTO reset_tokens(user_id, token_hash, expires) VALUES($1,$2,$3)", [u.id, sha(token), Date.now() + 3600e3]);
        const base = (env.APP_URL || env.URL || "").replace(/\/+$/, "");
        try {
          await sendMail(u.email, "Şifre sıfırlama",
            `Merhaba ${u.username},\n\nŞifreni sıfırlamak için bu bağlantıyı aç (1 saat geçerli, tek kullanımlık):\n${base}/#reset=${token}\n\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; şifren değişmez.`);
        } catch (e) { console.error(e.message); }
        return generic;
      }

      case "POST /api/reset": {
        if (await limited("auth:" + ip, 30, 15 * 60e3)) return err(429, "Çok fazla deneme. Biraz bekleyip tekrar dene.");
        const { token, password } = body;
        if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return err(400, "Bağlantı geçersiz. Yeni bir bağlantı iste.");
        if (!passOk(password)) return err(400, "Şifre en az 8 karakter olmalı.");
        const hash = await bcrypt.hash(password, 12);
        const c = await db.pool.connect();
        let uid;
        try {
          await c.query("BEGIN");
          const d = await c.query("DELETE FROM reset_tokens WHERE token_hash = $1 AND expires > $2 RETURNING user_id", [sha(token), Date.now()]);
          if (!d.rowCount) { await c.query("ROLLBACK"); return err(400, "Bağlantı geçersiz veya süresi dolmuş. Yeni bir bağlantı iste."); }
          uid = d.rows[0].user_id;
          await c.query("UPDATE users SET hash = $1, pv = pv + 1 WHERE id = $2", [hash, uid]);
          await c.query("DELETE FROM reset_tokens WHERE user_id = $1", [uid]);
          await c.query("COMMIT");
        } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
        const { rows } = await q("SELECT id, username, pv FROM users WHERE id = $1", [uid]);
        return login(req, rows[0], { user: { username: rows[0].username } });
      }

      case "GET /api/me": {
        const u = await authUser(req);
        return u ? json(200, { user: { username: u.username, email: u.email } }) : err(401, "Giriş yapman gerekiyor.");
      }

      case "GET /api/data": {
        const u = await authUser(req);
        if (!u) return err(401, "Giriş yapman gerekiyor.");
        const { rows } = await q("SELECT json FROM user_data WHERE user_id = $1", [u.id]);
        return json(200, { data: rows[0] ? rows[0].json : {} });
      }

      case "PUT /api/data": {
        const u = await authUser(req);
        if (!u) return err(401, "Giriş yapman gerekiyor.");
        const { alis, satis, inp, gunMTL, pus } = body;
        if (!okList(alis) || !okList(satis) || (inp && typeof inp !== "object")) return err(400, "Geçersiz veri.");
        if (gunMTL !== undefined && (!gunMTL || typeof gunMTL !== "object" || Array.isArray(gunMTL))) return err(400, "Geçersiz veri.");
        const gun = Object.fromEntries(Object.entries(gunMTL || {})
          .filter(([k, x]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof x === "number" && x > 0 && x < 1e6)
          .slice(0, 3000));
        const PP = pus && typeof pus === "object" ? pus : {};
        const okN = x => x && typeof x === "object" && typeof x.n === "string" && x.n.length <= 80;
        if ((PP.stok !== undefined && (!Array.isArray(PP.stok) || PP.stok.length > 500 || !PP.stok.every(okN))) || (PP.sat !== undefined && (!Array.isArray(PP.sat) || PP.sat.length > 20000 || !PP.sat.every(okN)))) return err(400, "Geçersiz veri.");
        const nf = x => Number.isFinite(x) && x >= 0 && x < 1e9 ? x : 0;
        const cleanPus = {
          stok: (PP.stok || []).map(x => ({ n: x.n, a: nf(x.a), p: nf(x.p) })),
          sat: (PP.sat || []).map(x => ({ n: x.n, a: nf(x.a), p: nf(x.p), d: /^\d{4}-\d{2}-\d{2}$/.test(x.d) ? x.d : "", mal: nf(x.mal), kur: nf(x.kur), v: Math.min(nf(x.v), .99) }))
        };
        const clean = { alis, satis, gunMTL: gun, pus: cleanPus, inp: Object.fromEntries(Object.entries(inp || {}).slice(0, 40).map(([k, v]) => [String(k).slice(0, 30), String(v).slice(0, 40)])) };
        await q("INSERT INTO user_data(user_id, json) VALUES($1, $2::jsonb) ON CONFLICT (user_id) DO UPDATE SET json = EXCLUDED.json, updated = now()", [u.id, JSON.stringify(clean)]);
        return json(200, { ok: true });
      }

      case "DELETE /api/me": {
        const u = await authUser(req);
        if (!u) return err(401, "Giriş yapman gerekiyor.");
        await q("DELETE FROM users WHERE id = $1", [u.id]);
        return json(200, { ok: true }, { "Set-Cookie": cookieStr(req, "", 0) });
      }

      default:
        return err(404, "Bulunamadı.");
    }
  } catch (e) {
    console.error(e);
    return err(500, "Sunucu hatası.");
  }
};

export const config = { path: "/api/*" };
