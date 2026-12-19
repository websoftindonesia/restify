/* Restify: mode peramban tidak pernah meneruskan catatan tamu ke API. */
const localOnly = location.protocol === "file:" || document.documentElement.dataset.storage === "browser";
const storageKey = "restify.jurnal.v1";
const isGuest = () => me()?.id === "guest";
const dateKey = (d = new Date()) => [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
let googleAvailable = false;
let temporary = false;
let volatileData = null;
function newGuest(prefs = {}) {
  return {id:"guest",nama:"Tamu",email:"",role:"user",profileDone:true,prefs};
}
function validateLog(data) {
  const {tgl, tidur, bangun} = data;
  const clock = /^([01]\d|2[0-3]):[0-5]\d$/;
  const kual = Number(data.kual), aktif = Number(data.aktif);
  const d = new Date(tgl+"T00:00:00Z");
  if (!/^\d{4}-\d\d-\d\d$/.test(tgl) || isNaN(d) || d.toISOString().slice(0,10)!==tgl || tgl>dateKey()) throw Error("Pilih tanggal hari ini atau sebelumnya.");
  if (!clock.test(tidur) || !clock.test(bangun) || tidur === bangun) throw Error("Periksa jam tidur dan bangun. Keduanya harus berbeda.");
  if (!Number.isInteger(kual) || kual<1 || kual>5 || !Number.isInteger(aktif) || aktif<0 || aktif>600) throw Error("Periksa nilai kualitas dan menit aktivitas.");
  return {tgl,tidur,bangun,kual,aktif,cat:String(data.cat || "").trim().slice(0,120)};
}
function parsePrefs(input = {}) {
  const prefs = {...DEF};
  for (const k of ["panggilan","motto"]) if(typeof input[k]==="string") prefs[k]=input[k].slice(0,k==="motto"?80:30);
  if(["samudra","senja","hutan"].includes(input.aksen)) prefs.aksen=input.aksen;
  if(["auto","dark","light"].includes(input.mode)) prefs.mode=input.mode;
  if(Number.isFinite(input.targetTidur) && input.targetTidur>=5 && input.targetTidur<=12) prefs.targetTidur=input.targetTidur;
  if(Number.isInteger(input.targetAktif) && input.targetAktif>=0 && input.targetAktif<=300) prefs.targetAktif=input.targetAktif;
  prefs.blok=Object.fromEntries(Object.keys(DEF.blok).map(k=>[k,input.blok?.[k]!==false]));
  return prefs;
}
function journal() {
  let data;
  try { data=temporary ? volatileData : JSON.parse(localStorage.getItem(storageKey)); }
  catch { temporary=true; data=volatileData; }
  const logs=[];
  for(const x of Array.isArray(data?.logs)?data.logs:[]) {
    try { logs.push(validateLog(x)) } catch { /* Ignore a damaged item. */ }
  }
  return {prefs:parsePrefs(data?.prefs || {}), logs};
}
function commitLocal(data) {
  if (temporary) { volatileData=data; return; }
  try { localStorage.setItem(storageKey,JSON.stringify(data)); }
  catch { throw Error("Penyimpanan browser penuh atau diblokir. Catatan belum tersimpan."); }
}
function localRequest(path,{method="GET",body={}}={}) {
  const data=journal();
  if(path==="/api/logs" && method==="GET") return data.logs;
  if(path==="/api/logs" && method==="PUT") {
    const row=validateLog(body);
    data.logs=[row,...data.logs.filter(l=>l.tgl!==row.tgl)];
    commitLocal(data);
    return row;
  }
  if(method==="DELETE" && path.startsWith("/api/logs/")) {
    data.logs=data.logs.filter(l=>l.tgl!==path.slice(10));
    commitLocal(data); return {ok:true};
  }
  if(method==="PUT" && path==="/api/prefs") {
    data.prefs=parsePrefs({...data.prefs,...body});
    commitLocal(data);
    return {user:newGuest(data.prefs)};
  }
  if(method==="DELETE" && path==="/api/me") {
    volatileData=null;
    if(!temporary) localStorage.removeItem(storageKey);
    try {
      localStorage.removeItem("snt");
      const streak=JSON.parse(localStorage.getItem("snb")||"{}");
      delete streak.guest; localStorage.setItem("snb",JSON.stringify(streak));
    } catch {}
    return {ok:true};
  }
  throw Error("Fitur ini memerlukan akun di server Restify.");
}
const storageInfo = () => !isGuest() ? "Data disimpan di akun Restify." : temporary
  ? "Penyimpanan browser diblokir. Data sementara akan hilang saat halaman dimuat ulang."
  : "Catatan disimpan di browser ini. Siapa pun yang memakai profil browser yang sama dapat membacanya.";
async function boot() {
  if(!localOnly) {
    try {
      const timeout=AbortSignal.timeout(4000);
      const [config,session] = await Promise.all([api("/api/config",{signal:timeout}),api("/api/me",{signal:timeout})]);
      googleAvailable=!!config.googleClientId;
      if(session.user) {
        await setUser(session.user);
        await afterLogin(false);
        route(); return;
      }
    } catch { /* Layanan akun tidak tersedia. Jurnal tetap bisa digunakan. */ }
  }
  try { localStorage.setItem(storageKey+".probe","1"); localStorage.removeItem(storageKey+".probe"); }
  catch { temporary=true }
  await setUser(newGuest(journal().prefs));
  applyPrefs(); renderArts(); route();
  if(temporary) toast("Mode sementara. Penyimpanan browser tidak tersedia.");
}
function guestProfile() {
  $("#akunH").textContent="Profil di perangkat ini";
  const card=$("#akunBody"),p=prefsOf(me());
  card.innerHTML='<div class="grid profile-grid"><section class="card"><h3></h3><p></p><a class="btn" href="#ruangku">Atur nama dan target</a></section><section class="card"><h3>Jurnal pribadi</h3><p>Unduh salinan jurnal sebelum menghapus data browser atau berganti perangkat. Kamu bisa menghapus semua catatan di Ruangku.</p><a href="#catatan">Buka catatan</a></section></div>';
  card.querySelector("h3").textContent=p.panggilan || "Pengguna tamu";
  card.querySelector("p").textContent=storageInfo();
  if (googleAvailable) {
    card.insertAdjacentHTML("beforeend",'<section class="card sec"><h3>Masuk dengan Google</h3><p>Catatan akun disimpan terpisah. Jurnal di browser ini tidak akan dipindahkan ke akun Google.</p><div id="gbtn"></div><p role="alert" id="am"></p></section>');
    initGoogle($("#gbtn"),$("#am"));
  }
}
addEventListener("storage",event=>{
  if(isGuest() && (event.key===storageKey || event.key===null)) {
    const data=journal();
    db.users=[newGuest(data.prefs)]; db.logs=data.logs.map(l=>({...l,uid:"guest"}));
    applyPrefs(); route();
  }
});

