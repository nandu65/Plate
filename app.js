"use strict";
const $ = i => document.getElementById(i);
const norm = s => String(s).toLowerCase().replace(/[_\-]+/g, " ").replace(/\s+/g, " ").trim();
const num = v => Math.max(0, Math.min(100000, Number(v) || 0));
const el = (t, text, cls) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (cls) e.className = cls; return e };
const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v } catch (e) { return d } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); if (k !== "pl.pending") { pendingSync = true; localStorage.setItem("pl.pending", "true"); } return true } catch (e) { say("Could not save in this browser. Free some space or copy a backup."); return false } };
async function syncNow(auto) {
  if (!navigator.onLine) return;
  try {
    const freshFoods = await fetch("foods.json?t=" + Date.now()).then(r => r.json());
    if (freshFoods && freshFoods.model) {
      foods = freshFoods;
      foods.model = Object.fromEntries(Object.entries(foods.model).map(([k, v]) => [norm(k), v]));
      foods.extra = Object.fromEntries(Object.entries(foods.extra).map(([k, v]) => [norm(k), v]));
      fillList();
    }
    if ("serviceWorker" in navigator) { const reg = await navigator.serviceWorker.getRegistration(); if (reg) reg.update().catch(() => {}); }
    pendingSync = false; localStorage.setItem("pl.pending", "false");
    localStorage.setItem("pl.lastSync", new Date().toISOString());
    if (auto) say("Back online — synced.");
  } catch (e) {}
}
window.addEventListener("online", () => syncNow(true));
const say = t => { $("status").textContent = t; };
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  localStorage.setItem("pl.theme", t);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = t === "dark" ? "#090b0a" : "#f3efe6";
  $("themeIco").innerHTML = t === "dark"
    ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>'
    : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>';
}
applyTheme(localStorage.getItem("pl.theme") || "light");
$("themeBtn").onclick = () => applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
$("editGoalBtn").onclick = () => { $("goalBox").hidden = !$("goalBox").hidden; if (!$("goalBox").hidden) $("goal").focus() };
$("fabCam").onclick = () => { showTab("home"); $("logCard").scrollIntoView({ behavior: "smooth", block: "center" }); $("photo").click(); };
document.querySelectorAll(".back-home").forEach(b => b.onclick = () => showTab("home"));

function jumpToLog(focusSearch) {
  showTab("home");
  $("logCard").scrollIntoView({ behavior: "smooth", block: "center" });
  if (focusSearch) setTimeout(() => $("search").focus(), 120);
}
function showTab(name) {
  document.querySelectorAll("[data-panel]").forEach(p => p.hidden = p.dataset.panel !== name);
  document.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("active", b.dataset.tab === name));
  if (name === "browse") renderBrowse();
}
document.querySelectorAll("[data-tab]").forEach(b => b.onclick = () => showTab(b.dataset.tab));
const key = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const dayAt = o => { const d = new Date(); d.setDate(d.getDate() + o); return d };
const sum = (a, k) => a.reduce((s, x) => s + num(x[k]), 0);
const r1 = v => Math.round((Number(v) || 0) * 10) / 10;
let SIM = load("pl.sim", 0.85);                                  // how alike a photo must be to one you taught
const ALIASES = {
  chawal: ["white rice (cooked)", "brown rice (cooked)", "biryani", "rajma chawal", "dal khichdi"],
  bhat: ["white rice (cooked)", "brown rice (cooked)"],
  rice: ["white rice (cooked)", "brown rice (cooked)", "biryani", "rajma chawal", "dal khichdi"],
  dahi: ["curd", "raita", "lassi (sweet)"],
  yogurt: ["curd", "raita"],
  chai: ["tea (with milk & sugar)", "tea (without sugar)", "milk (whole)", "sugar"],
  tea: ["tea (with milk & sugar)", "tea (without sugar)"],
  coffee: ["coffee (with milk & sugar)", "black coffee"],
  chapatti: ["chapati", "roti", "phulka (no ghee)", "roti (with ghee)"],
  phulka: ["phulka (no ghee)", "chapati", "roti"],
  roti: ["roti", "phulka (no ghee)", "roti (with ghee)", "jowar bhakri", "bajra bhakri"],
  bhakri: ["jowar bhakri", "bajra bhakri"],
  paratha: ["plain paratha", "aloo paratha"],
  egg: ["egg (boiled)", "omelette", "egg bhurji", "anda curry"],
  anda: ["egg (boiled)", "omelette", "egg bhurji", "anda curry"],
  chicken: ["chicken breast (cooked)", "chicken curry", "chicken tikka", "chicken pizza", "chicken wings"],
  paneer: ["paneer (raw)", "paneer bhurji", "palak paneer", "paneer masala", "paneer pizza"],
  dal: ["dal (cooked, with tadka)", "toor dal (cooked)", "moong dal (cooked)", "masoor dal (cooked)", "chana dal (cooked)", "dal khichdi", "sambar"],
  sabzi: ["mixed veg sabzi", "cabbage sabzi", "lauki sabzi", "palak sabzi (spinach)", "bhindi masala", "aloo gobi"],
  subzi: ["mixed veg sabzi", "cabbage sabzi", "lauki sabzi", "palak sabzi (spinach)"],
  butter: ["butter", "ghee", "peanut butter"],
  milk: ["milk (whole)", "milk (toned)", "milk (skim)"],
  doodh: ["milk (whole)", "milk (toned)", "milk (skim)"],
  fruit: ["banana", "apple", "mango", "papaya", "guava", "watermelon", "pomegranate", "orange", "grapes"],
  dryfruit: ["almonds", "walnuts", "cashews", "pistachios", "raisins", "dates (khajoor)", "dried figs (anjeer)", "dried apricots", "prunes (dried plums)", "dried cranberries", "makhana (fox nuts, roasted)"],
  nuts: ["almonds", "walnuts", "cashews", "pistachios", "hazelnuts", "brazil nuts", "macadamia nuts", "pecans", "pine nuts", "peanuts (roasted)"],
  seeds: ["pumpkin seeds", "chia seeds", "flax seeds", "sunflower seeds", "sesame seeds (til)", "watermelon seeds"],
  badam: ["almonds", "almond butter"], kaju: ["cashews"], akhrot: ["walnuts"], khajoor: ["dates (khajoor)"],
  anjeer: ["dried figs (anjeer)"], pista: ["pistachios"], til: ["sesame seeds (til)"], alsi: ["flax seeds"],
  makhana: ["makhana (fox nuts, roasted)"],
  gud: ["jaggery (gud)"], aloo: ["potato (boiled)", "aloo gobi", "aloo methi", "aloo mutter"],
  nariyal: ["coconut water", "coconut oil"],
  oil: ["olive oil", "coconut oil", "ghee"],
  dosa: ["masala dosa", "neer dosa", "rava dosa", "set dosa"],
  lassi: ["lassi (sweet)", "chaas", "buttermilk (plain)"],
  protein: ["whey protein (powder)", "casein protein (powder)", "egg whites (boiled)", "chicken breast (cooked)", "soya chunks (boiled)", "greek yogurt (plain)", "egg (boiled)", "paneer (raw)"]
};

let labels = [], foods = {}, session = null, ready = false, previewUrl = null;
let logs = load("pl.log", []), goal = load("pl.goal", 2000), waterGoal = load("pl.waterGoal", 2500), macroGoals = load("pl.macros", {}), taught = load("pl.taught", []), custom = load("pl.custom", {}), lastWeights = load("pl.weights", {}), combos = load("pl.combos", []), favs = load("pl.favs", []), water = load("pl.water", {}), track = load("pl.track", {}), tares = load("pl.tares", []), reminders = load("pl.reminders", []), barcodes = load("pl.barcodes", {}), pendingSync = load("pl.pending", false);
let offset = 0, cur = null, progDays = 7, progMetric = "kcal", activeCat = "all", activeSort = "best";

const THUMB_RULES = [
  [/biryani/, "biryani"],
  [/tea|chai|coffee/, "chai"],
  [/chicken|mutton|fish|kebab/, "chicken"],
  [/egg|omelette|anda/, "egg"],
  [/curd|raita|lassi|chaas|buttermilk|milk/, "curd"],
  [/\bdal\b|sambar|rajma|chole|chana masala/, "dal"],
  [/dosa|uttapam|idiyappam/, "dosa"],
  [/idli|vada|paniyaram|dhokla|poha|upma|pongal/, "idli"],
  [/paneer|tofu|korma/, "paneer"],
  [/rice|khichdi|chawal/, "rice"],
  [/roti|chapati|paratha|naan|kulcha|bhakri|bhature|puri|bread/, "roti"],
  [/sabzi|aloo|bhindi|palak|lauki|cabbage|soya|thali/, "sabzi"],
  [/gulab jamun|halwa|laddu|jalebi|kheer|kaju katli|rasgulla|modak|mysore pak|balushahi|gujhia|ghevar|phirni|kulfi|falooda|honey|jaggery/, "sweet"]
];
function foodThumb(name) {
  const n = norm(name), f = allFoods()[n];
  if (f && f.img) return f.img;
  for (const [re, file] of THUMB_RULES) if (re.test(n)) return "thumbs/" + file + ".jpg";
  return null;
}

/* ---------- foods & search ---------- */
function allFoods() { return Object.assign({}, foods.extra || {}, foods.model || {}, custom) }
function fillList() { renderSearch(); renderCustom(); renderCombos(); renderRecent(); renderFavs() }
const TADKA_OPTS = [
  { id: "toil1", label: "+1 tsp oil", k: 45, f: 5 },
  { id: "toil2", label: "+1 tbsp oil", k: 124, f: 13.8 },
  { id: "tghee1", label: "+1 tsp ghee", k: 45, f: 5 },
  { id: "tghee2", label: "+1 tbsp ghee", k: 126, f: 14 }
];
function renderFavs() {
  const valid = favs.filter(x => allFoods()[norm(x.name)]);
  $("favRow").hidden = !valid.length;
  $("favChips").replaceChildren(...valid.map(x => {
    const b = el("button", "★ " + x.name + " · " + x.g + "g", "chip"); b.type = "button";
    b.onclick = () => {
      const n = norm(x.name), f = allFoods()[n]; if (!f) return;
      const e = { id: "m" + Date.now(), date: key(dayAt(offset)), at: Date.now(), meal: $("meal").value, tag: "", name: n, g: x.g, kcal: f.k * x.g / 100, p: f.p * x.g / 100, c: f.c * x.g / 100, f: f.f * x.g / 100, fb: (f.fb || 0) * x.g / 100 };
      logs.push(e); store("pl.log", logs); render(); renderRecent(); say("1-tap logged " + x.g + "g " + n + ".");
    };
    return b;
  }));
}
function renderRecent() {
  const counts = {};
  logs.forEach(e => { counts[e.name] = (counts[e.name] || 0) + 1; });
  const all = allFoods();
  const top = Object.entries(counts).filter(([n]) => all[n]).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n]) => n);
  $("recentRow").hidden = !top.length;
  $("recentChips").replaceChildren(...top.map(n => {
    const b = el("button", null, "chip"), th = foodThumb(n);
    if (th) { const im = el("img", null, "chip-thumb"); im.src = th; im.alt = ""; b.append(im) }
    b.append(document.createTextNode(n));
    b.type = "button"; b.onclick = () => pick(n, "search", null);
    return b;
  }));
}
function findFoods(q, cat = "all", srt = "best", lim = 16) {
  const all = allFoods(), names = Object.keys(all).filter(n => matchCat(all[n], cat)).sort();
  if (!q) return cat === "all" && srt === "best" ? sortHits(names, all, srt).slice(0, lim) : sortHits(names, all, srt).slice(0, lim);
  const hits = [], seen = new Set();
  const add = n => { if (all[n] && matchCat(all[n], cat) && !seen.has(n)) { seen.add(n); hits.push(n) } };
  const als = n => (all[n] && Array.isArray(all[n].aliases)) ? all[n].aliases.map(norm) : [];

  names.filter(n => n === q).forEach(add);
  names.filter(n => als(n).some(a => a === q)).forEach(add);
  names.filter(n => n.startsWith(q)).forEach(add);
  names.filter(n => als(n).some(a => a.startsWith(q))).forEach(add);
  names.filter(n => n.includes(q)).forEach(add);
  names.filter(n => als(n).some(a => a.includes(q))).forEach(add);
  Object.entries(ALIASES).forEach(([alias, targets]) => {
    if (alias === q || alias.includes(q) || q.includes(alias)) targets.forEach(add);
  });
  return sortHits(hits, all, srt).slice(0, lim);
}
function matchCat(f, cat = activeCat) {
  if (!f || cat === "all") return true;
  if (cat === "hp") return (f.p || 0) >= 12;
  if (cat === "hfb") return (f.fb || 0) >= 4;
  if (cat === "hc") return (f.c || 0) >= 35;
  if (cat === "lf") return (f.f || 0) <= 3;
  if (cat === "lc") return (f.k || 0) <= 100;
  return f.cat === cat;
}
function sortHits(hits, all, srt = activeSort) {
  if (srt === "best") return hits;
  return hits.slice().sort((a, b) => {
    const fa = all[a], fb = all[b];
    if (srt === "p_desc") return (fb.p || 0) - (fa.p || 0);
    if (srt === "fb_desc") return (fb.fb || 0) - (fa.fb || 0);
    if (srt === "c_desc") return (fb.c || 0) - (fa.c || 0);
    if (srt === "k_asc") return (fa.k || 0) - (fb.k || 0);
    if (srt === "k_desc") return (fb.k || 0) - (fa.k || 0);
    return 0;
  });
}
function renderSearch() {
  const q = norm($("search").value), box = $("sresults");
  if (!q) { box.hidden = true; box.replaceChildren(); return }
  const all = allFoods(), hits = findFoods(q, "all", "best", 12);
  box.hidden = false;
  if (!hits.length) { box.replaceChildren(el("span", "No match. Add it below under Foods.", "mute")); return }
  box.replaceChildren(...hits.map(n => {
    const b = el("button", null, "chip"), th = foodThumb(n);
    if (th) { const im = el("img", null, "chip-thumb"); im.src = th; im.alt = ""; b.append(im) }
    b.append(document.createTextNode(n + " "), el("small", Math.round(all[n].k) + " kcal"));
    b.onclick = () => { pick(n, "search", null); $("search").value = ""; renderSearch() };
    return b;
  }));
}

let browsePicked = null;
function showBrowseDetail(n) {
  const f = allFoods()[n]; if (!f) return;
  browsePicked = n;
  $("bDetail").hidden = false;
  const th = foodThumb(n);
  if (th) { $("bDetImg").src = th; $("bDetImg").hidden = false; } else { $("bDetImg").hidden = true; }
  $("bDetName").textContent = n;
  $("bDetMeta").textContent = (f.cat || "Custom") + (f.state ? " · " + f.state : "") + (f.src ? " · " + f.src : "") + (f.pc ? " · 1 pc ≈ " + f.pc + "g" : "");
  $("bDetMacros").replaceChildren(...[
    ["kcal", Math.round(f.k)],
    ["Protein", r1(f.p) + "g"],
    ["Carbs", r1(f.c) + "g"],
    ["Fat", r1(f.f) + "g"],
    ["Fiber", r1(f.fb || 0) + "g"]
  ].map(([lbl, val]) => {
    const k = el("div", null, "kpi"); k.style.padding = "8px 4px";
    k.append(el("b", String(val)), el("span", lbl));
    return k;
  }));
  $("bDetAliases").textContent = (f.aliases && f.aliases.length) ? ("Aliases: " + f.aliases.join(", ")) : "";
  $("bDetail").scrollIntoView({ behavior: "smooth", block: "nearest" });
}
function renderBrowse() {
  const q = norm($("bSearch").value), all = allFoods();
  const hits = findFoods(q, activeCat, activeSort, 40);
  $("bCount").textContent = hits.length + " food" + (hits.length === 1 ? "" : "s") + " shown (values per 100 g). Tap any food to view all macros.";
  $("bResults").replaceChildren(...(hits.length ? hits.map(n => {
    const f = all[n], card = el("div", null, "meal-card"), th = foodThumb(n);
    card.style.cursor = "pointer";
    let lead;
    if (th) { lead = el("img", null, "meal-thumb"); lead.src = th; lead.alt = ""; }
    else { lead = el("div", null, "meal-ico Lunch"); lead.textContent = "🍽"; }
    const body = el("div", null, "meal-body");
    body.append(
      el("div", f.cat || "Custom", "meal-top"),
      el("div", n, "meal-name"),
      el("div", Math.round(f.k) + " kcal · P: " + r1(f.p) + "g · C: " + r1(f.c) + "g · F: " + r1(f.f) + "g · Fb: " + r1(f.fb || 0) + "g", "meal-macros")
    );
    card.append(lead, body);
    card.onclick = () => showBrowseDetail(n);
    return card;
  }) : [el("p", "No foods match this filter.", "mute")]));
}
$("bSearch").oninput = renderBrowse;
$("filterSel").onchange = () => { activeCat = $("filterSel").value; renderBrowse(); };
$("sortSel").onchange = () => { activeSort = $("sortSel").value; renderBrowse(); };
$("bDetClose").onclick = () => { $("bDetail").hidden = true; };
$("bDetLog").onclick = () => { if (!browsePicked) return; showTab("home"); pick(browsePicked, "search", null); $("logCard").scrollIntoView({ behavior: "smooth", block: "center" }); };

/* ---------- model ---------- */
async function init() {
  try {
    [foods, labels] = await Promise.all([fetch("foods.json").then(r => r.json()), fetch("labels.json").then(r => r.json())]);
    foods.model = Object.fromEntries(Object.entries(foods.model).map(([k, v]) => [norm(k), v]));
    foods.extra = Object.fromEntries(Object.entries(foods.extra).map(([k, v]) => [norm(k), v]));
    fillList();
  } catch (e) { say("Could not load the food list. Open the app from its web address, not as a file."); return }
  try {
    ort.env.wasm.wasmPaths = new URL("ort/", location.href).href; ort.env.wasm.numThreads = 1;
    session = await ort.InferenceSession.create("model.onnx", { executionProviders: ["wasm"] });
    ready = true; say("Ready. Put the food on the scale and take a photo.");
  } catch (e) { console.error("model load:", e && e.message || e); say("Food model not found. You can still search any food by name. (Put model.onnx next to this page to turn on photo recognition.)") }
}

function toTensor(img) {
  const S = 224, w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const side = Math.min(w, h), c = document.createElement("canvas"); c.width = c.height = S;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S).data, f = new Float32Array(3 * S * S), m = [0.485, 0.456, 0.406], s = [0.229, 0.224, 0.225];
  for (let i = 0; i < S * S; i++) for (let k = 0; k < 3; k++) f[k * S * S + i] = (d[i * 4 + k] / 255 - m[k]) / s[k];
  return new ort.Tensor("float32", f, [1, 3, S, S]);
}
const softmax = a => { const m = Math.max(...a), e = a.map(v => Math.exp(v - m)), t = e.reduce((p, q) => p + q, 0); return e.map(v => v / t) };
const cosine = (a, b) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i] } return d / (Math.sqrt(x * y) || 1) };

const SEG_MAP = { 0b1111110: "0", 0b0110000: "1", 0b1101101: "2", 0b1111001: "3", 0b0110011: "4", 0b1011011: "5", 0b1011111: "6", 0b1110000: "7", 0b1111111: "8", 0b1111011: "9" };
function readScaleGrams(img) {
  try {
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (!w || !h) return null;
    const sc = Math.min(1, 600 / w), nw = Math.round(w * sc), nh = Math.round(h * sc);
    const c = document.createElement("canvas"); c.width = nw; c.height = nh;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, nw, nh);
    const d = ctx.getImageData(0, 0, nw, nh).data;
    const pxG = (x, y) => d[(y * nw + x) * 4 + 1];
    const y0 = Math.floor(nh * 0.45);
    let gxMin = nw, gxMax = 0, gyMin = nh, gyMax = 0, cnt = 0;
    for (let y = y0; y < nh; y++) {
      for (let x = 0; x < nw; x++) {
        const i = (y * nw + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
        if (g > 110 && (g - Math.max(r, b)) > 45) {
          cnt++;
          if (x < gxMin) gxMin = x; if (x > gxMax) gxMax = x;
          if (y < gyMin) gyMin = y; if (y > gyMax) gyMax = y;
        }
      }
    }
    if (cnt < 300 || (gxMax - gxMin) < 25 || (gyMax - gyMin) < 12) return null;
    const padX = Math.max(3, Math.floor((gxMax - gxMin) * 0.08)), padY = Math.max(2, Math.floor((gyMax - gyMin) * 0.10));
    const x1 = gxMin + padX, y1 = gyMin + padY, x2 = gxMax - padX, y2 = gyMax - padY;
    const bw = x2 - x1 + 1, bh = y2 - y1 + 1;
    if (bw < 15 || bh < 10) return null;

    const gv = [];
    for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) gv.push(pxG(x, y));
    gv.sort((a, b) => a - b);
    const p5 = gv[Math.floor(gv.length * 0.05)], p75 = gv[Math.floor(gv.length * 0.75)];
    const thresh = p75 - Math.max(16, (p75 - p5) * 0.45);

    const colDark = [];
    for (let x = x1; x <= x2; x++) {
      let s = 0; for (let y = y1; y <= y2; y++) if (pxG(x, y) < thresh) s++;
      colDark.push(s);
    }
    const segs = [], minCol = Math.max(2, Math.floor(bh * 0.10));
    let inSeg = false, sx = 0;
    for (let i = 0; i < colDark.length; i++) {
      if (colDark[i] >= minCol && !inSeg) { inSeg = true; sx = i; }
      else if (colDark[i] < minCol && inSeg) { inSeg = false; if (i - sx >= Math.max(2, Math.floor(bh * 0.10))) segs.push([x1 + sx, x1 + i - 1]); }
    }
    if (inSeg && (colDark.length - sx) >= Math.max(2, Math.floor(bh * 0.10))) segs.push([x1 + sx, x2]);

    const sz = (ax1, ay1, ax2, ay2) => {
      let tot = 0, dark = 0;
      for (let yy = Math.max(y1, ay1); yy <= Math.min(y2, ay2); yy++) {
        for (let xx = Math.max(x1, ax1); xx <= Math.min(x2, ax2); xx++) {
          tot++; if (pxG(xx, yy) < thresh) dark++;
        }
      }
      return tot ? dark / tot : 0;
    };

    let out = "";
    for (const [dx1, dx2] of segs) {
      let dy1 = y2, dy2 = y1;
      for (let y = y1; y <= y2; y++) {
        for (let x = dx1; x <= dx2; x++) if (pxG(x, y) < thresh) { if (y < dy1) dy1 = y; if (y > dy2) dy2 = y; break; }
      }
      const dh = dy2 - dy1 + 1, dw = dx2 - dx1 + 1;
      if (dh < bh * 0.45) continue;
      if (dw < dh * 0.25) { out += "1"; continue; }
      const a = sz(dx1 + Math.floor(dw * 0.20), dy1, dx1 + Math.floor(dw * 0.80), dy1 + Math.floor(dh * 0.18)) > 0.35;
      const b = sz(dx1 + Math.floor(dw * 0.60), dy1 + Math.floor(dh * 0.14), dx2, dy1 + Math.floor(dh * 0.45)) > 0.28;
      const c2 = sz(dx1 + Math.floor(dw * 0.45), dy1 + Math.floor(dh * 0.55), dx2, dy1 + Math.floor(dh * 0.86)) > 0.28;
      const dd = sz(dx1 + Math.floor(dw * 0.22), dy1 + Math.floor(dh * 0.84), dx1 + Math.floor(dw * 0.78), dy2) > 0.38;
      const ee = sz(dx1, dy1 + Math.floor(dh * 0.55), dx1 + Math.floor(dw * 0.35), dy1 + Math.floor(dh * 0.86)) > 0.28;
      const ff = sz(dx1, dy1 + Math.floor(dh * 0.14), dx1 + Math.floor(dw * 0.35), dy1 + Math.floor(dh * 0.45)) > 0.28;
      const gg = sz(dx1 + Math.floor(dw * 0.22), dy1 + Math.floor(dh * 0.42), dx1 + Math.floor(dw * 0.78), dy1 + Math.floor(dh * 0.58)) > 0.35;
      const code = (a << 6) | (b << 5) | (c2 << 4) | (dd << 3) | (ee << 2) | (ff << 1) | gg;
      const ch = SEG_MAP[code];
      if (!ch) return null;
      out += ch;
    }
    const numVal = Number(out);
    return (out.length >= 1 && out.length <= 4 && numVal >= 1 && numVal <= 5000) ? numVal : null;
  } catch (e) { return null; }
}

const SPLIT_DISHES = {
  "rajma chawal": ["white rice (cooked)", "rajma (cooked)"],
  "dal khichdi": ["white rice (cooked)", "dal (cooked, with tadka)"],
  "chole bhature": ["chole (cooked)", "chapati"],
  "puri bhaji": ["poori (plain)", "aloo mutter"],
  "curd rice": ["white rice (cooked)", "curd"],
  "bisi bele bath": ["white rice (cooked)", "sambar"],
  "thali": ["white rice (cooked)", "dal (cooked, with tadka)", "chapati", "mixed veg sabzi"]
};

$("photo").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  const url = previewUrl = URL.createObjectURL(f), img = new Image(); img.src = url;
  try { await img.decode() } catch (err) { say("That photo could not be read. Try a JPEG or PNG."); return }
  $("preview").src = url; $("previewWrap").hidden = false; $("resetLogCard").hidden = false;
  const scaleG = readScaleGrams(img);
  let cropDataUrl = null, top1Guess = null;
  try {
    const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const cc = document.createElement("canvas"); cc.width = cc.height = 224;
    cc.getContext("2d").drawImage(img, ((img.naturalWidth || img.width) - side) / 2, ((img.naturalHeight || img.height) - side) / 2, side, side, 0, 0, 224, 224);
    cropDataUrl = cc.toDataURL("image/jpeg", 0.8);
  } catch (err) {}
  cur = { emb: null, picked: null, from: null, scaleGrams: scaleG, cropDataUrl, top1Guess: null };
  if (!ready) { say(scaleG ? ("Scale read: " + scaleG + " g. Search the food below.") : "Photo recognition is not available. Search the food by name below."); showGuesses([]); return }
  say("Looking…");
  try {
    const out = await session.run({ [session.inputNames[0]]: toTensor(img) });
    const logits = Array.from(out.logits.data), p = softmax(logits);
    cur.emb = Array.from(out.embedding.data);
    const top = p.map((v, i) => [labels[i], v]).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([n, v]) => ({ name: norm(n), note: Math.round(v * 100) + "%" }));
    cur.top1Guess = top[0] ? top[0].name : null;
    const mine = {}; taught.forEach(t => { const s = cosine(cur.emb, t.emb); if (s >= SIM && (!mine[t.name] || s > mine[t.name])) mine[t.name] = s });
    const yours = Object.entries(mine).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n]) => ({ name: n, note: "yours" }));
    const list = yours.concat(top.filter(t => !yours.some(y => y.name === t.name)));
    showGuesses(list);
    say(scaleG ? ("Scale read: " + scaleG + " g · Tap the right food or search.") : "Tap the right food, or search for it. Then enter the grams.");
  } catch (err) { say(scaleG ? ("Scale read: " + scaleG + " g · Search the food by name.") : "Could not read this photo with the model. Search the food by name instead."); showGuesses([]) }
};

function showGuesses(list) {
  $("guesses").hidden = !list.length;
  $("guesses").replaceChildren(...list.map(g => {
    const b = el("button", null, "chip"), th = foodThumb(g.name);
    if (th) { const im = el("img", null, "chip-thumb"); im.src = th; im.alt = ""; b.append(im) }
    b.append(document.createTextNode(g.name + " "), el("small", g.note));
    b.setAttribute("aria-pressed", "false");
    b.onclick = () => pick(g.name, g.note === "yours" ? "yours" : "model", b);
    return b;
  }));
}
function pick(name, from, btn) {
  const keyName = norm(name), f = allFoods()[keyName]; if (!f) { say("Not in the food list. Add it under Add your own food."); return }
  document.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", String(c === btn)));
  cur = cur || { emb: null }; cur.picked = keyName; cur.from = from; cur.tadka = null;
  $("step2").hidden = false; $("resetLogCard").hidden = false; $("leftoverBox").hidden = true; $("picked").textContent = cur.picked;
  const updatePinBtn = () => {
    const isFav = favs.some(x => norm(x.name) === keyName);
    $("pinFavBtn").textContent = isFav ? "★ Pinned" : "☆ Pin";
  };
  updatePinBtn();
  $("pinFavBtn").onclick = () => {
    const idx = favs.findIndex(x => norm(x.name) === keyName);
    if (idx >= 0) { favs.splice(idx, 1); say("Removed from Pinned Favorites."); }
    else { favs.push({ name: keyName, g: num($("grams").value) || lastWeights[keyName] || 100 }); say("Pinned! Now available for 1-tap logging."); }
    store("pl.favs", favs); updatePinBtn(); renderFavs();
  };
  $("tadkaChips").replaceChildren(...TADKA_OPTS.map(t => {
    const b = el("button", t.label, "chip"); b.type = "button"; b.setAttribute("aria-pressed", "false");
    b.onclick = () => {
      const same = cur.tadka && cur.tadka.id === t.id;
      cur.tadka = same ? null : t;
      $("tadkaChips").querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", String(!same && c === b)));
      calc();
    };
    return b;
  }));
  const th = foodThumb(keyName);
  if (th) { $("pickThumb").src = th; $("pickThumb").hidden = false; } else { $("pickThumb").hidden = true; }
  const srcTag = custom[keyName] ? "Custom food" : ((f.cat ? f.cat + " · " : "") + (f.src || "IFCT / USDA") + (f.ver === "verified" ? " ✓" : " (est.)"));
  $("foodSource").textContent = srcTag;
  $("teach").parentElement.hidden = !cur.emb || from === "yours";
  $("flagBtn").hidden = !(cur && cur.cropDataUrl);
  $("flagBtn").textContent = "Flag wrong guess";
  $("flagBtn").classList.remove("confirm");
  renderTareChips();
  const splitParts = SPLIT_DISHES[keyName];
  if (splitParts) {
    $("splitBtn").hidden = false;
    $("splitBtn").onclick = () => {
      const box = $("sresults"); box.hidden = false;
      box.replaceChildren(...splitParts.filter(n => allFoods()[n]).map(n => {
        const b = el("button", null, "chip"), th = foodThumb(n);
        if (th) { const im = el("img", null, "chip-thumb"); im.src = th; im.alt = ""; b.append(im) }
        b.append(document.createTextNode(n + " "), el("small", Math.round(allFoods()[n].k) + " kcal"));
        b.onclick = () => pick(n, "search", null);
        return b;
      }));
      say("Pick each item separately and enter its grams.");
    };
  } else {
    $("splitBtn").hidden = true;
  }
  const lw = (cur && cur.scaleGrams) ? cur.scaleGrams : lastWeights[keyName];
  $("grams").value = lw ? lw : "";
  if (f.pc > 0) {
    $("pieceBox").hidden = false;
    $("pieces").value = lw ? r1(lw / f.pc) : "";
    $("foodSource").textContent += " · 1 pc ≈ " + f.pc + "g";
  } else {
    $("pieceBox").hidden = true;
    $("pieces").value = "";
  }
  const pcChips = f.pc > 0 ? [1, 2, 3, 4].map(n => ({ l: n + (n === 1 ? " pc" : " pcs"), v: Math.round(n * f.pc), p: n })) : [];
  const presets = [lw ? { l: "Last " + lw + "g", v: lw } : null, ...pcChips, 50, 100, 150, 200, 250].filter(Boolean);
  const seenW = new Set();
  $("weightChips").replaceChildren(...presets.map(p => {
    const val = typeof p === "object" ? p.v : p, lbl = typeof p === "object" ? p.l : p + "g";
    if (seenW.has(val) && !(typeof p === "object" && p.p)) return null; seenW.add(val);
    const b = el("button", lbl, "chip"); b.type = "button";
    b.onclick = () => {
      $("grams").value = val;
      if (f.pc > 0) $("pieces").value = (typeof p === "object" && p.p) ? p.p : r1(val / f.pc);
      calc();
    };
    return b;
  }).filter(Boolean));
  if (f.pc > 0 && !lw) $("pieces").focus(); else $("grams").focus();
  calc();
}
$("search").oninput = renderSearch;
$("search").onkeydown = e => { if (e.key === "Enter") { const hits = findFoods(norm($("search").value)); if (hits.length) { e.preventDefault(); pick(hits[0], "search", null); $("search").value = ""; renderSearch() } } };

function calc() {
  const f = cur && cur.picked && allFoods()[cur.picked], g = num($("grams").value);
  $("save").disabled = !(f && g > 0);
  $("saveNext").disabled = !(f && g > 0);
  const tk = cur && cur.tadka ? cur.tadka : null;
  const kcal = f ? f.k * g / 100 + (tk ? tk.k : 0) : 0;
  const p = f ? f.p * g / 100 : 0, c = f ? f.c * g / 100 : 0, fat = f ? f.f * g / 100 + (tk ? tk.f : 0) : 0;
  const fbTxt = (f && f.fb) ? (" · Fb " + r1(f.fb * g / 100) + " g") : "";
  const tkTxt = tk ? (" (" + tk.label + ")") : "";
  $("result").textContent = f && g > 0 ? Math.round(kcal) + " kcal" + tkTxt + " · P " + r1(p) + " g · C " + r1(c) + " g · F " + r1(fat) + " g" + fbTxt : (f ? f.k + " kcal per 100 g. Enter grams" + (f.pc > 0 ? " or pieces." : ".") : "");
}
$("leftoverBtn").onclick = () => {
  $("leftoverBox").hidden = !$("leftoverBox").hidden;
  if (!$("leftoverBox").hidden) {
    if (!$("loBefore").value && $("grams").value) $("loBefore").value = $("grams").value;
    $("loAfter").focus();
  }
};
$("loApply").onclick = () => {
  const b = num($("loBefore").value), a = num($("loAfter").value);
  const eaten = Math.round(b - a);
  if (eaten <= 0) { say("Before weight must be greater than leftover weight."); return }
  $("grams").value = eaten;
  const f = cur && cur.picked && allFoods()[cur.picked];
  if (f && f.pc > 0) $("pieces").value = r1(eaten / f.pc);
  $("leftoverBox").hidden = true;
  calc();
  say("Leftover subtracted: " + eaten + " g eaten.");
};
$("grams").oninput = () => {
  const f = cur && cur.picked && allFoods()[cur.picked];
  if (f && f.pc > 0) { const g = num($("grams").value); $("pieces").value = g > 0 ? r1(g / f.pc) : ""; }
  calc();
};
$("pieces").oninput = () => {
  const f = cur && cur.picked && allFoods()[cur.picked];
  if (f && f.pc > 0) { const p = num($("pieces").value); $("grams").value = p > 0 ? Math.round(p * f.pc) : ""; }
  calc();
};

function saveEntry(keepLogging) {
  const f = allFoods()[cur.picked], g = num($("grams").value); if (!f || !g) return;
  const tk = cur && cur.tadka ? cur.tadka : null;
  const tagText = [$("mealTag").value || "", tk ? tk.label : ""].filter(Boolean).join(" · ");
  const e = { id: "m" + Date.now(), date: key(dayAt(offset)), at: Date.now(), meal: $("meal").value, tag: tagText, name: cur.picked, g, kcal: f.k * g / 100 + (tk ? tk.k : 0), p: f.p * g / 100, c: f.c * g / 100, f: f.f * g / 100 + (tk ? tk.f : 0), fb: (f.fb || 0) * g / 100 };
  logs.push(e); if (!store("pl.log", logs)) { logs.pop(); return }
  lastWeights[cur.picked] = g; store("pl.weights", lastWeights);
  if (cur.emb && $("teach").checked && cur.from !== "yours" && taught.length < 300) { taught.push({ name: cur.picked, emb: cur.emb.map(v => +v.toFixed(4)) }); store("pl.taught", taught) }
  cur = null; $("step2").hidden = true; $("guesses").hidden = true; $("previewWrap").hidden = true; $("resetLogCard").hidden = true; $("photo").value = ""; $("grams").value = ""; $("pieces").value = ""; $("mealTag").value = "";
  autoSelectMeal();
  say(keepLogging ? "Saved! Search or snap your next item." : "Saved."); render(); renderRecent();
  if (keepLogging) { $("search").focus(); } else { showTab("home"); }
}
$("flagBtn").onclick = async () => {
  if (!cur || !cur.cropDataUrl || !cur.picked) return;
  if ($("flagBtn").textContent === "Flag wrong guess") {
    $("flagBtn").textContent = "Tap again to flag";
    $("flagBtn").classList.add("confirm");
    return;
  }
  try {
    const existing = (await mediaOp("readonly", s => s.get("flags"))) || [];
    existing.push({ at: new Date().toISOString(), guessed: cur.top1Guess || "unknown", label: cur.picked, img: cur.cropDataUrl });
    await mediaOp("readwrite", s => s.put(existing.slice(-100), "flags"));
    $("flagBtn").hidden = true;
    say("Flagged! Saved photo as '" + cur.picked + "' for retraining.");
  } catch (e) { say("Could not save flagged photo."); }
};
$("clearPhotoBtn").onclick = () => {
  if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
  $("previewWrap").hidden = true; $("guesses").hidden = true; $("photo").value = "";
  if (cur) { cur.emb = null; }
  $("resetLogCard").hidden = $("step2").hidden && !$("search").value;
  say("Photo closed.");
};
$("resetLogCard").onclick = () => {
  if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
  cur = null; $("step2").hidden = true; $("guesses").hidden = true; $("sresults").hidden = true;
  $("previewWrap").hidden = true; $("resetLogCard").hidden = true;
  $("photo").value = ""; $("search").value = ""; $("grams").value = ""; $("pieces").value = "";
  say("Cleared.");
};
$("save").onclick = () => saveEntry(false);
$("saveNext").onclick = () => saveEntry(true);

/* ---------- log ---------- */
function render() {
  const k = key(dayAt(offset)), list = logs.filter(e => e.date === k).sort((a, b) => a.at - b.at), t = Math.round(sum(list, "kcal"));
  $("day").textContent = offset === 0 ? "Today" : offset === -1 ? "Yesterday" : dayAt(offset).toLocaleDateString(undefined, { day: "numeric", month: "short" });
  $("next").disabled = offset >= 0;
  $("total").textContent = t;
  $("goalMirror").textContent = goal;
  $("targetDisp").textContent = goal + " kcal goal";
  $("left").textContent = t > goal ? (t - goal) : (goal - t);
  $("leftLbl").textContent = t > goal ? "Over" : "Remaining";
  const pct = Math.min(1, t / goal);
  $("arc").style.strokeDashoffset = (226 * (1 - pct)).toFixed(1);
  $("arc").classList.toggle("over", t > goal);

  const targets = {
    p: macroGoals.p > 0 ? macroGoals.p : Math.round(goal * 0.25 / 4),
    c: macroGoals.c > 0 ? macroGoals.c : Math.round(goal * 0.50 / 4),
    f: macroGoals.f > 0 ? macroGoals.f : Math.round(goal * 0.25 / 9),
    fb: 30
  };
  [["mp", "barp", "gp", "p"], ["mc", "barc", "gc", "c"], ["mf", "barf", "gf", "f"], ["mfb", "barfb", "gfb", "fb"]].forEach(([valId, barId, goalId, m]) => {
    const v = Math.round(sum(list, m)), tg = targets[m];
    $(valId).textContent = v + "g";
    $(goalId).textContent = "/ " + tg + "g";
    $(barId).style.width = Math.min(100, (v / tg) * 100) + "%";
  });
  if (document.activeElement !== $("goal")) $("goal").value = goal;
  if (document.activeElement !== $("goalP")) $("goalP").value = macroGoals.p || "";
  if (document.activeElement !== $("goalC")) $("goalC").value = macroGoals.c || "";
  if (document.activeElement !== $("goalF")) $("goalF").value = macroGoals.f || "";
  $("saveComboBtn").hidden = list.length < 2;

  const mTotals = {}, mProt = {};
  list.forEach(e => { mTotals[e.meal] = (mTotals[e.meal] || 0) + num(e.kcal); mProt[e.meal] = (mProt[e.meal] || 0) + num(e.p); });
  const mKeys = ["Breakfast", "Afternoon", "Evening", "Night", "Lunch", "Snack", "Dinner"].filter(m => mTotals[m] > 0);
  $("mealSubtotals").hidden = !mKeys.length;
  $("mealSubtotals").replaceChildren(...mKeys.map(m => el("span", m + ": " + Math.round(mTotals[m]) + " kcal · " + r1(mProt[m]) + "g P", "chip")));

  $("log").replaceChildren(...(list.length ? list.map(e => {
    const card = el("div", null, "meal-card");
    const th = foodThumb(e.name);
    let lead;
    if (th) {
      lead = el("img", null, "meal-thumb"); lead.src = th; lead.alt = "";
    } else {
      lead = el("div", null, "meal-ico " + e.meal);
      const icons = {
        Breakfast: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 18a5 5 0 0 0-10 0"/><line x1="12" y1="2" x2="12" y2="9"/><line x1="4.22" y1="10.22" x2="5.64" y2="11.64"/><line x1="1" y1="18" x2="3" y2="18"/><line x1="21" y1="18" x2="23" y2="18"/><line x1="18.36" y1="11.64" x2="19.78" y2="10.22"/><line x1="23" y1="22" x2="1" y2="22"/></svg>',
        Afternoon: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/></svg>',
        Evening: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
        Night: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
      };
      icons.Lunch = icons.Afternoon; icons.Snack = icons.Evening; icons.Dinner = icons.Night;
      lead.innerHTML = icons[e.meal] || icons.Afternoon;
    }
    const body = el("div", null, "meal-body");
    body.append(
      el("div", e.meal + (e.tag ? " · " + e.tag : ""), "meal-top"),
      el("div", e.name, "meal-name"),
      el("div", Math.round(e.kcal) + " kcal · " + e.g + " g · P: " + r1(e.p) + "g · C: " + r1(e.c) + "g · F: " + r1(e.f) + "g", "meal-macros")
    );
    const editBtn = el("button", "Edit", "pill-btn");
    editBtn.onclick = () => {
      if (card.querySelector(".inline-edit")) { card.querySelector(".inline-edit").remove(); return; }
      const ed = el("div", null, "row inline-edit");
      ed.style.cssText = "width:100%;margin-top:8px;padding-top:8px;border-top:1px dashed var(--line);gap:6px";
      const gInp = el("input"); gInp.type = "number"; gInp.min = "1"; gInp.max = "5000"; gInp.value = String(e.g); gInp.style.cssText = "width:86px;padding:6px 8px;font-size:13px";
      const mSel = el("select"); mSel.style.cssText = "padding:6px 8px;font-size:13px";
      ["Breakfast", "Afternoon", "Evening", "Night"].forEach(m => { const o = el("option", m); if (m === e.meal) o.selected = true; mSel.append(o); });
      const sv = el("button", "Save", "main"); sv.type = "button"; sv.style.cssText = "padding:6px 12px;font-size:12.5px";
      sv.onclick = () => {
        const f = allFoods()[norm(e.name)], gVal = num(gInp.value);
        if (!gVal) return;
        e.meal = mSel.value;
        if (f) {
          e.g = gVal; e.kcal = f.k * gVal / 100; e.p = f.p * gVal / 100; e.c = f.c * gVal / 100; e.f = f.f * gVal / 100; e.fb = (f.fb || 0) * gVal / 100;
        } else if (e.g > 0) {
          const ratio = gVal / e.g;
          e.g = gVal; e.kcal *= ratio; e.p *= ratio; e.c *= ratio; e.f *= ratio; e.fb = (e.fb || 0) * ratio;
        }
        store("pl.log", logs); render(); say("Updated " + e.name + " (" + e.meal + ", " + gVal + " g).");
      };
      ed.append(gInp, el("span", "g", "mute"), mSel, sv);
      body.append(ed);
      gInp.focus();
    };
    const x = el("button", "Remove", "rm-btn");
    x.onclick = () => { if (x.textContent === "Remove") { x.textContent = "Confirm"; x.classList.add("confirm"); return } logs = logs.filter(y => y.id !== e.id); store("pl.log", logs); render() };
    card.append(lead, body, editBtn, x);
    return card;
  }) : [el("p", "Nothing logged for this day yet. Tap the camera button below to add a meal.", "mute")]));

  const days = [-6, -5, -4, -3, -2, -1, 0].map(o => ({ o, d: dayAt(o), v: sum(logs.filter(e => e.date === key(dayAt(o))), "kcal") })), max = Math.max(goal, ...days.map(x => x.v));
  const loggedDays = days.filter(x => x.v > 0);
  const bank = (loggedDays.length * goal) - loggedDays.reduce((s, x) => s + x.v, 0);
  $("calBank").textContent = !loggedDays.length ? "Log meals to track your 7-day calorie bank." : (bank >= 0 ? "7-day bank: +" + Math.round(bank) + " kcal saved (Biryani buffer)" : "7-day bank: " + Math.round(bank) + " kcal over budget");

  const wGoal = waterGoal || 2500, wVal = num(water[k] || 0);
  const tr = track[k] || {};
  const pToday = Math.round(sum(list, "p")), fbToday = Math.round(sum(list, "fb")), stepsToday = Math.round(num(tr.steps || 0));
  let scoreTxt = "Ready";
  if (list.length || wVal > 0 || stepsToday > 0) {
    if (t > goal * 1.15) scoreTxt = "🔥 Biryani Mode";
    else if (pToday >= targets.p * 0.85 && t <= goal * 1.05 && wVal >= wGoal * 0.8) scoreTxt = "🦁 Beast Mode";
    else if (pToday >= targets.p * 0.8 && t <= goal) scoreTxt = "💪 Clean Cut";
    else if (wVal >= wGoal) scoreTxt = "💧 Hydration King";
    else if (fbToday >= 25) scoreTxt = "🥗 Fiber Pro";
    else scoreTxt = "⚡ Active Day";
  }
  const scorePill = $("bokkaloScore");
  scorePill.textContent = scoreTxt;
  scorePill.style.background = t > goal * 1.15 ? "rgba(217,56,41,.16)" : (scoreTxt.includes("Beast") || scoreTxt.includes("Clean") ? "var(--accent-soft)" : "rgba(230,147,30,.15)");
  scorePill.style.color = t > goal * 1.15 ? "var(--over)" : (scoreTxt.includes("Beast") || scoreTxt.includes("Clean") ? "var(--accent)" : "var(--carb)");

  const calcStreak = pred => {
    let s = 0;
    for (let i = 0; i < 30; i++) {
      const dt = key(dayAt(-i));
      if (pred(dt)) s++;
      else if (i === 0) continue;
      else break;
    }
    return s;
  };
  const pStreak = calcStreak(dt => sum(logs.filter(e => e.date === dt), "p") >= targets.p * 0.9);
  const wStreak = calcStreak(dt => num(water[dt] || 0) >= wGoal);
  const stStreak = calcStreak(dt => num((track[dt] || {}).steps || 0) >= 6000);
  const streakChips = [
    ["💪 Protein: " + pStreak + "d", "var(--prot)"],
    ["💧 Water: " + wStreak + "d", "var(--fat)"],
    ["👟 Steps: " + stStreak + "d", "var(--carb)"]
  ];
  const mkStreakChips = box => box.replaceChildren(...streakChips.map(([txt, clr]) => {
    const sp = el("span", txt, "pill-btn");
    sp.style.borderColor = clr; sp.style.color = clr;
    return sp;
  }));
  mkStreakChips($("goalStreaks"));
  if ($("progGoalStreaks")) mkStreakChips($("progGoalStreaks"));

  $("hdrStreak").textContent = loggedDays.length + "d";
  $("streakDays").textContent = loggedDays.length + " / 7";
  $("weekAvg").textContent = loggedDays.length ? Math.round(loggedDays.reduce((s, x) => s + x.v, 0) / loggedDays.length) : 0;
  $("totalLogs").textContent = logs.length;
  $("weekStrip").replaceChildren(...days.map(x => {
    const w = el("div", null, "w-day"), dot = el("div", x.v > 0 ? "✓" : "", "w-dot" + (x.v > 0 ? " done" : "") + (x.o === 0 ? " today" : ""));
    w.append(el("span", x.d.toLocaleDateString(undefined, { weekday: "narrow" })), dot);
    return w;
  }));

  $("waterDisp").textContent = wVal + " / " + wGoal + " ml";
  $("barWater").style.width = Math.min(100, (wVal / wGoal) * 100) + "%";
  if (document.activeElement !== $("goalW")) $("goalW").value = wGoal;
  if (offset === 0 && window.AndroidBridge && AndroidBridge.updateWidget) {
    try { AndroidBridge.updateWidget(Math.round(goal - t), Math.round(wVal)); } catch (e) {}
  }

  const parts = [];
  if (tr.wt > 0) parts.push(tr.wt + " kg");
  if (tr.steps > 0) parts.push(tr.steps + " steps");
  $("trackDisp").textContent = parts.length ? parts.join(" · ") : "Not logged today";
  if (document.activeElement !== $("tWt")) $("tWt").value = tr.wt || "";
  if (document.activeElement !== $("tSteps")) $("tSteps").value = tr.steps || "";

  renderProgress();
}

$("tSave").onclick = () => {
  const k = key(dayAt(offset)), wt = num($("tWt").value), steps = Math.round(num($("tSteps").value));
  if (!wt && !steps) { say("Enter weight or steps to save."); return }
  track[k] = { wt, steps };
  store("pl.track", track); render(); say("Weight & steps saved.");
};
$("tReset").onclick = () => {
  const k = key(dayAt(offset));
  delete track[k]; store("pl.track", track); render(); say("Weight & steps reset.");
};

function addWater(delta) {
  const k = key(dayAt(offset));
  water[k] = Math.max(0, Math.min(10000, (num(water[k] || 0) + delta)));
  store("pl.water", water); render();
}
$("wAdd250").onclick = () => addWater(250);
$("wAdd500").onclick = () => addWater(500);
$("wSub250").onclick = () => addWater(-250);
$("wReset").onclick = () => { const k = key(dayAt(offset)); water[k] = 0; store("pl.water", water); render(); say("Water reset to 0 ml."); };
$("wCustomAdd").onclick = () => {
  const v = Math.round(num($("wCustom").value));
  if (!v) { say("Enter water amount in ml."); return }
  addWater(v); $("wCustom").value = ""; say("Added " + v + " ml water.");
};

function renderProgress() {
  document.querySelectorAll("#progRange [data-range]").forEach(b => {
    const active = Number(b.dataset.range) === progDays;
    b.style.background = active ? "var(--accent)" : "";
    b.style.color = active ? "var(--on)" : "";
    b.style.borderColor = active ? "var(--accent)" : "";
  });
  document.querySelectorAll("#progMetric [data-metric]").forEach(b => {
    b.setAttribute("aria-pressed", String(b.dataset.metric === progMetric));
  });

  const todayStr = key(new Date());
  let dates = [];
  if (progDays > 0) {
    for (let i = progDays - 1; i >= 0; i--) dates.push(key(dayAt(-i)));
  } else {
    const allDates = new Set([...logs.map(e => e.date), ...Object.keys(water).filter(d => water[d] > 0), todayStr]);
    dates = Array.from(allDates).sort();
  }

  const series = dates.map(dt => {
    const dayLogs = logs.filter(e => e.date === dt), tr = track[dt] || {};
    return {
      dt,
      kcal: Math.round(sum(dayLogs, "kcal")),
      p: r1(sum(dayLogs, "p")),
      c: r1(sum(dayLogs, "c")),
      f: r1(sum(dayLogs, "f")),
      w: num(water[dt] || 0),
      wt: num(tr.wt || 0),
      steps: Math.round(num(tr.steps || 0)),
      count: dayLogs.length
    };
  });

  const activeDays = series.filter(d => d.kcal > 0 || d.w > 0);
  const totKcal = series.reduce((s, d) => s + d.kcal, 0);
  const totP = r1(series.reduce((s, d) => s + d.p, 0));
  const totC = r1(series.reduce((s, d) => s + d.c, 0));
  const totF = r1(series.reduce((s, d) => s + d.f, 0));
  const totW = series.reduce((s, d) => s + d.w, 0);
  const totEntries = series.reduce((s, d) => s + d.count, 0);

  $("streakDays").textContent = activeDays.length + " / " + series.length;
  $("weekAvg").textContent = (activeDays.length ? Math.round(totKcal / activeDays.length) : 0) + " kcal";
  $("totalLogs").textContent = totEntries;

  $("progTotals").replaceChildren(
    ...[
      ["Total", totKcal + " kcal"],
      ["Protein", totP + "g"],
      ["Carbs", totC + "g"],
      ["Water", (totW / 1000).toFixed(1) + "L"]
    ].map(([lbl, val]) => {
      const k = el("div", null, "kpi");
      k.append(el("b", String(val)), el("span", lbl));
      return k;
    })
  );

  const vals = series.map(d => d[progMetric]);
  const maxVal = Math.max(progMetric === "kcal" ? goal : 10, ...vals, 1);
  const colorMap = { kcal: "var(--accent)", p: "var(--prot)", c: "var(--carb)", f: "var(--fat)", w: "var(--fat)", wt: "var(--accent2)", steps: "var(--prot)" };
  const col = colorMap[progMetric] || "var(--accent)";
  const W = 360, H = 140, padB = 22, padT = 14, chartH = H - padB - padT;
  const barW = Math.max(6, Math.min(28, (W - 20) / Math.max(1, series.length) - 4));
  const step = (W - 16) / Math.max(1, series.length);

  let svg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:150px;display:block">`;
  if (progMetric === "kcal") {
    const gy = padT + chartH * (1 - goal / maxVal);
    svg += `<line x1="8" y1="${gy.toFixed(1)}" x2="${W - 8}" y2="${gy.toFixed(1)}" stroke="var(--mute)" stroke-dasharray="4 4" stroke-opacity="0.45"/>`;
  }
  series.forEach((d, i) => {
    const v = d[progMetric];
    const bh = v > 0 ? Math.max(4, (v / maxVal) * chartH) : 2;
    const x = 8 + i * step + (step - barW) / 2;
    const y = padT + chartH - bh;
    const fill = (progMetric === "kcal" && v > goal) ? "var(--over)" : (v > 0 ? col : "var(--line)");
    svg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="4" fill="${fill}"/>`;
    if (series.length <= 10 || i === 0 || i === series.length - 1 || i % Math.ceil(series.length / 5) === 0) {
      const lbl = series.length === 1 ? "Today" : d.dt.slice(5);
      svg += `<text x="${(x + barW / 2).toFixed(1)}" y="${H - 4}" text-anchor="middle" font-size="9.5" fill="var(--mute)">${lbl}</text>`;
    }
    if (series.length <= 7 && v > 0) {
      svg += `<text x="${(x + barW / 2).toFixed(1)}" y="${Math.max(10, y - 4).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="var(--ink)">${v}</text>`;
    }
  });
  if (progMetric === "wt") {
    const pts = series.map((d, i) => d.wt > 0 ? `${(8 + i * step + step / 2).toFixed(1)},${(padT + chartH * (1 - d.wt / maxVal)).toFixed(1)}` : null).filter(Boolean);
    if (pts.length > 1) svg += `<polyline fill="none" stroke="var(--accent)" stroke-width="2" points="${pts.join(" ")}"/>`;
  }
  svg += `</svg>`;
  $("progChart").innerHTML = svg;

  const avgFor = n => {
    const ds = Array.from({ length: n }, (_, i) => key(dayAt(-i)));
    const rows = ds.map(dt => ({ k: sum(logs.filter(e => e.date === dt), "kcal"), p: sum(logs.filter(e => e.date === dt), "p"), w: num(water[dt] || 0), st: num((track[dt] || {}).steps || 0), wt: num((track[dt] || {}).wt || 0) }));
    const ak = rows.filter(x => x.k > 0), aw = rows.filter(x => x.w > 0), ast = rows.filter(x => x.st > 0);
    return {
      kcal: ak.length ? Math.round(ak.reduce((s, x) => s + x.k, 0) / ak.length) : 0,
      p: ak.length ? Math.round(ak.reduce((s, x) => s + x.p, 0) / ak.length) : 0,
      w: aw.length ? (aw.reduce((s, x) => s + x.w, 0) / aw.length / 1000).toFixed(1) : "0.0",
      st: ast.length ? Math.round(ast.reduce((s, x) => s + x.st, 0) / ast.length) : 0
    };
  };
  const a7 = avgFor(7), a30 = avgFor(30);
  const wts = Object.keys(track).sort().map(dt => ({ dt, wt: num((track[dt] || {}).wt || 0) })).filter(x => x.wt > 0);
  const wtTxt = wts.length >= 2 ? `Weight trend: ${wts[0].wt} → ${wts[wts.length - 1].wt} kg (${r1(wts[wts.length - 1].wt - wts[0].wt) >= 0 ? "+" : ""}${r1(wts[wts.length - 1].wt - wts[0].wt)} kg)` : (wts.length === 1 ? `Latest weight: ${wts[0].wt} kg` : "Weight trend: log 2+ days to see change");
  $("progAvgRow").innerHTML = `<strong>7d avg:</strong> ${a7.kcal} kcal · ${a7.p}g P · ${a7.w}L · ${a7.st} steps<br><strong>30d avg:</strong> ${a30.kcal} kcal · ${a30.p}g P · ${a30.w}L · ${a30.st} steps<br>${wtTxt}`;
}

$("suggestBtn").onclick = () => {
  const box = $("suggestBox");
  if (!box.hidden) { box.hidden = true; return; }
  const k = key(dayAt(offset)), list = logs.filter(e => e.date === k);
  const remK = Math.max(120, goal - Math.round(sum(list, "kcal")));
  const pGoal = macroGoals.p > 0 ? macroGoals.p : Math.round(goal * 0.25 / 4);
  const remP = Math.max(8, pGoal - Math.round(sum(list, "p")));
  const all = allFoods();
  const ranked = Object.entries(all).filter(([, f]) => f.k > 20 && f.p >= 6).map(([n, f]) => {
    const g = Math.min(250, Math.max(50, Math.round((Math.min(remK * 0.65, 450) / f.k) * 10) * 10));
    const pGain = f.p * g / 100, kGain = f.k * g / 100;
    const score = (pGain / Math.max(50, kGain)) * 100 + (kGain <= remK ? 20 : -15) + (pGain >= remP * 0.4 ? 10 : 0);
    return { n, f, g, kGain: Math.round(kGain), pGain: r1(pGain), score };
  }).sort((a, b) => b.score - a.score).slice(0, 6);
  box.hidden = false;
  box.replaceChildren(...ranked.map(it => {
    const b = el("button", `${it.n} · ${it.g}g (${it.kGain} kcal · ${it.pGain}g P)`, "chip"); b.type = "button";
    b.onclick = () => { pick(it.n, "search", null); $("grams").value = it.g; if (it.f.pc > 0) $("pieces").value = r1(it.g / it.f.pc); calc(); box.hidden = true; };
    return b;
  }));
};

$("multiLogBtn").onclick = () => {
  const raw = ($("multiInput").value || "").trim();
  if (!raw) { say("Type or speak items like: 2 idli, 150g sambar, 1 cup chai"); return; }
  const chunks = raw.split(/,|\band\b|\+/i).map(s => s.trim()).filter(Boolean);
  const all = allFoods(), added = [], missed = [];
  chunks.forEach((ch, idx) => {
    const m = ch.match(/^(\d+(?:\.\d+)?)\s*(g|gm|grams|kg|pc|pcs|piece|pieces|cup|cups|bowl|bowls|plate|plates)?\s+(.+)$/i);
    const qty = m ? Number(m[1]) : 1;
    const unit = m && m[2] ? m[2].toLowerCase() : "";
    const qName = m ? m[3].trim() : ch;
    const hit = findFoods(norm(qName), "all", "best", 1)[0];
    if (!hit || !all[hit]) { missed.push(ch); return; }
    const f = all[hit];
    let g = 100;
    if (unit.startsWith("g")) g = qty;
    else if (unit === "kg") g = qty * 1000;
    else if (unit.startsWith("cup") || unit.startsWith("bowl")) g = qty * 200;
    else if (unit.startsWith("plate")) g = qty * 250;
    else if (f.pc > 0) g = Math.round(qty * f.pc);
    else g = m ? (qty > 15 ? qty : qty * 100) : 100;
    g = Math.max(1, Math.min(5000, Math.round(g)));
    logs.push({ id: "m" + (Date.now() + idx), date: key(dayAt(offset)), at: Date.now() + idx, meal: $("meal").value, tag: "Quick entry", name: hit, g, kcal: f.k * g / 100, p: f.p * g / 100, c: f.c * g / 100, f: f.f * g / 100, fb: (f.fb || 0) * g / 100 });
    added.push(`${hit} (${g}g)`);
  });
  if (added.length) { store("pl.log", logs); render(); renderRecent(); $("multiInput").value = ""; }
  say((added.length ? "Logged: " + added.join(", ") : "No matches found") + (missed.length ? " · Missed: " + missed.join(", ") : ""));
};
document.querySelectorAll("#progRange [data-range]").forEach(b => b.onclick = () => { progDays = Number(b.dataset.range); renderProgress() });
document.querySelectorAll("#progMetric [data-metric]").forEach(b => b.onclick = () => { progMetric = b.dataset.metric; renderProgress() });
$("prev").onclick = () => { offset--; render() }; $("next").onclick = () => { offset++; render() };
$("goal").onchange = () => { goal = Math.max(1000, Math.min(6000, Number($("goal").value) || 2000)); store("pl.goal", goal); render() };
$("goalW").onchange = () => { waterGoal = Math.max(500, Math.min(8000, Number($("goalW").value) || 2500)); store("pl.waterGoal", waterGoal); render() };
$("repeatYestBtn").onclick = () => {
  const yk = key(dayAt(offset - 1)), tk = key(dayAt(offset));
  const yList = logs.filter(e => e.date === yk);
  if (!yList.length) { say("Nothing logged yesterday to repeat."); return }
  yList.forEach((e, i) => logs.push({ ...e, id: "m" + (Date.now() + i), date: tk, at: Date.now() + i }));
  store("pl.log", logs); render(); renderRecent(); say("Copied " + yList.length + " item(s) from yesterday.");
};
[["goalP", "p"], ["goalC", "c"], ["goalF", "f"]].forEach(([id, k]) => {
  $(id).onchange = () => {
    const v = Number($(id).value);
    if (v > 0) macroGoals[k] = Math.round(v); else delete macroGoals[k];
    store("pl.macros", macroGoals); render();
  };
});
$("calcApply").onclick = () => {
  const age = num($("calcAge").value), wt = num($("calcWt").value), ht = num($("calcHt").value), act = Number($("calcAct").value) || 1.55;
  if (!age || !wt || !ht) { say("Enter age, weight, and height to calculate."); return }
  const bmr = 10 * wt + 6.25 * ht - 5 * age + ($("calcSex").value === "m" ? 5 : -161);
  goal = Math.max(1000, Math.min(6000, Math.round((bmr * act) / 50) * 50));
  macroGoals = { p: Math.round(wt * 1.6), c: Math.round((goal * 0.45) / 4), f: Math.round((goal - (wt * 1.6 * 4) - (goal * 0.45)) / 9) };
  if (macroGoals.f < 25) macroGoals.f = 25;
  store("pl.goal", goal); store("pl.macros", macroGoals); render();
  say("Updated target to " + goal + " kcal.");
};
$("resetGoalsBtn").onclick = () => {
  goal = 2000; waterGoal = 2500; macroGoals = {};
  store("pl.goal", goal); store("pl.waterGoal", waterGoal); store("pl.macros", macroGoals); render();
  say("Goals reset to 2000 kcal & 2500 ml water.");
};

/* ---------- combos & custom foods ---------- */
function logCombo(c) {
  const all = allFoods(), meal = $("meal").value, dt = key(dayAt(offset));
  let added = 0;
  c.items.forEach((it, idx) => {
    const f = all[it.name]; if (!f) return;
    logs.push({ id: "m" + (Date.now() + idx), date: dt, at: Date.now() + idx, meal, name: it.name, g: it.g, kcal: Math.round(f.k * it.g / 100), p: f.p * it.g / 100, c: f.c * it.g / 100, f: f.f * it.g / 100 });
    added++;
  });
  if (added && store("pl.log", logs)) { render(); say("Logged combo: " + c.name); showTab("home"); }
}
function renderCombos() {
  $("comboRow").hidden = !combos.length;
  $("comboChips").replaceChildren(...combos.map(c => {
    const b = el("button", c.name + " (" + c.items.length + ")", "chip");
    b.type = "button"; b.onclick = () => logCombo(c); return b;
  }));
  $("comboList").replaceChildren(...(combos.length ? combos.map((c, idx) => {
    const r = el("div", null, "meal-card"), d = el("div", null, "meal-body");
    const desc = c.items.map(i => i.name + " " + i.g + "g").join(" + ");
    d.append(el("div", c.name, "meal-name"), el("div", desc, "meal-macros"));
    const logBtn = el("button", "Log", "pill-btn"); logBtn.onclick = () => logCombo(c);
    const x = el("button", "Remove", "rm-btn");
    x.onclick = () => { if (x.textContent === "Remove") { x.textContent = "Confirm"; x.classList.add("confirm"); return } combos.splice(idx, 1); store("pl.combos", combos); renderCombos() };
    r.append(d, logBtn, x); return r;
  }) : [el("p", "No saved combos yet. Log 2+ items on a day and tap 'Save as combo'.", "mute")]));
}
$("saveComboBtn").onclick = () => {
  const k = key(dayAt(offset)), list = logs.filter(e => e.date === k);
  if (list.length < 2) return;
  const name = window.prompt("Name this combo (e.g. Daily Lunch):", list[0].meal + " combo");
  if (!name || !name.trim()) return;
  combos.push({ name: name.trim(), items: list.map(e => ({ name: e.name, g: e.g })) });
  store("pl.combos", combos); renderCombos(); say("Saved combo: " + name.trim());
};

/* ---------- own foods, export and backup ---------- */
let customImgData = null, recImgData = null;
function compressFoodImg(file) {
  return new Promise((res, rej) => {
    const u = URL.createObjectURL(file), im = new Image();
    im.onload = () => {
      const s = Math.min(im.width, im.height), c = document.createElement("canvas");
      c.width = 128; c.height = 128;
      c.getContext("2d").drawImage(im, (im.width - s) / 2, (im.height - s) / 2, s, s, 0, 0, 128, 128);
      URL.revokeObjectURL(u);
      res(c.toDataURL("image/jpeg", 0.72));
    };
    im.onerror = () => { URL.revokeObjectURL(u); rej(); };
    im.src = u;
  });
}
$("cimg").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { customImgData = await compressFoodImg(f); $("cimgPrev").src = customImgData; $("cimgPrev").hidden = false; $("cimgClear").hidden = false; } catch (err) {}
  e.target.value = "";
};
$("cimgClear").onclick = () => { customImgData = null; $("cimgPrev").hidden = true; $("cimgClear").hidden = true; };

function renderCustom() {
  const entries = Object.entries(custom).sort((a, b) => a[0].localeCompare(b[0]));
  $("customlist").replaceChildren(...(entries.length ? entries.map(([n, v]) => {
    const r = el("div", null, "meal-card"), d = el("div", null, "meal-body");
    if (v.img) { const im = el("img", null, "meal-thumb"); im.src = v.img; im.alt = ""; r.append(im); }
    const editBtn = el("button", "Edit", "pill-btn");
    editBtn.onclick = () => {
      $("cname").value = n; $("ckcal").value = v.k; $("cp").value = v.p; $("cc").value = v.c; $("cf").value = v.f; $("cfb").value = v.fb || "";
      customImgData = v.img || null;
      if (customImgData) { $("cimgPrev").src = customImgData; $("cimgPrev").hidden = false; $("cimgClear").hidden = false; } else { $("cimgPrev").hidden = true; $("cimgClear").hidden = true; }
      $("cname").focus(); say("Editing " + n + ". Update values and tap Add.");
    };
    const x = el("button", "Remove", "rm-btn");
    d.append(el("div", n, "meal-name"), el("div", Math.round(v.k) + " kcal · P: " + r1(v.p) + "g · C: " + r1(v.c) + "g · F: " + r1(v.f) + "g per 100 g", "meal-macros"));
    x.onclick = () => { if (x.textContent === "Remove") { x.textContent = "Confirm"; x.classList.add("confirm"); return } delete custom[n]; store("pl.custom", custom); fillList(); say("Removed " + n + ".") };
    r.append(d, editBtn, x); return r;
  }) : [el("p", "No custom foods added yet.", "mute")]));
}
$("resetCustomForm").onclick = () => {
  $("cname").value = ""; $("ckcal").value = ""; $("cp").value = ""; $("cc").value = ""; $("cf").value = ""; $("cfb").value = "";
  customImgData = null; $("cimgPrev").hidden = true; $("cimgClear").hidden = true;
};
$("cadd").onclick = () => {
  const n = norm($("cname").value), kRaw = $("ckcal").value.trim();
  if (!n || kRaw === "") { say("Enter a food name and kcal per 100 g."); return }
  custom[n] = { k: num(kRaw), p: num($("cp").value), c: num($("cc").value), f: num($("cf").value), fb: num($("cfb").value) };
  if (customImgData) custom[n].img = customImgData;
  store("pl.custom", custom); fillList();
  $("cname").value = ""; $("ckcal").value = ""; $("cp").value = ""; $("cc").value = ""; $("cf").value = ""; $("cfb").value = "";
  customImgData = null; $("cimgPrev").hidden = true; $("cimgClear").hidden = true;
  say(n + " added with macros. Search it by name.");
};
function downloadBlob(name, type, data) {
  const b = new Blob([data], { type }), u = URL.createObjectURL(b), a = document.createElement("a");
  a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
const csvCell = v => { const s = String(v == null ? "" : v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s };
$("expTo").value = key(new Date());
$("expFrom").value = key(dayAt(-6));
const xmlEsc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const colRef = idx => { let s = ""; idx++; while (idx > 0) { const m = (idx - 1) % 26; s = String.fromCharCode(65 + m) + s; idx = Math.floor((idx - 1) / 26); } return s; };

function makeXlsxSheet(cols, rows) {
  const colXml = cols.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const rowXml = rows.map((r, ri) => {
    const cells = r.map((c, ci) => {
      const ref = colRef(ci) + (ri + 1), st = c.s || 0;
      if (c.t === "n") return `<c r="${ref}" s="${st}"><v>${Number(c.v) || 0}</v></c>`;
      return `<c r="${ref}" t="inlineStr" s="${st}"><is><t>${xmlEsc(c.v)}</t></is></c>`;
    }).join("");
    return `<row r="${ri + 1}">${cells}</row>`;
  }).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${colXml}</cols><sheetData>${rowXml}</sheetData></worksheet>`;
}

const CRC_TAB = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[i] = c; }
  return t;
})();
const crc32 = bytes => { let c = 0xFFFFFFFF; for (let i = 0; i < bytes.length; i++) c = CRC_TAB[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };

function buildZip(entries) {
  const enc = new TextEncoder(), parts = [], central = [];
  let offset = 0;
  entries.forEach(([name, content]) => {
    const nb = enc.encode(name), db = typeof content === "string" ? enc.encode(content) : content;
    const crc = crc32(db), sz = db.length;
    const lh = new Uint8Array(30 + nb.length), lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, sz, true); lv.setUint32(22, sz, true);
    lv.setUint16(26, nb.length, true); lh.set(nb, 30);
    parts.push(lh, db);

    const cd = new Uint8Array(46 + nb.length), cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, sz, true); cv.setUint32(24, sz, true);
    cv.setUint16(28, nb.length, true); cv.setUint32(42, offset, true); cd.set(nb, 46);
    central.push(cd);
    offset += lh.length + sz;
  });
  const cdSz = central.reduce((s, c) => s + c.length, 0);
  const eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSz, true); ev.setUint32(16, offset, true);
  const out = new Uint8Array(offset + cdSz + 22);
  let pos = 0;
  parts.forEach(p => { out.set(p, pos); pos += p.length; });
  central.forEach(c => { out.set(c, pos); pos += c.length; });
  out.set(eocd, pos);
  return out;
}

function getExportRange() {
  const from = $("expFrom").value || "0000-00-00", to = $("expTo").value || "9999-99-99";
  const inRange = logs.filter(e => e.date >= from && e.date <= to).sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
  const extraDates = [...Object.keys(water).filter(d => water[d] > 0), ...Object.keys(track).filter(d => track[d] && (track[d].wt > 0 || track[d].steps > 0))].filter(d => d >= from && d <= to);
  const allDates = Array.from(new Set([...inRange.map(e => e.date), ...extraDates])).sort();
  return { from, to, inRange, allDates };
}

$("csv").onclick = () => {
  const { from, to, inRange, allDates } = getExportRange();
  if (!allDates.length) { say("Nothing logged in that date range."); return }

  const C = (v, t = "s", s = 2) => ({ v, t, s });
  let gK = 0, gP = 0, gC = 0, gF = 0, gFb = 0, gW = 0, gG = 0;

  const s1Rows = [
    [C("Bokkalo Diet - Daily Summary (" + from + " to " + to + ")", "s", 1)],
    ["Date", "Items", "Calories (kcal)", "Goal (kcal)", "Remaining / Over", "Protein (g)", "Carbs (g)", "Fat (g)", "Fiber (g)", "Water (ml)", "Weight (kg)", "Steps", "Status"].map(h => C(h, "s", 1))
  ];
  const s3Rows = [
    [C("Bokkalo Diet - Water & Activity (" + from + " to " + to + ")", "s", 1)],
    ["Date", "Water (ml)", "Weight (kg)", "Steps"].map(h => C(h, "s", 1))
  ];

  allDates.forEach((dt, idx) => {
    const dl = inRange.filter(e => e.date === dt);
    const dk = Math.round(sum(dl, "kcal")), dp = r1(sum(dl, "p")), dc = r1(sum(dl, "c")), df = r1(sum(dl, "f")), dfb = r1(sum(dl, "fb")), dw = num(water[dt] || 0), tr = track[dt] || {};
    gK += dk; gP += dp; gC += dc; gF += df; gFb += dfb; gW += dw;
    const st = idx % 2 ? 3 : 2;
    s1Rows.push([
      C(dt, "s", st), C(dl.length, "n", st), C(dk, "n", st), C(goal, "n", st), C(goal - dk, "n", st),
      C(dp, "n", st), C(dc, "n", st), C(df, "n", st), C(dfb, "n", st),
      C(dw, "n", st), C(tr.wt || 0, "n", st), C(tr.steps || 0, "n", st), C(dk <= goal ? "On Track" : "Over Goal", "s", st)
    ]);
    s3Rows.push([C(dt, "s", st), C(dw, "n", st), C(tr.wt || 0, "n", st), C(tr.steps || 0, "n", st)]);
  });
  s1Rows.push([
    C("RANGE TOTAL", "s", 4), C(inRange.length, "n", 4), C(Math.round(gK), "n", 4), C(goal * allDates.length, "n", 4),
    C(goal * allDates.length - Math.round(gK), "n", 4), C(r1(gP), "n", 4), C(r1(gC), "n", 4), C(r1(gF), "n", 4), C(r1(gFb), "n", 4),
    C(Math.round(gW), "n", 4), C("", "s", 4), C("", "s", 4), C(allDates.length + " days", "s", 4)
  ]);

  const s2Rows = [
    [C("Bokkalo Diet - Meal Log (" + from + " to " + to + ")", "s", 1)],
    ["Date", "Time", "Meal", "Tag", "Food", "Grams (g)", "Calories (kcal)", "Protein (g)", "Carbs (g)", "Fat (g)", "Fiber (g)"].map(h => C(h, "s", 1))
  ];
  inRange.forEach((e, idx) => {
    const t = e.at ? new Date(e.at).toTimeString().slice(0, 5) : "", st = idx % 2 ? 3 : 2;
    gG += num(e.g);
    s2Rows.push([
      C(e.date, "s", st), C(t, "s", st), C(e.meal, "s", st), C(e.tag || "", "s", st),
      C(e.name.replace(/\b\w/g, ch => ch.toUpperCase()), "s", st), C(r1(e.g), "n", st), C(Math.round(e.kcal), "n", st),
      C(r1(e.p), "n", st), C(r1(e.c), "n", st), C(r1(e.f), "n", st), C(r1(e.fb || 0), "n", st)
    ]);
  });
  s2Rows.push([
    C("TOTAL", "s", 4), C("", "s", 4), C(inRange.length + " items", "s", 4), C("", "s", 4), C("", "s", 4),
    C(r1(gG), "n", 4), C(Math.round(gK), "n", 4), C(r1(gP), "n", 4), C(r1(gC), "n", 4), C(r1(gF), "n", 4), C(r1(gFb), "n", 4)
  ]);

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
 <fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
 <fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1B7F4B"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF7F4EC"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE8F3EC"/></patternFill></fill></fills>
 <borders count="2"><border/><border><bottom style="thin"><color rgb="FFE6E2D8"/></bottom></border></borders>
 <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
 <cellXfs count="5">
  <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
  <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
  <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
  <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1"/>
  <xf numFmtId="0" fontId="2" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>
 </cellXfs>
</styleSheet>`;

  const ctXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
 <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
 <Default Extension="xml" ContentType="application/xml"/>
 <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
 <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
 <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
 <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
 <Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const wbXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
 <sheets>
  <sheet name="Daily Summary" sheetId="1" r:id="rId1"/>
  <sheet name="Meal Log" sheetId="2" r:id="rId2"/>
  <sheet name="Water and Activity" sheetId="3" r:id="rId3"/>
 </sheets>
</workbook>`;

  const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
 <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
 <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
 <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/>
 <Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const xlsxBytes = buildZip([
    ["[Content_Types].xml", ctXml],
    ["_rels/.rels", relsXml],
    ["xl/workbook.xml", wbXml],
    ["xl/_rels/workbook.xml.rels", wbRels],
    ["xl/styles.xml", stylesXml],
    ["xl/worksheets/sheet1.xml", makeXlsxSheet([12, 8, 15, 12, 16, 12, 12, 10, 10, 12, 12, 10, 12], s1Rows)],
    ["xl/worksheets/sheet2.xml", makeXlsxSheet([12, 8, 12, 14, 28, 12, 15, 12, 12, 10, 10], s2Rows)],
    ["xl/worksheets/sheet3.xml", makeXlsxSheet([12, 14, 14, 12], s3Rows)]
  ]);

  downloadBlob("bokkalo-report-" + from + "-to-" + to + ".xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", xlsxBytes);
  say("Excel (.xlsx) exported.");
};

$("rawCsv").onclick = () => {
  const { from, to, inRange, allDates } = getExportRange();
  if (!allDates.length) { say("Nothing logged in that date range."); return }
  const rows = [["Date", "Time", "Meal", "Tag", "Food", "Grams", "Calories (kcal)", "Protein (g)", "Carbs (g)", "Fat (g)", "Fiber (g)"]];
  inRange.forEach(e => {
    const t = e.at ? new Date(e.at).toTimeString().slice(0, 5) : "";
    rows.push([e.date, t, e.meal, e.tag || "", e.name, r1(e.g), Math.round(e.kcal), r1(e.p), r1(e.c), r1(e.f), r1(e.fb || 0)]);
  });
  downloadBlob("bokkalo-log-" + from + "-to-" + to + ".csv", "text/csv;charset=utf-8", "\uFEFF" + rows.map(r => r.map(csvCell).join(",")).join("\r\n"));
  say("Raw CSV exported.");
};
$("exportFlags").onclick = async () => {
  try {
    const flags = (await mediaOp("readonly", s => s.get("flags"))) || [];
    if (!flags.length) { say("No flagged photos saved yet."); return }
    downloadBlob("bokkalo-flagged-photos-" + key(new Date()) + ".json", "application/json", JSON.stringify(flags));
    say("Exported " + flags.length + " flagged photos.");
  } catch (e) { say("Could not export flagged photos."); }
};
$("dljson").onclick = () => {
  downloadBlob("plate-backup-" + key(new Date()) + ".json", "application/json", JSON.stringify({ logs, goal, waterGoal, macroGoals, taught, custom, combos, water, track, tares, reminders, barcodes, fontScale }));
  say("Backup file downloaded.");
};
function restoreData(t) {
  const d = JSON.parse(t);
  logs = Array.isArray(d.logs) ? d.logs : logs; goal = d.goal || goal; waterGoal = d.waterGoal || waterGoal; macroGoals = d.macroGoals || macroGoals;
  taught = Array.isArray(d.taught) ? d.taught : taught; custom = d.custom || custom;
  combos = Array.isArray(d.combos) ? d.combos : combos; water = d.water || water; track = d.track || track;
  tares = Array.isArray(d.tares) ? d.tares : tares; reminders = Array.isArray(d.reminders) ? d.reminders : reminders;
  barcodes = d.barcodes || barcodes;
  if (d.fontScale) applyFontScale(d.fontScale);
  store("pl.log", logs); store("pl.goal", goal); store("pl.waterGoal", waterGoal); store("pl.macros", macroGoals);
  store("pl.taught", taught); store("pl.custom", custom); store("pl.combos", combos); store("pl.water", water); store("pl.track", track);
  store("pl.tares", tares); store("pl.reminders", reminders); store("pl.barcodes", barcodes);
  fillList(); render(); renderTares(); renderReminders(); say("Backup restored.");
}
$("uljson").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { restoreData(await f.text()) } catch (err) { say("That backup file could not be read.") }
  e.target.value = "";
};

$("optSim").value = SIM;
$("simDisp").textContent = SIM.toFixed(2);
$("optSim").oninput = () => {
  SIM = Number($("optSim").value) || 0.85;
  $("simDisp").textContent = SIM.toFixed(2);
  store("pl.sim", SIM);
};
if (window.AndroidBridge && AndroidBridge.consumeWidgetWater) {
  try {
    const addedW = Number(AndroidBridge.consumeWidgetWater()) || 0;
    if (addedW > 0) { const tk = key(new Date()); water[tk] = num(water[tk] || 0) + addedW; store("pl.water", water); }
  } catch (e) {}
}

/* ---------- local account (name, username, password) ---------- */
function hashPass(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}
let auth = load("pl.auth", null);
let profiles = load("pl.profiles", []);
if (auth && !profiles.some(p => p.user === auth.user)) {
  profiles.push({ name: auth.name, user: auth.user, passHash: auth.passHash, savedPass: auth.savedPass || "" });
  store("pl.profiles", profiles);
}
let creatingNewUser = false;
function renderAuthUI() {
  const ov = $("authOverlay");
  if (!auth || creatingNewUser) {
    ov.hidden = false;
    $("authTitle").textContent = "Welcome to Bokkalo Diet";
    $("authSub").textContent = "Create your local profile (stored on this device only)";
    $("authName").hidden = false;
    $("authSubmit").textContent = "Create Local Profile";
    $("authForgotBtn").hidden = true;
    $("authNewUserBtn").hidden = true;
    $("authResetBox").hidden = true;
  } else if (!auth.loggedIn) {
    ov.hidden = false;
    $("authTitle").textContent = "Sign in to Bokkalo Diet";
    $("authSub").textContent = "Tap a saved user or enter username & password";
    $("authName").hidden = true;
    $("authSubmit").textContent = "Sign In";
    $("authForgotBtn").hidden = false;
    $("authNewUserBtn").hidden = false;
  } else {
    ov.hidden = true;
    $("userGreet").hidden = !auth.name;
    $("userGreet").textContent = auth.name ? ("Hi, " + auth.name) : "";
    $("accName").value = auth.name || "";
  }
  const pChips = $("authProfileChips");
  if (profiles.length && (!auth || !auth.loggedIn || creatingNewUser)) {
    pChips.hidden = false;
    pChips.replaceChildren(...profiles.map((pr, idx) => {
      const b = el("button", "User " + (idx + 1) + ": " + (pr.name || pr.user), "chip");
      b.type = "button";
      b.onclick = () => {
        creatingNewUser = false;
        $("authUser").value = pr.user || "";
        $("authPass").value = pr.savedPass || "";
        $("authErr").hidden = true;
        renderAuthUI();
      };
      return b;
    }));
  } else {
    pChips.hidden = true;
  }
}
$("toggleUserVis").onclick = () => {
  const inp = $("authUser");
  inp.type = inp.type === "password" ? "text" : "password";
  $("toggleUserVis").textContent = inp.type === "password" ? "👁" : "🙈";
};
$("togglePassVis").onclick = () => {
  const inp = $("authPass");
  inp.type = inp.type === "password" ? "text" : "password";
  $("togglePassVis").textContent = inp.type === "password" ? "👁" : "🙈";
};
$("authNewUserBtn").onclick = () => { creatingNewUser = true; $("authName").value = ""; $("authUser").value = ""; $("authPass").value = ""; renderAuthUI(); };
$("authForgotBtn").onclick = () => { $("authResetBox").hidden = !$("authResetBox").hidden; };
$("authResetDo").onclick = () => {
  const rn = $("authResetName").value.trim().toLowerCase(), np = $("authResetPass").value, err = $("authErr");
  const target = profiles.find(p => (p.name || "").trim().toLowerCase() === rn) || (auth && (auth.name || "").trim().toLowerCase() === rn ? auth : null);
  if (!target || !np) { err.hidden = false; err.textContent = "Name didn't match your saved profile, or new password is empty."; return }
  target.passHash = hashPass(target.user + ":" + np);
  target.savedPass = np;
  auth = { ...target, loggedIn: true };
  const idx = profiles.findIndex(p => p.user === auth.user);
  if (idx >= 0) profiles[idx] = { name: auth.name, user: auth.user, passHash: auth.passHash, savedPass: np };
  store("pl.profiles", profiles); store("pl.auth", auth);
  err.hidden = true; $("authResetBox").hidden = true; $("authResetPass").value = ""; renderAuthUI();
};
$("authImportFile").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d.user) {
      $("authUser").value = d.user;
      if (d.pass) $("authPass").value = d.pass;
      if (d.name) $("authName").value = d.name;
      $("authErr").hidden = true;
    }
  } catch (err) { $("authErr").hidden = false; $("authErr").textContent = "Could not read profile file."; }
  e.target.value = "";
};
$("authSubmit").onclick = () => {
  const u = $("authUser").value.trim(), p = $("authPass").value, err = $("authErr");
  if (!auth || creatingNewUser) {
    const n = $("authName").value.trim();
    if (!n || !u || !p) { err.hidden = false; err.textContent = "Enter your name, username, and password."; return }
    const rec = { name: n, user: u, passHash: hashPass(u + ":" + p), savedPass: p };
    const idx = profiles.findIndex(x => x.user === u);
    if (idx >= 0) profiles[idx] = rec; else profiles.push(rec);
    auth = { ...rec, loggedIn: true };
    creatingNewUser = false;
    store("pl.profiles", profiles); store("pl.auth", auth); err.hidden = true; $("authPass").value = ""; renderAuthUI();
  } else {
    const matched = profiles.find(pr => pr.user === u && hashPass(u + ":" + p) === pr.passHash) || (u === auth.user && hashPass(u + ":" + p) === auth.passHash ? auth : null);
    if (!matched) {
      err.hidden = false; err.textContent = "Incorrect username or password."; return;
    }
    auth = { ...matched, savedPass: p, loggedIn: true };
    store("pl.auth", auth); err.hidden = true; $("authPass").value = ""; renderAuthUI();
  }
};
$("accSaveBtn").onclick = () => {
  if (!auth) return;
  const n = $("accName").value.trim(), np = $("accNewPass").value;
  if (n) auth.name = n;
  if (np) { auth.passHash = hashPass(auth.user + ":" + np); auth.savedPass = np; }
  const idx = profiles.findIndex(p => p.user === auth.user);
  if (idx >= 0) profiles[idx] = { name: auth.name, user: auth.user, passHash: auth.passHash, savedPass: auth.savedPass || "" };
  store("pl.profiles", profiles); store("pl.auth", auth); $("accNewPass").value = ""; renderAuthUI();
  $("accStatus").hidden = false; $("accStatus").textContent = "Profile updated.";
};
$("accLogoutBtn").onclick = () => {
  if (!auth) return;
  auth.loggedIn = false; store("pl.auth", auth); $("settingsCard").hidden = true; renderAuthUI();
};
renderAuthUI();

/* ---------- automatic step counter sync ---------- */
function syncStepsFromSensor(showMsg) {
  if (!window.AndroidBridge || !AndroidBridge.getTodaySteps) return;
  try {
    const s = Number(AndroidBridge.getTodaySteps()) || 0;
    if (s > 0) {
      const tk = key(new Date());
      const curT = track[tk] || { wt: 0, steps: 0 };
      if (s > (curT.steps || 0)) {
        track[tk] = { wt: curT.wt || 0, steps: s };
        store("pl.track", track);
        render();
      }
      if (showMsg) say("Steps refreshed: " + Math.max(s, curT.steps || 0) + " steps.");
    } else if (showMsg) {
      say("Steps refreshed (0 steps recorded yet).");
    }
  } catch (e) {}
}
window.addEventListener("focus", syncStepsFromSensor);
document.addEventListener("visibilitychange", () => { if (!document.hidden) syncStepsFromSensor(); });
$("autoStepsBtn").onclick = () => {
  if (window.AndroidBridge) {
    if (AndroidBridge.hasStepPermission && !AndroidBridge.hasStepPermission() && AndroidBridge.requestStepPermission) {
      AndroidBridge.requestStepPermission();
    }
    syncStepsFromSensor(true);
  } else {
    say("Step refresh works in the Android app.");
  }
};
syncStepsFromSensor();
setInterval(syncStepsFromSensor, 15000);

let fontScale = load("pl.fontScale", 100);
function applyFontScale(sc) {
  fontScale = Math.max(75, Math.min(150, Number(sc) || 100));
  const m = document.querySelector("main");
  if (m) m.style.zoom = (fontScale / 100).toFixed(2);
  $("optFontScale").value = fontScale;
  $("fontDisp").textContent = fontScale + "%";
}
applyFontScale(fontScale);
$("optFontScale").oninput = () => { applyFontScale($("optFontScale").value); store("pl.fontScale", fontScale); };
[["font75", 75], ["font100", 100], ["font125", 125], ["font150", 150]].forEach(([id, val]) => {
  if ($(id)) $(id).onclick = () => { applyFontScale(val); store("pl.fontScale", fontScale); };
});
if (pendingSync && navigator.onLine) setTimeout(() => syncNow(false), 1500);

if ("serviceWorker" in navigator) {
  if (window.AndroidBridge) {
    navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister()))).then(() => {
      if ("caches" in window) caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k))));
    }).catch(() => {});
  } else {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
}
function autoSelectMeal() {
  const h = new Date().getHours();
  $("meal").value = h >= 5 && h < 11 ? "Breakfast" : h >= 11 && h < 16 ? "Afternoon" : h >= 16 && h < 20 ? "Evening" : "Night";
}
autoSelectMeal();
render(); init();

/* ---------- intro splash (16:9 video + audio + custom media + floating foods) ---------- */
let introVidOn = load("pl.introVideo", true), introSndOn = load("pl.introSound", true), introVol = load("pl.introVolume", 100);
let customVidUrl = null, customAudUrl = null, hasCustomAud = false;
$("optIntroVid").checked = introVidOn;
$("optIntroSnd").checked = introSndOn;
$("optIntroVol").value = introVol;
$("volDisp").textContent = introVol + "%";
$("settingsBtn").onclick = () => { $("settingsCard").hidden = !$("settingsCard").hidden };
$("closeSettings").onclick = () => { $("settingsCard").hidden = true };
document.querySelectorAll("#setTabs [data-stab]").forEach(b => b.onclick = () => {
  const t = b.dataset.stab;
  document.querySelectorAll("#setTabs [data-stab]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  document.querySelectorAll("[data-spanel]").forEach(p => p.hidden = p.dataset.spanel !== t);
});
$("clrMediaTo").value = key(new Date());
$("clrMediaFrom").value = key(dayAt(-30));
const stSay = msg => { $("storageStatus").hidden = false; $("storageStatus").textContent = msg; };
$("clearMediaBtn").onclick = async () => {
  const from = $("clrMediaFrom").value || "0000-00-00", to = $("clrMediaTo").value || "9999-99-99";
  try {
    const flags = (await mediaOp("readonly", s => s.get("flags"))) || [];
    const kept = flags.filter(it => { const dt = (it.at || "").slice(0, 10); return dt && (dt < from || dt > to); });
    await mediaOp("readwrite", s => s.put(kept, "flags"));
    stSay("Cleared " + (flags.length - kept.length) + " flagged photo(s) from " + from + " to " + to + ".");
  } catch (e) { stSay("Could not clear flagged media."); }
};
$("clearCacheBtn").onclick = async () => {
  try {
    if ("caches" in window) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); }
    stSay("App cache cleared.");
  } catch (e) { stSay("Could not clear cache."); }
};
$("clearLogsBtn").onclick = () => {
  if ($("clearLogsBtn").textContent === "Clear logs only") { $("clearLogsBtn").textContent = "Confirm clear logs"; return }
  logs = []; water = {}; track = {};
  store("pl.log", logs); store("pl.water", water); store("pl.track", track);
  $("clearLogsBtn").textContent = "Clear logs only";
  render(); renderRecent(); stSay("All daily logs, water, and weight/steps cleared.");
};
$("clearAllBtn").onclick = async () => {
  if ($("clearAllBtn").textContent === "Clear ALL data") { $("clearAllBtn").textContent = "Confirm wipe ALL"; return }
  try {
    localStorage.clear();
    await new Promise(res => { const rq = indexedDB.deleteDatabase("plMedia"); rq.onsuccess = rq.onerror = rq.onblocked = () => res(); });
    if ("caches" in window) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); }
  } catch (e) {}
  location.reload();
};
$("optIntroVid").onchange = () => { introVidOn = $("optIntroVid").checked; store("pl.introVideo", introVidOn) };
$("optIntroSnd").onchange = () => { introSndOn = $("optIntroSnd").checked; store("pl.introSound", introSndOn) };
$("optIntroVol").oninput = () => {
  introVol = Math.max(0, Math.min(100, Number($("optIntroVol").value) || 0));
  $("volDisp").textContent = introVol + "%";
  $("introVid").volume = introVol / 100;
  $("introAud").volume = introVol / 100;
  store("pl.introVolume", introVol);
};

function openMediaDB() {
  return new Promise((res, rej) => {
    const req = indexedDB.open("plMedia", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
async function mediaOp(mode, fn) {
  const db = await openMediaDB();
  return new Promise((res, rej) => {
    const tx = db.transaction("files", mode), req = fn(tx.objectStore("files"));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
async function loadCustomMedia() {
  try {
    const [vb, ab] = await Promise.all([mediaOp("readonly", s => s.get("vid")), mediaOp("readonly", s => s.get("aud"))]);
    if (customVidUrl) { URL.revokeObjectURL(customVidUrl); customVidUrl = null; }
    if (customAudUrl) { URL.revokeObjectURL(customAudUrl); customAudUrl = null; }
    if (vb) { customVidUrl = URL.createObjectURL(vb); $("introVid").src = customVidUrl; $("resetCustomVid").hidden = false; }
    else { $("introVid").src = "intro.mp4"; $("resetCustomVid").hidden = true; }
    if (ab) { customAudUrl = URL.createObjectURL(ab); $("introAud").src = customAudUrl; hasCustomAud = true; $("resetCustomAud").hidden = false; }
    else { $("introAud").removeAttribute("src"); hasCustomAud = false; $("resetCustomAud").hidden = true; }
  } catch (e) {}
}
$("customVidFile").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { await mediaOp("readwrite", s => s.put(f, "vid")); await loadCustomMedia(); $("mediaStatus").hidden = false; $("mediaStatus").textContent = "Custom video saved locally."; }
  catch (err) { $("mediaStatus").hidden = false; $("mediaStatus").textContent = "Could not save custom video."; }
  e.target.value = "";
};
$("customAudFile").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { await mediaOp("readwrite", s => s.put(f, "aud")); await loadCustomMedia(); $("mediaStatus").hidden = false; $("mediaStatus").textContent = "Custom audio saved locally."; }
  catch (err) { $("mediaStatus").hidden = false; $("mediaStatus").textContent = "Could not save custom audio."; }
  e.target.value = "";
};
$("resetCustomVid").onclick = async () => { await mediaOp("readwrite", s => s.delete("vid")); await loadCustomMedia(); $("mediaStatus").hidden = false; $("mediaStatus").textContent = "Reset to default intro video."; };
$("resetCustomAud").onclick = async () => { await mediaOp("readwrite", s => s.delete("aud")); await loadCustomMedia(); $("mediaStatus").hidden = false; $("mediaStatus").textContent = "Reset to default intro audio."; };
$("resetAllIntro").onclick = async () => {
  await mediaOp("readwrite", s => { s.delete("vid"); s.delete("aud"); });
  introVidOn = true; introSndOn = true; introVol = 100;
  $("optIntroVid").checked = true; $("optIntroSnd").checked = true;
  $("optIntroVol").value = 100; $("volDisp").textContent = "100%";
  $("introVid").volume = 1; $("introAud").volume = 1;
  store("pl.introVideo", true); store("pl.introSound", true); store("pl.introVolume", 100);
  await loadCustomMedia();
  $("mediaStatus").hidden = false; $("mediaStatus").textContent = "Intro video & audio reset to original.";
};

function buildFloatingFoods() {
  const ov = $("introOverlay");
  ov.querySelectorAll(".intro-float").forEach(n => n.remove());
  const items = [
    { t: "img", v: "thumbs/chicken.jpg", x: 10, y: 7 },
    { t: "emo", v: "🍖", x: 46, y: 5 },
    { t: "img", v: "thumbs/biryani.jpg", x: 78, y: 8 },
    { t: "emo", v: "🥭", x: 24, y: 16 },
    { t: "img", v: "thumbs/paneer.jpg", x: 62, y: 17 },
    { t: "emo", v: "🍌", x: 86, y: 20 },
    { t: "emo", v: "🍎", x: 12, y: 74 },
    { t: "img", v: "thumbs/dosa.jpg", x: 44, y: 77 },
    { t: "emo", v: "🥩", x: 78, y: 73 },
    { t: "img", v: "thumbs/roti.jpg", x: 20, y: 86 },
    { t: "emo", v: "🍇", x: 56, y: 88 },
    { t: "img", v: "thumbs/sweet.jpg", x: 84, y: 84 }
  ];
  items.forEach((it, i) => {
    const d = el("div", null, "intro-float");
    d.style.left = it.x + "%";
    d.style.top = it.y + "%";
    d.style.setProperty("--dur", (4.5 + (i % 4) * 1.1) + "s");
    d.style.setProperty("--dy", (i % 2 ? -18 : 16) + "px");
    d.style.setProperty("--r0", (i % 2 ? -10 : 8) + "deg");
    d.style.setProperty("--r1", (i % 2 ? 10 : -8) + "deg");
    if (it.t === "img") { const im = el("img"); im.src = it.v; im.alt = ""; d.append(im) }
    else { d.append(el("span", it.v)) }
    ov.append(d);
  });
}

function closeIntro() {
  const ov = $("introOverlay"), v = $("introVid"), a = $("introAud");
  v.pause(); a.pause(); ov.classList.add("fade");
  setTimeout(() => { ov.hidden = true; ov.classList.remove("fade") }, 380);
}

async function playIntro(force) {
  await loadCustomMedia();
  const useV = force ? true : introVidOn, useS = introSndOn && introVol > 0;
  if (!useV && !useS) return;
  const ov = $("introOverlay"), v = $("introVid"), a = $("introAud");
  v.volume = introVol / 100; a.volume = introVol / 100;
  if (!useV && useS) {
    const sndEl = hasCustomAud ? a : v;
    sndEl.muted = false; sndEl.currentTime = 0;
    sndEl.play().catch(() => {});
    return;
  }
  buildFloatingFoods();
  ov.hidden = false; ov.classList.remove("fade");
  v.currentTime = 0; a.currentTime = 0;
  if (hasCustomAud) {
    v.muted = true;
    v.play().catch(() => {});
    if (useS) {
      a.muted = false;
      a.play().catch(() => {
        const unlock = () => { if (!ov.hidden && introSndOn && introVol > 0) { a.muted = false; a.volume = introVol / 100; a.play().catch(() => {}) } };
        ov.addEventListener("pointerdown", unlock, { once: true });
      });
    }
  } else {
    v.muted = !useS;
    try {
      await v.play();
    } catch (e) {
      v.muted = true;
      v.play().catch(() => {});
      if (useS) {
        const unlock = () => { if (!ov.hidden && introSndOn && introVol > 0) { v.muted = false; v.volume = introVol / 100 } };
        ov.addEventListener("pointerdown", unlock, { once: true });
      }
    }
  }
}

$("introVid").onended = closeIntro;
$("replayIntro").onclick = () => playIntro(true);
playIntro(false);

/* ---------- plate / bowl tare weights ---------- */
function renderTareChips() {
  $("tareChips").hidden = !tares.length;
  $("tareChips").replaceChildren(...tares.map(t => {
    const b = el("button", "-" + t.g + "g " + t.name, "chip"); b.type = "button";
    b.onclick = () => {
      const g = Math.max(1, num($("grams").value) - t.g);
      $("grams").value = Math.round(g);
      const f = cur && cur.picked && allFoods()[cur.picked];
      if (f && f.pc > 0) $("pieces").value = r1(g / f.pc);
      calc();
    };
    return b;
  }));
}
function renderTares() {
  $("tareList").replaceChildren(...tares.map((t, i) => {
    const b = el("button", t.name + " (" + t.g + "g) ×", "chip"); b.type = "button";
    b.onclick = () => { tares.splice(i, 1); store("pl.tares", tares); renderTares(); renderTareChips(); };
    return b;
  }));
}
$("tareAdd").onclick = () => {
  const n = $("tareName").value.trim(), g = Math.round(num($("tareGrams").value));
  if (!n || !g) return;
  tares.push({ name: n, g }); store("pl.tares", tares);
  $("tareName").value = ""; $("tareGrams").value = "";
  renderTares(); renderTareChips();
};
renderTares();

/* ---------- water & meal reminders ---------- */
let pendingRemAudio = null;
$("remAudio").onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  pendingRemAudio = f;
  $("remAudStatus").hidden = false; $("remAudStatus").textContent = "Audio ready: " + f.name;
};
function syncAlarmToAndroid(rem, audBlob) {
  if (!window.AndroidBridge || !AndroidBridge.scheduleReminder) return;
  const [hh, mm] = rem.time.split(":").map(Number);
  if (audBlob) {
    const rd = new FileReader();
    rd.onloadend = () => {
      const res = rd.result || "", idx = res.indexOf(",");
      AndroidBridge.scheduleReminder(rem.id, hh, mm, rem.msg, idx >= 0 ? res.slice(idx + 1) : "");
    };
    rd.readAsDataURL(audBlob);
  } else {
    AndroidBridge.scheduleReminder(rem.id, hh, mm, rem.msg, "");
  }
}
function renderReminders() {
  $("remList").replaceChildren(...reminders.map((r, idx) => {
    const row = el("div", null, "row"); row.style.justifyContent = "space-between";
    row.append(el("span", r.time + " · " + r.msg + (r.hasAudio ? " 🔊" : ""), "mute"));
    const rm = el("button", "Remove", "pill-btn"); rm.type = "button";
    rm.onclick = async () => {
      if (window.AndroidBridge && AndroidBridge.cancelReminder) AndroidBridge.cancelReminder(r.id);
      if (r.hasAudio) mediaOp("readwrite", s => s.delete("rem_" + r.id)).catch(() => {});
      reminders.splice(idx, 1); store("pl.reminders", reminders); renderReminders();
    };
    row.append(rm); return row;
  }));
}
$("remAdd").onclick = async () => {
  const time = $("remTime").value, msg = $("remMsg").value.trim() || "Time to log your meal / water!";
  if (!time) return;
  const maxId = reminders.reduce((m, r) => Math.max(m, Number(r.id) || 0), 100);
  const id = maxId + 1, aud = pendingRemAudio;
  const rem = { id, time, msg, hasAudio: !!aud };
  if (aud) await mediaOp("readwrite", s => s.put(aud, "rem_" + id)).catch(() => {});
  reminders.push(rem); store("pl.reminders", reminders);
  syncAlarmToAndroid(rem, aud);
  pendingRemAudio = null; $("remAudio").value = ""; $("remMsg").value = ""; $("remAudStatus").hidden = true;
  if ("Notification" in window && Notification.permission === "default") Notification.requestPermission().catch(() => {});
  renderReminders();
  say("Added reminder #" + reminders.length + " (" + time + ").");
};
let lastRemMin = "";
setInterval(async () => {
  const now = new Date(), hm = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  if (hm === lastRemMin) return;
  lastRemMin = hm;
  for (const r of reminders) {
    if (r.time === hm) {
      if ("Notification" in window && Notification.permission === "granted") new Notification("Bokkalo Diet", { body: r.msg });
      if (r.hasAudio) {
        try {
          const b = await mediaOp("readonly", s => s.get("rem_" + r.id));
          if (b) { const u = URL.createObjectURL(b), a = new Audio(u); a.play().catch(() => {}); a.onended = () => URL.revokeObjectURL(u); }
        } catch (e) {}
      }
    }
  }
}, 20000);
renderReminders();

/* ---------- homemade recipe calculator ---------- */
let recIngs = [], recPicked = null;
function renderRecipe() {
  $("recIngList").replaceChildren(...recIngs.map((it, idx) => {
    const row = el("div", null, "row"); row.style.justifyContent = "space-between";
    row.append(el("span", it.name + " · " + it.g + "g", "mute"));
    const rm = el("button", "×", "pill-btn"); rm.type = "button";
    rm.onclick = () => { recIngs.splice(idx, 1); renderRecipe() };
    row.append(rm); return row;
  }));
  const totG = recIngs.reduce((s, i) => s + i.g, 0);
  const finG = num($("recFinalG").value) || totG;
  $("recSave").disabled = !(recIngs.length && finG > 0 && $("recName").value.trim());
  if (!recIngs.length || !finG) { $("recPreview").hidden = true; return }
  const all = allFoods();
  let tk = 0, tp = 0, tc = 0, tf = 0, tfb = 0;
  recIngs.forEach(i => {
    const f = all[i.name]; if (!f) return;
    tk += f.k * i.g / 100; tp += f.p * i.g / 100; tc += f.c * i.g / 100; tf += f.f * i.g / 100; tfb += (f.fb || 0) * i.g / 100;
  });
  const m = 100 / finG;
  $("recPreview").hidden = false;
  $("recPreview").textContent = "Per 100g (" + Math.round(finG) + "g total): " + Math.round(tk * m) + " kcal · P " + r1(tp * m) + "g · C " + r1(tc * m) + "g · F " + r1(tf * m) + "g · Fb " + r1(tfb * m) + "g";
}
$("recIngSearch").oninput = () => {
  const q = norm($("recIngSearch").value), box = $("recIngResults");
  if (!q) { box.hidden = true; return }
  const hits = findFoods(q).slice(0, 6);
  box.hidden = !hits.length;
  box.replaceChildren(...hits.map(n => {
    const b = el("button", n, "chip"); b.type = "button";
    b.onclick = () => { recPicked = n; $("recIngSearch").value = n; box.hidden = true; $("recIngGrams").focus(); };
    return b;
  }));
};
$("recIngAdd").onclick = () => {
  const n = norm(recPicked || $("recIngSearch").value), g = num($("recIngGrams").value);
  if (!allFoods()[n] || !g) return;
  recIngs.push({ name: n, g });
  recPicked = null; $("recIngSearch").value = ""; $("recIngGrams").value = "";
  renderRecipe();
};
$("recName").oninput = renderRecipe;
$("recFinalG").oninput = renderRecipe;
$("recImg").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { recImgData = await compressFoodImg(f); $("recImgPrev").src = recImgData; $("recImgPrev").hidden = false; $("recImgClear").hidden = false; } catch (err) {}
  e.target.value = "";
};
$("recImgClear").onclick = () => { recImgData = null; $("recImgPrev").hidden = true; $("recImgClear").hidden = true; };
$("recSave").onclick = () => {
  const name = norm($("recName").value), totG = recIngs.reduce((s, i) => s + i.g, 0), finG = num($("recFinalG").value) || totG;
  if (!name || !recIngs.length || !finG) return;
  const all = allFoods();
  let tk = 0, tp = 0, tc = 0, tf = 0, tfb = 0;
  recIngs.forEach(i => { const f = all[i.name]; if (!f) return; tk += f.k * i.g / 100; tp += f.p * i.g / 100; tc += f.c * i.g / 100; tf += f.f * i.g / 100; tfb += (f.fb || 0) * i.g / 100; });
  const m = 100 / finG;
  custom[name] = { k: Math.round(tk * m), p: r1(tp * m), c: r1(tc * m), f: r1(tf * m), fb: r1(tfb * m) };
  if (recImgData) custom[name].img = recImgData;
  store("pl.custom", custom); fillList();
  recIngs = []; $("recName").value = ""; $("recFinalG").value = ""; recImgData = null; $("recImgPrev").hidden = true; $("recImgClear").hidden = true; renderRecipe();
  say("Saved recipe '" + name + "' to My Foods.");
};

/* barcode UI removed */
