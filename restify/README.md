# Restify

Website pencatatan tidur dan aktivitas. Login **hanya dengan akun Google (Gmail)**, data tersimpan di **PostgreSQL**.

## Struktur
- `server.js` API Express (login Google, profil, catatan harian, admin)
- `schema.sql` skema database (dibuat otomatis saat server start)
- `public/index.html` website
- `test.js` uji integrasi (`npm test`)

## 1. Siapkan database
Dengan Docker: `docker compose up -d` (user, password, dan database: `restify`).
Atau pakai PostgreSQL sendiri lalu atur `DATABASE_URL`.

## 2. Buat Google OAuth Client ID
1. Buka https://console.cloud.google.com/apis/credentials, buat **OAuth client ID** tipe **Web application**.
2. Di **Authorized JavaScript origins** tambahkan `http://localhost:3000` (dan domain produksi Anda, wajib HTTPS).
3. Salin Client ID. Tidak perlu client secret.

## 3. Jalankan
```
cp .env.example .env     # isi GOOGLE_CLIENT_ID, SESSION_SECRET, ADMIN_EMAILS
npm install
npm start                # buka http://localhost:3000
```
Buka lewat `http://localhost:3000`, bukan dengan klik dua kali `index.html`, karena login butuh server.

## Fitur dinamis
- **Gerbang login**: setelah welcome screen, pengguna wajib masuk dengan Google.
- **Ruangku**: setiap pengguna mengatur nama panggilan, motto, warna aksen, mode tampilan, target tidur dan aktivitas, serta blok Beranda. Disimpan di kolom `users.prefs` (JSONB). Pengguna juga bisa mengunduh datanya dan menghapus akunnya sendiri.
- **Artikel edukasi** disimpan di tabel `articles` (terisi otomatis dari `seed-articles.json`) dan dikelola admin dari dashboard. Dashboard admin bersifat global, bukan milik pengguna.

## Admin
Email yang ada di `ADMIN_EMAILS` otomatis menjadi admin setelah masuk dengan Google.

## Keamanan
- Token Google diverifikasi di server (`google-auth-library`), email wajib terverifikasi.
- Sesi memakai cookie `httpOnly` bertanda tangan (7 hari). Di produksi set `NODE_ENV=production` agar cookie `secure` dan pakai HTTPS.
- Perubahan data wajib membawa header `x-restify: 1` (perlindungan CSRF dasar), query memakai parameter terikat.
- Tidak ada kata sandi yang disimpan. Data kesehatan bersifat sensitif: batasi akses database dan buat cadangan berkala.

## Chatbot
Chatbot bawaan berbasis aturan. Untuk model AI, isi `CHAT_API` di `public/index.html` dengan URL backend Anda.
