import * as G from "./game-core.js?v=4";
const $ = id => document.getElementById(id);
const KEY = "cat-raising-save-v1";
let s;
try { s = Object.assign(G.newState(), JSON.parse(localStorage.getItem(KEY) || "null") || {}); }
catch { s = G.newState(); }
s.stats = Object.assign(G.newState().stats, s.stats);
const MEOWS = ["喵～", "喵嗚！", "呼嚕呼嚕…", "罐罐呢？", "摸我摸我", "今天也要加油喵", "秘書模式啟動", "想曬太陽", "喵喵喵！", "愛你喔"];
const STYLES = [["cute", "可愛"], ["tech", "科技"], ["literary", "文青"], ["industrial", "工業"], ["minimal", "極簡"], ["retro", "復古"]];
const SCENE_POS = { box: [12, 6, 54], bowl: [30, 2, 44], wand: [72, 8, 48], scratcher: [88, 4, 52], tower: [10, 26, 76], feeder: [86, 24, 56], stream: [70, 40, 60], desk: [24, 42, 64] };
let lastStage = G.stageOf(s), eventTimer = null;
let buyMode = ["1", "10", "100", "max"].includes(localStorage.getItem("cat-raising-buy-mode")) ? localStorage.getItem("cat-raising-buy-mode") : "1";
// 依目前模式算這張卡要升幾級與總成本；MAX 買不起時顯示 1 級成本並反灰
function bulkPlan(maxAffordable, costOf) {
  if (buyMode === "max") {
    const n = maxAffordable();
    return n > 0 ? { n, cost: costOf(n), afford: true } : { n: 1, cost: costOf(1), afford: false };
  }
  const n = parseInt(buyMode, 10), cost = costOf(n);
  return { n, cost, afford: Number.isFinite(cost) && s.cans >= cost };
}

function save() { s.lastSeen = Date.now(); localStorage.setItem(KEY, JSON.stringify(s)); }
function toast(msg) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => t.hidden = true, 2600); }
function bubble(msg) { const b = $("bubble"); b.textContent = msg; b.hidden = false; clearTimeout(b._h); b._h = setTimeout(() => b.hidden = true, 1800); }
function floatNum(text, x, y) {
  const el = document.createElement("div"); el.className = "float-num"; el.textContent = text;
  el.style.left = x + "px"; el.style.top = y + "px"; $("floatLayer").appendChild(el);
  setTimeout(() => el.remove(), 1000);
}
function openModal(title, html) { $("modalTitle").textContent = title; $("modalBody").innerHTML = html; $("modal").hidden = false; }
function closeModal() { $("modal").hidden = true; }
$("modalClose").addEventListener("click", closeModal);
document.querySelector(".modal-backdrop").addEventListener("click", closeModal);

function render() {
  const st = G.stageOf(s), stage = G.STAGES[st];
  $("resCans").textContent = G.fmt(s.cans);
  $("resRate").textContent = "+" + G.fmt(G.ratePerSec(s) * 3600) + "/時";
  $("resHearts").textContent = G.fmt(s.hearts);
  $("resFans").textContent = G.fmt(s.fans);
  $("resStage").textContent = stage.name + (s.cleared ? " 🎉" : "");
  $("stageName").textContent = "階段：" + stage.name;
  $("stageDesc").textContent = stage.desc;
  const next = G.STAGES[st + 1];
  if (next) {
    const prev = stage.need;
    $("stageProgress").style.width = Math.min(100, (s.totalEarned - prev) / (next.need - prev) * 100) + "%";
    $("stageNext").textContent = "距" + next.name + "還差 " + G.fmt(next.need - s.totalEarned) + " 罐罐";
  } else { $("stageProgress").style.width = "100%"; $("stageNext").textContent = "已通關，自由模式"; }
  $("needFull").style.width = s.full + "%"; $("needMood").style.width = s.mood + "%"; $("needEnergy").style.width = s.energy + "%";
  const catImg = $("catImg"), src = "stage-" + (st + 1) + ".png?v=4";
  if (!catImg.src.endsWith(src)) catImg.src = src;
  catImg.style.height = [148, 178, 196, 192, 186, 202][st] + "px";
  $("streamBtn").hidden = st < 3;
  // scene items
  $("sceneItems").innerHTML = G.FACILITIES.filter(f => (s.facilities[f.id] || 0) > 0).map(f => {
    const [x, y, size] = SCENE_POS[f.id];
    return `<div class="scene-item" style="left:${x}%;bottom:${y}%;font-size:${size}px" title="${f.name}">${f.icon}<span class="lvl">Lv${s.facilities[f.id]}</span></div>`;
  }).join("");
  renderFacilities(st); renderTasks(st); renderCollection();
  const now = Date.now();
  $("feedBtn").disabled = now - (s.cooldowns.feed || 0) < 20000;
  $("petBtn").disabled = now - (s.cooldowns.pet || 0) < 10000;
  $("playBtn").disabled = now - (s.cooldowns.play || 0) < 30000;
}
function renderFacilities(st) {
  const cl = s.clickLevel || 0;
  const toggle = `<div class="buy-mode" role="group" aria-label="升級數量"><span>升級數量</span>` +
    [["1", "x1"], ["10", "x10"], ["100", "x100"], ["max", "MAX"]].map(([v, label]) =>
      `<button data-buymode="${v}" class="${buyMode === v ? "active" : ""}" aria-pressed="${buyMode === v}">${label}</button>`).join("") + `</div>`;
  const cp = bulkPlan(() => G.clickMaxAffordable(s), n => G.clickBulkCost(s, n));
  const clickCard = `<div class="fac click-upgrade">
      <div class="fic">👆</div>
      <div class="finfo"><div class="fname">點擊力量 ${cl ? "Lv" + cl : ""}</div>
      <div class="fdesc">點邱子廷的收益升級，後期自動跟隨總產量加成</div>
      <div class="frate">每點 🥫 ${G.fmt(G.clickValue(s))} → ${G.fmt(G.clickValue(s, cl + cp.n))}（+${cp.n} 級）</div>
      </div>
      <button class="buy-btn" data-buyclick="1" ${cp.afford ? "" : "disabled"}>升級 x${cp.n}<small>🥫 ${G.fmt(cp.cost)}</small></button>
    </div>`;
  $("tab-facilities").innerHTML = toggle + clickCard + G.FACILITIES.map(f => {
    const owned = s.facilities[f.id] || 0, locked = st < f.stage;
    const plan = bulkPlan(() => G.facilityMaxAffordable(f, owned, s.cans), n => G.facilityBulkCost(f, owned, n));
    const rate = G.facilityRate(f, owned), nextRate = G.facilityRate(f, owned + plan.n);
    const milestone = Math.floor((owned + plan.n) / 10) > Math.floor(owned / 10);
    return `<div class="fac ${locked ? "locked" : ""}">
      <div class="fic">${locked ? "🔒" : f.icon}</div>
      <div class="finfo"><div class="fname">${f.name} ${owned ? "Lv" + owned : ""}</div>
      <div class="fdesc">${locked ? "成長到「" + G.STAGES[f.stage].name + "」解鎖" : f.desc}</div>
      <div class="frate">產量 ${G.fmt(rate * 3600)}/時 → ${G.fmt(nextRate * 3600)}/時（+${plan.n} 級）${milestone ? "（里程碑 ×2！）" : ""}</div>
      </div>
      <button class="buy-btn" data-buy="${f.id}" ${locked || !plan.afford ? "disabled" : ""}>${owned ? "升級" : "購買"} x${plan.n}<small>🥫 ${G.fmt(plan.cost)}</small></button>
    </div>`;
  }).join("");
}
function renderTasks(st) {
  const today = new Date().toLocaleDateString("sv-SE");
  const daily = G.dailyTasks(s, today);
  let html = "<h3 style='margin:4px 0'>📅 每日任務</h3>" + daily.tasks.map(t => {
    const p = G.taskProgress(s, t), claimed = daily.claimed.includes(t.id);
    return `<div class="task"><div class="tinfo"><div>${t.label}</div><div class="tprog">${p}/${t.target}・獎勵 🥫${G.fmt(t.reward)} + ❤️20</div></div>
    <button class="claim-btn" data-claim="${t.id}" ${claimed || p < t.target ? "disabled" : ""}>${claimed ? "已領取" : "領取"}</button></div>`;
  }).join("");
  if (st >= 4) {
    G.refreshCommissions(s);
    html += "<h3 style='margin:10px 0 4px'>💼 秘書委託</h3>" + s.commissions.map((c, i) => {
      const remain = c.startedAt ? Math.max(0, c.mins * 60 - (Date.now() - c.startedAt) / 1000) : null;
      return `<div class="task"><div class="tinfo"><div>${c.label}</div><div class="tprog">需 ${c.mins} 分鐘・報酬 🥫${G.fmt(c.reward)}</div></div>
      ${c.startedAt
        ? `<button class="claim-btn" data-job="${i}" ${remain > 0 ? "disabled" : ""}>${remain > 0 ? "進行中 " + Math.ceil(remain / 60) + " 分" : "完成領獎"}</button>`
        : `<button class="claim-btn" data-startjob="${i}">接案</button>`}</div>`;
    }).join("");
  } else html += "<p style='color:var(--muted)'>成長到「秘書貓」後解鎖委託任務。</p>";
  $("tab-tasks").innerHTML = html;
}
const COL_IMG = { sleep: 1, teen2: 2, adult2: 3, star2: 4, sec2: 5, tycoon2: 6 };
function renderCollection() {
  $("tab-collection").innerHTML = `<p style="margin:4px 0;color:var(--muted)">已收集 ${s.collection.length}/${G.COLLECTION.length}・通關條件：成長到貓咪大亨</p>
  <div class="col-grid">` + G.COLLECTION.map(c => {
    const got = s.collection.includes(c.id);
    const cic = got && COL_IMG[c.id] ? `<img src="stage-${COL_IMG[c.id]}.png?v=4" alt="">` : (got ? c.icon : "❓");
    return `<div class="col-item ${got ? "" : "locked"}"><div class="cic">${cic}</div><div class="cname">${got ? c.name : "？？？"}</div><div class="chint">${c.hint}</div></div>`;
  }).join("") + "</div>";
}
function afterChange() {
  const got = G.checkCollection(s);
  got.forEach(c => toast("📖 圖鑑解鎖：" + c.name));
  const st = G.stageOf(s);
  if (st > lastStage) {
    lastStage = st;
    const stage = G.STAGES[st];
    if (st === 5) openModal("🎉 通關啦！", `<p>邱子廷成為<b>貓咪大亨</b>，粉絲見面會大成功！</p><p>從幼貓到大亨，你們一起走過 ${Math.max(1, Math.round((Date.now() - s.createdAt) / 86400000))} 天。之後是自由模式，繼續陪他、收集圖鑑吧。</p><div class="row"><button class="primary" id="mOk">太棒了</button></div>`);
    else openModal("🌟 成長啦！", `<p>邱子廷成長為<b>${stage.name}</b>！</p><p>${stage.desc}</p><div class="row"><button class="primary" id="mOk">好耶</button></div>`);
    const ok = $("mOk"); if (ok) ok.addEventListener("click", closeModal);
  }
  save(); render();
}
// interactions
$("catBtn").addEventListener("click", e => {
  const v = G.clickValue(s); G.earn(s, v); s.stats.clicks++;
  const r = $("scene").getBoundingClientRect();
  floatNum("+" + G.fmt(v) + "🥫", e.clientX - r.left - 20, e.clientY - r.top - 10);
  if (Math.random() < 0.25) bubble(MEOWS[Math.floor(Math.random() * MEOWS.length)]);
  if (navigator.vibrate) navigator.vibrate(8);
  afterChange();
});
function doInteract(kind, msg) {
  const v = G.interact(s, kind);
  if (v === null) { toast("冷卻中，等一下下"); return; }
  bubble(msg); floatNum("+" + G.fmt(v) + "🥫", innerWidth / 2 - 90, 120);
  afterChange();
}
$("feedBtn").addEventListener("click", () => doInteract("feed", "好吃好吃 🥫"));
$("petBtn").addEventListener("click", () => doInteract("pet", "呼嚕呼嚕 ❤️"));
$("playBtn").addEventListener("click", () => doInteract("play", "抓到啦！🐾"));
// tabs
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === t));
  ["facilities", "tasks", "collection"].forEach(id => $("tab-" + id).hidden = id !== t.dataset.tab);
}));
// delegated buttons
document.addEventListener("click", e => {
  const modeBtn = e.target.closest("[data-buymode]");
  if (modeBtn) { buyMode = modeBtn.dataset.buymode; localStorage.setItem("cat-raising-buy-mode", buyMode); render(); return; }
  const buyClick = e.target.closest("[data-buyclick]");
  if (buyClick) {
    const plan = bulkPlan(() => G.clickMaxAffordable(s), n => G.clickBulkCost(s, n));
    if (plan.afford && G.buyClickBulk(s, plan.n)) { toast("點擊力量 +" + plan.n + " 級！每點 🥫" + G.fmt(G.clickValue(s))); afterChange(); }
    return;
  }
  const buy = e.target.closest("[data-buy]");
  if (buy) {
    const f = G.FACILITIES.find(x => x.id === buy.dataset.buy);
    const owned = s.facilities[f.id] || 0;
    const plan = bulkPlan(() => G.facilityMaxAffordable(f, owned, s.cans), n => G.facilityBulkCost(f, owned, n));
    if (plan.afford && G.buyBulk(s, f.id, plan.n)) { toast(f.name + " +" + plan.n + " 級，Lv" + s.facilities[f.id] + "！"); afterChange(); }
    return;
  }
  const claim = e.target.closest("[data-claim]");
  if (claim && G.claimDaily(s, claim.dataset.claim)) { toast("任務獎勵領取成功 🎁"); afterChange(); return; }
  const start = e.target.closest("[data-startjob]");
  if (start) { s.commissions[+start.dataset.startjob].startedAt = Date.now(); toast("接案成功，邱子廷出發工作"); afterChange(); return; }
  const job = e.target.closest("[data-job]");
  if (job) {
    const c = s.commissions[+job.dataset.job];
    if (c && Date.now() - c.startedAt >= c.mins * 60000) {
      G.earn(s, c.reward); s.stats.jobs++; s.commissions.splice(+job.dataset.job, 1);
      toast("委託完成 🥫+" + G.fmt(c.reward)); afterChange();
    }
  }
});
// stream minigame
$("streamBtn").addEventListener("click", () => {
  openModal("🎥 直播中！點飄過的愛心", `<p>15 秒內點越多愛心，粉絲打賞越多！已點 <b id="streamCount">0</b> 顆</p><div class="stream-area" id="streamArea"></div>`);
  let count = 0; const area = $("streamArea");
  const spawn = setInterval(() => {
    if (!document.body.contains(area)) { clearInterval(spawn); return; }
    const h = document.createElement("button"); h.className = "stream-heart"; h.textContent = ["❤️", "💖", "⭐", "🥫"][Math.floor(Math.random() * 4)];
    h.style.left = Math.random() * 82 + "%"; h.style.bottom = "-50px";
    h.addEventListener("click", () => { count++; $("streamCount").textContent = count; h.remove(); });
    area.appendChild(h); setTimeout(() => h.remove(), 2600);
  }, 420);
  setTimeout(() => {
    clearInterval(spawn);
    const reward = Math.max(1000, G.ratePerSec(s) * 60) * (1 + count * 0.15);
    G.earn(s, reward); s.fans += 50 + count * 10; s.stats.streams++;
    openModal("🎥 直播結束", `<p>點到 ${count} 顆愛心，粉絲打賞 🥫${G.fmt(reward)}，新增粉絲 ${50 + count * 10}！</p><div class="row"><button class="primary" id="mOk">收下</button></div>`);
    $("mOk").addEventListener("click", closeModal);
    afterChange();
  }, 15000);
});
// random events
function scheduleEvent() {
  clearTimeout(eventTimer);
  eventTimer = setTimeout(() => {
    if (document.hidden || !$("modal").hidden) { scheduleEvent(); return; }
    const ev = G.EVENTS[Math.floor(Math.random() * G.EVENTS.length)];
    openModal("✨ " + ev.title, `<p>${ev.text}</p><div class="row"><button id="evA" class="primary">${ev.a.label}</button><button id="evB">${ev.b.label}</button></div>`);
    $("evA").addEventListener("click", () => { G.applyEvent(s, ev, "a"); closeModal(); toast("事件完成 ✨"); afterChange(); scheduleEvent(); });
    $("evB").addEventListener("click", () => { G.applyEvent(s, ev, "b"); closeModal(); toast("事件完成 ✨"); afterChange(); scheduleEvent(); });
  }, 90000 + Math.random() * 120000);
}
// style menu
function applyStyle(style, mode) {
  document.documentElement.dataset.style = style;
  document.documentElement.dataset.mode = mode;
  localStorage.setItem("cat-raising-style", JSON.stringify({ style, mode }));
  $("styleMenu").innerHTML = STYLES.map(([id, name]) =>
    `<button data-style="${id}" class="${id === style ? "active" : ""}">${name}風</button>`).join("") +
    `<button data-mode-toggle>${mode === "dark" ? "☀️ 淺色" : "🌙 深色"}</button>`;
}
try { const p = JSON.parse(localStorage.getItem("cat-raising-style") || "{}"); applyStyle(p.style || "cute", p.mode || "light"); }
catch { applyStyle("cute", "light"); }
$("styleBtn").addEventListener("click", () => $("styleMenu").hidden = !$("styleMenu").hidden);
$("styleMenu").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const cur = document.documentElement.dataset;
  if (b.dataset.style) applyStyle(b.dataset.style, cur.mode);
  else applyStyle(cur.style, cur.mode === "dark" ? "light" : "dark");
});
// settings
$("settingsBtn").addEventListener("click", () => {
  openModal("⚙️ 設定與存檔", `
    <p>存檔自動保存在這支裝置。換手機前先匯出存檔。</p>
    <div class="row"><button id="expBtn">匯出存檔</button><button id="impBtn">匯入存檔</button></div>
    <textarea id="saveBox" placeholder="匯出的存檔會出現在這裡；匯入時把存檔貼進來再按匯入"></textarea>
    <div class="row"><button id="resetBtn">🗑️ 重置遊戲</button></div>`);
  $("expBtn").addEventListener("click", async () => {
    $("saveBox").value = btoa(unescape(encodeURIComponent(JSON.stringify(s))));
    try { await navigator.clipboard.writeText($("saveBox").value); toast("存檔已複製"); } catch { toast("請手動複製存檔文字"); }
  });
  $("impBtn").addEventListener("click", () => {
    try {
      const data = JSON.parse(decodeURIComponent(escape(atob($("saveBox").value.trim()))));
      s = Object.assign(G.newState(), data); lastStage = G.stageOf(s);
      closeModal(); toast("匯入成功"); afterChange();
    } catch { toast("存檔格式不正確"); }
  });
  $("resetBtn").addEventListener("click", () => {
    openModal("確定重置？", `<p>邱子廷會回到幼貓重新開始，無法復原。</p><div class="row"><button id="resetYes">確定重置</button><button id="resetNo" class="primary">不要</button></div>`);
    $("resetNo").addEventListener("click", closeModal);
    $("resetYes").addEventListener("click", () => { s = G.newState(); lastStage = 0; closeModal(); toast("重新開始養邱子廷"); afterChange(); });
  });
});
// main loop + offline
const offline = G.offlineGain(s);
setInterval(() => { G.tick(s, 1); render(); }, 1000);
setInterval(save, 10000);
document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
addEventListener("beforeunload", save);
render(); scheduleEvent();
if (offline > 0) {
  openModal("🌙 歡迎回來", `<p>你不在的時候，邱子廷自己賺了 🥫<b>${G.fmt(offline)}</b> 罐罐！</p><div class="row"><button class="primary" id="mOk">好乖</button></div>`);
  $("mOk").addEventListener("click", closeModal);
} else if (s.stats.clicks === 0) {
  bubble("點點我，餵我吃罐罐喵～");
}
afterChange();
