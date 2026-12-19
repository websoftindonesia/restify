require("dotenv").config();
const fs = require("fs"), path = require("path");
const express = require("express");

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/, DATE = /^\d{4}-\d{2}-\d{2}$/;
const GENDER = ["Perempuan", "Laki-laki", "Tidak ingin menyebut"];
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const LOG_COLS = `to_char(tgl,'YYYY-MM-DD') AS tgl, to_char(tidur,'HH24:MI') AS tidur, to_char(bangun,'HH24:MI') AS bangun,
  kualitas AS kual, aktif_menit AS aktif, COALESCE(catatan,'') AS cat`;
const AKSEN = ["samudra", "senja", "hutan"], MODE = ["auto", "light", "dark"], BLOK = ["galeri", "napas", "komunitas", "faq"], KAT = ["Tidur", "Aktivitas"];
function cleanPrefs(b, old) {
  const o = { ...old };
  if ("panggilan" in b) o.panggilan = str(b.panggilan, 30);
  if ("motto" in b) o.motto = str(b.motto, 80);
  if ("aksen" in b) { if (!AKSEN.includes(b.aksen)) return [null, "Warna aksen tidak valid."]; o.aksen = b.aksen; }
  if ("mode" in b) { if (!MODE.includes(b.mode)) return [null, "Mode tampilan tidak valid."]; o.mode = b.mode; }
  if ("targetTidur" in b) { const t = Number(b.targetTidur); if (!(t >= 5 && t <= 12)) return [null, "Target tidur 5 sampai 12 jam."]; o.targetTidur = Math.round(t * 2) / 2; }
  if ("targetAktif" in b) { const t = parseInt(b.targetAktif, 10); if (!(t >= 0 && t <= 300)) return [null, "Target aktif 0 sampai 300 menit."]; o.targetAktif = t; }
  if (b.blok && typeof b.blok === "object") { o.blok = { ...(old.blok || {}) }; BLOK.forEach(k => { if (k in b.blok) o.blok[k] = !!b.blok[k]; }); }
  return [o, null];
}
const artOf = b => { const k = str(b.kategori, 20), j = str(b.judul, 120), r = str(b.ringkas, 200), i = str(b.isi, 2000); return KAT.includes(k) && j && r && i ? [k, j, r, i] : null; };
const dur = (a, b) => { const m = x => +x.slice(0, 2) * 60 + +x.slice(3, 5); return (((m(b) - m(a)) % 1440) + 1440) % 1440 / 60; };

function createApp({ pool, verify, secret, clientId, adminEmails = [], secure = false } = {}) {
  const app = express();
  app.disable("x-powered-by"); app.set("trust proxy", 1);
  app.use((q, r, n) => { r.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups"); r.set("X-Content-Type-Options", "nosniff"); n(); });
  app.use("/api", (q, r, n) => { r.set("Cache-Control", "no-store"); n(); });
  // Mode tamu tidak pernah menerima catatan atau membuat sesi di server.
  if (!pool || !verify || !secret || !clientId) {
    app.get("/api/config", (q, r) => r.json({ googleClientId: "" }));
    app.get("/api/me", (q, r) => r.json({ user: null }));
    app.use("/api", (q, r) => r.status(503).json({ error: "Layanan akun tidak tersedia. Gunakan mode tamu di perangkat ini." }));
    app.use(express.static(path.join(__dirname, "public")));
    return app;
  }
  const cookieParser = require("cookie-parser"), jwt = require("jsonwebtoken"), rateLimit = require("express-rate-limit");
  app.use(express.json({ limit: "20kb" }), cookieParser());
  // Perlindungan CSRF sederhana: semua permintaan yang mengubah data wajib membawa header khusus
  app.use("/api", (q, r, n) => (["GET", "HEAD"].includes(q.method) || q.get("x-restify") === "1") ? n() : r.status(403).json({ error: "Permintaan ditolak." }));

  const role = u => adminEmails.includes(u.email.toLowerCase()) ? "admin" : "user";
  const pub = u => ({ id: String(u.id), nama: u.nama, email: u.email, foto: u.foto, usia: u.usia, gender: u.gender, kontak: u.kontak, keluhan: u.keluhan, profileDone: u.profile_done, prefs: u.prefs || {}, role: role(u) });
  const h = f => (q, r, n) => f(q, r, n).catch(() => { console.error("Permintaan API gagal.", q.method, q.route?.path); r.status(500).json({ error: "Terjadi kesalahan server." }); });
  const load = async q => {
    const t = q.cookies.rs; if (!t) return null;
    try { const { uid } = jwt.verify(t, secret); return (await pool.query("SELECT * FROM users WHERE id=$1", [uid])).rows[0] || null; } catch (e) { return null; }
  };
  const need = h(async (q, r, n) => { q.user = await load(q); q.user ? n() : r.status(401).json({ error: "Silakan masuk dengan Google." }); });
  const adminOnly = (q, r, n) => role(q.user) === "admin" ? n() : r.status(403).json({ error: "Khusus admin." });

  app.get("/api/config", (q, r) => r.json({ googleClientId: clientId || "" }));
  app.get("/api/me", h(async (q, r) => { const u = await load(q); r.json({ user: u ? pub(u) : null }); }));

  app.post("/api/auth/google", rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false }), h(async (q, r) => {
    let p; try { p = await verify(str(q.body.credential, 5000)); } catch (e) { return r.status(401).json({ error: "Token Google tidak valid." }); }
    if (!p || !p.sub || !p.email || p.email_verified === false) return r.status(401).json({ error: "Email Google belum terverifikasi." });
    const { rows } = await pool.query(
      `INSERT INTO users(google_sub,email,nama,foto,last_login) VALUES($1,$2,$3,$4,now())
       ON CONFLICT (google_sub) DO UPDATE SET email=EXCLUDED.email, foto=EXCLUDED.foto, last_login=now() RETURNING *`,
      [p.sub, p.email.toLowerCase(), str(p.name, 120) || p.email.split("@")[0], str(p.picture, 500) || null]);
    const u = rows[0];
    r.cookie("rs", jwt.sign({ uid: String(u.id) }, secret, { expiresIn: "7d" }), { httpOnly: true, sameSite: "lax", secure, maxAge: 7 * 864e5 });
    r.json({ user: pub(u) });
  }));
  app.post("/api/auth/logout", (q, r) => { r.clearCookie("rs"); r.json({ ok: true }); });

  app.put("/api/profile", need, h(async (q, r) => {
    const b = q.body, nama = str(b.nama, 120), usia = parseInt(b.usia, 10), gender = str(b.gender, 30);
    if (!nama) return r.status(400).json({ error: "Nama wajib diisi." });
    if (!(usia >= 10 && usia <= 80)) return r.status(400).json({ error: "Usia harus 10 sampai 80." });
    if (!GENDER.includes(gender)) return r.status(400).json({ error: "Jenis kelamin tidak valid." });
    if (b.consent !== true && !q.user.consent_at) return r.status(400).json({ error: "Persetujuan penyimpanan data wajib dicentang." });
    const { rows } = await pool.query(
      `UPDATE users SET nama=$2,usia=$3,gender=$4,kontak=$5,keluhan=$6,profile_done=TRUE,consent_at=COALESCE(consent_at,now()) WHERE id=$1 RETURNING *`,
      [q.user.id, nama, usia, gender, str(b.kontak, 40), str(b.keluhan, 300)]);
    r.json({ user: pub(rows[0]) });
  }));

  app.put("/api/prefs", need, h(async (q, r) => {
    const [o, err] = cleanPrefs(q.body || {}, q.user.prefs || {});
    if (err) return r.status(400).json({ error: err });
    const { rows } = await pool.query("UPDATE users SET prefs=$2::jsonb WHERE id=$1 RETURNING *", [q.user.id, JSON.stringify(o)]);
    r.json({ user: pub(rows[0]) });
  }));
  app.delete("/api/me", need, h(async (q, r) => { await pool.query("DELETE FROM users WHERE id=$1", [q.user.id]); r.clearCookie("rs"); r.json({ ok: true }); }));
  app.get("/api/articles", need, h(async (q, r) => {
    r.json((await pool.query("SELECT id::text AS id, kategori, judul, ringkas, isi FROM articles WHERE published ORDER BY id")).rows);
  }));
  app.post("/api/admin/articles", need, adminOnly, h(async (q, r) => {
    const a = artOf(q.body || {}); if (!a) return r.status(400).json({ error: "Kategori, judul, ringkasan, dan isi wajib diisi." });
    r.json((await pool.query("INSERT INTO articles(kategori,judul,ringkas,isi) VALUES($1,$2,$3,$4) RETURNING id::text AS id, kategori, judul, ringkas, isi", a)).rows[0]);
  }));
  app.put("/api/admin/articles/:id", need, adminOnly, h(async (q, r) => {
    const a = artOf(q.body || {}); if (!a || !/^\d+$/.test(q.params.id)) return r.status(400).json({ error: "Data artikel tidak valid." });
    const x = await pool.query("UPDATE articles SET kategori=$1,judul=$2,ringkas=$3,isi=$4 WHERE id=$5 RETURNING id::text AS id, kategori, judul, ringkas, isi", [...a, q.params.id]);
    x.rows[0] ? r.json(x.rows[0]) : r.status(404).json({ error: "Artikel tidak ditemukan." });
  }));
  app.delete("/api/admin/articles/:id", need, adminOnly, h(async (q, r) => {
    if (!/^\d+$/.test(q.params.id)) return r.status(400).json({ error: "ID tidak valid." });
    await pool.query("DELETE FROM articles WHERE id=$1", [q.params.id]); r.json({ ok: true });
  }));
  app.get("/api/logs", need, h(async (q, r) => {
    r.json((await pool.query(`SELECT ${LOG_COLS} FROM sleep_logs WHERE user_id=$1 ORDER BY sleep_logs.tgl DESC LIMIT 365`, [q.user.id])).rows);
  }));
  app.put("/api/logs", need, h(async (q, r) => {
    const b = q.body, kual = parseInt(b.kual, 10), aktif = parseInt(b.aktif, 10);
    const d = DATE.test(b.tgl || "") ? new Date(b.tgl + "T00:00:00Z") : null;
    if (!d || isNaN(d) || d.toISOString().slice(0, 10) !== b.tgl || d.getTime() > Date.now() + 2 * 864e5) return r.status(400).json({ error: "Tanggal tidak valid." });
    if (!HHMM.test(b.tidur || "") || !HHMM.test(b.bangun || "")) return r.status(400).json({ error: "Jam tidur atau bangun tidak valid." });
    if (!(kual >= 1 && kual <= 5)) return r.status(400).json({ error: "Kualitas tidur 1 sampai 5." });
    if (!(aktif >= 0 && aktif <= 600)) return r.status(400).json({ error: "Menit aktif 0 sampai 600." });
    const { rows } = await pool.query(
      `INSERT INTO sleep_logs(user_id,tgl,tidur,bangun,kualitas,aktif_menit,catatan) VALUES($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (user_id,tgl) DO UPDATE SET tidur=EXCLUDED.tidur,bangun=EXCLUDED.bangun,kualitas=EXCLUDED.kualitas,aktif_menit=EXCLUDED.aktif_menit,catatan=EXCLUDED.catatan,updated_at=now()
       RETURNING ${LOG_COLS}`, [q.user.id, b.tgl, b.tidur, b.bangun, kual, aktif, str(b.cat, 120)]);
    r.json(rows[0]);
  }));
  app.delete("/api/logs/:tgl", need, h(async (q, r) => {
    if (!DATE.test(q.params.tgl)) return r.status(400).json({ error: "Tanggal tidak valid." });
    await pool.query("DELETE FROM sleep_logs WHERE user_id=$1 AND tgl=$2", [q.user.id, q.params.tgl]); r.json({ ok: true });
  }));

  app.get("/api/admin/overview", need, adminOnly, h(async (q, r) => {
    const us = (await pool.query("SELECT id,nama,email,usia,gender,keluhan FROM users ORDER BY created_at DESC")).rows;
    const ls = (await pool.query("SELECT user_id, to_char(tidur,'HH24:MI') AS tidur, to_char(bangun,'HH24:MI') AS bangun FROM sleep_logs")).rows;
    const by = {}; ls.forEach(l => (by[l.user_id] = by[l.user_id] || []).push(dur(l.tidur, l.bangun)));
    const avg = a => a && a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    r.json({ totalUsers: us.length, totalLogs: ls.length, avgSleep: avg(ls.map(l => dur(l.tidur, l.bangun))),
      users: us.map(u => ({ id: String(u.id), nama: u.nama, email: u.email, usia: u.usia, gender: u.gender, keluhan: u.keluhan, logs: (by[u.id] || []).length, avgSleep: avg(by[u.id]) })) });
  }));
  app.delete("/api/admin/users/:id", need, adminOnly, h(async (q, r) => {
    if (!/^\d+$/.test(q.params.id)) return r.status(400).json({ error: "ID tidak valid." });
    if (String(q.user.id) === q.params.id) return r.status(400).json({ error: "Tidak bisa menghapus akun sendiri." });
    await pool.query("DELETE FROM users WHERE id=$1", [q.params.id]); r.json({ ok: true });
  }));
  app.use("/api", (q, r) => r.status(404).json({ error: "Tidak ditemukan." }));
  app.use(express.static(path.join(__dirname, "public")));
  return app;
}

async function initDb(pool) {
  await pool.query(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
  if ((await pool.query("SELECT count(*)::int AS n FROM articles")).rows[0].n === 0)
    for (const a of JSON.parse(fs.readFileSync(path.join(__dirname, "seed-articles.json"), "utf8")))
      await pool.query("INSERT INTO articles(kategori,judul,ringkas,isi) VALUES($1,$2,$3,$4)", [a.kategori, a.judul, a.ringkas, a.isi]);
}
module.exports = { createApp, initDb };

async function configureApp() {
  const { DATABASE_URL, GOOGLE_CLIENT_ID = "", SESSION_SECRET = "", ADMIN_EMAILS = "", PGSSL, NODE_ENV } = process.env;
  const missing = [];
  if (!DATABASE_URL?.trim()) missing.push("DATABASE_URL");
  if (!/^\d+(?:-[a-z0-9]+)?\.apps\.googleusercontent\.com$/i.test(GOOGLE_CLIENT_ID)) missing.push("GOOGLE_CLIENT_ID");
  if (SESSION_SECRET.trim().length < 32 || /^(ganti|contoh|change[-_ ]?me|replace|your[-_ ]|example|placeholder)/i.test(SESSION_SECRET.trim())) missing.push("SESSION_SECRET");
  if (missing.length) {
    console.warn("Mode tamu aktif. Lengkapi " + missing.join(", ") + " untuk mengaktifkan akun Google. Gunakan SESSION_SECRET acak minimal 32 karakter.");
    return createApp();
  }
  const { Pool } = require("pg");
  let pool;
  try {
    pool = new Pool({ connectionString: DATABASE_URL, connectionTimeoutMillis: 4000, ssl: PGSSL === "1" ? { rejectUnauthorized: false } : undefined });
    pool.on("error", () => console.warn("Koneksi PostgreSQL terputus. Periksa layanan database."));
    await initDb(pool);
  } catch {
    if (pool) await pool.end().catch(() => {});
    console.warn("Mode tamu aktif. PostgreSQL belum siap. Periksa koneksi dan izin skema, lalu mulai ulang Restify untuk mengaktifkan akun Google.");
    return createApp();
  }
  const { OAuth2Client } = require("google-auth-library");
  const client = new OAuth2Client(GOOGLE_CLIENT_ID);
  const verify = async t => (await client.verifyIdToken({ idToken: t, audience: GOOGLE_CLIENT_ID })).getPayload();
  return createApp({ pool, verify, secret: SESSION_SECRET, clientId: GOOGLE_CLIENT_ID, adminEmails: ADMIN_EMAILS.toLowerCase().split(",").map(s => s.trim()).filter(Boolean), secure: NODE_ENV === "production" });
}

if (require.main === module) {
  const { PORT = 3000, HOST } = process.env;
  configureApp().then(app => {
    const server = app.listen(Number(PORT), HOST, () => {
      console.log(`Restify berjalan di http://${HOST || "localhost"}:${server.address().port}`);
    });
  });
}
