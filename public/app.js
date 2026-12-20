const $ = id => document.getElementById(id);
const num = id => Math.max(parseFloat($(id).value.replace(",", ".")) || 0, 0);
const f = (x, d = 0) => x.toLocaleString("tr-TR", {minimumFractionDigits: d, maximumFractionDigits: d});
const birim = () => $("bUnit").value;
const m = k => { const u = birim(); if (u === "m") return (k / 1000).toLocaleString("tr-TR", {maximumFractionDigits: 3}) + "m"; if (u === "t") return f(Math.round(k * 1000)); return k.toLocaleString("tr-TR", {maximumFractionDigits: 1}) + "k"; };
const sg = k => (k < 0 ? "−" : "+") + m(Math.abs(k));
const row = (c, t = "td", cls = "") => `<tr class="${cls}">` + c.map(x => `<${t}>${x}</${t}>`).join("") + "</tr>";
const st = (k, x, c = "") => `<div class="stat"><span>${k}</span><b class="${c}">${x}</b></div>`;
const esc = s => s.replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const bugun = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const gun = d => d ? d.split("-").reverse().join(".") : "–";
const KEY = "item-takip-v1";
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const gunSecim = {a: "", s: "", p: ""}; // "" = en son gün, "*" = tüm günler
let alis = [], satis = [], kOzet = "", tTimer, tamamSet = new Set(), kalanSon = [], gunKur = {}, goc = false;

const gecerli = a => Array.isArray(a) ? a.filter(x => x && typeof x.n === "string" && x.n && x.a > 0 && x.p > 0) : [];
// Satışın kendi vergi oranı (kayıt anında sabitlenir); yoksa verilen yedek oran kullanılır
const vx = (x, v) => typeof x.v === "number" && x.v >= 0 && x.v <= .99 ? x.v : v;
let saveT, loggedIn = false;
const uygula = d => {
  alis = gecerli(d.alis); satis = gecerli(d.satis);
  alis.forEach(x => { if (!x.id) x.id = uid(); });
  if (d.inp) document.querySelectorAll(".ayar").forEach(a => { if (a.id in d.inp) { if (a.type === "checkbox") a.checked = d.inp[a.id] === "true"; else a.value = d.inp[a.id]; } });
  pusYukle(d);
  gunKur = {};
  if (d.gunMTL && typeof d.gunMTL === "object") for (const [k, x] of Object.entries(d.gunMTL)) if (/^\d{4}-\d{2}-\d{2}$/.test(k) && x > 0) gunKur[k] = +x;
  // Eski kayıtlarda vergi oranı yok: şu anki oranla bir kez sabitle
  const v0 = Math.min(num("vergi") / 100, .99);
  satis.forEach(x => { if (!(typeof x.v === "number" && x.v >= 0 && x.v <= .99)) { x.v = v0; goc = true; } });
};
const api = async (url, method = "GET", body) => {
  const r = await fetch(url, {method, headers: body ? {"Content-Type": "application/json"} : {}, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin"});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || "Bir hata oluştu."), {status: r.status});
  return j;
};
const showAuth = () => { loggedIn = false; $("auth").hidden = false; $("app").hidden = true; };
const kaydet = () => {
  if (!loggedIn) return;
  clearTimeout(saveT);
  $("syncMsg").textContent = "Kaydediliyor…";
  saveT = setTimeout(async () => {
    const inp = Object.fromEntries([...document.querySelectorAll(".ayar")].map(a => [a.id, a.type === "checkbox" ? String(a.checked) : a.value]));
    try { await api("/api/data", "PUT", {alis, satis, inp, gunMTL: gunKur, pus}); $("syncMsg").textContent = "Kaydedildi"; }
    catch (e) { if (e.status === 401) showAuth(); else $("syncMsg").textContent = "Kaydedilemedi, bağlantını kontrol et."; }
  }, 600);
};

function kParse(s, def = "k") {
  s = String(s).trim().toLowerCase().replace(/\s/g, "");
  let u = def;
  if (s.endsWith("m")) { u = "m"; s = s.slice(0, -1); } else if (s.endsWith("k")) { u = "k"; s = s.slice(0, -1); }
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if ((u === "m" ? /^\d{1,3}(\.\d{3}){2,}$/ : /^\d{1,3}(\.\d{3})+$/).test(s)) s = s.replace(/\./g, "");
  const x = parseFloat(s);
  return isFinite(x) && x > 0 ? x * (u === "m" ? 1000 : u === "t" ? .001 : 1) : 0;
}
const BIRIM = {
  k: {ad: "k (bin)", kisa: "örnek: 18100 yazarsan 18.100k", et: "(k)", a: "6.500", s: "7.200", ex: "7.200", ac: "Fiyatları k (bin) olarak yaz. Örnek: 18100 yazarsan 18.100k kaydedilir (18,1m, tam sayı 18.100.000). İstersen sonuna m yazıp 18,1m diyebilirsin. Ekrandaki tutarlar da k ile gösterilir."},
  m: {ad: "m (milyon)", kisa: "örnek: 18,1 yazarsan 18,1m", et: "(m)", a: "6,5", s: "7,2", ex: "7,2", ac: "Fiyatları m (milyon) olarak yaz. Örnek: 18,1 yazarsan 18,1m kaydedilir (18.100k, tam sayı 18.100.000). İstersen sonuna k yazıp 18100k diyebilirsin. Ekrandaki tutarlar da m ile gösterilir."},
  t: {ad: "tam sayı", kisa: "örnek: 18.100.000 yazarsan 18.100.000", et: "(tam sayı)", a: "6.500.000", s: "7.200.000", ex: "7.200.000", ac: "Fiyatı tam sayı yaz. Örnek: 18.100.000 yazarsan 18.100.000 kaydedilir (18.100k, 18,1m). Sonuna k ya da m yazarsan o birim geçerli olur (18100k, 18,1m). Ekrandaki tutarlar tam sayı gösterilir."}
};
function birimGuncelle() {
  const B = BIRIM[birim()] || BIRIM.k;
  document.querySelectorAll(".bu").forEach(x => { x.textContent = B.et; });
  $("aP").placeholder = B.a; $("sP").placeholder = B.s; $("bAcik").textContent = B.ac;
}

const itemHucre = x => {
  const l = x.l ? alis.find(z => z.id === x.l) : null;
  return esc(x.n) + (l ? ` <small style="color:var(--mut)">· ${m(l.p)}</small>` : "");
};

function lotDoldur() {
  const sl = $("sL"), onceki = sl.value, key = $("sN").value.trim().toLowerCase();
  let h = `<option value="">Otomatik (en eski)</option>`;
  alis.forEach((l, i) => {
    if (l.n.trim().toLowerCase() === key && kalanSon[i] > 0)
      h += `<option value="${l.id}">${m(l.p)} · ${f(kalanSon[i])} adet · ${gun(l.d)}</option>`;
  });
  sl.innerHTML = h;
  if ([...sl.options].some(o => o.value === onceki)) sl.value = onceki;
}

// Kayıtları güne göre süzer: açılır listeyi doldurur, seçili günü döndürür
function gunSecSec(arr, selId, key) {
  const sayi = new Map();
  arr.forEach(x => sayi.set(x.d || "", (sayi.get(x.d || "") || 0) + 1));
  const gunler = [...sayi.keys()].sort().reverse();
  let sec = gunSecim[key];
  if (sec !== "*" && !sayi.has(sec)) sec = gunler.length ? gunler[0] : "";
  gunSecim[key] = sec;
  const sel = $(selId);
  sel.innerHTML = gunler.map(d => `<option value="${esc(d)}">${d ? gun(d) : "Tarihsiz"} · ${sayi.get(d)} kayıt</option>`).join("") + (gunler.length > 1 ? `<option value="*">Tüm günler · ${arr.length} kayıt</option>` : "");
  sel.value = sec;
  sel.parentElement.hidden = !gunler.length;
  return sec;
}

function logTablo(arr, id, tip, v) {
  const net = tip === "s";
  const sec = gunSecSec(arr, tip + "Gun", tip), gor = arr.map((x, i) => [x, i]).filter(([x]) => sec === "*" || (x.d || "") === sec);
  let t = row(["İtem", "Gün", "Adet × fiyat", net ? "Brüt" : "Toplam", ...(net ? ["Vergi", "Net"] : []), ""], "th");
  gor.forEach(([x, i]) => {
    const b = x.a * x.p;
    t += row([itemHucre(x), gun(x.d), `${f(x.a)} × ${m(x.p)}`, m(b), ...(net ? [`%${f(vx(x, v) * 100, 1).replace(/,0$/, "")}`, m(b * (1 - vx(x, v)))] : []),
      `<button type="button" data-t="${tip}" data-i="${i}" aria-label="Satırı sil">Sil</button>`], "td", tamamSet.has(x.n.trim().toLowerCase()) ? "tam" : "");
  });
  const vis = gor.map(z => z[0]), ta = vis.reduce((s, x) => s + x.a, 0), tb = vis.reduce((s, x) => s + x.a * x.p, 0), tn = vis.reduce((s, x) => s + x.a * x.p * (1 - vx(x, v)), 0);
  if (gor.length) t += row([`<b>${sec === "*" ? "Toplam" : "Gün toplamı"}</b>`, "", `<b>${f(ta)} adet</b>`, `<b>${m(tb)}</b>`, ...(net ? ["", `<b>${m(tn)}</b>`] : []), ""]);
  $(id).innerHTML = arr.length ? t : `<tr><td class="bos">Henüz kayıt yok.</td></tr>`;
}

function gunlukTablo(smal, v, mTL, sec) {
  const gunler = new Map();
  satis.forEach((x, i) => {
    const k = x.d || "", g = gunler.get(k) || {a: 0, net: 0, mal: 0};
    g.a += x.a; g.net += x.a * x.p * (1 - vx(x, v)); g.mal += smal[i];
    gunler.set(k, g);
  });
  const act = document.activeElement;
  let t = row(["Gün", "Satılan adet", "Net gelir", "Maliyet", "Kâr", "1m (TL)", "Kâr (TL)"], "th");
  let toplam = 0, gor = 0, gsay = 0;
  [...gunler.entries()].sort((a, b) => b[0].localeCompare(a[0])).forEach(([k, g]) => {
    const kur = k && gunKur[k] > 0 ? gunKur[k] : mTL;
    const kr = g.net - g.mal, c = kr < -.005 ? "bad" : "good", tl = kr / 1000 * kur;
    toplam += tl;
    const vis = sec === "*" || k === sec;
    if (vis) { gor += tl; gsay++; }
    const duzen = act && act.classList && act.classList.contains("gkur") && act.dataset.d === k;
    const deger = duzen ? act.value : (gunKur[k] ? String(gunKur[k]).replace(".", ",") : "");
    const girdi = k
      ? `<input class="gkur" data-d="${esc(k)}" inputmode="decimal" value="${esc(deger)}" placeholder="${f(mTL, 2).replace(/,00$/, "")}" aria-label="${gun(k)} için 1m kaç TL">`
      : f(mTL, 2).replace(/,00$/, "");
    if (vis) t += row([k ? gun(k) : "Tarihsiz", f(g.a), m(g.net), m(g.mal), `<span class="${c}">${sg(kr)}</span>`, girdi, `<span class="${c}">${f(tl)} TL</span>`]);
  });
  if (gsay) t += row([`<b>${sec === "*" ? "Toplam" : "Gün toplamı"}</b>`, "", "", "", "", "", `<b class="${gor < -.005 ? "bad" : "good"}">${f(gor)} TL</b>`]);
  $("gunTab").innerHTML = gsay ? t : `<tr><td class="bos">Satış ekleyince günlük kâr burada görünür.</td></tr>`;
  return {hepsi: toplam, gorunen: gor};
}

function alisTablo(kalan, alisT, stokMal) {
  let t = row(["İtem", "Gün", "Adet × fiyat", "Toplam", "Kalan", "Kalan maliyet", ""], "th");
  let ta = 0, tk = 0, vt = 0, vm = 0;
  const sec = gunSecSec(alis, "aGun", "a");
  alis.forEach((x, i) => {
    if (sec !== "*" && (x.d || "") !== sec) return;
    ta += x.a; tk += kalan[i]; vt += x.a * x.p; vm += kalan[i] * x.p;
    const bitti = kalan[i] === 0;
    t += row([esc(x.n), gun(x.d), `${f(x.a)} × ${m(x.p)}`, m(x.a * x.p),
      `<span style="${bitti ? "color:var(--mut)" : ""}">${f(kalan[i])}</span>`, m(kalan[i] * x.p),
      `<button type="button" data-t="a" data-i="${i}" aria-label="Satırı sil">Sil</button>`], "td", bitti ? "tam" : "");
  });
  if (alis.length) t += row([`<b>${sec === "*" ? "Toplam" : "Gün toplamı"}</b>`, "", `<b>${f(ta)} adet</b>`, `<b>${m(vt)}</b>`, `<b>${f(tk)}</b>`, `<b>${m(vm)}</b>`, ""]);
  $("aTab").innerHTML = alis.length ? t : `<tr><td class="bos">Henüz kayıt yok.</td></tr>`;
  return {top: vt, mal: vm, sec};
}

function hesapla() {
  birimGuncelle();
  const v = Math.min(num("vergi") / 100, .99), mTL = num("mTL");

  const items = new Map();
  const al = n => {
    const k = n.trim().toLowerCase();
    if (!items.has(k)) items.set(k, {ad: n.trim(), ba: 0, bt: 0, sa: 0, sb: 0, sn: 0, lots: [], mal: 0});
    return items.get(k);
  };
  const kalan = alis.map(x => x.a), smal = satis.map(() => 0);
  alis.forEach((x, idx) => { const i = al(x.n); i.ba += x.a; i.bt += x.a * x.p; i.lots.push(idx); });
  satis.forEach((x, sIdx) => {
    const i = al(x.n); i.sa += x.a; i.sb += x.a * x.p; i.sn += x.a * x.p * (1 - vx(x, v));
    let need = x.a;
    const sec = x.l ? alis.findIndex(l => l.id === x.l) : -1;
    const sira = sec >= 0 && i.lots.includes(sec) ? [sec, ...i.lots.filter(z => z !== sec)] : i.lots;
    for (const idx of sira) {
      if (need <= 0) break;
      const t = Math.min(need, kalan[idx]);
      kalan[idx] -= t; i.mal += t * alis[idx].p; smal[sIdx] += t * alis[idx].p; need -= t;
    }
  });

  let alisT = 0, brut = 0, netT = 0, maliyet = 0, stokMal = 0, satAdet = 0;
  const uy = [];
  let tbl = row(["İtem", "Alış adet", "Ort. alış", "Satış adet", "Ort. satış", "Stok", "Kâr", "Kâr/adet"], "th");
  for (const i of items.values()) {
    const ort = i.ba ? i.bt / i.ba : 0, mal = i.mal, kar = i.sn - mal, stok = i.ba - i.sa;
    alisT += i.bt; brut += i.sb; netT += i.sn; maliyet += mal; satAdet += i.sa;
    if (!i.ba && i.sa) uy.push(`${esc(i.ad)}: alış kaydı yok, maliyeti 0 sayıldı.`);
    else if (stok < 0) uy.push(`${esc(i.ad)}: aldığından ${f(-stok)} adet fazla satılmış.`);
    tbl += row([esc(i.ad), f(i.ba), ort ? m(ort) : "–", f(i.sa), i.sa ? m(i.sb / i.sa) : "–",
      `<span class="${stok < 0 ? "bad" : ""}">${f(stok)}</span>`,
      i.sa ? `<span class="${kar < 0 ? "bad" : "good"}">${sg(kar)}</span>` : "–",
      i.sa ? `<span class="${kar < 0 ? "bad" : "good"}">${sg(kar / i.sa)}</span>` : "–"]);
  }
  $("ozetTab").innerHTML = items.size ? tbl : `<tr><td class="bos">Alış ve satış ekleyince ürün özeti burada görünür.</td></tr>`;
  $("uyari").innerHTML = uy.join("<br>");
  stokMal = alis.reduce((s, x, i) => s + kalan[i] * x.p, 0);
  tamamSet = new Set([...items].filter(([k, i]) => i.ba && i.ba === i.sa).map(([k]) => k));
  logTablo(satis, "sTab", "s", v);
  const gunTl = gunlukTablo(smal, v, mTL, gunSecim.s);
  const ak = alisTablo(kalan, alisT, stokMal);
  const sel = $("sN"), onceki = sel.value;
  const secenek = [...items.values()].filter(i => i.ba);
  sel.innerHTML = secenek.length
    ? secenek.map(i => `<option value="${esc(i.ad)}">${esc(i.ad)} (kalan ${f(i.ba - i.sa)})</option>`).join("")
    : `<option value="">Önce alış ekle</option>`;
  if (secenek.some(i => i.ad === onceki)) sel.value = onceki;
  kalanSon = kalan;
  lotDoldur();
  const asfx = ak.sec === "*" ? "" : ` · ${ak.sec ? gun(ak.sec) : "tarihsiz"}`;
  $("aToplam").innerHTML = alis.length ? st("Alışın toplam maliyeti" + asfx, m(ak.top)) + st("Kalan stok maliyeti" + asfx, m(ak.mal)) + st("Kalan stok (TL)" + asfx, mTL ? f(ak.mal / 1000 * mTL) + " TL" : "–") : "";
  $("urunler").innerHTML = [...items.values()].map(i => `<option value="${esc(i.ad)}">`).join("");

  const ss = gunSecim.s, gunVar = satis.length > 0;
  let dBrut = 0, dNet = 0, dMal = 0, dAdet = 0;
  satis.forEach((x, i) => { if (ss !== "*" && (x.d || "") !== ss) return; dBrut += x.a * x.p; dNet += x.a * x.p * (1 - vx(x, v)); dMal += smal[i]; dAdet += x.a; });
  const kar = dNet - dMal, kc = kar < -.005 ? "bad" : "good", karTl = gunTl.gorunen, yuzde = dMal ? kar / dMal * 100 : 0;
  const karG = netT - maliyet, kcG = karG < -.005 ? "bad" : "good", karTlG = gunTl.hepsi; // sermaye için hep tüm günler
  $("kKapsam").textContent = !gunVar ? "" : ss === "*" ? "Gösterilen: tüm günler" : `Gösterilen: ${ss ? gun(ss) + " günü" : "tarihsiz kayıtlar"}`;
  $("net").className = "big " + kc;
  $("net").textContent = sg(kar);
  $("ozet").innerHTML = `Gerçekleşen ${kar < 0 ? "zarar" : "kâr"}: <b class="${kc}">${f(karTl)} TL</b> (%${f(yuzde, 1)})` +
    (mTL ? "" : `<br><span class="bad">TL karşılığı için 1m kaç TL olduğunu gir.</span>`);
  $("kstats").innerHTML = st("Toplam alış (tümü)", m(alisT)) + st("Satış (brüt)", m(dBrut)) + st("Satış (net, vergi sonrası)", m(dNet)) +
    st("Satılanların maliyeti", m(dMal)) + st("Ort. adet başı kâr", dAdet ? `${sg(kar / dAdet)} (${f(karTl / dAdet, 2)} TL)` : "–", kc) + st("Stoktaki ürün (maliyet)", m(stokMal));

  const sv = $("sermaye").value.trim().replace(/\s/g, "");
  const sBas = Math.max(parseFloat(sv.includes(",") ? sv.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(sv) ? sv.replace(/\./g, "") : sv) || 0, 0);
  const kModu = $("sBirim").value === "k", ham = kModu ? kParse(sv) : sBas;
  const sBasTl = kModu ? ham / 1000 * mTL : sBas, sBasK = kModu ? ham : (mTL ? sBas / mTL * 1000 : 0);
  const guncel = sBasTl + karTlG, guncelK = sBasK + karG;
  $("sstats").innerHTML = st("Başlangıç", f(sBasTl) + " TL" + (mTL ? ` (${m(sBasK)})` : "")) +
    st("Gerçekleşen kâr", `${karTlG < 0 ? "−" : "+"}${f(Math.abs(karTlG))} TL (${sg(karG)})`, kcG) +
    st("Güncel sermaye", f(guncel) + " TL" + (mTL ? ` (${m(guncelK)})` : "")) +
    st("Sermaye değişimi", sBasTl ? "%" + f(karTlG / sBasTl * 100, 1) : "–", kcG) +
    st("Stoktaki ürün (maliyet)", f(stokMal / 1000 * mTL) + " TL");
  kOzet = `İtem takibi${ss === "*" || !gunVar ? "" : " (" + (ss ? gun(ss) : "tarihsiz") + ")"}: gerçekleşen ${kar < 0 ? "zarar" : "kâr"} ${sg(kar)} (${f(karTl)} TL, %${f(yuzde, 1)}). Güncel sermaye ${f(guncel)} TL.`;
  pusHesapla();
}

function ekle(tip) {
  const n = $(tip + "N").value.trim(), a = parseInt($(tip + "A").value.replace(/\D/g, ""), 10) || 0, p = kParse($(tip + "P").value, birim());
  const hata = $(tip + "Hata");
  if (!n || !a || !p) { hata.textContent = `İtem adı, adet ve fiyat gir. Örnek: Genie, 15, ${BIRIM[birim()].ex}`; return; }
  hata.textContent = "";
  const kayitObj = {n, a, p, d: $(tip + "D").value || bugun()};
  if (tip === "a") kayitObj.id = uid();
  else {
    kayitObj.v = Math.min(num("vergi") / 100, .99); // vergi oranı kayıt anında sabitlenir
    const lid = $("sL").value;
    if (lid) {
      const li = alis.findIndex(l => l.id === lid);
      if (li >= 0 && a > kalanSon[li]) { hata.textContent = `Seçilen alışta yalnızca ${f(kalanSon[li])} adet kalmış.`; return; }
      kayitObj.l = lid;
    }
  }
  (tip === "a" ? alis : satis).push(kayitObj);
  gunSecim[tip] = kayitObj.d;
  $(tip + "A").value = "";
  $(tip + "A").focus();
  kaydet(); hesapla();
}

["a", "s"].forEach(t => {
  $(t + "Ekle").addEventListener("click", () => ekle(t));
  [t + "N", t + "A", t + "P"].forEach(id => $(id).addEventListener("keydown", e => { if (e.key === "Enter") ekle(t); }));
});
["aTab", "sTab"].forEach(id => $(id).addEventListener("click", e => {
  const b = e.target.closest("button[data-i]");
  if (!b) return;
  (b.dataset.t === "a" ? alis : satis).splice(+b.dataset.i, 1);
  kaydet(); hesapla();
}));
document.querySelectorAll(".ayar").forEach(a => {
  a.addEventListener("input", () => { kaydet(); hesapla(); });
  if (a.select) a.addEventListener("focus", () => a.select());
});
$("kopya").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(kOzet); $("kmsg").textContent = "Kopyalandı."; }
  catch (e) { $("kmsg").textContent = "Kopyalanamadı; metni elle seç."; }
  setTimeout(() => $("kmsg").textContent = "", 2500);
});
$("temizle").addEventListener("click", () => {
  const b = $("temizle");
  if (b.dataset.s) {
    alis = []; satis = []; gunKur = {}; kaydet();
    delete b.dataset.s; b.textContent = "Kayıtları temizle";
    clearTimeout(tTimer);
    hesapla();
    return;
  }
  b.dataset.s = "1";
  b.textContent = "Emin misin? Tekrar tıkla";
  tTimer = setTimeout(() => { delete b.dataset.s; b.textContent = "Kayıtları temizle"; }, 3000);
});
$("sN").addEventListener("change", lotDoldur);
[["aGun", "a"], ["sGun", "s"], ["pGun", "p"]].forEach(([id, k]) => $(id).addEventListener("change", e => { gunSecim[k] = e.target.value; hesapla(); }));
$("gunTab").addEventListener("input", e => {
  const i = e.target.closest(".gkur");
  if (!i) return;
  const d = i.dataset.d, x = parseFloat(i.value.replace(",", "."));
  if (x > 0) gunKur[d] = x; else delete gunKur[d];
  const pos = i.selectionStart;
  kaydet(); hesapla();
  const n = [...document.querySelectorAll(".gkur")].find(z => z.dataset.d === d);
  if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (_) {} }
});
$("gunTab").addEventListener("focusin", e => { if (e.target.select && e.target.classList.contains("gkur")) e.target.select(); });
// ---- Puss Pazarı ----
const KAT_VERI = `Premium::Bronze Premium=716|Gold Premium=1996|Platinum Premium=2796|DC Premium=2159|EXP Premium=2796|WAR Premium=2599|Switching Premium=3596
Yükseltme::Trina's Piece=800|Shadow Piece=959|Dragon's Scale=400|Tears of Karivdis=400
Parşömen & İksir::150 Defense Scroll (S) ×15=49|150 Defense Scroll (L) ×30=79|300 Defense Scroll ×30=149|Scroll of Armor 350 ×30=249|500 Health Scroll ×30=49|1000 Health Scroll ×30=99|1500 Health Scroll ×30=149|2000 Health Scroll ×30=249|Health Scroll 60% ×30=299|Speed Potion ×30=79|Attack Damage Scroll ×30=159|Power of Lion Scroll (L) ×30=229|Power of Lion Scroll (S) ×15=129|Strength Scroll (L) ×30=169|Strength Scroll (S) ×10=69|Health Scroll (L) ×30=159|Health Scroll (S) ×10=69|Dexterity Scroll (L) ×30=169|Dexterity Scroll (S) ×10=69|Intelligence Scroll (L) ×30=69|Intelligence Scroll (S) ×10=29|Magic Power Scroll (L) ×30=69|Magic Power Scroll (S) ×10=39|Duration Item=59|Lesson of Master=859|Red Potion=9|Blue Potion=9|Premium Potion (HP)=192|Premium Potion (MP)=192|Voucher for 100 Health Potions=49|Voucher for 300 Health Potions=89|Voucher for 100 Magic Potions=49|Voucher for 300 Magic Potions=89|HP Maestro Voucher=200|MP Maestro Voucher=200|60% Re-Spawn Scroll=69
EXP & Bonus::Symbol of Gladiator ×1=109|Symbol of Gladiator ×5=499|Symbol of Gladiator ×10=769|Symbol of Warrior ×1=109|Symbol of Warrior ×5=499|Symbol of Warrior ×10=769|Symbol of Growth=249|Hyper Noah Scroll=149|NP Increase Item ×10=799|Dryad Voucher (30 Days)=699|Oreads Voucher (30 Days)=699|Nereids Voucher=112|War Tattoo Voucher (30 Days)=187
Hizmet & Kupon::Name Change Scroll=2000|Clan Name Change Scroll=399|Clan Contribution Certificate=1040|Gender Change=749|Nation Transfer=1599|Character Seal Scroll=2800|Redistribution Item=799|Appearance Change=125|Familiar Name Change=349|Voucher for Magic Bag=89|VIP Vault Key=349|Arrange Line=349|Merchant Concentration=159|Menicia's Official List Coupon=360|Seal Exchange Voucher ×10=79|Medium Level Seal Exchange ×50=379|Voucher for Automatic Pet Looting=248|Teleportation Item=99|Genie Hammer=99|Spirit of Genie ×10=149
Kutu & Etkinlik::Dragon Box=280|Pandora's Box=210|Gold Dragon Egg=180|Special Monster Staff=240|Monster Summon Staff=249|Chaos Map Coupon=35|Ancient Text=25|Punishment Stick + Wing=999
Kostüm & Dönüşüm::Dragon's Wing=899|Voucher for a Pathos Glove=249|Pathos Package ×2=479|Minerva Package=729|Yeniceri Armor=429|Yeniceri Helmet=349|Valkyrie Armor Certificate=429|Valkyrie Helmet=349|Gryphon Armor Certificate=429|Gryphon Helmet=349|Bahamut Armor Certificate=429|Bahamut Helmet=349|Menissiah Transform Scroll (El Morad) ×20=249|Menissiah Transform Scroll (Karus) ×20=249|Hera Transform Scroll (El Morad) ×20=249|Hera Transform Scroll (Karus) ×20=249|Patrick Transform Scroll (El Morad) ×20=149|Patrick Transform Scroll (Karus) ×20=149|Cougar Transform Scroll (El Morad) ×20=149|Cougar Transform Scroll (Karus) ×20=149|Crisis (El Morad) ×20=289|Ibex (Karus) ×20=289|Magpie (El Morad) ×20=289|Magpie (Karus) ×20=289
Pet::Cuff Binder Pet=299|Giga Hammer Pet=349|Krowaz Pet=499|Bunevelys Pet=209|Astarod Pet=209|Pidama Pet=299`;
const KAT = [], URUN = [];
KAT_VERI.split("\n").forEach(l => { const [c, r] = l.split("::"); KAT.push(c); r.split("|").forEach(s => { const i = s.lastIndexOf("="); URUN.push({n: s.slice(0, i), c, cash: +s.slice(i + 1)}); }); });
let pus = {stok: [], sat: []}, pKat = "Premium", pTm;
const pAd = s => String(s).trim().toLowerCase();
const pBul = n => URUN.find(u => pAd(u.n) === pAd(n));
const pn = s => parseFloat(String(s).replace(",", ".")) || 0;
const pm = x => { let s = f(Math.abs(x), 3); if (s.includes(",")) s = s.replace(/0+$/, "").replace(/,$/, ""); return (x < -.0005 ? "−" : "") + s + "m"; };
const pmg = x => (x < -.0005 ? "−" : "+") + pm(Math.abs(x));
const pusPar = () => { const v = Math.min(num("cVergi") / 100, .99), ekle = $("cEkle").checked; return {v, ekle, bol: ekle ? 1 - v : 1, sat: num("cSat"), baz: num("cBaz"), cashTl: num("cCash") / 3200, marj: num("cMg") / 100}; };
const pMal = (u, P) => P.sat ? u.cash * P.cashTl / P.sat : 0;
const pIlan = (mal, P) => mal * (1 + P.marj) / P.bol;
const toast = (txt, btn, fn) => {
  $("undoT").textContent = txt; $("undoB").textContent = btn;
  $("undoB").onclick = () => { $("undo").hidden = true; fn(); };
  $("undo").hidden = false; clearTimeout(pTm); pTm = setTimeout(() => { $("undo").hidden = true; }, 8000);
};
function pusYukle(d) {
  const ps = d.pus, inp = d.inp || {};
  if (ps && typeof ps === "object") {
    pus = {
      stok: (Array.isArray(ps.stok) ? ps.stok : []).filter(x => x && typeof x.n === "string" && x.n).map(x => ({n: x.n, a: +x.a || 0, p: +x.p || 0})),
      sat: (Array.isArray(ps.sat) ? ps.sat : []).filter(x => x && typeof x.n === "string" && x.a > 0 && x.p > 0 && x.kur > 0).map(x => ({n: x.n, a: +x.a, p: +x.p, d: x.d || "", mal: +x.mal || 0, kur: +x.kur, v: +x.v || 0}))
    };
  } else { // eski Genie girdilerini taşı
    pus = {stok: [], sat: []};
    if (pn(inp.cG) > 0) pus.stok.push({n: "Spirit of Genie ×10", a: Math.floor(pn(inp.cG)), p: pn(inp.cPg)});
    if (pn(inp.cH) > 0) pus.stok.push({n: "Genie Hammer", a: Math.floor(pn(inp.cH)), p: pn(inp.cPh)});
  }
}
function pusHesapla() {
  const P = pusPar(), act = document.activeElement, psec = gunSecSec(pus.sat, "pGun", "p");
  const keep = act && act.classList && act.classList.contains("pin") ? {k: act.dataset.k, f: act.dataset.f, v: act.value, pos: act.selectionStart} : null;
  const sold = new Map();
  pus.sat.forEach(x => { const k = pAd(x.n), s = sold.get(k) || {a: 0, g: 0}; s.a += x.a; s.g += x.a * x.p; sold.set(k, s); });
  let ta = 0, tm = 0, tg = 0, tk = 0, tl = 0;
  const gr = new Map();
  pus.sat.forEach(x => {
    if (psec !== "*" && (x.d || "") !== psec) return;
    const mal = x.a * x.mal, gel = x.a * x.p * (1 - x.v), kr = gel - mal, kl = kr * x.kur;
    ta += x.a; tm += mal; tg += gel; tk += kr; tl += kl;
    const key = (x.d || "") + "|" + x.n, g = gr.get(key) || {d: x.d || "", n: x.n, a: 0, mal: 0, gel: 0, kr: 0, kl: 0};
    g.a += x.a; g.mal += mal; g.gel += gel; g.kr += kr; g.kl += kl; gr.set(key, g);
  });
  let eldeA = 0, eldeM = 0;
  pus.stok.forEach(x => { const k = Math.max(x.a - (sold.get(pAd(x.n)) || {a: 0}).a, 0), u = pBul(x.n); eldeA += k; eldeM += k * (u ? pMal(u, P) : 0); });
  const c = tk < -.0005 ? "bad" : "good", var_ = pus.sat.length > 0;
  $("cKapsam").textContent = !var_ ? "" : psec === "*" ? "Gösterilen: tüm günler" : `Gösterilen: ${psec ? gun(psec) + " günü" : "tarihsiz kayıtlar"}`;
  $("cNet").className = "big " + c; $("cNet").textContent = var_ ? pmg(tk) : "–";
  $("cOzet").innerHTML = var_ ? `Net ${tk < 0 ? "zarar" : "kâr"}: <b class="${c}">${f(tl)} TL</b> (%${f(tm ? tk / tm * 100 : 0, 1)})` : "Satış ekleyince sonuç burada görünür.";
  $("cStats").innerHTML = var_ ? st("Satılan adet", f(ta)) + st("Toplam maliyet", pm(tm)) + st("Satış geliri (vergi sonrası)", pm(tg)) + st("Net kâr (m)", pmg(tk), c) + st("Net kâr (TL)", f(tl) + " TL", c) + (eldeA ? st("Elde kalan", `${f(eldeA)} adet · ${pm(eldeM)}`) : "") : "";
  let t = row(["", "Ürün", "Gün", "Adet", "Maliyet", "Satış geliri", "Kâr (m)", "Kâr (TL)"], "th");
  [...gr.values()].sort((a, b) => b.d.localeCompare(a.d) || a.n.localeCompare(b.n)).forEach(g => {
    const k = g.kr < -.0005 ? "bad" : "good";
    t += row([`<button type="button" data-act="grupSil" data-d="${esc(g.d)}" data-n="${esc(g.n)}">Sil</button>`, esc(g.n), gun(g.d), f(g.a), pm(g.mal), pm(g.gel), `<span class="${k}">${pmg(g.kr)}</span>`, `<span class="${k}">${f(g.kl)} TL</span>`]);
  });
  if (gr.size) t += row(["", "<b>Toplam</b>", "", `<b>${f(ta)}</b>`, `<b>${pm(tm)}</b>`, `<b>${pm(tg)}</b>`, `<b class="${c}">${pmg(tk)}</b>`, `<b class="${c}">${f(tl)} TL</b>`]);
  $("cGun").innerHTML = gr.size ? t : "";
  $("cBe").textContent = P.sat && P.baz ? `Başabaş marjı %${f((P.baz / (P.sat * (P.ekle ? 1 : 1 - P.v)) - 1) * 100, 1)}` : "İki 1m fiyatını da gir.";

  let s = row(["", "Ürün", "Adet", "Pazar (m)", "Maliyet", "Satılan", "Ort. satış", "Kalan"], "th");
  pus.stok.forEach((x, i) => {
    const u = pBul(x.n), mal = u ? pMal(u, P) : 0, sd = sold.get(pAd(x.n)) || {a: 0, g: 0};
    const val = fld => keep && keep.k == i && keep.f === fld ? keep.v : (x[fld] ? String(x[fld]).replace(".", ",") : "");
    s += row([`<button type="button" data-act="sat" data-i="${i}">Sat</button> <button type="button" data-act="stokSil" data-i="${i}">Çıkar</button>`, esc(x.n),
      `<input class="pin" data-k="${i}" data-f="a" inputmode="numeric" value="${esc(val("a"))}" aria-label="${esc(x.n)} adet">`,
      `<input class="pin" data-k="${i}" data-f="p" inputmode="decimal" value="${esc(val("p"))}" placeholder="${mal ? f(pIlan(mal, P), 3) : ""}" aria-label="${esc(x.n)} pazar fiyatı (m)">`,
      pm(mal), f(sd.a), sd.a ? pm(sd.g / sd.a) : "–", f(x.a - sd.a)]);
  });
  $("pStok").innerHTML = pus.stok.length ? s : `<tr><td class="bos">Aşağıdaki listeden "Ekle" ile ürün ekle.</td></tr>`;
  if (keep) { const n = document.querySelector(`.pin[data-k="${keep.k}"][data-f="${keep.f}"]`); if (n) { n.focus(); try { n.setSelectionRange(keep.pos, keep.pos); } catch (_) {} } }

  let h = row(["", "Ürün", "Gün", "Adet", "Maliyet", "Satış", "Kâr (m)", "Kâr (TL)"], "th");
  let va = 0, vk = 0, vl = 0;
  pus.sat.forEach((x, i) => {
    if (psec !== "*" && (x.d || "") !== psec) return;
    const kr = x.a * (x.p * (1 - x.v) - x.mal), k = kr < -.0005 ? "bad" : "good";
    va += x.a; vk += kr; vl += kr * x.kur;
    h += row([`<button type="button" data-act="satSil" data-i="${i}">Sil</button>`, esc(x.n), gun(x.d), f(x.a), pm(x.mal), pm(x.p), `<span class="${k}">${pmg(kr)}</span>`, `<span class="${k}">${f(kr * x.kur)} TL</span>`]);
  });
  if (var_) h += row(["", `<b>${psec === "*" ? "Toplam" : "Gün toplamı"}</b>`, "", `<b>${f(va)}</b>`, "", "", `<b class="${vk < -.0005 ? "bad" : "good"}">${pmg(vk)}</b>`, `<b class="${vl < -.0005 ? "bad" : "good"}">${f(vl)} TL</b>`]);
  $("pSat").innerHTML = var_ ? h : `<tr><td class="bos">Henüz satış yok.</td></tr>`;

  $("pKat").innerHTML = ["Tümü", ...KAT].map(k => `<button type="button" data-act="kat" data-k="${esc(k)}" aria-pressed="${k === pKat}">${esc(k)}</button>`).join("");
  const q = pAd($("pAra").value);
  const liste = URUN.map((u, i) => [u, i]).filter(([u]) => q ? pAd(u.n).includes(q) : pKat === "Tümü" || u.c === pKat);
  let l = row(["Ürün", "Cash", "Maliyet", "Satış fiyatı", ""], "th");
  liste.forEach(([u, i]) => { const mal = pMal(u, P); l += row([esc(u.n), f(u.cash), pm(mal), mal ? pm(pIlan(mal, P)) : "–", `<button type="button" data-act="ekle" data-u="${i}">Ekle</button>`]); });
  $("pList").innerHTML = liste.length ? l : `<tr><td class="bos">Ürün bulunamadı.</td></tr>`;
}
function pusSatEkle() {
  const P = pusPar(), u = pBul($("pN").value), a = parseInt($("pA").value.replace(/\D/g, ""), 10) || 0, p = pn($("pP").value), h = $("pHata");
  if (!u || !a || !(p > 0)) { h.textContent = "Listeden bir ürün seç; adet ve satış fiyatını (m) gir. Örnek: 50 adet, 7,5"; return; }
  if (!P.sat) { h.textContent = "Önce Girdiler'e \"Satarken 1m (TL)\" yaz."; return; }
  h.textContent = "";
  // maliyet, kur ve vergi kayıt anında sabitlenir
  const gn = $("pD").value || bugun();
  pus.sat.push({n: u.n, a, p, d: gn, mal: pMal(u, P), kur: P.sat, v: P.v});
  gunSecim.p = gn;
  $("pA").value = ""; $("pA").focus(); kaydet(); pusHesapla();
}
$("pUrun").innerHTML = URUN.map(u => `<option value="${esc(u.n)}">`).join("");
$("pD").value = bugun();
$("pEkle").addEventListener("click", pusSatEkle);
["pN", "pA", "pP"].forEach(id => $(id).addEventListener("keydown", e => { if (e.key === "Enter") pusSatEkle(); }));
$("pAra").addEventListener("input", pusHesapla);
$("pStok").addEventListener("input", e => {
  const i = e.target.closest(".pin"); if (!i) return;
  const x = pus.stok[+i.dataset.k]; if (!x) return;
  x[i.dataset.f] = i.dataset.f === "a" ? Math.floor(pn(i.value)) : pn(i.value);
  kaydet(); pusHesapla();
});
$("pStok").addEventListener("focusin", e => { if (e.target.classList.contains("pin")) e.target.select(); });
document.getElementById("tabGenie").addEventListener("click", e => {
  const b = e.target.closest("button[data-act]"); if (!b) return;
  const a = b.dataset.act, i = +b.dataset.i;
  if (a === "grupSil") {
    const d = b.dataset.d, n = b.dataset.n, onceki = pus.sat.slice();
    pus.sat = pus.sat.filter(x => !((x.d || "") === d && x.n === n));
    const k = onceki.length - pus.sat.length;
    kaydet(); pusHesapla();
    toast(`${n} · ${d ? gun(d) : "tarihsiz"}: ${k} satış silindi`, "Geri al", () => { pus.sat = onceki; kaydet(); pusHesapla(); });
  } else if (a === "sat") {
    const x = pus.stok[i]; if (!x) return;
    pane("tabGenie", "sat");
    $("pN").value = x.n; $("pP").value = x.p ? String(x.p).replace(".", ",") : "";
    $("pN").scrollIntoView({behavior: "smooth", block: "center"});
    setTimeout(() => $("pA").focus(), 350);
  } else if (a === "kat") { pKat = b.dataset.k; $("pAra").value = ""; pusHesapla(); }
  else if (a === "stokSil" || a === "satSil") {
    const arr = a === "stokSil" ? pus.stok : pus.sat, x = arr.splice(i, 1)[0];
    kaydet(); pusHesapla();
    toast(`${x.n} ${a === "stokSil" ? "çıkarıldı" : "satışı silindi"}`, "Geri al", () => { arr.splice(i, 0, x); kaydet(); pusHesapla(); });
  } else if (a === "ekle") {
    const u = URUN[+b.dataset.u];
    let k = pus.stok.findIndex(x => pAd(x.n) === pAd(u.n)), yeni = k < 0;
    if (yeni) { pus.stok.push({n: u.n, a: 0, p: 0}); k = pus.stok.length - 1; kaydet(); pusHesapla(); }
    toast(`${u.n} ${yeni ? "eklendi" : "zaten listede"}`, "Oraya git", () => {
      pane("tabGenie", "stok");
      $("pStokSec").scrollIntoView({behavior: "smooth", block: "start"});
      setTimeout(() => { const n = document.querySelector(`.pin[data-k="${k}"][data-f="a"]`); if (n) n.focus(); }, 450);
    });
  }
});
const paneSec = {tabTakip: "ozet", tabGenie: "sonuc"};
function pane(tab, p) {
  paneSec[tab] = p;
  document.querySelectorAll(`#${tab} > section[data-p]`).forEach(x => { x.hidden = x.dataset.p !== p; });
  document.querySelectorAll(`.ptabs[data-for="${tab}"] button`).forEach(b => b.setAttribute("aria-selected", b.dataset.p === p));
}
document.querySelectorAll(".ptabs").forEach(n => n.addEventListener("click", e => {
  const b = e.target.closest("button[data-p]"); if (!b) return;
  pane(n.dataset.for, b.dataset.p);
  if (n.getBoundingClientRect().top < 0) n.scrollIntoView({block: "start"});
}));
pane("tabTakip", "ozet"); pane("tabGenie", "sonuc");
$("aD").value = $("sD").value = bugun();
const showApp = async user => {
  const d = await api("/api/data");
  uygula(d.data || {});
  loggedIn = true;
  if (goc) { goc = false; kaydet(); }
  $("kullanici").textContent = user.username;
  $("auth").hidden = true; $("app").hidden = false;
  hesapla();
};
let mod = "login", resetToken = "";
const BTN = {login: "Giriş yap", reg: "Kayıt ol", forgot: "Sıfırlama bağlantısı gönder", reset: "Şifreyi değiştir"};
const setMod = m => {
  mod = m; $("auth").dataset.mod = m;
  $("authErr").textContent = ""; $("authOk").textContent = "";
  document.querySelectorAll(".tabs [data-mod]").forEach(x => x.setAttribute("aria-selected", x.dataset.mod === m));
  document.querySelectorAll("[data-modes]").forEach(el => {
    const on = el.dataset.modes.split(" ").includes(m);
    el.hidden = !on;
    el.querySelectorAll("input").forEach(i => { i.disabled = !on; });
  });
  $("lblL").firstChild.nodeValue = m === "login" ? "Kullanıcı adı veya e-posta" : "Kullanıcı adı";
  $("fP").autocomplete = m === "login" ? "current-password" : "new-password";
  $("authBtn").textContent = BTN[m];
};
document.querySelectorAll(".tabs [data-mod]").forEach(b => b.addEventListener("click", () => setMod(b.dataset.mod)));
$("linkForgot").addEventListener("click", () => setMod("forgot"));
$("linkBack").addEventListener("click", () => { history.replaceState(null, "", location.pathname); setMod("login"); });
$("authForm").addEventListener("submit", async e => {
  e.preventDefault();
  const err = $("authErr"), ok = $("authOk"); err.textContent = ""; ok.textContent = "";
  try {
    if (mod === "forgot") {
      await api("/api/forgot", "POST", {email: $("fE").value.trim()});
      ok.textContent = "Bu e-posta kayıtlıysa sıfırlama bağlantısı gönderildi. Gelen kutunu ve spam klasörünü kontrol et.";
      return;
    }
    let r;
    if (mod === "reg" || mod === "reset") {
      if ($("fP").value !== $("fP2").value) { err.textContent = "Şifreler aynı değil."; return; }
    }
    if (mod === "reg") r = await api("/api/register", "POST", {username: $("fL").value.trim(), email: $("fE").value.trim(), password: $("fP").value});
    else if (mod === "reset") { r = await api("/api/reset", "POST", {token: resetToken, password: $("fP").value}); history.replaceState(null, "", location.pathname); }
    else r = await api("/api/login", "POST", {login: $("fL").value.trim(), password: $("fP").value});
    $("fP").value = $("fP2").value = "";
    await showApp(r.user);
  } catch (x) { err.textContent = x.message; }
});
document.querySelectorAll(".vtabs [data-tab]").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll(".vtabs [data-tab]").forEach(x => x.setAttribute("aria-selected", x === b));
  $("tabTakip").hidden = b.dataset.tab !== "takip";
  $("tabGenie").hidden = b.dataset.tab !== "genie";
}));
$("cikis").addEventListener("click", async () => { try { await api("/api/logout", "POST", {}); } catch (e) {} location.reload(); });
$("hesapSil").addEventListener("click", async () => {
  if (!confirm("Hesabın ve tüm kayıtların kalıcı olarak silinecek. Emin misin?")) return;
  try { await api("/api/me", "DELETE"); location.reload(); } catch (e) { $("syncMsg").textContent = e.message; }
});
setMod("login");
const rm = location.hash.match(/^#reset=([a-f0-9]{64})$/);
if (rm) { resetToken = rm[1]; setMod("reset"); showAuth(); }
else (async () => { try { const r = await api("/api/me"); await showApp(r.user); } catch (e) { showAuth(); } })();
