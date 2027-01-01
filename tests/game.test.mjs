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

const seeded = seed => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
function gearedState(stageIdx, chapter, gearLv, seed = 42) {
  const s = G.newState(0); s.totalEarned = G.STAGES[stageIdx].need; G.ensureRpg(s, 0);
  const rand = seeded(seed);
  for (const slot of G.SLOTS) {
    let it; do { it = G.makeItem(chapter, rand); } while (it.slot !== slot.id);
    it.lv = gearLv; s.rpg.bag.push(it); s.rpg.equipped[slot.id] = it.id;
  }
  return s;
}
test("RPG 關卡：5章x10關、Boss、解鎖順序", () => {
  assert.equal(G.CHAPTERS.length, 5);
  assert.equal(G.TOTAL_LEVELS, 50);
  assert.equal(G.levelInfo(10).boss, true);
  assert.equal(G.levelInfo(50).name, "傳說獸醫");
  const s = G.newState(0); G.ensureRpg(s, 0);
  assert.equal(G.canChallenge(s, 1), true);
  assert.equal(G.canChallenge(s, 2), false);
  s.rpg.cleared = 9;
  assert.equal(G.canChallenge(s, 10), true);
  assert.equal(G.canChallenge(s, 11), false);
  assert.ok(!JSON.stringify(G.CHAPTERS).includes("\u{1F431}"));
});
test("RPG 戰鬥：技能冷卻、治療、威嚇、勝負", () => {
  const s = gearedState(4, 1, 5);
  const b = G.createBattle(s, 11, seeded(7));
  const hp0 = b.enemy.hp;
  const ev = G.playerAction(b, "pounce", seeded(8));
  assert.ok(ev.some(e => e.side === "cat" && e.dmg > 0));
  assert.ok(b.enemy.hp < hp0 || b.over);
  if (!b.over) {
    const before = b.enemy.hp;
    G.playerAction(b, "pounce", seeded(9)); // 冷卻中不應施放（回傳空或不扣血）
    assert.equal(b.enemy.hp, before);
  }
  const b2 = G.createBattle(s, 11, seeded(11));
  b2.cat.hp = Math.floor(b2.cat.maxHp * 0.3);
  const ev2 = G.playerAction(b2, "purr", seeded(12));
  assert.ok(ev2.some(e => e.heal > 0));
  assert.equal(G.SKILLS.length, 4);
  // 自動戰鬥能分勝負
  const b3 = G.autoBattle(s, 11, seeded(13));
  assert.equal(b3.over, true);
});
test("RPG 裝備：掉落稀有度、裝備卸下、分解、圖鑑", () => {
  const s = G.newState(0); G.ensureRpg(s, 0);
  const drop = G.grantDrop(s, 10, seeded(3), true); // Boss必掉
  assert.ok(drop.item);
  assert.equal(s.rpg.bag.length, 1);
  assert.equal(G.equipItem(s, drop.item.id), true);
  assert.equal(G.equippedItems(s).length, 1);
  assert.ok(G.totalPower(s) > 0);
  assert.equal(G.unequipItem(s, drop.item.slot), true);
  const stones = G.decomposeItem(s, drop.item.id);
  assert.ok(stones >= 1 && s.rpg.stones === stones && s.rpg.bag.length === 0);
  assert.ok(G.collectionProgress(s).seen >= 1);
  // 後期章節傳說機率較高（統計）
  let legend1 = 0, legend5 = 0;
  for (let i = 0; i < 2000; i++) { if (G.rollRarity(0, seeded(i + 1)) === 3) legend1++; if (G.rollRarity(4, seeded(i + 1)) === 3) legend5++; }
  assert.equal(legend1, 0); assert.ok(legend5 > 100);
});
test("RPG 強化：100%成功、+15上限、屬性成長", () => {
  const s = G.newState(0); G.ensureRpg(s, 0); s.cans = 1e12; s.rpg.stones = 10000;
  const item = G.makeItem(2, seeded(5)); s.rpg.bag.push(item);
  const p0 = G.itemPower(item);
  for (let i = 0; i < 15; i++) assert.equal(G.enhanceItem(s, item.id), true, "lv" + i);
  assert.equal(item.lv, 15);
  assert.equal(G.enhanceItem(s, item.id), false); // 滿級
  assert.ok(G.itemPower(item) > p0 * 1.8, "強化後戰力有感成長");
  const s2 = G.newState(0); G.ensureRpg(s2, 0);
  const it2 = G.makeItem(0, seeded(6)); s2.rpg.bag.push(it2);
  assert.equal(G.enhanceItem(s2, it2.id), false); // 材料不足
});
test("RPG 套裝效果與產量加成", () => {
  const s = G.newState(0); s.totalEarned = 50000; G.ensureRpg(s, 0);
  const rand = seeded(21);
  for (const slot of G.SLOTS) {
    let it; do { it = G.makeItem(2, rand); } while (it.slot !== slot.id);
    it.series = "sun"; s.rpg.bag.push(it); s.rpg.equipped[slot.id] = it.id;
  }
  const set = G.setBonus(s);
  assert.ok(set.atkPct >= 0.2 && set.crit >= 10);
  assert.ok(set.labels.some(l => l.includes("陽光套裝4件")));
  s.facilities = { tower: 10 };
  assert.ok(G.equipProductionBonus(s) > 1);
  assert.ok(G.equipProductionBonus(s) <= 1.5);
});
test("RPG 體力、掃蕩、結算獎勵", () => {
  const s = gearedState(2, 0, 3); s.rpg.cleared = 5; s.rpg.stamina = 30;
  const cans0 = s.cans;
  const res = G.sweepLevel(s, 5, 0, seeded(31));
  assert.ok(res && res.cans > 0 && s.cans > cans0);
  assert.equal(G.sweepLevel(s, 6, 0, seeded(32)), null); // 未通關不能掃
  s.rpg.stamina = 0;
  assert.equal(G.startBattle(s, 6, 0), null); // 體力不足
  assert.equal(G.sweepLevel(s, 5, 0, seeded(33)), null);
  // 體力回復
  s.rpg.staminaAt = 0;
  G.regenStamina(s, G.STAMINA_REGEN_MS * 4);
  assert.equal(s.rpg.stamina, 4);
  // 愛心補體力
  s.hearts = 25;
  assert.equal(G.refillStamina(s, G.STAMINA_REGEN_MS * 4), true);
  assert.equal(s.rpg.stamina, G.staminaMax(s));
  // 結算
  const b = G.autoBattle(s, 6, seeded(34));
  const settled = G.settleBattle(s, b, seeded(35));
  assert.equal(settled.win, b.win);
  if (b.win) assert.ok(settled.cans > 0 && settled.stones > 0);
});
test("RPG 存檔相容：舊存檔自動補 rpg、往返保留", () => {
  const old = { cans: 999, totalEarned: 50000, facilities: { box: 5 }, stats: { clicks: 3 } };
  const s = Object.assign(G.newState(0), JSON.parse(JSON.stringify(old)));
  G.ensureRpg(s, 0);
  assert.ok(s.rpg && s.rpg.stamina > 0 && Array.isArray(s.rpg.bag));
  const drop = G.grantDrop(s, 10, seeded(41), true);
  G.equipItem(s, drop.item.id);
  const back = Object.assign(G.newState(0), JSON.parse(JSON.stringify(s)));
  G.ensureRpg(back, 0);
  assert.equal(back.rpg.bag.length, 1);
  assert.equal(G.equippedItems(back).length, 1);
  const fresh = G.newState(0);
  assert.equal(fresh.rpg, null); // 重置清除（newState 後 ensure 重新建立）
  G.ensureRpg(fresh, 0); assert.equal(fresh.rpg.cleared, 0);
});
test("RPG 數值曲線：對應階段+適當裝備可推Boss，回合合理", () => {
  for (const lv of [10, 20, 30, 40, 50]) {
    const ch = G.levelInfo(lv).chapter, stage = G.recommendedStage(lv);
    const s = gearedState(stage, ch, 5, 42 + lv);
    let wins = 0, rounds = 0; const N = 50;
    for (let i = 0; i < N; i++) { const b = G.autoBattle(s, lv, seeded(i * 7 + lv)); if (b.win) wins++; rounds += b.round; }
    console.log(`Boss關${lv} 階段${G.STAGES[stage].name} 勝率${wins / N} 平均回合${(rounds / N).toFixed(1)}`);
    assert.ok(wins / N >= 0.8, `關${lv}勝率過低`);
    assert.ok(rounds / N <= 20, `關${lv}回合過長`);
  }
  // 一般關卡無裝備也能打（難度友善）
  for (const lv of [1, 5, 15, 25]) {
    const s = G.newState(0); s.totalEarned = G.STAGES[G.recommendedStage(lv)].need; G.ensureRpg(s, 0);
    let wins = 0; const N = 50;
    for (let i = 0; i < N; i++) if (G.autoBattle(s, lv, seeded(i * 3 + lv)).win) wins++;
    assert.ok(wins / N >= 0.7, `關${lv}無裝備勝率${wins / N}`);
  }
});
test("RPG 進度模擬：養成推進＋每日冒險可通50關", () => {
  // 模擬：階段隨天數推進（約14天通關養成），每天打滿體力、裝備掉落自動穿最好、強化石優先強化武器
  const s = G.newState(0); G.ensureRpg(s, 0); s.cans = 1e6;
  const rand = seeded(99);
  let clearDay = null;
  for (let day = 1; day <= 30 && !clearDay; day++) {
    const stage = Math.min(11, Math.floor((day - 1) * 12 / 16)); // 約16天到大亨
    s.totalEarned = Math.max(s.totalEarned, G.STAGES[stage].need);
    s.cans += 1e7 * Math.pow(2.2, stage);
    s.rpg.stamina = G.staminaMax(s);
    let guard = 0;
    while (guard++ < 40) {
      const next = Math.min(G.TOTAL_LEVELS, s.rpg.cleared + 1);
      const cost = G.battleStaminaCost(next);
      if (s.rpg.stamina < cost) break;
      const b = G.startBattle(s, next, day * 86400000);
      if (!b) break;
      let g2 = 0;
      while (!b.over && g2++ < 100) {
        let skill = "paw";
        if (b.cat.hp < b.cat.maxHp * 0.4 && !(b.cooldowns.purr > 0)) skill = "purr";
        else if (!(b.cooldowns.pounce > 0)) skill = "pounce";
        else if (!(b.cooldowns.fluff > 0) && b.round === 1) skill = "fluff";
        G.playerAction(b, skill, rand);
      }
      const res = G.settleBattle(s, b, rand);
      // 自動穿戰力最高的裝備、分解多餘、強化已裝備
      for (const slot of G.SLOTS) {
        const cands = s.rpg.bag.filter(i => i.slot === slot.id).sort((a, b2) => G.itemPower(b2) - G.itemPower(a));
        if (cands[0]) G.equipItem(s, cands[0].id);
      }
      for (const item of [...s.rpg.bag]) {
        if (s.rpg.equipped[item.slot] !== item.id && item.rarity < 2) G.decomposeItem(s, item.id);
      }
      for (const item of G.equippedItems(s)) { let g3 = 0; while (G.enhanceItem(s, item.id) && g3++ < 15) {} }
      if (!res.win) break; // 卡關等明天養成
      if (s.rpg.cleared >= G.TOTAL_LEVELS) { clearDay = day; break; }
    }
    console.log(`第${day}天 階段${G.STAGES[stage].name} 通關進度${s.rpg.cleared}/50 戰力${G.totalPower(s)}`);
  }
  assert.ok(clearDay && clearDay <= 21, "clearDay=" + clearDay);
});

test("v9 通關獎勵體力：補回消耗可連續通關、超上限暫存、掃蕩少量", () => {
  for (const n of [1, 5, 10, 20, 50]) {
    assert.ok(G.battleStaminaReward(n, false) >= G.battleStaminaCost(n), "關" + n);
    assert.ok(G.battleStaminaReward(n, true) > G.battleStaminaReward(n, false));
  }
  const s = gearedState(4, 1, 5); s.rpg.cleared = 10; s.rpg.stamina = G.staminaMax(s);
  const before = s.rpg.stamina;
  const b = G.startBattle(s, 11, 0);
  assert.ok(b && s.rpg.stamina === before - G.battleStaminaCost(11));
  let guard = 0;
  while (!b.over && guard++ < 100) G.playerAction(b, "pounce", seeded(guard + 500)) , G.playerAction(b, "paw", seeded(guard + 900));
  if (b.win) {
    const res = G.settleBattle(s, b, seeded(777));
    assert.ok(res.staminaReward >= G.battleStaminaCost(11));
    assert.ok(s.rpg.stamina >= before, "通關後體力不減反增，可連續通關");
    // 超上限暫存不被回復砍掉
    s.rpg.stamina = G.staminaMax(s) + 20; s.rpg.staminaAt = 0;
    G.regenStamina(s, G.STAMINA_REGEN_MS * 10);
    assert.equal(s.rpg.stamina, G.staminaMax(s) + 20);
  }
  const s2 = gearedState(2, 0, 3); s2.rpg.cleared = 5; s2.rpg.stamina = 30;
  const sweep = G.sweepLevel(s2, 5, 0, seeded(31));
  assert.equal(sweep.staminaReward, G.SWEEP_STAMINA_REWARD);
  assert.ok(sweep.staminaReward < G.battleStaminaCost(5), "掃蕩只少量回體力");
  assert.equal(s2.rpg.stamina, 30 - G.battleStaminaCost(5) + G.SWEEP_STAMINA_REWARD);
});
test("v9 背包排序：類別/等級/稀有度/戰力、已裝備優先", () => {
  const mk = (id, slot, rarity, lv, atk) => ({ id, slot, rarity, series: "sun", tier: 1, lv, name: id, stats: { hp: 0, atk, def: 0, spd: 0, crit: 0 } });
  const items = [
    mk("cloak-low", "cloak", 0, 1, 5),
    mk("collar-epic", "collar", 2, 0, 8),
    mk("weapon-legend", "weapon", 3, 2, 30),
    mk("hat-rare-hi", "hat", 1, 12, 6),
    mk("collar-common-hi", "collar", 0, 15, 50),
  ];
  const equipped = { cloak: "cloak-low" };
  const byCat = G.sortBag(items, "category", equipped).map(i => i.id);
  assert.equal(byCat[0], "cloak-low", "已裝備優先");
  assert.deepEqual(byCat.slice(1), ["collar-epic", "collar-common-hi", "hat-rare-hi", "weapon-legend"]);
  assert.equal(G.sortBag(items, "level", {})[0].id, "collar-common-hi");
  assert.equal(G.sortBag(items, "rarity", {})[0].id, "weapon-legend");
  assert.equal(G.sortBag(items, "power", {})[0].id, "collar-common-hi");
  assert.equal(G.sortBag(items, "unknown", {})[0].id, "collar-common-hi", "未知模式退回戰力");
  assert.equal(items[0].id, "cloak-low", "不修改原陣列");
  assert.deepEqual(G.BAG_SORTS.map(o => o.id), ["category", "level", "rarity", "power"]);
});
