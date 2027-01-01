import { test } from "node:test";
import assert from "node:assert";
import * as G from "../game-core.js";

test("12階段解鎖依累計罐罐（舊存檔重算相容）", () => {
  const s = G.newState(0);
  assert.equal(G.STAGES.length, 12);
  const cases = [[0,0],[500,1],[2000,2],[10000,3],[50000,4],[250000,5],[1500000,6],[6000000,7],[20000000,8],[120000000,9],[800000000,10],[5000000000,11]];
  for (const [need, idx] of cases) { s.totalEarned = need; assert.equal(G.stageOf(s), idx, "need=" + need); }
  // 每兩階段共用一張圖、中間階段有配件區分
  for (let i = 0; i < 12; i++) assert.equal(G.STAGES[i].img, Math.floor(i / 2) + 1);
  assert.ok(G.STAGES.filter(st => st.accessory).length >= 5);
  assert.ok(!G.STAGES.some(st => st.accessory.includes("\u{1F431}")));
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
  const s = G.newState(0); s.totalEarned = 20000000; s.stats.clicks = 10; assert.equal(G.stageOf(s), 8);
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
  const s = G.newState(0); let clearDay = null; const stageDay = {}; let clickEarned = 0;
  for (let d = 1; d <= 30 && !clearDay; d++) {
    for (let sec = 0; sec < 300; sec += 10) {
      for (let i = 0; i < 20; i++) { const v = G.clickValue(s, s.clickLevel, 0); clickEarned += v; G.earn(s, v); s.stats.clicks++; }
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
    // 新遊戲性收入估計：需求泡泡1次、黃金罐罐1次、小遊戲2次、直播1次
    G.createWish(s, d * 86400000, () => 0); G.completeWish(s, "feed", d * 86400000);
    G.claimGolden(s, () => 0.1);
    G.earn(s, G.catchReward(s, 15)); G.earn(s, G.guessReward(s, 3)); s.stats.minigames += 2;
    if (G.stageOf(s) >= 6) { s.stats.streams++; G.earn(s, G.streamReward(s, 25)); }
    if (G.stageOf(s) >= 8) { G.refreshCommissions(s); for (const c of s.commissions) { G.earn(s, c.reward); s.stats.jobs++; } s.commissions = []; }
    G.checkCollection(s);
    G.tick(s, 86400 - 300, 0); s.full = s.mood = s.energy = 90;
    const st = G.stageOf(s);
    if (!(st in stageDay)) stageDay[st] = d;
    if (s.totalEarned >= G.STAGES[11].need) clearDay = d;
  }
  console.log("通關天數", clearDay, "階段達成日", stageDay, "設施", s.facilities, "點擊收入佔比", (clickEarned / s.totalEarned).toFixed(3));
  assert.ok(clickEarned / s.totalEarned < 0.35, "點擊佔比過高 " + (clickEarned / s.totalEarned));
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

test("點擊倍率下修：每級x1.5、產量連動1+0.3秒", () => {
  const s = G.newState(0); s.full = s.mood = s.energy = 100; // moodFactor=1.3
  const v0 = G.clickValue(s, 0, 0), v1 = G.clickValue(s, 1, 0);
  assert.ok(Math.abs(v1 / v0 - 1.5) < 0.01, `ratio=${v1 / v0}`);
  const s2 = G.newState(0); s2.facilities = { desk: 10 }; s2.totalEarned = 20000000;
  s2.full = s2.mood = s2.energy = 100;
  const prod = G.productionRate(s2);
  const expect = (120 + prod * 1) * 1.3;
  assert.ok(Math.abs(G.clickValue(s2, 0, 0) - expect) / expect < 0.001);
  const expect10 = (120 * Math.pow(1.5, 10) + prod * 4) * 1.3;
  assert.ok(Math.abs(G.clickValue(s2, 10, 0) - expect10) / expect10 < 0.001);
});
test("需求泡泡：限時完成大獎勵、錯過無懲罰", () => {
  const s = G.newState(0); s.facilities = { box: 10 };
  const w = G.createWish(s, 1000, () => 0); // feed
  assert.equal(w.type, "feed");
  assert.equal(G.completeWish(s, "pet", 2000), null);
  const before = s.cans;
  const r = G.completeWish(s, "feed", 3000);
  assert.ok(r > 0 && s.cans > before && s.stats.wishes === 1 && s.wish === null);
  const w2 = G.createWish(s, 10000, () => 0.99); // facility
  assert.equal(w2.type, "facility"); assert.equal(w2.facilityId, "box");
  assert.equal(G.completeWish(s, "buy:box", 10000 + G.WISH_MS + 1), null); // 過期
  assert.equal(s.wish, null);
});
test("連點狂熱：30連點觸發10秒x3", () => {
  const s = G.newState(0); s.facilities = { box: 10 };
  let fired = false;
  for (let i = 0; i < 30; i++) fired = G.registerClick(s, 1000 + i * 100) || fired;
  assert.equal(fired, true);
  assert.equal(G.frenzyFactor(s, 5000), 3);
  assert.equal(G.frenzyFactor(s, 1000 + 29 * 100 + 10001), 1);
  assert.equal(s.stats.frenzies, 1);
  const base = G.productionRate(s);
  assert.ok(Math.abs(G.ratePerSec(s, 5000) - base * 3) < 1e-9);
  // 間隔太久不累積
  const s2 = G.newState(0);
  for (let i = 0; i < 29; i++) G.registerClick(s2, i * 100);
  assert.equal(G.registerClick(s2, 29 * 100 + 5000), false);
  assert.equal(s2.frenzyCount, 1);
});
test("黃金罐罐與小遊戲獎勵", () => {
  const s = G.newState(0); s.facilities = { box: 20 };
  const g = G.claimGolden(s, () => 0.1);
  assert.equal(g.kind, "cans"); assert.ok(s.cans > 0 && s.stats.golden === 1);
  assert.ok(G.catchReward(s, 20) > G.catchReward(s, 5));
  assert.ok(G.guessReward(s, 5) > G.guessReward(s, 0));
  assert.ok(G.streamReward(s, 30) > G.streamReward(s, 0));
  const s2 = G.newState(0); s2.totalEarned = 6000000; s2.facilities = { stream: 5 };
  const s3 = G.newState(0); s3.totalEarned = 1500000; s3.facilities = { stream: 5 };
  assert.ok(G.streamReward(s2, 10) > G.streamReward(s3, 10)); // 人氣網紅打賞加成
});
test("圖鑑與階段永久加成", () => {
  const s = G.newState(0); s.facilities = { box: 10 };
  const r0 = G.productionRate(s);
  s.collection = ["a", "b", "c", "d", "e"];
  assert.ok(Math.abs(G.productionRate(s) / r0 - 1.05) < 0.001);
  const s2 = G.newState(0); s2.facilities = { box: 10 }; s2.totalEarned = 800000000;
  assert.ok(G.productionRate(s2) > r0 * 1.14);
});
