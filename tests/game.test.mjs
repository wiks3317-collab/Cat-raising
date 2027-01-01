import { test } from "node:test";
import assert from "node:assert";
import * as G from "../game-core.js";

test("階段解鎖依累計罐罐", () => {
  const s = G.newState(0);
  assert.equal(G.stageOf(s), 0);
  s.totalEarned = 2000; assert.equal(G.stageOf(s), 1);
  s.totalEarned = 50000; assert.equal(G.stageOf(s), 2);
  s.totalEarned = 1500000; assert.equal(G.stageOf(s), 3);
  s.totalEarned = 20000000; assert.equal(G.stageOf(s), 4);
  s.totalEarned = 5000000000; assert.equal(G.stageOf(s), 5);
});
test("設施成本成長約1.32倍、里程碑翻倍", () => {
  const f = G.FACILITIES[0];
  assert.ok(Math.abs(G.facilityCost(f, 1) / G.facilityCost(f, 0) - 1.32) < 0.05);
  assert.equal(G.facilityRate(f, 10), f.baseRate * 10 * 2);
  assert.equal(G.facilityRate(f, 20), f.baseRate * 20 * 4);
});
test("未解鎖階段不能買、錢不夠不能買", () => {
  const s = G.newState(0); s.cans = 1e9;
  assert.equal(G.buy(s, "desk"), false);
  const s2 = G.newState(0);
  assert.equal(G.buy(s2, "box"), false);
  s2.cans = 100; assert.equal(G.buy(s2, "box"), true);
});
test("離線收益全額上限24小時", () => {
  const s = G.newState(0); s.facilities = { box: 10 }; s.full = s.mood = s.energy = 100;
  const rate = G.ratePerSec(s);
  const gain = G.offlineGain(s, 48 * 3600 * 1000);
  assert.ok(gain <= rate * 24 * 3600 + 1);
  assert.ok(gain > rate * 24 * 3600 * 0.5);
  const s2 = G.newState(0); s2.facilities = { box: 10 };
  assert.equal(G.offlineGain(s2, 30000), 0);
});
test("互動冷卻與效果", () => {
  const s = G.newState(0); s.full = 50;
  assert.ok(G.interact(s, "feed", 100000) > 0);
  assert.equal(s.full, 75);
  assert.equal(G.interact(s, "feed", 105000), null);
  assert.ok(G.interact(s, "feed", 121000) > 0);
});
test("隨機事件兩選項不同結果", () => {
  const a = G.newState(0), b = G.newState(0);
  G.applyEvent(a, G.EVENTS[0], "a"); G.applyEvent(b, G.EVENTS[0], "b");
  assert.notEqual(a.cans, b.cans);
  assert.ok(b.hearts > 0);
  assert.equal(G.EVENTS.length >= 10, true);
});
test("每日任務領取", () => {
  const s = G.newState(0);
  G.dailyTasks(s, "2027-01-01");
  assert.equal(G.claimDaily(s, "feed"), false);
  s.stats.feeds += 3;
  assert.equal(G.claimDaily(s, "feed"), true);
  assert.equal(G.claimDaily(s, "feed"), false);
  assert.ok(s.cans > 0);
});
test("委託生成與圖鑑", () => {
  const s = G.newState(0); s.totalEarned = 20000000; s.stats.clicks = 10;
  G.refreshCommissions(s);
  assert.equal(s.commissions.length, 3);
  const got = G.checkCollection(s);
  assert.ok(got.some(c => c.id === "sleep"));
  assert.ok(G.COLLECTION.length >= 12);
});
test("存檔序列化往返", () => {
  const s = G.newState(0); s.cans = 123; s.facilities.box = 3;
  const back = Object.assign(G.newState(), JSON.parse(JSON.stringify(s)));
  assert.equal(back.cans, 123); assert.equal(back.facilities.box, 3);
});
test("數值平衡：每天玩5分鐘約14-21天通關", () => {
  const s = G.newState(0); let clearDay = null; const stageDay = {};
  for (let d = 1; d <= 30 && !clearDay; d++) {
    for (let sec = 0; sec < 300; sec += 10) {
      for (let i = 0; i < 20; i++) { G.earn(s, G.clickValue(s)); s.stats.clicks++; }
      G.tick(s, 10);
      if (sec % 60 === 0) { const t = d * 86400000 + sec * 1000; G.interact(s, "feed", t); G.interact(s, "pet", t); G.interact(s, "play", t); }
      let bought = true;
      while (bought) {
        bought = false; let best = null, bs = 1e18;
        for (const f of G.FACILITIES) {
          if (G.stageOf(s) < f.stage) continue;
          const o = s.facilities[f.id] || 0, c = G.facilityCost(f, o);
          const dr = G.facilityRate(f, o + 1) - G.facilityRate(f, o);
          if (s.cans >= c && c / dr < bs) { bs = c / dr; best = f; }
        }
        if (best) { G.buy(s, best.id); bought = true; }
      }
    }
    G.dailyTasks(s, "d" + d); s.stats.feeds += 3; s.stats.pets += 5; s.stats.clicks += 30;
    for (const t of s.daily.tasks) G.claimDaily(s, t.id);
    G.applyEvent(s, G.EVENTS[d % G.EVENTS.length], "a");
    if (G.stageOf(s) >= 3) { s.stats.streams++; G.earn(s, Math.max(1000, G.ratePerSec(s) * 120)); }
    if (G.stageOf(s) >= 4) { G.refreshCommissions(s); for (const c of s.commissions) { G.earn(s, c.reward); s.stats.jobs++; } s.commissions = []; }
    G.tick(s, 86400 - 300); s.full = s.mood = s.energy = 90;
    const st = G.stageOf(s);
    if (!(st in stageDay)) stageDay[st] = d;
    if (s.totalEarned >= G.STAGES[5].need) clearDay = d;
  }
  console.log("通關天數", clearDay, "階段達成日", stageDay, "設施", s.facilities);
  assert.ok(clearDay >= 14 && clearDay <= 21, "clearDay=" + clearDay);
  assert.ok((s.facilities.desk || 0) >= 1, "通關前買得到辦公桌");
});

test("批量成本與逐級購買一致（設施）", () => {
  const f = G.FACILITIES[0];
  for (const [owned, n] of [[0, 1], [0, 10], [3, 10], [9, 100], [25, 100]]) {
    let seq = 0;
    for (let i = 0; i < n; i++) seq += G.facilityCost(f, owned + i);
    assert.equal(G.facilityBulkCost(f, owned, n), seq, `owned=${owned} n=${n}`);
    // 等比級數公式估算誤差小於每級 ceil 的累積（< n）
    const raw = f.baseCost * Math.pow(G.COST_GROWTH, owned) * (Math.pow(G.COST_GROWTH, n) - 1) / (G.COST_GROWTH - 1);
    assert.ok(Math.abs(seq - raw) < n + 1);
  }
  const a = G.newState(0); a.cans = 1e7;
  const b = G.newState(0); b.cans = 1e7;
  assert.equal(G.buyBulk(a, "box", 10), true);
  for (let i = 0; i < 10; i++) assert.equal(G.buy(b, "box"), true);
  assert.equal(a.facilities.box, b.facilities.box);
  assert.equal(a.cans, b.cans);
  assert.equal(G.facilityRate(f, a.facilities.box), f.baseRate * 10 * 2); // 跨10級里程碑
});
test("批量成本與逐級購買一致（點擊力量）", () => {
  const a = G.newState(0); a.cans = 1e9; a.facilities = { box: 20, bowl: 10 };
  const b = G.newState(0); b.cans = 1e9; b.facilities = { box: 20, bowl: 10 };
  assert.equal(G.buyClickBulk(a, 10), true);
  for (let i = 0; i < 10; i++) assert.equal(G.buyClick(b), true);
  assert.equal(a.clickLevel, 10); assert.equal(a.cans, b.cans);
});
test("MAX 不超支且再多一級買不起", () => {
  const f = G.FACILITIES[2];
  for (const cans of [0, 100, 20000, 1e6, 1e10, 1e15]) {
    const n = G.facilityMaxAffordable(f, 5, cans);
    assert.ok(n <= G.BULK_MAX);
    if (n === 0) assert.ok(cans < G.facilityCost(f, 5));
    else {
      assert.ok(G.facilityBulkCost(f, 5, n) <= cans, `cans=${cans} n=${n}`);
      if (n < G.BULK_MAX) assert.ok(G.facilityBulkCost(f, 5, n + 1) > cans);
    }
  }
  const s = G.newState(0); s.cans = 1e8; s.facilities = { box: 30 };
  const n = G.clickMaxAffordable(s);
  assert.ok(n > 0 && G.clickBulkCost(s, n) <= s.cans);
  assert.ok(G.clickBulkCost(s, n + 1) > s.cans);
  const before = s.cans;
  assert.equal(G.buyClickBulk(s, n), true);
  assert.ok(s.cans >= 0 && s.cans < before);
});
test("買不起與非法級數不扣款", () => {
  const s = G.newState(0); s.cans = 100;
  assert.equal(G.buyBulk(s, "box", 10), false);
  assert.equal(G.buyClickBulk(s, 100), false);
  assert.equal(G.buyBulk(s, "box", 0), false);
  assert.equal(G.buyBulk(s, "box", -5), false);
  assert.equal(G.buyClickBulk(s, 2.5), false);
  assert.equal(s.cans, 100); assert.equal(s.facilities.box || 0, 0); assert.equal(s.clickLevel, 0);
  assert.equal(G.facilityMaxAffordable(G.FACILITIES[0], 0, 99), 0);
  const s2 = G.newState(0);
  assert.equal(G.clickMaxAffordable(s2), 0);
});
test("成本溢位保護", () => {
  const f = G.FACILITIES[7];
  assert.equal(G.facilityBulkCost(f, 5000, 100), Infinity);
  const s = G.newState(0); s.cans = 1e300; s.clickLevel = 5000;
  assert.equal(G.clickBulkCost(s, 100), Infinity);
  assert.equal(G.buyClickBulk(s, 100), false);
  assert.ok(G.facilityMaxAffordable(f, 0, 1e300) <= G.BULK_MAX);
});
