// Gambar dan contoh kegiatan mengikuti judul, termasuk saat urutan artikel berubah.
const visualByTitle = new Map([
  ["Berapa jam tidur yang cukup?", ["Kamar tidur dengan jendela besar di Sanur, Bali", "Mulai dari jam bangun besok. Coba kalkulator di bawah daftar artikel untuk memilih waktu tidur malam ini."]],
  ["Jadwal tidur yang konsisten", ["Cahaya pagi di Gunung Bromo, Jawa Timur", "Pasang pengingat bersiap tidur. Coba selama seminggu dan bandingkan jam bangunmu di Catatan."]],
  ["Layar, kafein, dan tidur", ["Kopi dan ponsel di meja kafe di Dinoyo, Malang", "Malam ini, isi daya ponsel di luar jangkauan tangan. Siapkan buku di samping tempat tidur sebagai gantinya."]],
  ["Target bergerak seminggu", ["Rombongan pesepeda di jalan Banyumas, Jawa Tengah", "Pilih satu rute yang bisa kamu lalui sambil berjalan kaki atau bersepeda. Catat durasinya setiap kali kamu lewat."]],
  ["Terlalu lama duduk di kelas dan kos", ["Perempuan duduk di depan laptop di Malang, Jawa Timur", "Setelah kelas usai, berdiri dan jalan sebentar untuk mengisi botol minum sebelum kembali duduk."]],
  ["Olahraga dan kualitas tidur", ["Warga berolahraga di Lapangan Gasibu, Bandung", "Catat waktu selesai olahraga dan bagaimana tidurmu malam itu. Bandingkan dengan hari ketika kamu berolahraga lebih awal."]],
  ["Tidur siang yang pas", ["Kamar tidur yang terang di Bali", "Kalau ada jeda antarkelas, cari tempat yang tenang dan pasang alarm singkat sebelum memejamkan mata."]],
  ["Gerak ringan di sela tugas", ["Pejalan kaki di tangga Stasiun Manggarai, Jakarta", "Jadikan akhir satu bab sebagai tanda untuk bergerak. Jalan sebentar sebelum memulai bab berikutnya."]]
].map(([title,[alt,idea]],index)=>[title,{index,alt,idea}]));
const visualFor = a => visualByTitle.get(a[1]) || { ...Array.from(visualByTitle.values())[a[0]==="Tidur"?0:3], idea:"" };
const imageCatalog = [["tidur", "50% 50%"], ["jadwal", "55% 60%"], ["layar-kopi", "50% 57%"], ["sepeda", "50% 55%"], ["jeda", "50% 51%"], ["olahraga", "50% 45%"], ["siang", "50% 55%"], ["tangga", "50% 46%"]];
function topicImage(a){
  const {index,alt}=visualFor(a);
  const [file,position]=imageCatalog[index];
  return '<img class="topic-img" decoding="async" src="'+assetRoot+file+'.jpg" alt="'+esc(alt)+'" style="object-position:'+position+'">';
}
function topicLabel(category){
  const night=category==="Tidur";
  return '<span class="topic '+(night?"sleep":"move")+'"><svg aria-hidden="true" class="ic"><use href="#i-'+(night?"moon":"run")+'"/></svg>'+esc(category)+'</span>';
}
function articleCard(a){
  return '<button type="button" class="story" data-read="'+ARTS.indexOf(a)+'" aria-haspopup="dialog" aria-label="Baca '+esc(a[1])+'"><span class="cover">'+topicImage(a)+topicLabel(a[0])+'</span><strong>'+esc(a[1])+'</strong><span class="summary">'+esc(a[2])+'</span></button>';
}
function renderArts(filter){
  if(filter) K=filter;
  const list=ARTS.filter(a=>(K==="Semua"||a[0]===K) && a.join(" ").toLowerCase().includes(Q));
  $("#arts").innerHTML=list.map(articleCard).join("") || '<p class="empty">Tidak ada artikel yang cocok. Coba kata kunci lain.</p>';
  const featured=[0,3,2].map(i=>ARTS.find(a=>visualFor(a).index===i));
  const chosen=[...new Set([...featured,...ARTS].filter(Boolean))].slice(0,3);
  $("#featured").innerHTML=chosen.map(articleCard).join("");
  $("#picked").hidden=!chosen.length;
  $("#articleCount").textContent=list.length+" artikel";
}
const reader=$("#reader");
function openArticle(index) {
  const a=ARTS[index]; if(!a) return;
  const {idea}=visualFor(a);
  $("#readerInner").innerHTML='<div class="cover">'+topicImage(a)+'</div><div class="reading">'+topicLabel(a[0])+'<h2 id="storyTitle">'+esc(a[1])+'</h2><p>'+esc(a[3])+'</p>'+(idea?'<aside><h3>Coba hari ini</h3>'+esc(idea)+'</aside>':'')+'<div class="row"><a href="#catatan" class="btn">Buka catatan</a><button class="btn alt" type="button" data-close>Selesai membaca</button></div></div>';
  if(!reader.open) reader.showModal();
  reader.scrollTop=0;
}
document.addEventListener("click",e=>{
  const choice=e.target.closest("[data-read]");
  if(choice) openArticle(+choice.dataset.read);
  if(reader.open && (e.target.closest("[data-close], #reader a") || e.target===reader)) reader.close();
  if(e.target.closest("#allArticles")) {
    K="Semua"; Q=""; $("#qs").value="";
    $$("#filt button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.k===K));
    renderArts();
  }
});
addEventListener("hashchange",()=>{if(reader.open)reader.close()});

