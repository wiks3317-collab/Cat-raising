import * as G from "./game-core.js?v=10";
const $ = id => document.getElementById(id);
const KEY = "cat-raising-save-v1";
let s;
try { s = Object.assign(G.newState(), JSON.parse(localStorage.getItem(KEY) || "null") || {}); }
catch { s = G.newState(); }
s.stats = Object.assign(G.newState().stats, s.stats);
G.ensureRpg(s, Date.now());
const MEOWS = ["喵～", "喵嗚！", "呼嚕呼嚕…", "罐罐呢？", "摸我摸我", "今天也要加油喵", "秘書模式啟動", "想曬太陽", "喵喵喵！", "愛你喔"];
const STYLES = [["cute", "可愛"], ["tech", "科技"], ["literary", "文青"], ["industrial", "工業"], ["minimal", "極簡"], ["retro", "復古"]];
let lastStage = G.stageOf(s), eventTimer = null;
let buyMode = ["1", "10", "100", "max"].includes(localStorage.getItem("cat-raising-buy-mode")) ? localStorage.getItem("cat-raising-buy-mode") : "1";
let bagSort = ["category", "level", "rarity", "power"].includes(localStorage.getItem("cat-raising-bag-sort")) ? localStorage.getItem("cat-raising-bag-sort") : "power";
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
  $("resFansNote").textContent = s.cleared ? "已通關 🎉" : "直播獲得";
  const rpgTop = G.ensureRpg(s, Date.now());
  $("resPower").textContent = G.fmt(G.totalPower(s));
  $("resEquipBonus").textContent = "裝備產量 +" + ((G.equipProductionBonus(s) - 1) * 100).toFixed(1) + "%";
  $("resStamina").textContent = rpgTop.stamina + "/" + G.staminaMax(s);
  $("resStaminaNote").textContent = rpgTop.stamina > G.staminaMax(s) ? "通關獎勵暫存中" : "3分鐘回復1點";
  $("resStones").textContent = G.fmt(rpgTop.stones);
  $("resCleared").textContent = "通關 " + rpgTop.cleared + "/" + G.TOTAL_LEVELS + " 關";
  $("stageName").textContent = "階段：" + stage.name;
  $("stageDesc").textContent = stage.desc;
  const next = G.STAGES[st + 1];
  if (next) {
    const prev = stage.need;
    $("stageProgress").style.width = Math.min(100, (s.totalEarned - prev) / (next.need - prev) * 100) + "%";
    $("stageNext").textContent = "距" + next.name + "還差 " + G.fmt(next.need - s.totalEarned) + " 罐罐";
  } else { $("stageProgress").style.width = "100%"; $("stageNext").textContent = "已通關，自由模式"; }
  $("needFull").style.width = s.full + "%"; $("needMood").style.width = s.mood + "%"; $("needEnergy").style.width = s.energy + "%";
  const catImg = $("catImg"), src = "stage-" + stage.img + ".png?v=10";
  if (!catImg.src.endsWith(src)) catImg.src = src;
  catImg.style.height = [148, 160, 178, 186, 196, 196, 192, 192, 186, 190, 198, 202][st] + "px";
  const acc = $("catAccessory");
  acc.hidden = !stage.accessory; acc.textContent = stage.accessory;
  $("scene").classList.toggle("stage-mid", st % 2 === 1);
  $("streamBtn").hidden = st < 6;
  $("catchBtn").hidden = st < 1;
  $("guessBtn").hidden = st < 3;
  const nowMs = Date.now();
  for (const [id, key] of [["catchBtn", "catch"], ["guessBtn", "guess"]]) {
    const remain = G.MINIGAME_COOLDOWN_MS - (nowMs - (s.cooldowns[key] || 0));
    const btn = $(id);
    btn.disabled = remain > 0;
    btn.textContent = (key === "catch" ? "🥫 接罐罐" : "🎲 猜罐罐") + (remain > 0 ? " " + Math.ceil(remain / 60000) + "分" : "");
  }
  // 狂熱條
  const frenzyOn = nowMs < (s.frenzyUntil || 0);
  $("scene").classList.toggle("frenzy", frenzyOn);
  $("frenzyFill").style.width = (frenzyOn ? Math.max(0, (s.frenzyUntil - nowMs) / G.FRENZY_MS * 100) : (s.frenzyCount || 0) / G.FRENZY_CLICKS * 100) + "%";
  $("frenzyLabel").textContent = frenzyOn ? "🔥 狂熱中 ×3！" : "🔥 連點狂熱 " + (s.frenzyCount || 0) + "/" + G.FRENZY_CLICKS;
  // 需求泡泡
  G.expireWish(s, nowMs);
  const wb = $("wishBubble");
  if (s.wish) {
    wb.hidden = false;
    wb.innerHTML = s.wish.icon + " " + s.wish.label + "<small>獎勵 🥫" + G.fmt(s.wish.reward) + "・剩 " + Math.max(0, Math.ceil((s.wish.expiresAt - nowMs) / 1000)) + " 秒</small>";
  } else wb.hidden = true;
  // scene items
  $("sceneItems").innerHTML = G.FACILITIES.filter(f => (s.facilities[f.id] || 0) > 0).map(f =>
    `<div class="scene-item" title="${f.name}"><span class="scene-icon">${f.icon}</span><span class="lvl">Lv${s.facilities[f.id]}</span></div>`
  ).join("");
  renderFacilities(st); renderTasks(st); renderCollection(); if (!$("tab-rpg").hidden) renderRpg();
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
  if (st >= 8) {
    G.refreshCommissions(s);
    html += "<h3 style='margin:10px 0 4px'>💼 秘書委託</h3>" + s.commissions.map((c, i) => {
      const remain = c.startedAt ? Math.max(0, c.mins * 60 - (Date.now() - c.startedAt) / 1000) : null;
      return `<div class="task"><div class="tinfo"><div>${c.label}</div><div class="tprog">需 ${c.mins} 分鐘・報酬 🥫${G.fmt(c.reward)}</div></div>
      ${c.startedAt
        ? `<button class="claim-btn" data-job="${i}" ${remain > 0 ? "disabled" : ""}>${remain > 0 ? "進行中 " + Math.ceil(remain / 60) + " 分" : "完成領獎"}</button>`
        : `<button class="claim-btn" data-startjob="${i}">接案</button>`}</div>`;
    }).join("");
  } else html += "<p style='color:var(--muted)'>成長到「秘書助理」後解鎖委託任務。</p>";
  $("tab-tasks").innerHTML = html;
}
const COL_IMG = { sleep: 1, teen2: 2, adult2: 3, star2: 4, sec2: 5, tycoon2: 6 };
function renderCollection() {
  $("tab-collection").innerHTML = `<p style="margin:4px 0;color:var(--muted)">已收集 ${s.collection.length}/${G.COLLECTION.length}・每項永久產量 +1%（目前 +${s.collection.length}%）・通關：成長到貓咪大亨</p>
  <div class="col-grid">` + G.COLLECTION.map(c => {
    const got = s.collection.includes(c.id);
    const cic = got && COL_IMG[c.id] ? `<img src="stage-${COL_IMG[c.id]}.png?v=10" alt="">` : (got ? c.icon : "❓");
    return `<div class="col-item ${got ? "" : "locked"}"><div class="cic">${cic}</div><div class="cname">${got ? c.name : "？？？"}</div><div class="chint">${c.hint}</div></div>`;
  }).join("") + "</div>";
}
function checkWish(action) {
  const r = G.completeWish(s, action);
  if (r !== null) { toast("💭 需求完成！獎勵 🥫" + G.fmt(r) + " + ❤️20"); bubble("謝謝你！💖"); }
}
function afterChange() {
  const got = G.checkCollection(s);
  got.forEach(c => toast("📖 圖鑑解鎖：" + c.name));
  const st = G.stageOf(s);
  if (st > lastStage) {
    lastStage = st;
    const stage = G.STAGES[st];
    if (st === 11) openModal("🎉 通關啦！", `<p>邱子廷成為<b>貓咪大亨</b>，粉絲見面會大成功！</p><p>從幼貓到大亨，你們一起走過 ${Math.max(1, Math.round((Date.now() - s.createdAt) / 86400000))} 天。之後是自由模式，繼續陪他、收集圖鑑吧。</p><div class="row"><button class="primary" id="mOk">太棒了</button></div>`);
    else openModal("🌟 成長啦！", `<p>邱子廷成長為<b>${stage.name}</b>！</p><p>${stage.desc}</p><div class="row"><button class="primary" id="mOk">好耶</button></div>`);
    const ok = $("mOk"); if (ok) ok.addEventListener("click", closeModal);
  }
  save(); render();
}
// interactions
$("catBtn").addEventListener("click", e => {
  const v = G.clickValue(s); G.earn(s, v); s.stats.clicks++;
  if (G.registerClick(s)) { toast("🔥 連點狂熱！10 秒產量與點擊 ×3"); bubble("燃起來了喵！🔥"); }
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
  checkWish(kind);
  afterChange();
}
$("feedBtn").addEventListener("click", () => doInteract("feed", "好吃好吃 🥫"));
$("petBtn").addEventListener("click", () => doInteract("pet", "呼嚕呼嚕 ❤️"));
$("playBtn").addEventListener("click", () => doInteract("play", "抓到啦！🐾"));
// tabs
document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === t));
  ["facilities", "tasks", "collection", "rpg"].forEach(id => $("tab-" + id).hidden = id !== t.dataset.tab);
  render();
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
    if (plan.afford && G.buyBulk(s, f.id, plan.n)) { toast(f.name + " +" + plan.n + " 級，Lv" + s.facilities[f.id] + "！"); checkWish("buy:" + f.id); afterChange(); }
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
// stream minigame：愛心完整漂移 3.5~4.5 秒、20 秒一場
$("streamBtn").addEventListener("click", () => {
  openModal("🎥 直播中！點飄過的愛心", `<p>20 秒內點越多愛心，粉絲打賞越多！已點 <b id="streamCount">0</b> 顆・剩 <b id="streamTime">20</b> 秒</p><div class="stream-area" id="streamArea"></div>`);
  let count = 0, remain = 20; const area = $("streamArea");
  const spawn = setInterval(() => {
    if (!document.body.contains(area)) { clearInterval(spawn); return; }
    const h = document.createElement("button"); h.className = "stream-heart";
    h.textContent = ["❤️", "💖", "⭐", "🥫"][Math.floor(Math.random() * 4)];
    h.style.left = (2 + Math.random() * 84) + "%";
    h.style.fontSize = (42 + Math.random() * 16) + "px";
    const dur = 3500 + Math.random() * 1000; // 3.5~4.5 秒完整漂到底到頂
    h.style.animationDuration = dur + "ms";
    h.addEventListener("click", () => {
      if (h.classList.contains("popped")) return;
      count++; const c = $("streamCount"); if (c) c.textContent = count;
      h.classList.add("popped"); setTimeout(() => h.remove(), 200);
    });
    area.appendChild(h); setTimeout(() => h.remove(), dur + 100);
  }, 380);
  const timer = setInterval(() => { remain--; const t = $("streamTime"); if (t) t.textContent = Math.max(0, remain); if (remain <= 0) clearInterval(timer); }, 1000);
  setTimeout(() => {
    clearInterval(spawn); clearInterval(timer);
    const reward = G.streamReward(s, count);
    G.earn(s, reward); s.fans += 50 + count * 10; s.stats.streams++; s.stats.minigames = (s.stats.minigames || 0) + 1;
    openModal("🎥 直播結束", `<p>點到 ${count} 顆愛心，粉絲打賞 🥫${G.fmt(reward)}，新增粉絲 ${50 + count * 10}！</p><div class="row"><button class="primary" id="mOk">收下</button></div>`);
    $("mOk").addEventListener("click", closeModal);
    afterChange();
  }, 20000);
});
// 接罐罐：罐罐從天上掉，點接住；小心炸彈扣分
$("catchBtn").addEventListener("click", () => {
  if (Date.now() - (s.cooldowns.catch || 0) < G.MINIGAME_COOLDOWN_MS) { toast("接罐罐冷卻中"); return; }
  s.cooldowns.catch = Date.now(); save();
  openModal("🥫 接罐罐", `<p>20 秒內點掉下來的罐罐接住它！💣 炸彈不要點（扣 2 分）。得分 <b id="catchScore">0</b>・剩 <b id="catchTime">20</b> 秒</p><div class="stream-area catch-area" id="catchArea"></div>`);
  let score = 0, remain = 20; const area = $("catchArea");
  const spawn = setInterval(() => {
    if (!document.body.contains(area)) { clearInterval(spawn); return; }
    const bomb = Math.random() < 0.2;
    const el = document.createElement("button");
    el.className = "catch-item" + (bomb ? " bomb" : "");
    el.textContent = bomb ? "💣" : "🥫";
    el.style.left = (2 + Math.random() * 84) + "%";
    const dur = 1900 + Math.random() * 900;
    el.style.animationDuration = dur + "ms";
    el.addEventListener("click", () => {
      if (el.classList.contains("popped")) return;
      score = Math.max(0, score + (bomb ? -2 : 1));
      const c = $("catchScore"); if (c) c.textContent = score;
      el.classList.add("popped"); el.textContent = bomb ? "💥" : "✨";
      setTimeout(() => el.remove(), 200);
    });
    area.appendChild(el); setTimeout(() => el.remove(), dur + 100);
  }, 480);
  const timer = setInterval(() => { remain--; const t = $("catchTime"); if (t) t.textContent = Math.max(0, remain); if (remain <= 0) clearInterval(timer); }, 1000);
  setTimeout(() => {
    clearInterval(spawn); clearInterval(timer);
    const reward = G.catchReward(s, score);
    G.earn(s, reward); s.stats.minigames = (s.stats.minigames || 0) + 1;
    openModal("🥫 接罐罐結束", `<p>接到 ${score} 分，獎勵 🥫${G.fmt(reward)}！</p><div class="row"><button class="primary" id="mOk">收下</button></div>`);
    $("mOk").addEventListener("click", closeModal);
    afterChange();
  }, 20000);
});
// 猜罐罐：三選一找黃金罐罐，5 回合
$("guessBtn").addEventListener("click", () => {
  if (Date.now() - (s.cooldowns.guess || 0) < G.MINIGAME_COOLDOWN_MS) { toast("猜罐罐冷卻中"); return; }
  s.cooldowns.guess = Date.now(); save();
  let round = 0, correct = 0;
  const playRound = () => {
    if (round >= 5) {
      const reward = G.guessReward(s, correct);
      G.earn(s, reward); s.stats.minigames = (s.stats.minigames || 0) + 1;
      openModal("🎲 猜罐罐結束", `<p>5 回合猜中 ${correct} 次，獎勵 🥫${G.fmt(reward)}！</p><div class="row"><button class="primary" id="mOk">收下</button></div>`);
      $("mOk").addEventListener("click", closeModal);
      afterChange();
      return;
    }
    const answer = Math.floor(Math.random() * 3);
    openModal("🎲 猜罐罐（第 " + (round + 1) + "/5 回合）", `<p>黃金罐罐藏在哪一個下面？已猜中 ${correct} 次</p>
      <div class="guess-row">${[0, 1, 2].map(i => `<button class="guess-cup" data-guess="${i}">🥫</button>`).join("")}</div>
      <p id="guessMsg"></p>`);
    document.querySelectorAll("[data-guess]").forEach(b => b.addEventListener("click", () => {
      const pick = +b.dataset.guess;
      document.querySelectorAll("[data-guess]").forEach((x, i) => {
        x.disabled = true;
        x.textContent = i === answer ? "✨🥫✨" : "🥫";
        if (i === answer) x.classList.add("guess-win");
      });
      if (pick === answer) { correct++; $("guessMsg").textContent = "猜中了！🎉"; }
      else $("guessMsg").textContent = "沒猜中，黃金罐罐在那邊～";
      round++;
      setTimeout(playRound, 1100);
    }));
  };
  playRound();
});
// 需求泡泡生成：每 20 秒檢查，沒需求時隨機出現
setInterval(() => {
  if (document.hidden || s.wish) return;
  if (Math.random() < 0.5) { G.createWish(s); render(); }
}, 20000);
// 黃金罐罐：隨機出現在場景，12 秒內點中領大獎
let goldenTimer = null;
function scheduleGolden() {
  clearTimeout(goldenTimer);
  const wait = s.nextGoldenAt && s.nextGoldenAt > Date.now()
    ? s.nextGoldenAt - Date.now()
    : G.goldenIntervalMs(s);
  s.nextGoldenAt = Date.now() + wait;
  goldenTimer = setTimeout(() => {
    if (document.hidden || !$("modal").hidden) { scheduleGolden(); return; }
    const btn = $("goldenBtn");
    btn.style.left = (8 + Math.random() * 72) + "%";
    btn.style.bottom = (18 + Math.random() * 45) + "%";
    btn.hidden = false;
    toast("✨ 黃金罐罐出現了！快點它");
    setTimeout(() => { if (!btn.hidden) { btn.hidden = true; scheduleGolden(); } }, 12000);
  }, wait);
}
$("goldenBtn").addEventListener("click", () => {
  $("goldenBtn").hidden = true;
  const g = G.claimGolden(s);
  const label = g.kind === "cans" ? "🥫" + G.fmt(g.amount) + " 罐罐" : g.kind === "hearts" ? "❤️" + g.amount + " 愛心" : "⭐" + G.fmt(g.amount) + " 粉絲";
  toast("✨ 黃金罐罐大獎：" + label + "！");
  bubble("黃金罐罐！✨");
  s.nextGoldenAt = 0;
  scheduleGolden();
  afterChange();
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
      s = Object.assign(G.newState(), data); s.stats = Object.assign(G.newState().stats, s.stats); G.ensureRpg(s, Date.now()); lastStage = G.stageOf(s);
      closeModal(); toast("匯入成功"); afterChange();
    } catch { toast("存檔格式不正確"); }
  });
  $("resetBtn").addEventListener("click", () => {
    openModal("確定重置？", `<p>邱子廷會回到幼貓重新開始，無法復原。</p><div class="row"><button id="resetYes">確定重置</button><button id="resetNo" class="primary">不要</button></div>`);
    $("resetNo").addEventListener("click", closeModal);
    $("resetYes").addEventListener("click", () => { s = G.newState(); lastStage = 0; closeModal(); toast("重新開始養邱子廷"); afterChange(); });
  });
});
// 場景凍結 compact：外層固定高度占位＋遲滯切換，避免縮小改變文件高度造成抽動
let sceneCompact = false, sceneTicking = false;
function updateSceneCompact() {
  const scene = $("scene"), res = document.querySelector(".resources");
  if (!scene || !res) return;
  const stickTop = res.getBoundingClientRect().bottom;
  const wrapTop = scene.getBoundingClientRect().top;
  if (!sceneCompact && wrapTop <= stickTop + 2) sceneCompact = true;
  else if (sceneCompact && scrollY <= 4) sceneCompact = false;
  scene.classList.toggle("compact", sceneCompact);
}
addEventListener("scroll", () => {
  if (sceneTicking) return;
  sceneTicking = true;
  requestAnimationFrame(() => { sceneTicking = false; updateSceneCompact(); });
}, { passive: true });
addEventListener("resize", updateSceneCompact);
// main loop + offline
const offline = G.offlineGain(s);
setInterval(() => { G.tick(s, 1); render(); }, 1000);
setInterval(save, 10000);
document.addEventListener("visibilitychange", () => { if (document.hidden) save(); });
addEventListener("beforeunload", save);
render(); scheduleEvent(); scheduleGolden(); updateSceneCompact();
if (offline > 0) {
  openModal("🌙 歡迎回來", `<p>你不在的時候，邱子廷自己賺了 🥫<b>${G.fmt(offline)}</b> 罐罐！</p><div class="row"><button class="primary" id="mOk">好乖</button></div>`);
  $("mOk").addEventListener("click", closeModal);
} else if (s.stats.clicks === 0) {
  bubble("點點我，餵我吃罐罐喵～");
}
afterChange();

// ============ RPG 冒險 UI v7 ============
let rpgView = "map"; // map | gear
let selChapter = Math.min(4, Math.floor(G.ensureRpg(s, Date.now()).cleared / 10));
let selLevel = Math.min(G.TOTAL_LEVELS, G.ensureRpg(s, Date.now()).cleared + 1);
let battle = null;
function rarityTag(item) { const r = G.RARITIES[item.rarity]; return `<span class="rarity" style="color:${r.color};border-color:${r.color}">${r.name}</span>`; }
function itemName(item) { return item.name + (item.lv ? " +" + item.lv : ""); }
function statLine(st) {
  const parts = [];
  if (st.hp) parts.push("❤️" + st.hp);
  if (st.atk) parts.push("⚔️" + st.atk);
  if (st.def) parts.push("🛡️" + st.def);
  if (st.spd) parts.push("💨" + st.spd);
  if (st.crit) parts.push("🎯暴擊" + st.crit + "%");
  return parts.join(" ");
}
function renderRpg() {
  const r = G.ensureRpg(s, Date.now()), cs = G.catStats(s), set = G.setBonus(s);
  const head = `<div class="rpg-stats">❤️生命 ${cs.hp}・⚔️攻擊 ${cs.atk}・🛡️防禦 ${cs.def}・💨速度 ${cs.spd}・🎯暴擊 ${cs.crit}%</div>
  <div class="buy-mode" role="group" aria-label="冒險檢視"><span>冒險</span>
    <button data-rpgview="map" class="${rpgView === "map" ? "active" : ""}">🗺️ 地圖</button>
    <button data-rpgview="gear" class="${rpgView === "gear" ? "active" : ""}">🎒 裝備</button>
    <button data-rpgrefill="1">❤️20補滿</button>
  </div>`;
  $("tab-rpg").innerHTML = head + (rpgView === "map" ? rpgMapHtml(r) : rpgGearHtml(r, set));
}
function rpgMapHtml(r) {
  const chapters = G.CHAPTERS.map((c, i) => {
    const unlocked = r.cleared >= i * 10;
    return `<button data-chapter="${i}" class="${selChapter === i ? "active" : ""}" ${unlocked ? "" : "disabled"}>${c.icon} ${c.name}</button>`;
  }).join("");
  const levels = Array.from({ length: 10 }, (_, i) => {
    const n = selChapter * 10 + i + 1, info = G.levelInfo(n);
    const cleared = n <= r.cleared, can = G.canChallenge(s, n);
    return `<button data-level="${n}" class="level-btn ${selLevel === n ? "active" : ""} ${info.boss ? "boss" : ""}" ${can || cleared ? "" : "disabled"}>
      <span class="lv-icon">${can || cleared ? info.icon : "🔒"}</span><span>${n}${info.boss ? " 👑" : ""}</span><small>${cleared ? "✅" : can ? "挑戰" : ""}</small></button>`;
  }).join("");
  const info = G.levelInfo(selLevel), es = G.enemyStats(selLevel);
  const cost = G.battleStaminaCost(selLevel);
  const canFight = G.canChallenge(s, selLevel) && r.stamina >= cost;
  const canSweep = selLevel <= r.cleared && r.stamina >= cost;
  return `<div class="chapter-row">${chapters}</div>
  <div class="level-grid">${levels}</div>
  <div class="fac level-detail">
    <div class="fic">${info.icon}</div>
    <div class="finfo"><div class="fname">第 ${selLevel} 關 ${info.name}${info.boss ? " 👑BOSS" : ""}</div>
    <div class="fdesc">${info.chapterName}・建議階段「${G.STAGES[G.recommendedStage(selLevel)].name}」・敵 ❤️${es.hp} ⚔️${es.atk} 🛡️${es.def}</div>
    <div class="frate">獎勵 🥫約${G.fmt(G.levelRewardCans(s, selLevel, selLevel > r.cleared))}・💎強化石・裝備掉落${info.boss ? "（必掉）" : ""}・消耗體力 ${cost}・通關 +${G.battleStaminaReward(selLevel, selLevel > r.cleared)} 體力</div></div>
    <div class="level-actions">
      <button class="buy-btn" data-challenge="${selLevel}" ${canFight ? "" : "disabled"}>⚔️ 挑戰</button>
      <button class="buy-btn sweep" data-sweep="${selLevel}" ${canSweep ? "" : "disabled"}>🧹 掃蕩</button>
    </div>
  </div>
  <p class="rpg-note">通關獎勵體力補回消耗還多一點，可連續通關（可超上限暫存）。掃蕩已通關關卡快速領 70% 獎勵＋${G.SWEEP_STAMINA_REWARD} 體力。裝備戰力會轉成產量加成（最高 +50%）。</p>`;
}
function rpgGearHtml(r, set) {
  const equipped = G.SLOTS.map(sl => {
    const item = r.bag.find(i => i.id === r.equipped[sl.id]);
    return `<div class="fac gear-slot"><div class="fic">${sl.icon}</div>
      <div class="finfo"><div class="fname">${sl.name}：${item ? itemName(item) : "（未裝備）"}</div>
      <div class="fdesc">${item ? rarityTag(item) + " " + statLine(G.itemStats(item)) + "・戰力 " + G.itemPower(item) : "從背包選一件裝備吧"}</div></div>
      ${item ? `<button class="claim-btn" data-unequip="${sl.id}">卸下</button>` : ""}</div>`;
  }).join("");
  const prog = G.collectionProgress(s);
  const bag = r.bag.length ? G.sortBag(r.bag, bagSort, r.equipped).map(item => {
    const isEq = r.equipped[item.slot] === item.id;
    const cost = G.enhanceCost(item), cansCost = G.enhanceCansCost(s, item);
    const canEnh = item.lv < G.ENHANCE_MAX && r.stones >= cost.stones && s.cans >= cansCost;
    return `<div class="fac gear-item ${isEq ? "equipped" : ""}">
      <div class="fic">${G.SLOTS.find(x => x.id === item.slot).icon}</div>
      <div class="finfo"><div class="fname">${itemName(item)} ${rarityTag(item)}${isEq ? " ✅裝備中" : ""}</div>
      <div class="fdesc">${G.SERIES.find(x => x.id === item.series).icon}${G.SERIES.find(x => x.id === item.series).name}系列・${statLine(G.itemStats(item))}・戰力 ${G.itemPower(item)}</div>
      <div class="frate">${item.lv >= G.ENHANCE_MAX ? "已強化滿級" : "強化 +" + (item.lv + 1) + "：💎" + cost.stones + " + 🥫" + G.fmt(cansCost) + "（100%成功）"}</div></div>
      <div class="gear-actions">
        <button class="claim-btn" data-equip="${item.id}" ${isEq ? "disabled" : ""}>裝備</button>
        <button class="claim-btn" data-enhance="${item.id}" ${canEnh ? "" : "disabled"}>⬆️強化</button>
        <button class="claim-btn danger" data-decompose="${item.id}">分解💎${G.decomposeStones(item)}</button>
      </div></div>`;
  }).join("") : `<p class="rpg-note">背包是空的，去挑戰關卡掉裝備吧！</p>`;
  return `<h3 class="rpg-h">🎽 已裝備</h3>${equipped}
  ${set.labels.length ? `<p class="rpg-note">套裝效果：${set.labels.join("；")}</p>` : `<p class="rpg-note">同系列裝備 2 件／4 件有套裝加成。</p>`}
  <h3 class="rpg-h">🎒 背包（${r.bag.length}/${G.BAG_MAX}）・裝備圖鑑 ${prog.seen}/${prog.total}</h3>
  <div class="buy-mode bag-sort" role="group" aria-label="背包排序"><span>排序</span>${G.BAG_SORTS.map(o => `<button data-bagsort="${o.id}" class="${bagSort === o.id ? "active" : ""}" aria-pressed="${bagSort === o.id}">${o.label}</button>`).join("")}</div>${bag}`;
}
function battleHtml() {
  const b = battle, stage = G.STAGES[G.stageOf(s)];
  const pct = (v, m) => Math.max(0, Math.min(100, v / m * 100));
  return `<div class="battle">
    <div class="fighter" id="fighterCat">
      <img src="stage-${stage.img}.png?v=10" alt="邱子廷">
      <div class="fname">邱子廷（${stage.name}）</div>
      <div class="hp-bar"><div style="width:${pct(b.cat.hp, b.cat.maxHp)}%"></div></div>
      <small>❤️ ${b.cat.hp}/${b.cat.maxHp}</small>
    </div>
    <div class="vs">VS<br><small>第 ${b.round} 回合</small></div>
    <div class="fighter" id="fighterEnemy">
      <div class="enemy-icon">${b.enemy.icon}</div>
      <div class="fname">${b.enemy.name}${b.info.boss ? " 👑" : ""}</div>
      <div class="hp-bar enemy"><div style="width:${pct(b.enemy.hp, b.enemy.maxHp)}%"></div></div>
      <small>❤️ ${b.enemy.hp}/${b.enemy.maxHp}</small>
    </div>
  </div>
  <div class="skill-row">${G.SKILLS.map(sk => {
    const cd = b.cooldowns[sk.id] || 0;
    return `<button class="skill-btn" data-skill="${sk.id}" ${b.over || cd > 0 ? "disabled" : ""}>${sk.icon} ${sk.name}${cd > 0 ? "（冷卻" + cd + "）" : ""}<small>${sk.desc}</small></button>`;
  }).join("")}</div>
  <div class="battle-log" id="battleLog">${b.log.slice(-6).map(l => `<div>${l.text}</div>`).join("")}</div>
  ${b.over ? `<div class="row"><button class="primary" id="battleDone">結算</button></div>` : ""}`;
}
function openBattle(n) {
  battle = G.startBattle(s, n);
  if (!battle) { toast("體力不足或關卡未解鎖"); return; }
  save();
  openModal("⚔️ 第 " + n + " 關 " + battle.info.name, battleHtml());
  bindBattle();
}
function bindBattle() {
  document.querySelectorAll("[data-skill]").forEach(btn => btn.addEventListener("click", () => {
    if (!battle || battle.over) return;
    const events = G.playerAction(battle, btn.dataset.skill);
    // 動畫：攻擊位移＋傷害飄字
    const catEl = $("fighterCat"), enEl = $("fighterEnemy");
    const catEv = events.find(e => e.side === "cat" && (e.dmg || e.heal));
    const enEv = events.find(e => e.side === "enemy" && e.dmg);
    if (catEl) { catEl.classList.add("attacking"); setTimeout(() => catEl.classList.remove("attacking"), 350); }
    if (enEl && catEv && catEv.dmg) { enEl.classList.add("hit"); enEl.insertAdjacentHTML("beforeend", `<span class="dmg-num">${catEv.crit ? "暴擊 " : ""}-${catEv.dmg}</span>`); }
    if (catEl && catEv && catEv.heal) catEl.insertAdjacentHTML("beforeend", `<span class="dmg-num heal">+${catEv.heal}</span>`);
    setTimeout(() => {
      if (enEv && catEl) { catEl.classList.add("hit"); catEl.insertAdjacentHTML("beforeend", `<span class="dmg-num">-${enEv.dmg}</span>`); }
      if (enEl) enEl.classList.remove("hit");
    }, 380);
    setTimeout(() => { $("modalBody").innerHTML = battleHtml(); bindBattle(); }, 750);
  }));
  const done = $("battleDone");
  if (done) done.addEventListener("click", () => {
    const res = G.settleBattle(s, battle);
    battle = null;
    if (res.win) {
      const dropText = res.drop ? (res.drop.autoDecomposed
        ? `<p>🎒 背包滿了，掉落的「${res.drop.item.name}」自動分解成 💎${res.drop.autoDecomposed}</p>`
        : `<p>🎁 掉落裝備：<b>${res.drop.item.name}</b>（${G.RARITIES[res.drop.item.rarity].name}）${statLine(G.itemStats(res.drop.item))}</p>`) : "";
      openModal("🎉 勝利！", `<p>${res.firstClear ? "首次通關！" : ""}獲得 🥫${G.fmt(res.cans)} 罐罐、💎${res.stones} 強化石、🔋+${res.staminaReward} 體力（目前 ${res.stamina}/${G.staminaMax(s)}，可連續通關）。</p>${dropText}
        <div class="row"><button class="primary" id="mOk">收下</button></div>`);
      if (selLevel < G.TOTAL_LEVELS && res.firstClear) selLevel++;
      selChapter = Math.floor((selLevel - 1) / 10);
    } else {
      openModal("💫 惜敗", `<p>邱子廷累了，回家休息一下。強化裝備或等養成階段提升再來挑戰吧！</p>
        <div class="row"><button class="primary" id="mOk">好</button></div>`);
    }
    $("mOk").addEventListener("click", closeModal);
    afterChange();
  });
}
document.addEventListener("click", e => {
  const view = e.target.closest("[data-rpgview]");
  if (view) { rpgView = view.dataset.rpgview; render(); return; }
  const sortBtn = e.target.closest("[data-bagsort]");
  if (sortBtn) { bagSort = sortBtn.dataset.bagsort; localStorage.setItem("cat-raising-bag-sort", bagSort); render(); return; }
  const refill = e.target.closest("[data-rpgrefill]");
  if (refill) { toast(G.refillStamina(s) ? "體力補滿啦 🔋" : "愛心不足（需20）或體力已滿"); afterChange(); return; }
  const ch = e.target.closest("[data-chapter]");
  if (ch) { selChapter = +ch.dataset.chapter; selLevel = selChapter * 10 + 1; render(); return; }
  const lv = e.target.closest("[data-level]");
  if (lv) { selLevel = +lv.dataset.level; render(); return; }
  const chal = e.target.closest("[data-challenge]");
  if (chal) { openBattle(+chal.dataset.challenge); return; }
  const sweep = e.target.closest("[data-sweep]");
  if (sweep) {
    const res = G.sweepLevel(s, +sweep.dataset.sweep);
    if (res) toast("🧹 掃蕩完成 🥫+" + G.fmt(res.cans) + " 💎+" + res.stones + " 🔋+" + res.staminaReward + " 體力" + (res.drop ? " 🎁" + res.drop.item.name : ""));
    else toast("體力不足");
    afterChange(); return;
  }
  const eq = e.target.closest("[data-equip]");
  if (eq) { if (G.equipItem(s, eq.dataset.equip)) toast("裝備成功 🎽"); afterChange(); return; }
  const uneq = e.target.closest("[data-unequip]");
  if (uneq) { G.unequipItem(s, uneq.dataset.unequip); afterChange(); return; }
  const enh = e.target.closest("[data-enhance]");
  if (enh) { toast(G.enhanceItem(s, enh.dataset.enhance) ? "強化成功 ⬆️" : "材料不足"); afterChange(); return; }
  const dec = e.target.closest("[data-decompose]");
  if (dec) { const stones = G.decomposeItem(s, dec.dataset.decompose); if (stones !== null) toast("分解獲得 💎" + stones); afterChange(); return; }
});
