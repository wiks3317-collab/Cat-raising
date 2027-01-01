// 邱子廷養成記 — 純邏輯核心（可測試、無 DOM）
export const STAGES = [
  { id: "kitten", name: "幼貓", need: 0, click: 1, desc: "剛到家的邱子廷，點點他、餵他吃罐罐。" },
  { id: "teen", name: "少年貓", need: 2000, click: 3, desc: "精力旺盛！解鎖逗貓棒與玩耍互動。" },
  { id: "adult", name: "成年貓", need: 50000, click: 10, desc: "穩重可靠，解鎖貓跳台與自動餵食器。" },
  { id: "star", name: "網紅貓", need: 1500000, click: 35, desc: "開直播啦！解鎖直播設備與粉絲打賞小遊戲。" },
  { id: "secretary", name: "秘書貓", need: 20000000, click: 120, desc: "戴上領結接案，解鎖辦公桌與委託任務。" },
  { id: "tycoon", name: "貓咪大亨", need: 5000000000, click: 400, desc: "辦粉絲見面會，通關！之後自由模式繼續陪他。" },
];
export const FACILITIES = [
  { id: "box", name: "紙箱城堡", icon: "📦", baseCost: 100, baseRate: 0.001, stage: 0, desc: "貓的最愛，躲在裡面自己玩。" },
  { id: "bowl", name: "高級貓碗", icon: "🥣", baseCost: 1500, baseRate: 0.015, stage: 0, desc: "吃飯有儀式感，食慾大開。" },
  { id: "wand", name: "逗貓棒", icon: "🪶", baseCost: 20000, baseRate: 0.2, stage: 1, desc: "跳來跳去，運動量滿滿。" },
  { id: "scratcher", name: "貓抓板", icon: "🛋️", baseCost: 120000, baseRate: 2.5, stage: 1, desc: "磨爪紓壓，沙發得救了。" },
  { id: "tower", name: "貓跳台", icon: "🏰", baseCost: 800000, baseRate: 30, stage: 2, desc: "登高望遠，君臨客廳。" },
  { id: "feeder", name: "自動餵食器", icon: "🤖", baseCost: 8000000, baseRate: 400, stage: 2, desc: "定時出餐，不再半夜吵人。" },
  { id: "stream", name: "直播設備", icon: "🎥", baseCost: 20000000, baseRate: 8000, stage: 3, desc: "粉絲打賞罐罐，喵星人出道。" },
  { id: "desk", name: "秘書辦公桌", icon: "💼", baseCost: 100000000, baseRate: 120000, stage: 4, desc: "接案賺罐罐，專業秘書上線。" },
];
export const COST_GROWTH = 1.32;
export const EVENTS = [
  { id: "neighbor", title: "鄰居送來罐罐", text: "鄰居阿姨說邱子廷好可愛，送了一箱罐罐！", a: { label: "收下並道謝", cans: 0.08, mood: 10 }, b: { label: "分一半給浪貓", cans: 0.04, hearts: 30, mood: 15 } },
  { id: "stray", title: "浪貓來訪", text: "窗外有一隻浪貓看著邱子廷的碗。", a: { label: "分他一碗", cans: -0.02, hearts: 40 }, b: { label: "隔窗打招呼", mood: 12 } },
  { id: "cup", title: "打翻水杯", text: "邱子廷把水杯推下桌，一臉無辜。", a: { label: "擦乾淨摸摸頭", mood: 8, hearts: 10 }, b: { label: "拍照發限動", fans: 0.05, mood: 5 } },
  { id: "sun", title: "陽光正好", text: "窗邊有一塊完美的陽光，邱子廷攤成一張餅。", a: { label: "陪他曬太陽", energy: 30, mood: 10 }, b: { label: "拍睡顏特輯", fans: 0.04, hearts: 15 } },
  { id: "box2", title: "新紙箱到了", text: "包裹的紙箱比貓跳台還受歡迎。", a: { label: "做成城堡", mood: 20 }, b: { label: "回收紙箱", cans: 0.03 } },
  { id: "vet", title: "健康檢查", text: "獸醫說邱子廷非常健康，是模範貓咪。", a: { label: "獎勵小魚乾", full: 25, mood: 10 }, b: { label: "買新玩具慶祝", cans: -0.03, mood: 25 } },
  { id: "fanmail", title: "粉絲來信", text: "有粉絲寄來手寫卡片和罐罐。", a: { label: "回信感謝", fans: 0.06, hearts: 20 }, b: { label: "開箱直播", cans: 0.06, fans: 0.03 } },
  { id: "rain", title: "下雨天", text: "外面下大雨，邱子廷窩在你腳邊。", a: { label: "一起聽雨聲", mood: 15, energy: 15 }, b: { label: "室內探險", mood: 10, hearts: 15 } },
  { id: "butterfly", title: "蝴蝶飛進來", text: "一隻蝴蝶停在邱子廷鼻子上！", a: { label: "靜靜看著", mood: 18 }, b: { label: "錄下來", fans: 0.05, mood: 8 } },
  { id: "nap", title: "午睡時間", text: "邱子廷在鍵盤上睡著了，打出一串亂碼。", a: { label: "讓他睡", energy: 35 }, b: { label: "把亂碼當詩發表", fans: 0.04, mood: 10 } },
  { id: "client", title: "大客戶上門", text: "有公司想請秘書貓代言。", a: { label: "接下代言", cans: 0.1 }, b: { label: "婉拒，陪家人", hearts: 50, mood: 15 } },
  { id: "party", title: "貓咪派對邀請", text: "社區貓咪辦派對，邀請邱子廷當嘉賓。", a: { label: "盛裝出席", fans: 0.08, mood: 15 }, b: { label: "在家開小派對", cans: 0.05, mood: 12 } },
];
export const COLLECTION = [
  { id: "sleep", name: "睡成一團", icon: "😴", cond: s => s.stats.clicks >= 10, hint: "點貓咪 10 次" },
  { id: "hungry", name: "餓餓眼神", icon: "🥺", cond: s => s.stats.feeds >= 5, hint: "餵食 5 次" },
  { id: "play", name: "撲逗貓棒", icon: "🐾", cond: s => s.stats.plays >= 5, hint: "玩耍 5 次" },
  { id: "boxcat", name: "紙箱貓", icon: "📦", cond: s => (s.facilities.box || 0) >= 1, hint: "擁有紙箱城堡" },
  { id: "towercat", name: "登高望遠", icon: "👑", cond: s => (s.facilities.tower || 0) >= 1, hint: "擁有貓跳台" },
  { id: "teen2", name: "少年模樣", icon: "🐱", cond: s => stageOf(s) >= 1, hint: "成長到少年貓" },
  { id: "adult2", name: "穩重成年", icon: "🦁", cond: s => stageOf(s) >= 2, hint: "成長到成年貓" },
  { id: "star2", name: "直播首秀", icon: "🎥", cond: s => s.stats.streams >= 1, hint: "完成 1 次直播" },
  { id: "fans1k", name: "千粉達成", icon: "⭐", cond: s => s.fans >= 1000, hint: "粉絲達 1,000" },
  { id: "sec2", name: "秘書上線", icon: "💼", cond: s => stageOf(s) >= 4, hint: "成長到秘書貓" },
  { id: "jobs", name: "接案高手", icon: "📋", cond: s => s.stats.jobs >= 10, hint: "完成 10 件委託" },
  { id: "rich", name: "罐罐富翁", icon: "🏆", cond: s => s.totalEarned >= 100000000, hint: "累計賺 1,000 萬罐罐" },
  { id: "tycoon2", name: "貓咪大亨", icon: "🎉", cond: s => stageOf(s) >= 5, hint: "成長到貓咪大亨（通關）" },
  { id: "friend", name: "浪貓朋友", icon: "🤝", cond: s => s.stats.events >= 10, hint: "經歷 10 次隨機事件" },
];
export function newState(now = Date.now()) {
  return {
    cans: 0, hearts: 0, fans: 0, totalEarned: 0,
    facilities: {}, clickLevel: 0, full: 80, mood: 80, energy: 80,
    stats: { clicks: 0, feeds: 0, pets: 0, plays: 0, streams: 0, jobs: 0, events: 0, buys: 0 },
    collection: [], daily: null, commissions: [], cleared: false,
    lastSeen: now, createdAt: now, cooldowns: {},
  };
}
export function stageOf(s) {
  let idx = 0;
  STAGES.forEach((st, i) => { if (s.totalEarned >= st.need) idx = i; });
  return idx;
}
export function facilityCost(f, owned) { return Math.ceil(f.baseCost * Math.pow(COST_GROWTH, owned)); }
// 批量升級：成本為等比級數（每級成本各自 ceil 後加總，與逐級購買完全一致）
export const BULK_MAX = 1000;
export function facilityBulkCost(f, owned, n) {
  if (!Number.isInteger(n) || n <= 0) return 0;
  // 等比級數公式估算量級，溢位直接回 Infinity
  const first = f.baseCost * Math.pow(COST_GROWTH, owned);
  const est = first * (Math.pow(COST_GROWTH, n) - 1) / (COST_GROWTH - 1);
  if (!Number.isFinite(est)) return Infinity;
  let total = 0;
  for (let i = 0; i < n; i++) { total += facilityCost(f, owned + i); if (!Number.isFinite(total)) return Infinity; }
  return total;
}
export function facilityMaxAffordable(f, owned, cans) {
  if (!(cans >= facilityCost(f, owned))) return 0;
  // 等比級數反解估計級數，再以精確成本上下修正
  const first = f.baseCost * Math.pow(COST_GROWTH, owned);
  let n = Math.floor(Math.log(1 + cans * (COST_GROWTH - 1) / first) / Math.log(COST_GROWTH));
  n = Math.max(1, Math.min(BULK_MAX, n));
  while (n < BULK_MAX && facilityBulkCost(f, owned, n + 1) <= cans) n++;
  while (n > 0 && facilityBulkCost(f, owned, n) > cans) n--;
  return n;
}
export function facilityRate(f, owned) {
  if (!owned) return 0;
  const milestone = Math.pow(2, Math.floor(owned / 10));
  return f.baseRate * owned * milestone;
}
export function moodFactor(s) {
  const avg = (s.full + s.mood + s.energy) / 3;
  return 0.7 + 0.6 * (avg / 100); // 0.7 ~ 1.3，不重懲罰
}
export function ratePerSec(s) {
  let r = 0;
  for (const f of FACILITIES) r += facilityRate(f, s.facilities[f.id] || 0);
  return r * moodFactor(s);
}
export const CLICK_BASE_COST = 50, CLICK_COST_GROWTH = 1.75;
export function clickCostAt(s, lv) { return Math.ceil(CLICK_BASE_COST * Math.pow(CLICK_COST_GROWTH, lv) + ratePerSec(s) * 30 * Math.pow(1.3, lv)); }
export function clickCost(s) { return clickCostAt(s, s.clickLevel || 0); }
// 點擊批量成本逐級累加（產量連動項以購買當下產量為準，逐級買結果相同）
export function clickBulkCost(s, n) {
  if (!Number.isInteger(n) || n <= 0) return 0;
  const lv = s.clickLevel || 0;
  let total = 0;
  for (let i = 0; i < n; i++) { total += clickCostAt(s, lv + i); if (!Number.isFinite(total)) return Infinity; }
  return total;
}
export function clickMaxAffordable(s) {
  let n = 0, total = 0;
  while (n < BULK_MAX) {
    const c = clickCostAt(s, (s.clickLevel || 0) + n);
    if (!Number.isFinite(c) || total + c > s.cans) break;
    total += c; n++;
  }
  return n;
}
// 點擊收益 = (階段基礎 × 2^點擊等級 + 每秒產量 × (2 + 等級) 秒) × 心情係數
// 前期靠基礎翻倍，後期自動跟隨產量（至少約2秒產量），升級每級多約1秒產量，不會變無用。
export function clickValue(s, level = s.clickLevel || 0) {
  return (STAGES[stageOf(s)].click * Math.pow(2, level) + ratePerSec(s) * (2 + level)) * moodFactor(s);
}
export function buyClickBulk(s, n) {
  if (!Number.isInteger(n) || n <= 0) return false;
  const cost = clickBulkCost(s, n);
  if (!Number.isFinite(cost) || s.cans < cost) return false;
  s.cans -= cost; s.clickLevel = (s.clickLevel || 0) + n; s.stats.buys += n;
  return true;
}
export function buyClick(s) { return buyClickBulk(s, 1); }
export function earn(s, amount) { s.cans += amount; s.totalEarned += amount; }
export function tick(s, seconds) {
  const gain = ratePerSec(s) * seconds;
  earn(s, gain);
  if (stageOf(s) >= 3) s.fans += (s.facilities.stream || 0) * 0.5 * seconds / 60;
  const decay = seconds / 3600; // 每小時緩降
  s.full = Math.max(10, s.full - decay * 4);
  s.mood = Math.max(10, s.mood - decay * 3);
  s.energy = Math.max(10, s.energy - decay * 3);
  return gain;
}
export function offlineGain(s, now = Date.now()) {
  const sec = Math.min(24 * 3600, Math.max(0, (now - s.lastSeen) / 1000));
  if (sec < 60) return 0;
  return tick(s, sec);
}
export function buyBulk(s, id, n) {
  const f = FACILITIES.find(x => x.id === id);
  if (!f || stageOf(s) < f.stage || !Number.isInteger(n) || n <= 0) return false;
  const owned = s.facilities[id] || 0;
  const cost = facilityBulkCost(f, owned, n);
  if (!Number.isFinite(cost) || s.cans < cost) return false;
  s.cans -= cost; s.facilities[id] = owned + n; s.stats.buys += n;
  return true;
}
export function buy(s, id) { return buyBulk(s, id, 1); }
export function interact(s, kind, now = Date.now()) {
  const cd = { feed: 20000, pet: 10000, play: 30000 }[kind];
  if (now - (s.cooldowns[kind] || 0) < cd) return null;
  s.cooldowns[kind] = now;
  const base = clickValue(s);
  if (kind === "feed") { s.full = Math.min(100, s.full + 25); s.stats.feeds++; earn(s, base * 5); return base * 5; }
  if (kind === "pet") { s.mood = Math.min(100, s.mood + 25); s.hearts += 5; s.stats.pets++; earn(s, base * 3); return base * 3; }
  if (kind === "play") { s.energy = Math.min(100, s.energy + 10); s.mood = Math.min(100, s.mood + 15); s.full = Math.max(10, s.full - 5); s.stats.plays++; earn(s, base * 8); return base * 8; }
  return null;
}
export function applyEvent(s, ev, choice) {
  const o = choice === "a" ? ev.a : ev.b;
  const scale = Math.max(200, ratePerSec(s) * 3600); // 約1小時收益為基準
  if (o.cans) earn(s, Math.max(o.cans > 0 ? 10 : -s.cans * 0.5, o.cans * scale));
  if (o.hearts) s.hearts += o.hearts;
  if (o.fans) s.fans += Math.max(10, o.fans * Math.max(1000, s.fans));
  if (o.mood) s.mood = Math.min(100, s.mood + o.mood);
  if (o.full) s.full = Math.min(100, s.full + o.full);
  if (o.energy) s.energy = Math.min(100, s.energy + o.energy);
  s.stats.events++;
}
export function dailyTasks(s, today) {
  if (s.daily && s.daily.date === today) return s.daily;
  const reward = Math.max(300, ratePerSec(s) * 1800);
  s.daily = {
    date: today,
    tasks: [
      { id: "feed", label: "餵食 3 次", target: 3, base: s.stats.feeds, reward },
      { id: "pet", label: "摸頭 5 次", target: 5, base: s.stats.pets, reward },
      { id: "click", label: "點貓咪 30 次", target: 30, base: s.stats.clicks, reward: reward * 1.5 },
    ],
    claimed: [],
  };
  return s.daily;
}
export function taskProgress(s, t) {
  const cur = { feed: s.stats.feeds, pet: s.stats.pets, click: s.stats.clicks }[t.id];
  return Math.min(t.target, cur - t.base);
}
export function claimDaily(s, id) {
  if (!s.daily || s.daily.claimed.includes(id)) return false;
  const t = s.daily.tasks.find(x => x.id === id);
  if (!t || taskProgress(s, t) < t.target) return false;
  s.daily.claimed.push(id); earn(s, t.reward); s.hearts += 20;
  return true;
}
const COMMISSION_POOL = [
  { label: "幫鄰居找走失的襪子", mins: 2 }, { label: "主持社區貓咪會議", mins: 5 },
  { label: "審核罐罐採購單", mins: 3 }, { label: "陪小朋友讀繪本", mins: 4 },
  { label: "巡視陽台領地", mins: 2 }, { label: "擔任產品試吃員", mins: 6 },
  { label: "整理主人的桌面", mins: 5 }, { label: "接待來訪的客人", mins: 3 },
];
export function refreshCommissions(s, now = Date.now()) {
  s.commissions = s.commissions.filter(c => !c.done);
  while (s.commissions.length < 3) {
    const p = COMMISSION_POOL[Math.floor(Math.random() * COMMISSION_POOL.length)];
    const reward = Math.max(5000, ratePerSec(s) * 60 * p.mins * 2);
    s.commissions.push({ label: p.label, mins: p.mins, reward, startedAt: null });
  }
  return s.commissions;
}
export function checkCollection(s) {
  const got = [];
  for (const c of COLLECTION) {
    if (!s.collection.includes(c.id) && c.cond(s)) { s.collection.push(c.id); got.push(c); }
  }
  if (stageOf(s) >= 5) s.cleared = true;
  return got;
}
export function fmt(n) {
  if (n < 1000) return Math.floor(n).toString();
  if (n < 10000) return (n / 1000).toFixed(1) + "千";
  if (n < 1e8) return (n / 10000).toFixed(1) + "萬";
  return (n / 1e8).toFixed(2) + "億";
}
