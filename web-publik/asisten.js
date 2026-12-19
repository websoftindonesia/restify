// Klasifikasi 1-NN dengan vektor TF-IDF. Tiap contoh memiliki label berupa jawaban terkurasi.
// Pertanyaan dan jurnal tetap di perangkat. Tidak ada pemanggilan layanan model eksternal.
const restifyHelp = (() => {
  const samples = [
    ["halo|hai|hi|pagi|siang|malam|assalamualaikum|terima kasih|makasih", "Halo! Aku bisa memandu kamu memakai Restify. Coba tanya cara mencatat tidur atau mengubah target."],
    ["restify|fitur|cara kerja|fitur utama|menu utama|fitur restify|menu|beranda|mulai|bantuan|panduan|fungsi|pakai web|pakai aplikasi|asisten|chatbot", "Di Edukasi kamu bisa membaca artikel dan memakai kalkulator. Isi jurnal di Catatan, lalu buka Hasil untuk melihat perkembanganmu. Untuk mengatur target dan tampilan, buka Ruangku."],
    ["catatan|isi catatan|simpan catatan|buat jurnal|tambah catatan harian|catat tidur|catat aktivitas|catat jam tidur|catat menit aktif|input data tidur|isi kualitas tidur|mencatat olahraga|mulai jurnal|catatan gagal disimpan|catatan baru|isi jurnal tidur|input catatan tidur harian|catat waktu tidur|simpan catatan harian|catat aktivitas fisik|catatan tidur", "Buka Catatan dan pilih tanggal. Isi jam tidur, jam bangun, kualitas tidur (1–5), dan menit aktif. Kolom catatan tambahan boleh kosong. Tekan Simpan catatan."],
    ["ubah catatan|ubah jurnal|edit catatan|perbaiki catatan|salah isi catatan|ganti jam tidur catatan|catatan tanggal sama|catatan dua kali|perbarui data tidur", "Di Catatan, pilih tanggal yang ingin diperbaiki. Isi ulang semua nilai lalu tekan Simpan catatan. Entri pada tanggal yang sama akan diperbarui."],
    ["hapus catatan|hapus jurnal harian|hapus satu catatan|hapus catatan berdasarkan tanggal|hapus riwayat|hapus catatan kemarin", "Buka Catatan dan cari tanggalnya di Riwayat. Pastikan tanggal sudah benar sebelum menekan Hapus pada baris itu."],
    ["riwayat|lihat catatan|buka jurnal|cek riwayat catatan|riwayat catatan tidur|catatan lama|riwayat tidur", "Buka Catatan dan gulir ke Riwayat untuk melihat hingga 30 entri terbaru. Untuk salinan lengkap, buka Ruangku dan pilih Unduh data (JSON)."],
    ["hasil|grafik|statistik|perkembangan|laporan|ringkasan|rata rata tidur|lihat hasil|hasil catatan|pola tidur|hasil kosong|hasil belum muncul|tidur minggu ini|pantau aktivitas|progres|grafik tidur|grafik durasi tidur|cek hasil|statistik tidur", "Buka Hasil untuk melihat rata-rata durasi tidur, kualitas, menit aktif, dan grafik. Jika belum ada hasil, simpan satu entri di Catatan terlebih dahulu."],
    ["skor|nilai restify|hitung skor|skor dihitung|skor tidur|skor rendah|perhitungan skor|cara kerja skor restify", "Skor di Hasil memakai skala 0–100. Durasi tidur menyumbang 50%, kualitas tidur 30%, dan aktivitas 20%. Periksa kembali isian di Catatan jika angkanya terasa janggal."],
    ["streak|api|ikon api|api menyala|api belum menyala|streak putus|hari beruntun|angka api", "Angka di samping api menghitung hari berturut-turut dengan catatan. Api menyala setelah 7 hari beruntun. Kalau hari ini belum diisi, hitungan masih dimulai dari kemarin."],
    ["ruangku|pengaturan|personalisasi|atur nama|ubah nama panggilan|ganti nama profil|ubah profil|ubah nama|motto|ubah pengaturan|kembalikan bawaan", "Buka Ruangku, lalu cari Personalisasi. Ubah nama panggilan, motto, atau preferensi lain dan tekan Simpan. Pilih Kembalikan bawaan untuk mengatur ulang preferensi."],
    ["target|ubah target tidur|atur target aktif|target aktivitas|target gerak|ganti target jam tidur|ubah target tidur aktif|target menit aktif|setel target harian|ubah tujuan", "Di Ruangku, gulir ke Personalisasi. Isi Target tidur dalam jam dan Target aktif dalam menit per hari, lalu tekan Simpan."],
    ["tema|mode gelap|mode terang|dark mode|warna aksen|ubah tampilan|ganti warna|tema gelap|ubah tema gelap|ubah mode tampilan|layar gelap|tampilan malam", "Buka Ruangku. Di Personalisasi, pilih Mode tampilan atau Warna aksen, lalu tekan Simpan. Ikon matahari atau bulan di bagian atas juga bisa mengganti mode."],
    ["galeri|foto|komunitas ums|pertanyaan umum|atur beranda|sembunyikan galeri|tampilkan galeri foto|galeri hilang|latihan napas hilang|faq", "Buka Ruangku dan cari Tampilkan di Beranda. Centang bagian yang ingin ditampilkan, atau hapus centangnya untuk menyembunyikan bagian itu. Tekan Simpan, lalu kembali ke Beranda."],
    ["lokasi foto|asal foto|foto diambil|lokasi gambar|sumber gambar", "Foto Restify diambil di Indonesia. Galeri menampilkan kampus UMS, jembatan di Jakarta, dan Pantai Ancol. Foto sampul menampilkan Gunung Batur di Bali."],
    ["unduh|unduh data|unduh catatan|ekspor jurnal|backup data|ekspor data|unduh data saya|backup catatan|cadangkan catatan|json|salinan jurnal|download data|simpan salinan", "Buka Ruangku, cari Data saya, lalu pilih Unduh data (JSON). Simpan berkas di tempat pribadi karena isinya mencakup jurnalmu."],
    ["hapus data|hapus akun|hapus semua data|hapus semua catatan|hapus data browser|reset data|bersihkan data", () => "Di Ruangku, buka Data saya dan unduh salinan dulu. Pilih " + (isGuest() ? "Hapus data di browser untuk menghapus jurnal dan pengaturan tamu di browser ini." : "Hapus akun saya untuk menghapus akun beserta catatannya.") + " Konfirmasi hanya jika kamu yakin."],
    ["privasi|keamanan data|aman|data disimpan|catatan disimpan dimana|data catatan disimpan|penyimpanan|data hilang|catatan hilang|siapa baca catatan|pindah perangkat|sinkronisasi|mode tamu|data tersimpan", () => storageInfo() + " Kamu bisa menyimpan salinan dari Ruangku lewat Unduh data (JSON)."],
    ["profil|akun|login|masuk|daftar|google|masuk google|tanpa akun|keluar akun|akun google", "Buka Profil untuk melihat status akun. Kamu bisa mencatat sebagai tamu. Jika layanan akun aktif, opsi Masuk dengan Google tersedia di Profil. Jurnal tamu tetap terpisah dari jurnal akun."],
    ["edukasi|artikel|bacaan|baca artikel|materi|artikel tidur|artikel aktivitas", "Buka Edukasi, pilih topik Tidur atau Aktivitas, lalu pilih judul artikel yang ingin dibaca."],
    ["kalkulator|kalkulator jam tidur|hitung jam tidur|atur jam bangun|kalkulator tidur|pakai kalkulator|tentukan waktu tidur", "Buka Edukasi dan gulir ke Kalkulator jam tidur. Pilih jam bangun untuk melihat pilihan waktu tidur. Perhitungan sudah memasukkan 15 menit untuk terlelap."],
    ["kuis|mitos|fakta|mitos atau fakta|kartu", "Di Edukasi, cari Mitos atau fakta? Pilih kartu pernyataan untuk membaliknya dan membaca penjelasan."],
    ["napas|pernapasan|latihan napas|latihan nafas|mulai latihan|napas 4 7 8|relaksasi", "Di Beranda, tekan Mulai latihan pada bagian napas 4-7-8. Ikuti lingkaran untuk menarik napas, menahan, dan mengembuskan. Jika bagiannya tersembunyi, aktifkan Latihan napas di Ruangku."],
  ];
  const skip = new Set("aku saya kamu ku mau ingin pengen tolong dong deh ya nih kak sih caranya cara gimana bagaimana gmn supaya agar biar apakah kah apa itu saja aja yg yang di ke dari letak dimana mana ada bisa untuk dan atau nya kok kenapa kapan lihatnya berapa tentang pada jika kalau pakai menggunakan buat ini dengan secara punya kita aktifkan menyalakan menghidupkan menjadi dalam diatur dongg selalu membuka akses memakai digunakan pengguna mengetahui web website aplikasi soal sekarang bikin menunjukkan setting jelaskan minta kasih tau tahu mengapa harus perlu bantu buka menu tombol bagian pilih tidak gak ga nggak dapat lihat melihat menemukan cari banget setiap tersedia melalui sini terkait gunakan dipakai situs pernah lagi mempunyai untukku memilih diakses caraku yaa min kakak si menunya".split(" "));
  const alias = {mengubah:"ubah",mengganti:"ganti",mengatur:"atur",menghapus:"hapus",mengunduh:"unduh",menyimpan:"simpan",mengisi:"isi",menambah:"tambah",menambahkan:"tambah",mencatat:"catat",mengedit:"edit",memperbaiki:"perbaiki",mengaktifkan:"aktifkan",menampilkan:"tampilkan",menyembunyikan:"sembunyikan",menghitung:"hitung",membaca:"baca",memulai:"mulai",nafas:"napas",pernafasan:"pernapasan",moto:"motto",export:"ekspor",mengakses:"buka",nyala:"menyala",streakku:"streak",skorku:"skor",catatanku:"catatan",dataku:"data",tidurku:"tidur",mengunduhnya:"unduh"};
  function tokenize(text) {
    const words = text.toLowerCase().replace(/di mana/g,"dimana").match(/[a-z0-9]+/g) || [];
    const tokens = words.map(w => alias[w] || w.replace(/nya$/,""));
    const terms = tokens.filter(w => !skip.has(w) && w !== "restify");
    return terms.length ? terms : tokens.filter(w => ["restify","menu","fitur"].includes(w));
  }
  const docs = samples.flatMap(([examples,answer]) => examples.split("|").map(s => ({words:new Set(tokenize(s)),answer})));
  const df = new Map();
  for(const {words} of docs) for(const w of words) df.set(w,(df.get(w)||0)+1);
  const weight = w => Math.log((docs.length+1)/(1+df.get(w)))**2;
  const norm = words => Math.sqrt([...words].reduce((s,w)=>s+weight(w),0));
  for(const d of docs) d.size=norm(d.words);
  const reject = "Aku hanya bisa membantu soal fitur Restify. Coba tanya “Bagaimana cara mengisi Catatan?” atau “Di mana saya bisa melihat grafik?”";
  return text => {
    const query = new Set(tokenize(text));
    if(!query.size || [...query].some(w => !df.has(w))) return reject;
    let best=0.54, reply=reject;
    const size=norm(query);
    for(const d of docs){
      let dot=0;
      for(const w of query) if(d.words.has(w)) dot+=weight(w);
      const score=dot/(size*d.size);
      if(score>best){best=score;reply=d.answer}
    }
    return typeof reply==="function" ? reply() : reply;
  };
})();

