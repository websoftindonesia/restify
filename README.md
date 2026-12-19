# Restify

[Buka Restify](https://restify-ruang-sehat.niftyanvil9.chatgpt.site) untuk membaca artikel, mencatat tidur dan aktivitas, serta melihat ringkasannya. Siapa pun yang memiliki tautan bisa langsung menggunakan situs tanpa masuk.

## Menyimpan catatan

- Situs publik menyimpan jurnal dan pengaturan di profil browser yang sedang digunakan. Orang lain yang memakai profil yang sama bisa membacanya. Catatan tidak tersinkron antarperangkat.
- Buka **Ruangku → Data saya → Unduh data (JSON)** untuk menyimpan salinan. Di bagian yang sama, kamu bisa menghapus data dari browser. Menghapus data situs atau menutup sesi privat bisa menghilangkan catatan.
- Jurnal tamu dan jurnal akun server disimpan terpisah. Masuk ke akun tidak mengunggah jurnal tamu.

## Menjalankan di komputer

Buka `index.html` di folder utama untuk mencoba mode tamu. Pertahankan folder `public` di sampingnya agar gaya, foto, dan skrip bisa dimuat. Untuk penyimpanan yang konsisten gunakan tautan publik atau jalankan aplikasi lewat HTTP.

Dengan Node.js 18 atau lebih baru, buka terminal di folder yang berisi `package.json`, lalu jalankan

```sh
npm ci
npm start
```

Buka [localhost pada port 3000](http://localhost:3000). Server Express melayani `public/index.html`. Mode tamu tetap tersedia jika pengaturan akun belum lengkap atau PostgreSQL tidak dapat terhubung saat server dimulai.

## Akun Google dan PostgreSQL opsional

1. Gunakan PostgreSQL sendiri atau jalankan `docker compose up -d` untuk database pengembangan. Kredensial contoh Docker hanya untuk komputer pengembangan.
2. Jika belum ada `.env`, buat salinan dari `.env.example`. Atur `DATABASE_URL` untuk database yang akan digunakan dan isi `SESSION_SECRET` dengan nilai acak minimal 32 karakter. Simpan berkas ini secara privat.
3. Buat OAuth Client ID jenis aplikasi web di [Google Cloud](https://console.cloud.google.com/apis/credentials). Daftarkan `http://localhost:3000` sebagai origin JavaScript yang diizinkan dan isi `GOOGLE_CLIENT_ID` dengan ID klien. Untuk beberapa admin, pisahkan alamat di `ADMIN_EMAILS` dengan koma.
4. Jalankan ulang `npm start`. Server akan menyiapkan tabel dari `schema.sql` dan artikel awal dari `seed-articles.json`. Setelah masuk, catatan akun disimpan di PostgreSQL. Untuk server produksi gunakan HTTPS, origin yang sesuai dan `NODE_ENV=production`.

**Pengujian** — Gunakan `npm test` hanya dengan `DATABASE_URL` yang menunjuk ke database uji terpisah yang datanya boleh dihapus. Skrip `test.js` menjalankan `TRUNCATE users CASCADE` dan menggunakan simulasi verifikasi Google.

## Foto dan konten

Beranda, delapan artikel, dan galeri memuat 13 foto. Lihat [daftar fotografer dan lisensi](KREDIT-FOTO.md). Foto, logo, dan font berada di `public/assets`. Pemetaan foto dan contoh kegiatan per judul ada di `public/bacaan.js`. Penyimpanan jurnal tamu ditangani oleh `public/jurnal.js`.

## Versi publik

Di dalam arsip unduhan Restify, folder `web-publik` memuat salinan situs statis yang dapat diunggah ke hosting statis. Gunakan isi folder tersebut saja untuk penerbitan publik. Berkas server, konfigurasi privat, dan data pengguna tidak dibutuhkan di sana.

