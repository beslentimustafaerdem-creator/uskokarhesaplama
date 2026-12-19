const $ = id => document.getElementById(id);
const num = id => Math.max(parseFloat($(id).value.replace(",", ".")) || 0, 0);
const f = (x, d = 0) => x.toLocaleString("tr-TR", {minimumFractionDigits: d, maximumFractionDigits: d});
const m = k => Math.abs(k) >= 1000 ? (k / 1000).toLocaleString("tr-TR", {maximumFractionDigits: 3}) + "m" : f(k) + "k";
const sg = k => (k < 0 ? "−" : "+") + m(Math.abs(k));
const row = (c, t = "td", cls = "") => `<tr class="${cls}">` + c.map(x => `<${t}>${x}</${t}>`).join("") + "</tr>";
const st = (k, x, c = "") => `<div class="stat"><span>${k}</span><b class="${c}">${x}</b></div>`;
const esc = s => s.replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const bugun = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const gun = d => d ? d.split("-").reverse().join(".") : "–";
const KEY = "item-takip-v1";
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let alis = [], satis = [], kOzet = "", tTimer, tamamSet = new Set(), kalanSon = [], gunKur = {}, goc = false;

const gecerli = a => Array.isArray(a) ? a.filter(x => x && typeof x.n === "string" && x.n && x.a > 0 && x.p > 0) : [];
// Satışın kendi vergi oranı (kayıt anında sabitlenir); yoksa verilen yedek oran kullanılır
const vx = (x, v) => typeof x.v === "number" && x.v >= 0 && x.v <= .99 ? x.v : v;
let saveT, loggedIn = false;
const uygula = d => {
  alis = gecerli(d.alis); satis = gecerli(d.satis);
  alis.forEach(x => { if (!x.id) x.id = uid(); });
  if (d.inp) document.querySelectorAll(".ayar").forEach(a => { if (a.id in d.inp) { if (a.type === "checkbox") a.checked = d.inp[a.id] === "true"; else a.value = d.inp[a.id]; } });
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
    try { await api("/api/data", "PUT", {alis, satis, inp, gunMTL: gunKur}); $("syncMsg").textContent = "Kaydedildi"; }
    catch (e) { if (e.status === 401) showAuth(); else $("syncMsg").textContent = "Kaydedilemedi, bağlantını kontrol et."; }
  }, 600);
};

function kParse(s) {
  s = String(s).trim().toLowerCase().replace(/\s/g, "");
  const mm = s.endsWith("m");
  if (mm) s = s.slice(0, -1);
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (!mm) s = s.replace(/\./g, "");
  const x = parseFloat(s);
  return isFinite(x) && x > 0 ? (mm ? x * 1000 : x) : 0;
}

const itemHucre = x => {
  const l = x.l ? alis.find(z => z.id === x.l) : null;
  return esc(x.n) + (l ? ` <small style="color:var(--mut)">· ${f(l.p, 1).replace(/,0$/, "")}k</small>` : "");
};

function lotDoldur() {
  const sl = $("sL"), onceki = sl.value, key = $("sN").value.trim().toLowerCase();
  let h = `<option value="">Otomatik (en eski)</option>`;
  alis.forEach((l, i) => {
    if (l.n.trim().toLowerCase() === key && kalanSon[i] > 0)
      h += `<option value="${l.id}">${f(l.p, 1).replace(/,0$/, "")}k · ${f(kalanSon[i])} adet · ${gun(l.d)}</option>`;
  });
  sl.innerHTML = h;
  if ([...sl.options].some(o => o.value === onceki)) sl.value = onceki;
}

function logTablo(arr, id, tip, v) {
  const net = tip === "s";
  let t = row(["İtem", "Gün", "Adet × fiyat", net ? "Brüt" : "Toplam", ...(net ? ["Vergi", "Net"] : []), ""], "th");
  arr.forEach((x, i) => {
    const b = x.a * x.p;
    t += row([itemHucre(x), gun(x.d), `${f(x.a)} × ${f(x.p, 1).replace(/,0$/, "")}k`, m(b), ...(net ? [`%${f(vx(x, v) * 100, 1).replace(/,0$/, "")}`, m(b * (1 - vx(x, v)))] : []),
      `<button type="button" data-t="${tip}" data-i="${i}" aria-label="Satırı sil">Sil</button>`], "td", tamamSet.has(x.n.trim().toLowerCase()) ? "tam" : "");
  });
  const ta = arr.reduce((s, x) => s + x.a, 0), tb = arr.reduce((s, x) => s + x.a * x.p, 0), tn = arr.reduce((s, x) => s + x.a * x.p * (1 - vx(x, v)), 0);
  if (arr.length) t += row(["<b>Toplam</b>", "", `<b>${f(ta)} adet</b>`, `<b>${m(tb)}</b>`, ...(net ? ["", `<b>${m(tn)}</b>`] : []), ""]);
  $(id).innerHTML = arr.length ? t : `<tr><td class="bos">Henüz kayıt yok.</td></tr>`;
}

function gunlukTablo(smal, v, mTL) {
  const gunler = new Map();
  satis.forEach((x, i) => {
    const k = x.d || "", g = gunler.get(k) || {a: 0, net: 0, mal: 0};
    g.a += x.a; g.net += x.a * x.p * (1 - vx(x, v)); g.mal += smal[i];
    gunler.set(k, g);
  });
  const act = document.activeElement;
  let t = row(["Gün", "Satılan adet", "Net gelir", "Maliyet", "Kâr", "1m (TL)", "Kâr (TL)"], "th");
  let toplam = 0;
  [...gunler.entries()].sort((a, b) => b[0].localeCompare(a[0])).forEach(([k, g]) => {
    const kur = k && gunKur[k] > 0 ? gunKur[k] : mTL;
    const kr = g.net - g.mal, c = kr < -.005 ? "bad" : "good", tl = kr / 1000 * kur;
    toplam += tl;
    const duzen = act && act.classList && act.classList.contains("gkur") && act.dataset.d === k;
    const deger = duzen ? act.value : (gunKur[k] ? String(gunKur[k]).replace(".", ",") : "");
    const girdi = k
      ? `<input class="gkur" data-d="${esc(k)}" inputmode="decimal" value="${esc(deger)}" placeholder="${f(mTL, 2).replace(/,00$/, "")}" aria-label="${gun(k)} için 1m kaç TL">`
      : f(mTL, 2).replace(/,00$/, "");
    t += row([k ? gun(k) : "Tarihsiz", f(g.a), m(g.net), m(g.mal), `<span class="${c}">${sg(kr)}</span>`, girdi, `<span class="${c}">${f(tl)} TL</span>`]);
  });
  if (gunler.size) t += row(["<b>Toplam</b>", "", "", "", "", "", `<b class="${toplam < -.005 ? "bad" : "good"}">${f(toplam)} TL</b>`]);
  $("gunTab").innerHTML = gunler.size ? t : `<tr><td class="bos">Satış ekleyince günlük kâr burada görünür.</td></tr>`;
  return toplam;
}

function alisTablo(kalan, alisT, stokMal) {
  let t = row(["İtem", "Gün", "Adet × fiyat", "Toplam", "Kalan", "Kalan maliyet", ""], "th");
  let ta = 0, tk = 0;
  alis.forEach((x, i) => {
    ta += x.a; tk += kalan[i];
    const bitti = kalan[i] === 0;
    t += row([esc(x.n), gun(x.d), `${f(x.a)} × ${f(x.p, 1).replace(/,0$/, "")}k`, m(x.a * x.p),
      `<span style="${bitti ? "color:var(--mut)" : ""}">${f(kalan[i])}</span>`, m(kalan[i] * x.p),
      `<button type="button" data-t="a" data-i="${i}" aria-label="Satırı sil">Sil</button>`], "td", bitti ? "tam" : "");
  });
  if (alis.length) t += row(["<b>Toplam</b>", "", `<b>${f(ta)} adet</b>`, `<b>${m(alisT)}</b>`, `<b>${f(tk)}</b>`, `<b>${m(stokMal)}</b>`, ""]);
  $("aTab").innerHTML = alis.length ? t : `<tr><td class="bos">Henüz kayıt yok.</td></tr>`;
}

function hesapla() {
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
  const gunTl = gunlukTablo(smal, v, mTL);
  alisTablo(kalan, alisT, stokMal);
  const sel = $("sN"), onceki = sel.value;
  const secenek = [...items.values()].filter(i => i.ba);
  sel.innerHTML = secenek.length
    ? secenek.map(i => `<option value="${esc(i.ad)}">${esc(i.ad)} (kalan ${f(i.ba - i.sa)})</option>`).join("")
    : `<option value="">Önce alış ekle</option>`;
  if (secenek.some(i => i.ad === onceki)) sel.value = onceki;
  kalanSon = kalan;
  lotDoldur();
  $("aToplam").innerHTML = alis.length ? st("Alışın toplam maliyeti", m(alisT)) + st("Kalan stok maliyeti", m(stokMal)) + st("Kalan stok (TL)", mTL ? f(stokMal / 1000 * mTL) + " TL" : "–") : "";
  $("urunler").innerHTML = [...items.values()].map(i => `<option value="${esc(i.ad)}">`).join("");

  const net = netT, kar = net - maliyet, kc = kar < -.005 ? "bad" : "good";
  const karTl = gunTl, yuzde = maliyet ? kar / maliyet * 100 : 0;
  $("net").className = "big " + kc;
  $("net").textContent = sg(kar);
  $("ozet").innerHTML = `Gerçekleşen ${kar < 0 ? "zarar" : "kâr"}: <b class="${kc}">${f(karTl)} TL</b> (%${f(yuzde, 1)})` +
    (mTL ? "" : `<br><span class="bad">TL karşılığı için 1m kaç TL olduğunu gir.</span>`);
  $("kstats").innerHTML = st("Toplam alış", m(alisT)) + st("Satış (brüt)", m(brut)) + st("Satış (net, vergi sonrası)", m(net)) +
    st("Satılanların maliyeti", m(maliyet)) + st("Ort. adet başı kâr", satAdet ? `${sg(kar / satAdet)} (${f(karTl / satAdet, 2)} TL)` : "–", kc) + st("Stoktaki ürün (maliyet)", m(stokMal));

  const sv = $("sermaye").value.trim().replace(/\s/g, "");
  const sBas = Math.max(parseFloat(sv.includes(",") ? sv.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(sv) ? sv.replace(/\./g, "") : sv) || 0, 0);
  const kModu = $("sBirim").value === "k", ham = kModu ? kParse(sv) : sBas;
  const sBasTl = kModu ? ham / 1000 * mTL : sBas, sBasK = kModu ? ham : (mTL ? sBas / mTL * 1000 : 0);
  const guncel = sBasTl + karTl, guncelK = sBasK + kar;
  $("sstats").innerHTML = st("Başlangıç", f(sBasTl) + " TL" + (mTL ? ` (${m(sBasK)})` : "")) +
    st("Gerçekleşen kâr", `${karTl < 0 ? "−" : "+"}${f(Math.abs(karTl))} TL (${sg(kar)})`, kc) +
    st("Güncel sermaye", f(guncel) + " TL" + (mTL ? ` (${m(guncelK)})` : "")) +
    st("Sermaye değişimi", sBasTl ? "%" + f(karTl / sBasTl * 100, 1) : "–", kc) +
    st("Stoktaki ürün (maliyet)", f(stokMal / 1000 * mTL) + " TL");
  kOzet = `İtem takibi: gerçekleşen ${kar < 0 ? "zarar" : "kâr"} ${sg(kar)} (${f(karTl)} TL, %${f(yuzde, 1)}). Güncel sermaye ${f(guncel)} TL.`;
  genieHesapla();
}

function genieHesapla() {
  const cashTl = num("cCash") / 3200, baz = num("cBaz"), sat = num("cSat");
  const v = Math.min(num("cVergi") / 100, .99);
  const ekle = $("cEkle").checked, bol = ekle ? 1 - v : 1;
  let gM = 0, gI = 0, tCash = 0;
  let oyun = row(["Ürün (adet başı)", "Maliyet", "Satış fiyatı", "Ele geçen"], "th");
  let tl = row(["Ürün", "Maliyet/adet", "İlan", "Kâr/adet", "Toplam", "Kâr %"], "th");
  for (const [ad, cash, adetId, marjId, fiyatId] of [["Genie", 149, "cG", "cMg", "cPg"], ["Genie Hammer", 99, "cH", "cMh", "cPh"]]) {
    const adet = Math.floor(num(adetId)), maliyet = cash * cashTl;
    const marj = num(marjId) / 100;
    const mk = sat ? maliyet / sat * 1000 : 0, sabit = num(fiyatId);
    const ik = sabit ? sabit * 1000 : mk * (1 + marj) / bol;
    const ilan = sabit || (baz ? maliyet / baz * (1 + marj) / bol : 0);
    const fark = ilan * sat * (1 - v) - maliyet;
    const cls = fark < -.005 ? "bad" : "good";
    gM += mk * adet; gI += ik * adet; tCash += cash * adet;
    oyun += row([ad, m(mk), m(ik), m(ik * (1 - v))]);
    tl += row([`${ad} ×${adet}`, f(maliyet, 2) + " TL", f(ilan * 1000) + "k",
      `<span class="${cls}">${f(fark, 2)} TL</span>`, `<span class="${cls}">${f(fark * adet)} TL</span>`,
      `<span class="${cls}">%${f(maliyet ? fark / maliyet * 100 : 0, 1)}</span>`]);
  }
  const gN = gI * (1 - v), net = gN - gM, cls = net < -.005 ? "bad" : "good";
  oyun += row(["Toplam", m(gM), m(gI), m(gN)]);
  $("cOyun").innerHTML = oyun;
  $("cTl").innerHTML = tl;
  $("cNet").className = "big " + cls;
  $("cNet").textContent = (net < 0 ? "−" : "+") + m(Math.abs(net));
  $("cOzet").innerHTML = `TL ${net < 0 ? "zararım" : "kârım"}: <b class="${cls}">${f(net / 1000 * num("cMTL"))} TL</b> (%${f(gM ? net / gM * 100 : 0, 1)})<br>Toplam cash: ${f(tCash)} · 1 cash: ${f(cashTl, 4)} TL`;
  $("cBe").textContent = sat && baz ? `Başabaş marjı %${f((baz / (sat * (ekle ? 1 : 1 - v)) - 1) * 100, 1)}` : "İki 1m fiyatını da gir.";
}

function ekle(tip) {
  const n = $(tip + "N").value.trim(), a = parseInt($(tip + "A").value.replace(/\D/g, ""), 10) || 0, p = kParse($(tip + "P").value);
  const hata = $(tip + "Hata");
  if (!n || !a || !p) { hata.textContent = "İtem adı, adet ve fiyat gir. Örnek: Genie, 15, 7.200"; return; }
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
