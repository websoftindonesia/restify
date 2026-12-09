// Uji integrasi: node test.js (butuh DATABASE_URL). Verifikasi Google diganti stub, tanpa jaringan.
require("dotenv").config();
const fs = require("fs"), assert = require("assert"), { Pool } = require("pg"), { createApp, initDb } = require("./server");
(async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  await initDb(pool);
  await pool.query("TRUNCATE users CASCADE");
  const P = { good: { sub: "g1", email: "Budi@Gmail.com", email_verified: true, name: "Budi", picture: "https://x/p.png" }, admin: { sub: "g2", email: "admin@gmail.com", email_verified: true, name: "Admin" }, unver: { sub: "g3", email: "z@gmail.com", email_verified: false, name: "Z" } };
  const verify = async t => { if (!P[t]) throw new Error("bad"); return P[t]; };
  const srv = createApp({ pool, verify, secret: "s".repeat(32), clientId: "cid", adminEmails: ["admin@gmail.com"] }).listen(0);
  const base = "http://localhost:" + srv.address().port;
  const call = async (m, p, body, ck, hdr = true) => { const r = await fetch(base + p, { method: m, headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(hdr ? { "x-restify": "1" } : {}), ...(ck ? { cookie: ck } : {}) }, body: body ? JSON.stringify(body) : undefined }); const sc = r.headers.get("set-cookie"); return { s: r.status, j: await r.json().catch(() => ({})), ck: sc && sc.split(";")[0] }; };
  let r;
  assert.equal((await call("GET", "/api/config")).j.googleClientId, "cid");
  assert.equal((await call("GET", "/api/logs")).s, 401);
  assert.equal((await call("POST", "/api/auth/google", { credential: "good" }, null, false)).s, 403, "CSRF");
  assert.equal((await call("POST", "/api/auth/google", { credential: "nope" })).s, 401);
  assert.equal((await call("POST", "/api/auth/google", { credential: "unver" })).s, 401);
  r = await call("POST", "/api/auth/google", { credential: "good" }); assert.equal(r.s, 200); assert.equal(r.j.user.email, "budi@gmail.com"); assert.equal(r.j.user.profileDone, false);
  const ck = r.ck;
  assert.equal((await call("GET", "/api/me", null, ck)).j.user.nama, "Budi");
  assert.equal((await call("PUT", "/api/profile", { nama: "Budi", usia: 20, gender: "Laki-laki" }, ck)).s, 400, "consent");
  r = await call("PUT", "/api/profile", { nama: "Budi S", usia: 20, gender: "Laki-laki", kontak: "08123", keluhan: "susah tidur", consent: true }, ck); assert.equal(r.j.user.profileDone, true);
  assert.equal((await call("PUT", "/api/logs", { tgl: "2026-12-03", tidur: "23:00", bangun: "06:00", kual: 4, aktif: 30, cat: "ok" }, ck)).j.kual, 4);
  r = await call("PUT", "/api/logs", { tgl: "2026-12-03", tidur: "22:30", bangun: "06:00", kual: 5, aktif: 45 }, ck); assert.equal(r.j.tidur, "22:30");
  await call("PUT", "/api/logs", { tgl: "2026-12-02", tidur: "00:30", bangun: "07:00", kual: 3, aktif: 10 }, ck);
  r = await call("GET", "/api/logs", null, ck); assert.equal(r.j.length, 2); assert.equal(r.j[0].tgl, "2026-12-03");
  for (const bad of [{ tgl: "2026-02-31" }, { tgl: "2026-12-03", tidur: "25:00", bangun: "06:00", kual: 3, aktif: 1 }, { tgl: "2026-12-03", tidur: "23:00", bangun: "06:00", kual: 9, aktif: 1 }]) assert.equal((await call("PUT", "/api/logs", bad, ck)).s, 400);
  assert.equal((await call("GET", "/api/admin/overview", null, ck)).s, 403);
  const ad = (await call("POST", "/api/auth/google", { credential: "admin" })).ck;
  r = await call("GET", "/api/admin/overview", null, ad); const budiId = r.j.users.find(u => u.nama === "Budi S").id; assert.equal(r.j.totalUsers, 2); assert.equal(r.j.totalLogs, 2); assert.ok(r.j.users.find(u => u.nama === "Budi S").logs === 2);
  await call("DELETE", "/api/logs/2026-12-02", null, ck); assert.equal((await call("GET", "/api/logs", null, ck)).j.length, 1);
  // preferensi pribadi
  r = await call("PUT", "/api/prefs", { aksen: "senja", mode: "dark", panggilan: "Bud", targetTidur: 7.5, targetAktif: 40, blok: { faq: false } }, ck); assert.equal(r.j.user.prefs.aksen, "senja"); assert.equal(r.j.user.prefs.blok.faq, false);
  r = await call("PUT", "/api/prefs", { motto: "Tidur dulu" }, ck); assert.equal(r.j.user.prefs.aksen, "senja", "merge"); assert.equal(r.j.user.prefs.motto, "Tidur dulu");
  assert.equal((await call("PUT", "/api/prefs", { aksen: "neon" }, ck)).s, 400); assert.equal((await call("PUT", "/api/prefs", { targetTidur: 30 }, ck)).s, 400);
  assert.equal((await call("GET", "/api/me", null, ck)).j.user.prefs.mode, "dark");
  // artikel dinamis
  r = await call("GET", "/api/articles", null, ck); assert.ok(r.j.length >= 8, "seed artikel");
  assert.equal((await call("POST", "/api/admin/articles", { kategori: "Tidur", judul: "x", ringkas: "y", isi: "z" }, ck)).s, 403);
  r = await call("POST", "/api/admin/articles", { kategori: "Tidur", judul: "Baru", ringkas: "Ring", isi: "Isi" }, ad); assert.equal(r.s, 200); const aid = r.j.id;
  assert.equal((await call("POST", "/api/admin/articles", { kategori: "Lain", judul: "a", ringkas: "b", isi: "c" }, ad)).s, 400);
  assert.equal((await call("PUT", "/api/admin/articles/" + aid, { kategori: "Aktivitas", judul: "Ubah", ringkas: "R", isi: "I" }, ad)).j.judul, "Ubah");
  assert.ok((await call("GET", "/api/articles", null, ck)).j.some(a => a.judul === "Ubah"));
  assert.equal((await call("DELETE", "/api/admin/articles/" + aid, null, ad)).s, 200);
  assert.ok(!(await call("GET", "/api/articles", null, ck)).j.some(a => a.id === aid));
  assert.equal((await call("DELETE", "/api/admin/users/" + budiId, null, ad)).s, 200);
  assert.equal((await call("GET", "/api/me", null, ck)).j.user, null);
  // hapus akun sendiri
  const c2 = (await call("POST", "/api/auth/google", { credential: "good" })).ck; assert.equal((await call("DELETE", "/api/me", null, c2)).s, 200); assert.equal((await call("GET", "/api/me", null, c2)).j.user, null);
  console.log("SEMUA UJI LULUS"); srv.close(); await pool.end();
})().catch(e => { console.error("GAGAL:", e.message); process.exit(1); });
