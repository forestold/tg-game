/* logic.js v2 — игровые механики (чистые функции, без DOM).
   Фракции, здания, войска, генералы, способности, бой, экспедиции. */

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

/* ---- Доступ к данным ---- */

function factionOf(s) { return factionById(s.faction); }
function bLevel(s, id) { return s.buildings[id] || 0; }

function costFor(b, level) {
  const out = {};
  for (const [r, base] of Object.entries(b.cost)) out[r] = Math.ceil(base * Math.pow(1.6, level - 1));
  return out;
}
function buildTimeMs(level, s) {
  const speed = effectMult(s).buildSpeed;
  return Math.ceil((30 + level * 60) * 1000 * (1 - clamp(speed, 0, 0.5)));
}
function trainTimeMs(u, count, s) {
  const speed = effectMult(s).trainSpeed;
  return Math.ceil(u.time * 1000 * count * (1 - clamp(speed, 0, 0.5)));
}
function researchTimeMs(t, s) {
  const speed = effectMult(s).research;
  return Math.ceil(t.time * 1000 * (1 - clamp(speed, 0, 0.5)));
}

function costStr(cost) {
  return Object.entries(cost).map(([r, v]) => `${RES_ICON[r]}${Math.ceil(v)}`).join(" ");
}
function canAfford(s, cost) {
  return Object.entries(cost).every(([r, v]) => (s.res[r] || 0) >= v);
}
function payCost(s, cost) {
  for (const [r, v] of Object.entries(cost)) s.res[r] -= v;
}
/* v6.8: точечные операции с ресурсом (используются тактикой, отрядом и кампанией-2) */
function payRes(s, r, n) {
  if ((s.res[r] || 0) < n) return false;
  s.res[r] -= n;
  return true;
}
function addRes(s, r, n) {
  s.res[r] = (s.res[r] || 0) + n;
}

function armyPop(s) {
  let p = 0;
  for (const [uid, n] of Object.entries(s.army)) {
    const u = unitDef(uid);
    if (u) p += u.cap * n;
  }
  return p;
}
function totalArmy(s) {
  return Object.values(s.army).reduce((a, b) => a + b, 0);
}

/* ---- Множители: здания + технологии + раса + артефакты + генерал + бафф ---- */

function effectMult(s) {
  const m = { atk: 0, def: 0, prod: 0, loot: 0, research: 0, trainSpeed: 0, losses: 0, speed: 0, protect: 0, gold: 0, genXp: 0, buildSpeed: 0, popCap: 0, luck: 0, morale: 0, energyRegen: 0, skillPower: 0 };
  const add = (obj) => {
    if (!obj) return;
    for (const [k, v] of Object.entries(obj)) if (k in m) m[k] += v;
  };
  // здания (общие + уникальные фракции)
  for (const b of allBuildings(s.faction)) {
    const lvl = bLevel(s, b.id);
    if (lvl && b.effect) add(b.effect);
  }
  // технологии
  for (const tid of s.researchDone || []) {
    const t = techDef(tid);
    if (t) add(t.effect);
  }
  // раса
  add(factionOf(s).bonus);
  // Артефакты: работают только НАДЕТЫЕ на активного героя (как в HoMM3 SoD);
  // бонус за коллекцию убран — heroTotalBonus(g) ниже уже добавляет надетое.
  // активный генерал
  const g = activeGeneral(s);
  if (g) {
    m.atk += g.params.cmdAtk * 0.005;
    m.def += g.params.cmdDef * 0.005;
    m.losses -= Math.min(0.3, g.params.medicine * 0.01);
    m.loot += g.params.war * 0.005;
    // экипированные артефакты + навыки героя (слой HoMM3)
    if (typeof heroTotalBonus === "function") add(heroTotalBonus(g));
    // гемы в экипировке активного генерала (экономические статы)
    if (typeof gemEconBonus === "function") add(gemEconBonus(s, s.generals.indexOf(g)));
  }
  // питомец (активный)
  add(petBonus(s));
  // гильдия
  add(guildBonus(s));
  // расовая способность (активный бафф)
  if (s.buff && s.buff.until > Date.now()) add(s.buff.effect);
  // благословение святилища (бафф странствия)
  const eb = s.buffs && s.buffs.expedition;
  if (eb && eb.until > Date.now()) { m.atk += (eb.atkPct || 0) / 100; m.def += (eb.defPct || 0) / 100; }
  // голод: армия без продовольствия слабеет
  if (s.starving) m.atk -= 0.15;
  // полный бестиарий: постоянное усиление добычи
  if (bestiaryComplete(s)) m.loot += 0.05;
  // Альбом артефактов: полная коллекция редкости даёт постоянный бонус
  if (typeof albumCompletion === "function" && typeof ALBUM_BONUS !== "undefined") {
    for (const [rar, st] of Object.entries(albumCompletion(s))) {
      if (st.complete && ALBUM_BONUS[rar]) add(ALBUM_BONUS[rar]);
    }
  }
  // Достижения: постоянные бонусы выполненных
  if (typeof achievementsDone === "function") add(achievementsDone(s));
  // Мировое событие: временные баффы/дебаффы
  const wev = (typeof activeWorldEvent === "function") ? activeWorldEvent(s) : null;
  if (wev && wev.effect) add(wev.effect);
  // V6: бонус эпохи и застройки города
  if (typeof ageBonus === "function") { const ab = ageBonus(s); if (ab) add({ prod: ab, gold: ab, loot: ab }); }
  if (typeof cityGridBonus === "function") add(cityGridBonus(s));
  // v7.2: активный алхимический эликсир
  if (typeof alchActiveEffect === "function") { const ae = alchActiveEffect(s); if (ae) add(ae); }
  // v7.2: доктрины Военного совета (постоянные)
  if (typeof councilBonus === "function") add(councilBonus(s));
  return m;
}

function bestiaryComplete(s) {
  return MONSTERS.every(m => ((s.kills || {})[m.id] || 0) > 0);
}

function activeGeneral(s) {
  if (s.activeGeneral == null) return null;
  const g = s.generals[s.activeGeneral];
  return g && g.alive ? g : null;
}

/* ---- Производство ---- */

function rates(s) {
  const m = effectMult(s);
  const r = { wood: 0, stone: 0, iron: 0, food: 0 };
  for (const b of allBuildings(s.faction)) {
    if (!b.prod) continue;
    const lvl = bLevel(s, b.id);
    if (!lvl) continue;
    for (const [res, amt] of Object.entries(b.prod)) r[res] += amt * lvl;
  }
  let prodMult = (1 + m.prod);
  // захваченные оазисы и ресурсные зоны
  for (const oid of s.captured || []) {
    const o = (s.world || []).find(w => w.id === oid);
    if (!o) continue;
    if (o.type === "oasis") {
      if (o.res === "all") for (const res of RES) r[res] *= 1 + o.bonus;
      else r[o.res] *= 1 + o.bonus;
    } else if (o.type === "resource") {
      r[o.res] *= 1.10;
    }
  }
  // Захваченные объекты: общий доход (+0.75% производство за объект, кап +15%)
  const capN = Math.min((s.captured || []).length, 20);
  prodMult += Math.min(capN * 0.0075, 0.15);
  for (const res of RES) r[res] = Math.round(r[res] * prodMult);

  let gold = (10 + bLevel(s, "townhall") * 5 + bLevel(s, "treasury") * 4) * (1 + m.gold);
  // Захваченные объекты: +1.5% золота за объект, кап +30%
  gold *= 1 + Math.min(capN * 0.015, 0.30);
  for (const cid of s.captured || []) {
    const o = (s.world || []).find(w => w.id === cid);
    if (o && o.tribute) gold += o.tribute;
  }

  return {
    ...r, gold: Math.round(gold),
    cap: 1000 + bLevel(s, "warehouse") * 3500,
    popCap: Math.round((100 + bLevel(s, "quarters") * 50) * (1 + m.popCap)),
  };
}

function applyProduction(s, hours) {
  if (hours <= 0) return;
  const r = rates(s);
  for (const res of RES) s.res[res] = Math.min(s.res[res] + r[res] * hours, r.cap);
  s.res.gold += r.gold * hours;
  // содержание армии: продовольствие в час
  const upkeep = totalUpkeep(s);
  if (upkeep > 0) {
    s.res.food = Math.max(0, s.res.food - upkeep * hours);
    s.starving = s.res.food <= 0 && r.food < upkeep;
  } else {
    s.starving = false;
  }
}

/* ---- Энергия ---- */

const ENERGY_MAX = 100;
const ENERGY_REGEN_MS = 90000; // +1 каждые 90 секунд

function energyRegenSpeed(s) {
  if (typeof heroSkillBonus !== "function") return 1;
  const g = activeGeneral(s);
  if (!g) return 1;
  return 1 + Math.max(0, heroSkillBonus(g).energyRegen || 0);
}

function energyTick(s, now = Date.now()) {
  if (s.lastEnergy == null) s.lastEnergy = now;
  const interval = ENERGY_REGEN_MS / energyRegenSpeed(s);
  const ticks = Math.floor((now - s.lastEnergy) / interval);
  if (ticks > 0) {
    s.energy = Math.min(ENERGY_MAX, (s.energy || 0) + ticks);
    s.lastEnergy += ticks * interval;
  }
}

/* ---- Сила армии ---- */

function armyPower(s) {
  const m = effectMult(s);
  let atk = 0, def = 0;
  for (const [uid, n] of Object.entries(s.army)) {
    const u = unitDef(uid);
    if (!u || !n) continue;
    atk += u.atk * n;
    def += u.def * n;
  }
  atk *= (1 + s.upgrades.atk * 0.05) * (1 + m.atk);
  def *= (1 + s.upgrades.def * 0.05) * (1 + m.def) * (1 + bLevel(s, "wall") * 0.08) * (1 + bLevel(s, "cannon") * 0.05);
  return { atk: Math.round(atk), def: Math.round(def) };
}

function playerPower(s) {
  const p = armyPower(s);
  let bsum = 0;
  for (const lvl of Object.values(s.buildings)) bsum += lvl * 15;
  return Math.round((p.atk + p.def) / 2 + bsum + s.generals.length * 50 + (s.researchDone || []).length * 30);
}

function applyLosses(s, rate) {
  let lost = 0;
  const lossMul = 1 - (typeof classLosses === "function" ? classLosses(s) : 0);
  for (const uid of Object.keys(s.army)) {
    const l = Math.floor(s.army[uid] * rate * lossMul);
    s.army[uid] -= l;
    lost += l;
    if (s.army[uid] <= 0) delete s.army[uid];
  }
  if (totalArmy(s) === 0) {
    const g = activeGeneral(s);
    if (g && Math.random() < 0.5) g.alive = false;
  }
  return lost;
}

/* ---- Здания ---- */

function maxLevelFor(s, id) {
  const b = bDef(id, s.faction);
  if (!b) return 0;
  if (id === "castle") return b.max;
  return Math.min(b.max, bLevel(s, "castle") + 2);
}

function canBuild(s, id) {
  const b = bDef(id, s.faction);
  if (!b) return { ok: false, why: "Неизвестное здание" };
  if (b.age && (s.age || 1) < b.age) return { ok: false, why: "Требуется эпоха: " + ageNameById(b.age) };
  if (s.build) return { ok: false, why: "Уже строится" };
  const lvl = bLevel(s, id);
  if (lvl >= b.max) return { ok: false, why: "Максимальный уровень" };
  if (id !== "castle" && lvl + 1 > maxLevelFor(s, id)) {
    return { ok: false, why: `Нужна резиденция ур. ${lvl - 1}` };
  }
  const cost = costFor(b, lvl + 1);
  if (!canAfford(s, cost)) return { ok: false, why: "Не хватает ресурсов", cost };
  return { ok: true, cost };
}

function startBuild(s, id) {
  const c = canBuild(s, id);
  if (!c.ok) return c;
  payCost(s, c.cost);
  s.build = { id, startTime: Date.now(), endTime: Date.now() + buildTimeMs(bLevel(s, id) + 1, s) };
  bumpCounter(s, "builds", 1);
  return { ok: true };
}

/* ---- Тренировка войск ---- */

function unitAvailable(s, u) {
  if (!u.req) return true;
  for (const [bid, lvl] of Object.entries(u.req)) {
    if (bLevel(s, bid) < lvl) return false;
  }
  return true;
}

function canTrain(s, uid, count = 1) {
  const u = unitDef(uid);
  if (!u) return { ok: false, why: "Неизвестный юнит" };
  if (s.train) return { ok: false, why: "Тренировка уже идёт" };
  if (!unitAvailable(s, u)) {
    const reqNames = Object.keys(u.req || {}).map(bid => `${bDef(bid, s.faction)?.name || bid} ур. ${u.req[bid]}`);
    return { ok: false, why: `Нужно: ${reqNames.join(", ")}` };
  }
  const r = rates(s);
  if (armyPop(s) + u.cap * count > r.popCap) return { ok: false, why: "Не хватает населения" };
  const cost = {};
  for (const [res, v] of Object.entries(u.cost)) cost[res] = v * count;
  if (!canAfford(s, cost)) return { ok: false, why: "Не хватает ресурсов", cost };
  return { ok: true, cost };
}

function startTrain(s, uid, count = 1) {
  const c = canTrain(s, uid, count);
  if (!c.ok) return c;
  payCost(s, c.cost);
  s.train = { uid, count, startTime: Date.now(), endTime: Date.now() + trainTimeMs(unitDef(uid), count, s) };
  bumpCounter(s, "trains", 1);
  return { ok: true };
}

/* ---- Улучшения войск ---- */

function upgradeCost(stat, lvl) {
  return { iron: 100 * (lvl + 1), gold: 20 * (lvl + 1) };
}
function canUpgrade(s, stat) {
  if (bLevel(s, "smithy") < 1) return { ok: false, why: "Построй Кузницу" };
  const cost = upgradeCost(stat, s.upgrades[stat]);
  if (!canAfford(s, cost)) return { ok: false, why: "Не хватает ресурсов", cost };
  return { ok: true, cost };
}
function upgradeUnit(s, stat) {
  const c = canUpgrade(s, stat);
  if (!c.ok) return c;
  payCost(s, c.cost);
  s.upgrades[stat]++;
  return { ok: true };
}

/* ---- Исследования ---- */

function researchSlots(s) {
  return (bLevel(s, "academy") >= 1 ? 1 : 0) + (bLevel(s, "university") >= 1 ? 1 : 0);
}

function canResearch(s, tid) {
  const t = techDef(tid);
  if (!t) return { ok: false, why: "Неизвестная технология" };
  if ((s.researchDone || []).includes(tid)) return { ok: false, why: "Уже изучено" };
  if ((s.research || []).length >= researchSlots(s)) return { ok: false, why: "Нет свободных ячеек (Академия/Университет)" };
  for (const [bid, lvl] of Object.entries(t.req || {})) {
    if (bLevel(s, bid) < lvl) return { ok: false, why: `Нужно: ${bDef(bid, s.faction)?.name || bid} ур. ${lvl}` };
  }
  if (!canAfford(s, t.cost)) return { ok: false, why: "Не хватает ресурсов", cost: t.cost };
  return { ok: true, cost: t.cost };
}

function startResearch(s, tid) {
  const c = canResearch(s, tid);
  if (!c.ok) return c;
  const t = techDef(tid);
  payCost(s, t.cost);
  s.research = s.research || [];
  s.research.push({ id: tid, startTime: Date.now(), endTime: Date.now() + researchTimeMs(t, s) });
  return { ok: true };
}

/* ---- Торговля ---- */

/* Рынок: цены растут с уровнем здания. Продать 200 → (5+5×ур.) золота;
   купить 100 → (60−6×ур.) золота. */
function tradeSellPrice(lvl) { return 5 + 5 * lvl; }
function tradeBuyPrice(lvl) { return 60 - 6 * lvl; }

function trade(s, resId) {
  const lvl = bLevel(s, "market");
  if (lvl < 1) return { ok: false, why: "Построй Рынок" };
  if (s.res[resId] < 200) return { ok: false, why: "Нужно 200 ресурсов" };
  s.res[resId] -= 200;
  const gold = tradeSellPrice(lvl);
  s.res.gold += gold;
  return { ok: true, gold };
}

function buyRes(s, resId) {
  const lvl = bLevel(s, "market");
  if (lvl < 1) return { ok: false, why: "Построй Рынок" };
  const cost = tradeBuyPrice(lvl);
  if ((s.res.gold || 0) < cost) return { ok: false, why: `Нужно 💰${cost}` };
  const cap = 1000 + bLevel(s, "warehouse") * 3500;
  if ((s.res[resId] || 0) + 100 > cap) return { ok: false, why: "Склад переполнен" };
  s.res.gold -= cost;
  s.res[resId] = (s.res[resId] || 0) + 100;
  return { ok: true, cost };
}

/* ================= ГИЛЬДИЯ МАГОВ ================= */
/* Изучение заклинаний: нужна Гильдия магов соответствующего уровня + золото. */
function learnSpell(s, spellId) {
  const sp = (typeof spellById === "function") && spellById(spellId);
  if (!sp) return { ok: false, why: "Заклинание не найдено" };
  if (sp.age && (s.age || 1) < sp.age) return { ok: false, why: "Требуется эпоха: " + ageNameById(sp.age) };
  const lvl = bLevel(s, "mage_guild");
  if (lvl < sp.lvl) return { ok: false, why: `Нужна Гильдия магов ${sp.lvl} ур.` };
  s.spells = s.spells || {};
  if (s.spells[sp.id]) return { ok: false, why: "Уже изучено" };
  const cost = spellLearnCost(sp);
  if (!canAfford(s, cost)) return { ok: false, why: `Нужно 💰${cost.gold}`, cost };
  payCost(s, cost);
  s.spells[sp.id] = true;
  return { ok: true, spell: sp };
}

/* ---- Бой с объектами мира ---- */

function attackObject(s, targetId) {
  const o = (s.world || []).find(w => w.id === targetId);
  if (!o) return { ok: false, why: "Объект не найден" };
  if (o.type === "capital") return { ok: false, why: "Столицы недоступны для атаки" };
  if ((s.captured || []).includes(targetId)) return { ok: false, why: "Уже захвачено" };
  if (totalArmy(s) === 0) return { ok: false, why: "Армия пуста" };

  const m = effectMult(s);
  const p = armyPower(s);
  const my = (p.atk + p.def) / 2;
  const roll = 0.8 + Math.random() * 0.4;
  const win = my * roll > o.guard;
  const hos = clamp(1 + m.losses, 0.3, 1); // лазарет, некрополь, генерал, способность

  if (o.type === "ruin") {
    // руины: разовый грабёж, шанс артефакта
    if (win) {
      s.captured.push(targetId);
      chronicleAdd(s, "🏛️", `Разграблены руины «${o.name}»`, true);
      const loot = { wood: 200 + o.level * 150, stone: 200 + o.level * 150, iron: 100 + o.level * 100, food: 200 + o.level * 150, gold: 15 + o.level * 10 };
      for (const [r, v] of Object.entries(loot)) s.res[r] = (s.res[r] || 0) + v;
      let artifact = null;
      if (Math.random() < 0.4) {
        artifact = rollArtifact(ARTIFACTS);
        grantArtifact(s, artifact);
      }
      addGeneralXp(s, 10 + o.level * 4);
      return { ok: true, win: true, loot, artifact, lost: 0 };
    }
    const lost = applyLosses(s, 0.25 * hos);
    return { ok: true, win: false, lost };
  }

  if (win) {
    const rate = clamp(0.15 + (o.guard / (my * roll)) * 0.2, 0.1, 0.5) * hos;
    const lost = applyLosses(s, rate);
    s.captured.push(targetId);
    chronicleAdd(s, "🚩", `Захвачен объект «${o.name}»`, true);
    addGeneralXp(s, 10 + o.level * 5);
    const loot = { ...o.loot };
    for (const k of Object.keys(loot)) loot[k] = Math.round(loot[k] * (1 + m.loot));
    for (const [r, v] of Object.entries(loot)) s.res[r] = (s.res[r] || 0) + v;
    return { ok: true, win: true, lost, loot, o };
  } else {
    const rate = clamp(0.3 + (my / o.guard) * 0.1, 0.2, 0.6) * hos;
    const lost = applyLosses(s, rate);
    addGeneralXp(s, 5);
    return { ok: true, win: false, lost, o };
  }
}

/* ---- Экспедиции ---- */

function canExpedition(s) {
  if (totalArmy(s) === 0) return { ok: false, why: "Армия пуста" };
  if (s.expeditions.length >= 3) return { ok: false, why: "Максимум 3 экспедиции" };
  return { ok: true };
}

function startExpedition(s, expId) {
  const c = canExpedition(s);
  if (!c.ok) return c;
  const exp = EXPEDITIONS.find(e => e.id === expId);
  if (!exp) return { ok: false, why: "Неизвестная экспедиция" };
  const army = s.army;
  s.army = {};
  const speed = effectMult(s).speed;
  const expSpd = (typeof classExpSpeed === "function" ? classExpSpeed(s) : 0);
  const time = Math.ceil(exp.time * (1 - clamp(speed, 0, 0.3)) * (1 - expSpd));
  s.expeditions.push({
    id: "exp" + Date.now(), army,
    startTime: Date.now(), end: Date.now() + time,
    minutes: Math.round(time / 60000),
  });
  return { ok: true };
}

function rollLoot(minutes) {
  const mult = minutes <= 2 ? 1 : minutes <= 5 ? 2 : 3;
  const res = {};
  for (const r of RES) res[r] = 100 * mult + Math.floor(Math.random() * 200 * mult);
  const chance = minutes <= 2 ? 0.2 : minutes <= 5 ? 0.45 : 0.7;
  let artifact = null;
  if (Math.random() < chance) {
    const pool = ARTIFACTS.filter(a => {
      const r = rarityRank(a.rarity);
      if (minutes <= 2) return r <= 1;
      if (minutes <= 5) return r <= 2;
      return true;
    });
    artifact = rollArtifact(pool);
  }
  return { res, artifact };
}

/* ---- Расовые способности ---- */

function canUseAbility(s, aid) {
  const f = factionOf(s);
  const a = f.abilities.find(x => x.id === aid);
  if (!a) return { ok: false, why: "Неизвестная способность" };
  if (s.buff && s.buff.until > Date.now()) return { ok: false, why: "Бафф уже активен" };
  if ((s.energy || 0) < a.energy) return { ok: false, why: `Нужно ⚡${a.energy} энергии` };
  return { ok: true, a };
}

function activateAbility(s, aid) {
  const c = canUseAbility(s, aid);
  if (!c.ok) return c;
  s.energy -= c.a.energy;
  s.buff = { id: c.a.id, name: c.a.name, until: Date.now() + c.a.duration * 1000, effect: c.a.effect };
  s.abilitiesUsed = (s.abilitiesUsed || 0) + 1;
  bumpCounter(s, "abilities", 1);
  return { ok: true, a: c.a };
}

/* ---- Генералы ---- */

function trainGeneral(s) {
  if (bLevel(s, "hq") < 1) return { ok: false, why: "Построй Зал генералов" };
  if (s.generals.length >= 3) return { ok: false, why: "Максимум 3 генерала" };
  const f = factionOf(s);
  const pool = f.generals.filter(g => !s.generals.some(x => x.name === g.name));
  if (!pool.length) return { ok: false, why: "Все генералы этой расы наняты" };
  const cost = { food: 200, gold: 50 };
  if (!canAfford(s, cost)) return { ok: false, why: "Не хватает ресурсов", cost };
  payCost(s, cost);
  const g = pool[Math.floor(Math.random() * pool.length)];
  // v14: случайный стиль дыхания при найме
  const st = (typeof BREATHING_STYLES !== "undefined" && BREATHING_STYLES.length)
    ? BREATHING_STYLES[Math.floor(Math.random() * BREATHING_STYLES.length)] : null;
  s.generals.push({
    name: g.name, title: g.title, rarity: g.rarity, faction: f.id,
    lvl: 1, xp: 0, alive: true, params: { ...g.params },
    equip: {},
    style: st ? st.id : null,
    cls: (typeof HERO_CLASSES !== "undefined" && HERO_CLASSES.length) ? HERO_CLASSES[Math.floor(Math.random() * HERO_CLASSES.length)].id : null,
    history: [{ text: st ? `Вступил в строй · стиль: ${st.icon} ${st.name}` : "Вступил в строй", ts: Date.now() }],
  });
  s.activeGeneral = s.generals.length - 1;
  return { ok: true };
}

function addGeneralXp(s, amount) {
  const m = effectMult(s);
  let leveled = false;
  for (const g of s.generals) {
    if (!g.alive) continue;
    const before = g.lvl;
    g.xp += Math.ceil(amount * (1 + g.params.career * 0.1) * (1 + m.genXp));
    g.lvl = Math.min(MAX_GEN_LVL, 1 + Math.floor(g.xp / 100));
    if (g.lvl > before) leveled = true;
  }
  /* v6.4: звук левелапа (один раз на пачку опыта) */
  if (leveled && typeof Snd !== "undefined") { try { Snd.levelup(); } catch (e) {} }
}

function lvlMax(g) { return g && g.lvl >= MAX_GEN_LVL ? " МАКС" : ""; }

function spendXp(s, gi, param) {
  const g = s.generals[gi];
  if (!g || !g.alive) return { ok: false, why: "Генерал недоступен" };
  if (g.xp < 1) return { ok: false, why: "Нет опыта" };
  g.xp -= 1;
  g.params[param]++;
  return { ok: true };
}

function reviveGeneral(s, gi) {
  const g = s.generals[gi];
  if (!g) return { ok: false, why: "Не найден" };
  if (g.alive) return { ok: false, why: "Генерал жив" };
  const cost = { gold: 30 * g.lvl };
  if (!canAfford(s, cost)) return { ok: false, why: `Нужно 💰${cost.gold}`, cost };
  payCost(s, cost);
  g.alive = true;
  return { ok: true };
}

/* v14: смена стиля дыхания генерала (за золото). */
function setGeneralStyle(s, gi, styleId) {
  const g = s.generals[gi];
  if (!g || !g.alive) return { ok: false, why: "Генерал недоступен" };
  const st = styleDef(styleId);
  if (!st) return { ok: false, why: "Стиль не найден" };
  if (g.style === styleId) return { ok: false, why: "Этот стиль уже освоен" };
  const cost = BREATHING_STYLE_COST;
  if (!canAfford(s, cost)) return { ok: false, why: `Нужно 💰${cost.gold}`, cost };
  payCost(s, cost);
  g.style = styleId;
  g.history = g.history || [];
  g.history.push({ text: `Освоен стиль: ${st.icon} ${st.name}`, ts: Date.now() });
  return { ok: true, style: st };
}

/* ---- Марши армий на карту мира ---- */

function objById(s, id) { return (s.world || []).find(w => w.id === id); }

function marchArmyPower(s, army, gi) {
  const m = effectMult(s);
  let atk = 0, def = 0;
  for (const [uid, n] of Object.entries(army)) {
    const u = unitDef(uid);
    if (!u || !n) continue;
    let mul = 1;
    if (typeof deckCardMul === "function") mul += deckCardMul(s, uid);
    atk += u.atk * n * mul;
    def += u.def * n * mul;
  }
  // генерал марша вместо активного
  const g = gi != null ? s.generals[gi] : activeGeneral(s);
  if (g && g.alive) {
    atk *= (1 + g.params.cmdAtk * 0.005 + g.params.atk * 0.01);
    def *= (1 + g.params.cmdDef * 0.005 + g.params.def * 0.01);
  }
  if (typeof classArmyAtk === "function") atk *= (1 + classArmyAtk(s));
  atk *= (1 + s.upgrades.atk * 0.05) * (1 + m.atk);
  def *= (1 + s.upgrades.def * 0.05) * (1 + m.def);
  return { atk: Math.round(atk), def: Math.round(def) };
}

function marchArmySpeed(s, army) {
  let spd = 4, total = 0;
  for (const [uid, n] of Object.entries(army)) {
    const u = unitDef(uid);
    if (!u || !n) continue;
    spd += u.speed * n;
    total += n;
  }
  if (total > 0) spd = spd / (total + 1);
  return clamp(spd * 0.1 + 0.8, 0.8, 3) * (1 + (typeof classMarchSpeed === "function" ? classMarchSpeed(s) : 0));
}

function marchTimeMs(s, from, to, army, gi) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  let speed = marchArmySpeed(s, army);
  const g = gi != null ? s.generals[gi] : null;
  if (g && g.alive && g.faction) speed *= 1 + (GENERAL_ABILITIES[g.faction]?.[0]?.id === "ga_hunt" ? 0.15 : 0);
  // способность расы/артефакты скорости
  speed *= 1 + clamp(effectMult(s).speed, 0, 0.5);
  return Math.max(15000, Math.round(dist * 700 / speed)); // ~700мс на единицу дистанции
}

function canMarch(s, targetId, action) {
  const o = objById(s, targetId);
  if (!o) return { ok: false, why: "Объект не найден" };
  if (o.type === "capital") return { ok: false, why: "Столицы нельзя атаковать или захватывать" };
  if (action === "reinforce") {
    if (!(s.captured || []).includes(targetId)) return { ok: false, why: "Подкрепление только на свои объекты" };
    if (totalArmy(s) === 0) return { ok: false, why: "Армия пуста" };
    return { ok: true, o };
  }
  if ((s.captured || []).includes(targetId) && action !== "raid") return { ok: false, why: "Объект уже захвачен" };
  if (totalArmy(s) === 0) return { ok: false, why: "Армия пуста" };
  if (s.marches.length >= 3) return { ok: false, why: "Максимум 3 армии в поле" };
  return { ok: true, o };
}

/* armySel: { uid: count } — выборка из s.army */
function sendMarch(s, targetId, action, armySel, gi) {
  const c = canMarch(s, targetId, action);
  if (!c.ok) return c;
  const o = c.o;
  const army = {};
  let total = 0;
  for (const [uid, n] of Object.entries(armySel)) {
    const have = s.army[uid] || 0;
    const take = Math.min(have, Math.max(0, Math.floor(n)));
    if (take > 0) { army[uid] = take; total += take; }
  }
  if (total === 0) return { ok: false, why: "Выберите войска" };
  for (const [uid, n] of Object.entries(army)) s.army[uid] -= n;
  for (const uid of Object.keys(s.army)) if (s.army[uid] <= 0) delete s.army[uid];

  const home = CAPITAL_POS[s.faction];
  const realTime = marchTimeMs(s, home, o, army, gi);
  s.marches.push({
    id: "m" + Date.now() + Math.floor(Math.random() * 1000),
    targetId, action, army, general: gi == null ? null : gi,
    startTime: Date.now(), endTime: Date.now() + realTime,
    from: { x: home.x, y: home.y },
  });
  return { ok: true, time: realTime };
}

function resolveMarch(s, m) {
  const o = objById(s, m.targetId);
  if (!o) return { text: "Марш растерян: цель исчезла", lost: 0 };
  const hos = clamp(1 + effectMult(s).losses, 0.3, 1);
  const g = m.general != null ? s.generals[m.general] : null;

  if (m.action === "reinforce") {
    if (!(s.captured || []).includes(m.targetId)) return { text: "Цель потеряна", lost: 0 };
    s.garrison[m.targetId] = s.garrison[m.targetId] || {};
    for (const [uid, n] of Object.entries(m.army)) {
      s.garrison[m.targetId][uid] = (s.garrison[m.targetId][uid] || 0) + n;
    }
    return { text: `Гарнизон «${o.name}» пополнен`, lost: 0 };
  }

  const mp = marchArmyPower(s, m.army, m.general);
  const my = (mp.atk + mp.def) / 2;
  let guard = o.guard || 0;
  // гарнизон игрока усиливает оборону цели при атаке на неё? Нет — цель вражеская.
  if (m.action === "siege") guard = Math.round(guard * 0.7);
  const roll = 0.8 + Math.random() * 0.4;
  const win = my * roll > guard;

  const lossesOf = (rate) => {
    let lost = 0;
    for (const uid of Object.keys(m.army)) {
      const l = Math.floor(m.army[uid] * rate);
      m.army[uid] -= l;
      lost += l;
      if (m.army[uid] <= 0) delete m.army[uid];
    }
    return lost;
  };

  // Логово чудовищ: охота (PvE). Не захватывается; чудовище возрождается через MONSTER_COOLDOWN.
  if (o.type === "lair") {
    const mon = monsterDef(o.monster) || { name: o.name, tier: o.level, artChance: 0 };
    const last = (s.hunted || {})[o.id] || 0;
    if (Date.now() - last < MONSTER_COOLDOWN) {
      return { text: `«${o.name}» разорено — чудовище ещё не вернулось в логово.`, lost: 0 };
    }
    if (win) {
      const rate = clamp(0.16 + (guard / (my * roll)) * 0.2, 0.12, 0.55) * hos;
      const lost = lossesOf(rate);
      const loot = { ...(o.loot || {}) };
      for (const k of Object.keys(loot)) loot[k] = Math.round(loot[k] * (1 + effectMult(s).loot));
      for (const [r, v] of Object.entries(loot)) s.res[r] = (s.res[r] || 0) + v;
      s.monsterKills = (s.monsterKills || 0) + 1;
  bumpCounter(s, "kills", 1);
      s.kills = s.kills || {};
      s.kills[o.monster] = (s.kills[o.monster] || 0) + 1;
      s.hunted = s.hunted || {};
      s.hunted[o.id] = Date.now();
      addGeneralXp(s, 18 + o.level * 7);
      chronicleAdd(s, "🩸", `Логово «${o.name}» зачищено`, true);
      let txt = `🩸 «${o.name}» повержено! Трофеи: ${costStr(loot)}`;
      if (Math.random() < (mon.artChance || 0)) {
        const a = rollArtifact(artifactPoolForTier(mon.tier));
        grantArtifact(s, a);
        txt += " + " + ARTIFACTS.find(x => x.id === a).name;
      }
      return { text: txt + (lost ? `, потери ${lost}` : ""), lost, loot };
    }
    const rate = clamp(0.3 + (my / guard) * 0.12, 0.22, 0.62) * hos;
    const lost = lossesOf(rate);
    addGeneralXp(s, 7);
    return { text: `«${o.name}» отразило охоту — чудовище живо. Потери: ${lost}`, lost };
  }

  if (m.action === "raid") {
    // набег: добыча без захвата, потери выше
    const rate = clamp(0.3 + (guard / (my * roll)) * 0.15, 0.15, 0.6) * hos;
    const lost = lossesOf(rate);
    if (win) {
      const cartMult = Object.keys(m.army).some(uid => unitDef(uid)?.cls === "cart") ? 1.2 : 1;
      const loot = {};
      for (const [r, v] of Object.entries(o.loot || {})) {
        loot[r] = Math.round(v * 0.5 * (1 + effectMult(s).loot) * cartMult);
      }
      for (const [r, v] of Object.entries(loot)) s.res[r] = (s.res[r] || 0) + v;
      addGeneralXp(s, 8 + o.level * 3);
      return { text: `Набег на «${o.name}»: ${costStr(loot)}${lost ? `, потери ${lost}` : ""}`, lost, loot };
    }
    return { text: `Набег на «${o.name}» отбит. Потери: ${lost}`, lost };
  }

  // attack / siege
  if (win) {
    const rate = clamp(0.15 + (guard / (my * roll)) * 0.2, 0.1, 0.5) * hos;
    const lost = lossesOf(rate);
    s.captured.push(m.targetId);
    addGeneralXp(s, 12 + o.level * 5);
    const loot = { ...(o.loot || {}) };
    for (const k of Object.keys(loot)) loot[k] = Math.round(loot[k] * (1 + effectMult(s).loot));
    for (const [r, v] of Object.entries(loot)) s.res[r] = (s.res[r] || 0) + v;
    let txt = `Захвачен «${o.name}»! Трофеи: ${costStr(loot)}`;
    chronicleAdd(s, "🚩", `Захвачен «${o.name}»`, true);
    if (o.type === "ruin" && Math.random() < 0.4) {
      const a = rollArtifact(ARTIFACTS);
      grantArtifact(s, a);
      txt += " + " + ARTIFACTS.find(x => x.id === a).name;
    }
    return { text: txt + (lost ? `, потери ${lost}` : ""), lost, loot };
  }
  const rate = clamp(0.3 + (my / guard) * 0.1, 0.2, 0.6) * hos;
  const lost = lossesOf(rate);
  addGeneralXp(s, 5);
  return { text: `Штурм «${o.name}» отбит. Потери: ${lost}`, lost };
}

/* ---- Разведка ---- */

function scoutObject(s, targetId) {
  const o = objById(s, targetId);
  if (!o) return { ok: false, why: "Объект не найден" };
  if ((s.scouted || []).includes(targetId)) return { ok: true, known: true, o };
  if ((s.energy || 0) < ACTIONS.scout.energy) return { ok: false, why: `Нужно ⚡${ACTIONS.scout.energy} энергии` };
  s.energy -= ACTIONS.scout.energy;
  s.scouted.push(targetId);
  // дикие земли при разведке становятся открытыми (название известно)
  if (typeof worldLocById === "function" && worldLocById(targetId)) {
    s.discovered = s.discovered || [];
    if (!s.discovered.includes(targetId)) s.discovered.push(targetId);
  }
  addGeneralXp(s, 3);
  return { ok: true, o };
}

/* ---- Экипировка генералов ---- */

function equipItem(s, gi, itemId) {
  const g = s.generals[gi];
  const item = EQUIP_ITEMS.find(x => x.id === itemId);
  if (!g || !item) return { ok: false, why: "Не найдено" };
  if (!g.alive) return { ok: false, why: "Генерал пал" };
  if (g.equip[item.slot] === itemId) return { ok: false, why: "Уже надето" };
  if (!canAfford(s, item.cost)) return { ok: false, why: "Не хватает ресурсов", cost: item.cost };
  // снять старую вещь
  const old = g.equip[item.slot];
  if (old) {
    const oldItem = EQUIP_ITEMS.find(x => x.id === old);
    if (oldItem) for (const [p, v] of Object.entries(oldItem.params)) g.params[p] -= v;
  }
  payCost(s, item.cost);
  g.equip[item.slot] = itemId;
  for (const [p, v] of Object.entries(item.params)) g.params[p] += v;
  g.history = g.history || [];
  g.history.push({ text: `Экипирован: ${item.name}`, ts: Date.now() });
  return { ok: true, item };
}

/* ---- Квесты советника ---- */

function checkQuests(s) {
  const done = [];
  for (const q of QUESTS) {
    if (!s.quests[q.id] && q.check(s)) {
      s.quests[q.id] = true;
      for (const [r, v] of Object.entries(q.reward)) s.res[r] = (s.res[r] || 0) + v;
      done.push(q);
    }
  }
  return done;
}

/* ---- Завершение таймеров (стройка, тренировка, исследования, экспедиции) ---- */

function completeTimers(s, now = Date.now()) {
  const done = [];

  if (s.build && now >= s.build.endTime) {
    s.buildings[s.build.id] = bLevel(s, s.build.id) + 1;
    const b = bDef(s.build.id, s.faction);
    done.push(`Построено: ${b.name} ур. ${s.buildings[s.build.id]}`);
    s.build = null;
  }

  if (s.train && now >= s.train.endTime) {
    const u = unitDef(s.train.uid);
    s.army[s.train.uid] = (s.army[s.train.uid] || 0) + s.train.count;
    s.trainedTotal[s.train.uid] = (s.trainedTotal[s.train.uid] || 0) + s.train.count;
    done.push(`Подготовлено: ${u.name} ×${s.train.count}`);
    s.train = null;
  }

  s.research = s.research || [];
  for (const r of [...s.research]) {
    if (now >= r.endTime) {
      s.researchDone = s.researchDone || [];
      s.researchDone.push(r.id);
      const t = techDef(r.id);
      done.push(`Изучено: ${t.name}`);
      s.research = s.research.filter(x => x !== r);
    }
  }

  for (const exp of [...s.expeditions]) {
    if (now >= exp.end) {
      for (const [uid, n] of Object.entries(exp.army)) {
        s.army[uid] = (s.army[uid] || 0) + n;
      }
      const loot = rollLoot(exp.minutes);
      for (const [r, v] of Object.entries(loot.res)) s.res[r] += v;
      let txt = RES.map(r => `${RES_ICON[r]}${loot.res[r]}`).join(" ");
      if (loot.artifact) {
        grantArtifact(s, loot.artifact);
        txt += " + " + ARTIFACTS.find(x => x.id === loot.artifact).name;
      }
      done.push(`Экспедиция вернулась: ${txt}`);
      s.expeditions = s.expeditions.filter(e => e !== exp);
    }
  }

  // марши армий на карту
  s.marches = s.marches || [];
  for (const m of [...s.marches]) {
    if (now >= m.endTime) {
      const res = resolveMarch(s, m);
      done.push(res.text);
      s.marches = s.marches.filter(x => x !== m);
    }
  }

  // странствие генерала: прибытие в локацию
  if (s.journey && now >= s.journey.endTime) {
    const res = resolveJourney(s, now);
    if (res && res.text) done.push(res.text);
  }

  // V6: морские рейсы
  if (typeof v6Tick === "function") {
    for (const t of (v6Tick(s, now) || [])) done.push(t);
  }

  return done;
}

/* ================= ПОДЗЕМЕЛЬЯ ГЕНЕРАЛОВ (пошаговая боевка) ================= */

/* v14: стили дыхания — определение стиля, текст пассивки, полный список боевых приёмов генерала. */
function styleDef(styleId) {
  if (typeof BREATHING_STYLES === "undefined" || !styleId) return null;
  return BREATHING_STYLES.find(x => x.id === styleId) || null;
}
function stylePassiveText(st) {
  if (!st || !st.passive) return "";
  const names = { atk: "атака", def: "защита", hp: "HP" };
  return Object.entries(st.passive).map(([k, v]) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}% ${names[k] || k}`).join(", ");
}
function generalSkillList(g) {
  const race = (typeof DUNGEON_SKILLS !== "undefined") ? (DUNGEON_SKILLS[(g && g.faction) || ""] || []) : [];
  const st = styleDef(g && g.style);
  return race.concat(st ? st.skills : []);
}

/* Боевые характеристики генерала: HP/мана/атака/защита из параметров, уровня, редкости и снаряжения. */
function generalCombatStats(s, g) {
  const p = g.params;
  const rar = { common: 1.0, rare: 1.10, epic: 1.22 }[g.rarity] || 1.0;
  const lvlF = 1 + (g.lvl - 1) * 0.08;
  const maxHp = Math.round((90 + (p.def || 0) * 5 + (p.war || 0) * 3 + (p.medicine || 0) * 2 + (g.lvl - 1) * 12) * rar);
  const maxMp = Math.round((50 + (p.career || 0) * 3 + (g.lvl - 1) * 6) * rar);
  const atk = Math.round((14 + (p.atk || 0) * 2.2 + (p.cmdAtk || 0) * 0.4) * lvlF * rar);
  const def = Math.round((10 + (p.def || 0) * 1.6 + (p.cmdDef || 0) * 0.4) * lvlF * rar);
  const gem = (typeof gemCombatBonus === "function") ? gemCombatBonus(s, s.generals.indexOf(g)) : null;
  const afb = (typeof afBonus === "function") ? afBonus(s, s.generals.indexOf(g)) : null;
  let out = { maxHp, maxMp, atk, def };
  if (gem) out = { maxHp: out.maxHp + (gem.maxHp||0), maxMp: out.maxMp + (gem.maxMp||0), atk: out.atk + (gem.atk||0), def: out.def + (gem.def||0) };
  if (afb) out = { maxHp: out.maxHp + (afb.hp||0), maxMp: out.maxMp, atk: out.atk + (afb.atk||0), def: out.def + (afb.def||0) };
  // v7.2: оседланный снаряд (процентные бонусы)
  const mnb = (typeof mntBonus === "function") ? mntBonus(s, s.generals.indexOf(g)) : null;
  if (mnb) out = { maxHp: Math.round(out.maxHp * (1 + (mnb.hp || 0))), maxMp: out.maxMp, atk: Math.round(out.atk * (1 + (mnb.atk || 0))), def: Math.round(out.def * (1 + (mnb.def || 0))) };
  // v14: пассивный бонус стиля дыхания
  const stl = styleDef(g.style);
  if (stl && stl.passive) {
    const pv = stl.passive;
    out = { maxHp: Math.max(1, Math.round(out.maxHp * (1 + (pv.hp || 0)))), maxMp: out.maxMp, atk: Math.round(out.atk * (1 + (pv.atk || 0))), def: Math.round(out.def * (1 + (pv.def || 0))) };
  }
  // v15: Удача и Боевой дух (HoMM3) — из артефактов и гемов, кап 50%
  const lmLuck = (afb ? (afb.luck || 0) : 0) + (gem ? (gem.luck || 0) : 0);
  const lmMorale = (afb ? (afb.morale || 0) : 0);
  out.luck = Math.min(0.5, Math.max(0, lmLuck));
  out.morale = Math.min(0.5, Math.max(0, lmMorale));
  return out;
}

function rollDamage(atk, def, critAdd) {
  const crit = Math.random() < 0.15 + (critAdd || 0);
  let dmg = Math.max(1, Math.round(atk * (0.9 + Math.random() * 0.2) - def * 0.6));
  if (crit) dmg = Math.round(dmg * 1.6);
  return { dmg, crit };
}

/* v15: Удача и Боевой дух (слой HoMM3). luck/morale — шансы срабатывания (0..1, кап 0.5).
   lucky → множитель урона ×2; extra → шанс доп. атаки (70% урона). */
function lmRoll(luck, morale) {
  const lucky = (luck || 0) > 0 && Math.random() < Math.min(0.5, luck);
  const extra = (morale || 0) > 0 && Math.random() < Math.min(0.5, morale);
  return { lucky, extra, luckMul: lucky ? 2 : 1 };
}

/* Пул снаряжения, которое может выпасть в подземелье данного тира. */
function dungeonEquipPool(tier) {
  if (tier <= 1) return ["eq_sword1", "eq_armor1", "eq_tal1"];
  if (tier === 2) return ["eq_sword1", "eq_armor1", "eq_tal1", "eq_sword2", "eq_armor2", "eq_tal2"];
  return ["eq_sword2", "eq_armor2", "eq_tal2"];
}

/* Создать экземпляр врага для комнаты (масштаб по комнате; босс в последней). */
function dgRooms(dg) { return dg.rooms || (2 + Math.floor((dg.tier || 1) / 2)); }

function makeEnemy(dg, room, floor) {
  const isBoss = room >= dgRooms(dg);
  let base;
  if (dg.kind === "combat") {
    // Дикие земли: чудовища из пула локации; босс — её страж (x1.9 HP, x1.2 ATK)
    const pool = (dg.enemies || []).map(wildMonsterById).filter(Boolean);
    if (isBoss) {
      const strong = pool[pool.length - 1] || { hp: 80, atk: 16, def: 6 };
      base = {
        id: "boss_" + dg.id, name: dg.boss.name, icon: dg.boss.icon, boss: true,
        hp: Math.round(strong.hp * 1.9), atk: Math.round(strong.atk * 1.2), def: Math.round(strong.def * 1.15),
      };
    } else {
      base = pool.length ? pool[Math.floor(Math.random() * pool.length)]
        : { id: "wild_fallback", name: "Дикое чудовище", icon: "👹", hp: 70, atk: 15, def: 5 };
    }
  } else {
    const pool = DUNGEON_ENEMIES[dg.tier] || DUNGEON_ENEMIES[1];
    base = isBoss ? DUNGEON_BOSSES[dg.tier] : pool[Math.floor(Math.random() * pool.length)];
  }
  const scale = 1 + (room - 1) * 0.06;
  const floorScale = 1 + ((floor || 1) - 1) * 0.12; // каждый этаж глубже — враги сильнее (v6.5: было 0.22 — тир 4 стал непроходимым)
  return {
    id: base.id, name: base.name, icon: base.icon, boss: !!base.boss, wild: dg.kind === "combat",
    maxHp: Math.round(base.hp * scale * floorScale), hp: Math.round(base.hp * scale * floorScale),
    atk: Math.round(base.atk * scale * floorScale), def: Math.round(base.def * scale * floorScale),
  };
}

/* Начать подземелье: проверка, списание энергии, инициализация боя. */
function startDungeon(s, dungeonId, gi) {
  const dg = dungeonById(dungeonId);
  if (!dg) return { ok: false, why: "Подземелье не найдено" };
  if (s.dungeon && !s.dungeon.over) return { ok: false, why: "Вы уже в подземелье" };
  const g = s.generals[gi];
  if (!g) return { ok: false, why: "Генерал не найден" };
  if (!g.alive) return { ok: false, why: "Генерал пал" };
  if (s.journey && s.journey.gi === gi) return { ok: false, why: "Генерал в странствии" };
  const reqLvl = dg.reqLvl || 1;
  const energyCost = dg.energy != null ? dg.energy : (dg.kind === "combat" ? 3 + (dg.tier || 1) : 0);
  if (g.lvl < reqLvl) return { ok: false, why: `Нужен уровень генерала ${reqLvl}` };
  if ((s.energy || 0) < energyCost) return { ok: false, why: `Нужно ${energyCost} энергии`, cost: { energy: energyCost } };

  s.energy -= energyCost;
  s.lastEnergy = Date.now();

  const cs = generalCombatStats(s, g);
  const firstEnemy = makeEnemy(dg, 1, 1);
  s.dungeon = {
    dungeonId: dg.id, gi: gi, room: 1, totalRooms: dgRooms(dg), killed: [], floor: 1, maxFloors: dg.floors || 1,
    enemy: firstEnemy,
    gen: {
      hp: cs.maxHp, maxHp: cs.maxHp, mp: cs.maxMp, maxMp: cs.maxMp,
      atk: cs.atk, def: cs.def, luck: cs.luck || 0, morale: cs.morale || 0, defending: false, buffs: [],
    },
    log: [{ who: "sys", text: `${dg.icon} Вы входите в «${dg.name}». Комната 1/${dg.rooms}: ${firstEnemy.icon} ${firstEnemy.name} преграждает путь!` }],
    over: false, result: null, rewards: null,
  };
  s.dungeonStats = s.dungeonStats || { runs: 0, wins: 0 };
  s.dungeonStats.runs++;
  s.dungeonStats.per = s.dungeonStats.per || {};
  const per = s.dungeonStats.per[dg.id] = s.dungeonStats.per[dg.id] || { runs: 0, wins: 0 };
  per.runs++;
  return { ok: true };
}

/* Ход врага: атака с учётом блока/защиты генерала. */
function enemyTurn(s, d, log) {
  const stats = d.gen, enemy = d.enemy;
  // Оглушение (Песочные часы недоброго часа): враг теряет ход
  if ((d.enemyStun || 0) > 0) {
    d.enemyStun--;
    log.push({ who: "sys", text: `⏳ ${enemy.name} ошеломлён и пропускает ход!` });
    return;
  }
  let reduction = 0;
  if (stats.defending) reduction = Math.max(reduction, 0.5);
  for (const b of stats.buffs) if (b.type === "def") reduction = Math.max(reduction, b.power);
  reduction = Math.min(0.75, reduction);
  let dmg = Math.max(1, Math.round(enemy.atk * (0.85 + Math.random() * 0.3) - stats.def * 0.6));
  dmg = Math.max(1, Math.round(dmg * (1 - reduction)));
  stats.hp = Math.max(0, stats.hp - dmg);
  log.push({ who: "enemy", text: `${enemy.icon} ${enemy.name} бьёт в ответ: ${dmg} урона${reduction > 0 ? " (блок!)" : ""}` });
}

/* Выдать награды за победу и закрыть подземелье как пройденное. */
function finishDungeonWin(s, d, log) {
  const dg = dungeonById(d.dungeonId);
  const g = s.generals[d.gi];
  const r = dg.reward;
  s.cleared = s.cleared || {};
  // первое прохождение подземелья (не дикой земли) — двойное золото
  const firstClear = dg.kind !== "combat" && !s.cleared[dg.id];
  const floorMul = 1 + ((d.floor || 1) - 1) * 0.35; // глубже — жирнее добыча
  const rewards = { gold: 0, res: {}, xp: 0, potions: {}, artifact: null, equip: null };

  rewards.gold = Math.round((r.gold[0] + Math.floor(Math.random() * (r.gold[1] - r.gold[0] + 1))) * floorMul * (firstClear ? 2 : 1));
  s.res.gold = (s.res.gold || 0) + rewards.gold;

  for (const [k, v] of Object.entries(r.res)) { const amt = Math.round(v * floorMul); s.res[k] = (s.res[k] || 0) + amt; rewards.res[k] = amt; }

  const xpAmt = Math.ceil(r.xp * (1 + (g.params.career || 0) * 0.1) * floorMul);
  g.xp += xpAmt;
  g.lvl = 1 + Math.floor(g.xp / 100);
  rewards.xp = xpAmt;

  s.potions = s.potions || { hp: 0, mp: 0 };
  for (const [pid, n] of Object.entries(r.potions)) {
    s.potions[pid] = (s.potions[pid] || 0) + n;
    rewards.potions[pid] = n;
  }

  const evArt = (typeof activeWorldEvent === "function" && activeWorldEvent(s)) ? (activeWorldEvent(s).artChance || 0) : 0;
  if (Math.random() < r.artChance + evArt + (typeof classArtChance === "function" ? classArtChance(s) : 0)) {
    const pool = artifactPoolForTier(Math.min(6, (r.artTier || 1) + 1));
    const aid = rollArtifact(pool);
    s.artifacts = s.artifacts || {};
    grantArtifact(s, aid);
    rewards.artifact = aid;
  }

  if (Math.random() < r.equipChance) {
    const pool = dungeonEquipPool(dg.tier);
    const eid = pool[Math.floor(Math.random() * pool.length)];
    s.equipBag = s.equipBag || [];
    s.equipBag.push(eid);
    rewards.equip = eid;
  }

  // Дикие земли: отметка локации, учёт убийств, гарантированный артефакт при первой зачистке
  if (dg.kind === "combat") {
    s.cleared = s.cleared || {};
    const first = !s.cleared[dg.id];
    s.cleared[dg.id] = Date.now();
    s.kills = s.kills || {};
    for (const eid of d.killed || []) {
      if (wildMonsterById(eid)) s.kills[eid] = (s.kills[eid] || 0) + 1;
    }
    if (first) {
      const pool = artifactPoolForTier(Math.min(6, (r.artTier || 1) + 1));
      const aid = rollArtifact(pool);
      s.artifacts = s.artifacts || {};
      grantArtifact(s, aid);
      if (!rewards.artifact) rewards.artifact = aid;
      else rewards.firstArtifact = aid;
    }
  }

  // Отметка прохождения обычных подземелий + бонус за первое
  if (dg.kind !== "combat") {
    s.cleared[dg.id] = Date.now();
    if (firstClear) {
      rewards.firstClear = true;
      chronicleAdd(s, "⭐", `Первое прохождение «${dg.name}» — двойное золото!`, true);
      log.push({ who: "sys", text: `⭐ ПЕРВОЕ ПРОХОЖДЕНИЕ «${dg.name}»! Золото получено ×2.` });
    }
  }

  // Дроп питомца и самоцветов (шанс зависит от тира подземелья)
  const petDrop = rollPetDrop(s, dg.tier || 1);
  if (petDrop) rewards.pet = petDrop;
  const gemDrop = rollGemDrop(s, dg.tier || 1);
  if (gemDrop) rewards.gem = gemDrop;
  // V6: осколки карт за прохождение подземелья
  if (typeof grantCardShards === "function") {
    const cs = 1 + Math.floor((d.floor || 1) / 3);
    grantCardShards(s, cs);
    rewards.cardShards = cs;
  }
  bumpCounter(s, "dgWins", 1);
  bumpCounter(s, "kills", (d.killed || []).length || 1);

  s.dungeonStats = s.dungeonStats || { runs: 0, wins: 0 };
  s.dungeonStats.wins++;
  s.dungeonStats.per = s.dungeonStats.per || {};
  const perW = s.dungeonStats.per[dg.id] = s.dungeonStats.per[dg.id] || { runs: 0, wins: 0 };
  perW.wins++;
  g.history = g.history || [];
  g.history.push({ text: dg.kind === "combat" ? `Зачищена локация: ${dg.name}` : `Пройдено подземелье: ${dg.name}`, ts: Date.now() });

  d.canDescend = (d.floor || 1) < (d.maxFloors || 1);
  s.depthRecord = Math.max(s.depthRecord || 0, d.floor || 1);
  d.over = true; d.result = "win"; d.rewards = rewards;
  chronicleAdd(s, "🏆", `Пройдено подземелье «${dg.name}» · этаж ${d.floor}`, true);
  log.push({ who: "sys", text: "🏆 Подземелье пройдено! Награды получены." });
  d.log = log;
  return { ok: true, result: "win", rewards };
}

/* Одно действие игрока в бою + ход врага + проверки конца. */
function dungeonAction(s, action, payload) {
  payload = payload || {};
  const d = s.dungeon;
  if (!d || d.over) return { ok: false, why: "Нет активного подземелья" };
  const g = s.generals[d.gi];
  if (!g || !g.alive) return { ok: false, why: "Генерал недоступен" };
  const dg = dungeonById(d.dungeonId);
  const stats = d.gen;
  const enemy = d.enemy;
  const log = (d.log || []).slice();  // накапливаем полную историю боя

  if (action === "attack") {
    let atkMul = 1;
    for (const b of stats.buffs || []) if (b.type === "atk") atkMul += b.power;
    const wMul = (typeof weatherDmgMul === "function") ? weatherDmgMul(s) : 1;
    const lm = lmRoll(stats.luck, stats.morale);
    const { dmg, crit } = rollDamage(stats.atk * atkMul * wMul * lm.luckMul, enemy.def, typeof classCrit === "function" ? classCrit(s) : 0);
    enemy.hp = Math.max(0, enemy.hp - dmg);
    log.push({ who: "gen", text: `${g.name} атакует: ${dmg} урона${crit ? " 💥крит!" : ""}${lm.lucky ? " 🍀счастливый удар ×2!" : ""}` });
    if (lm.extra && enemy.hp > 0) {
      const dmg2 = Math.max(1, Math.round(stats.atk * atkMul * wMul * 0.7 - enemy.def * 0.6));
      enemy.hp = Math.max(0, enemy.hp - dmg2);
      log.push({ who: "gen", text: `💪 Боевой дух! ${g.name} атакует повторно: ${dmg2} урона!` });
    }
  } else if (action === "defend") {
    stats.defending = true;
    stats.mp = Math.min(stats.maxMp, stats.mp + 10);
    log.push({ who: "gen", text: `${g.name} занимает оборонительную стойку (+10 маны)` });
  } else if (action === "skill") {
    const skills = generalSkillList(g);
    const skill = skills.find(x => x.id === payload.skillId);
    if (!skill) return { ok: false, why: "Умение не найдено" };
    if (stats.mp < skill.mp) return { ok: false, why: "Не хватает маны" };
    stats.mp -= skill.mp;
    if (skill.type === "attack") {
      const dmg = Math.max(1, Math.round(stats.atk * skill.power * (0.9 + Math.random() * 0.2) - enemy.def * 0.4));
      enemy.hp = Math.max(0, enemy.hp - dmg);
      log.push({ who: "gen", text: `${skill.icon} ${skill.name}: ${dmg} урона!` });
    } else if (skill.type === "defense") {
      stats.buffs = (stats.buffs || []).filter(b => b.id !== skill.id);
      stats.buffs.push({ id: skill.id, type: "def", power: skill.power, turns: skill.dur, icon: skill.icon });
      log.push({ who: "gen", text: `${skill.icon} ${skill.name}: защита +${Math.round(skill.power * 100)}% на ${skill.dur} х.` });
    } else if (skill.type === "heal") {
      const heal = Math.round(stats.maxHp * skill.power);
      stats.hp = Math.min(stats.maxHp, stats.hp + heal);
      log.push({ who: "gen", text: `${skill.icon} ${skill.name}: +${heal} HP` });
    }
  } else if (action === "potion") {
    const pd = POTION_DEFS.find(x => x.id === payload.potionId);
    if (!pd) return { ok: false, why: "Зелье не найдено" };
    s.potions = s.potions || { hp: 0, mp: 0 };
    if ((s.potions[pd.id] || 0) <= 0) return { ok: false, why: "Нет зелий" };
    s.potions[pd.id]--;
    const pwr = 1 + (typeof classPotionPower === "function" ? classPotionPower(s) : 0);
    if (pd.heal) { const h = Math.round(pd.heal * pwr); stats.hp = Math.min(stats.maxHp, stats.hp + h); log.push({ who: "gen", text: `${pd.icon} ${pd.name}: +${h} HP` }); }
    if (pd.mana) { const mv = Math.round(pd.mana * pwr); stats.mp = Math.min(stats.maxMp, stats.mp + mv); log.push({ who: "gen", text: `${pd.icon} ${pd.name}: +${mv} маны` }); }
  } else if (action === "castSpell") {
    const sp = (typeof spellById === "function") && spellById(payload.spellId);
    if (!sp) return { ok: false, why: "Заклинание не найдено" };
    if (!(s.spells || {})[sp.id]) return { ok: false, why: "Заклинание не изучено" };
    if (stats.mp < sp.mp) return { ok: false, why: "Не хватает маны" };
    stats.mp -= sp.mp;
    const mSp = effectMult(s);
    const magicMul = (g.spec === "magic" ? 1.25 : 1) * (1 + mSp.skillPower);
    if (sp.type === "damage") {
      const base = (stats.atk * 0.9 + (g.lvl || 1) * 5) * sp.power * magicMul;
      const wMul = (typeof weatherDmgMul === "function") ? weatherDmgMul(s) : 1;
      const dmg = Math.max(1, Math.round(base * (0.9 + Math.random() * 0.2) * wMul));
      enemy.hp = Math.max(0, enemy.hp - dmg);
      log.push({ who: "gen", text: `${sp.icon} ${sp.name}: ${dmg} урона!` });
    } else if (sp.type === "heal") {
      const heal = Math.max(1, Math.round(stats.maxHp * sp.power * magicMul));
      stats.hp = Math.min(stats.maxHp, stats.hp + heal);
      log.push({ who: "gen", text: `${sp.icon} ${sp.name}: +${heal} HP` });
    } else if (sp.type === "buff_atk" || sp.type === "buff_def") {
      const t = sp.type === "buff_atk" ? "atk" : "def";
      stats.buffs = (stats.buffs || []).filter(b => b.id !== sp.id);
      stats.buffs.push({ id: sp.id, type: t, power: sp.power, turns: sp.dur, icon: sp.icon });
      log.push({ who: "gen", text: `${sp.icon} ${sp.name}: ${t === "atk" ? "атака" : "защита"} +${Math.round(sp.power * 100)}% на ${sp.dur} х.` });
    }
  } else if (action === "useArtifact") {
    const aid = payload.artifactId;
    const a = (typeof ARTIFACTS !== "undefined") && ARTIFACTS.find(x => x.id === aid);
    if (!a || !a.active) return { ok: false, why: "У артефакта нет активного эффекта" };
    if (!equippedArtifactIds(g).includes(aid)) return { ok: false, why: "Артефакт должен быть надет" };
    d.usedArts = d.usedArts || {};
    const uses = a.active.uses || 1;
    if ((d.usedArts[aid] || 0) >= uses) return { ok: false, why: "Уже использован в этом подземелье" };
    d.usedArts[aid] = (d.usedArts[aid] || 0) + 1;
    const act = a.active;
    if (act.type === "escape") {
      // Ангельские крылья: побег из подземелья с половиной добычи
      d.over = true; d.result = "escape";
      const rr = (dg.reward && dg.reward.res) || {};
      const rg = (dg.reward && dg.reward.gold) || [0, 0];
      const gold = Math.floor((rg[0] + rg[1]) / 2 * 0.5);
      s.res.gold = (s.res.gold || 0) + gold;
      d.rewards = { gold, res: {}, xp: 0, potions: {}, artifact: null, equip: null };
      for (const [k, v] of Object.entries(rr)) {
        const half = Math.floor(v / 2);
        s.res[k] = (s.res[k] || 0) + half;
        d.rewards.res[k] = half;
      }
      log.push({ who: "sys", text: `👼 Ангельские крылья уносят вас прочь! Половина добычи: 💰${gold}` });
      d.log = log;
      return { ok: true, result: "escape", rewards: d.rewards };
    }
    if (act.type === "mp") {
      stats.mp = Math.min(stats.maxMp, stats.mp + act.power);
      log.push({ who: "gen", text: `${a.icon} ${a.name}: +${act.power} маны` });
    } else if (act.type === "heal") {
      const heal = Math.round(stats.maxHp * act.power);
      stats.hp = Math.min(stats.maxHp, stats.hp + heal);
      log.push({ who: "gen", text: `${a.icon} ${a.name}: +${heal} HP` });
    } else if (act.type === "stun") {
      d.enemyStun = (d.enemyStun || 0) + 1;
      log.push({ who: "gen", text: `${a.icon} ${a.name}: ${enemy.name} теряет следующий ход!` });
    }
  } else if (action === "classAbility") {
    // V6: классовая способность (1 раз на бой, сила растёт с уровнем генерала)
    const cls = (typeof activeClass === "function") ? activeClass(s) : null;
    if (!cls) return { ok: false, why: "У генерала нет класса" };
    if (d.classUsed) return { ok: false, why: "Классовая способность уже использована в этом бою" };
    d.classUsed = true;
    const cpw = (typeof classPowerMul === "function") ? classPowerMul(g) : 1;
    const cMagic = 1 + effectMult(s).skillPower;
    const hit = (mult) => {
      const dmg = Math.max(1, Math.round(stats.atk * mult * cpw * cMagic * (0.9 + Math.random() * 0.2) - enemy.def * 0.3));
      enemy.hp = Math.max(0, enemy.hp - dmg);
      return dmg;
    };
    if (cls.id === "necro") {
      const dmg = hit(2.2);
      const heal = Math.round(stats.maxHp * 0.10);
      stats.hp = Math.min(stats.maxHp, stats.hp + heal);
      log.push({ who: "gen", text: `${cls.icon} ${cls.name}: мёртвые восстают! ${dmg} урона, +${heal} HP` });
    } else if (cls.id === "tamer") {
      const dmg = hit(2.0);
      stats.buffs = (stats.buffs || []).filter(b => b.id !== "cls_tamer");
      stats.buffs.push({ id: "cls_tamer", type: "def", power: 0.3, turns: 1, icon: "🐺" });
      log.push({ who: "gen", text: `${cls.icon} Рывок стаи! ${dmg} урона, волки прикрывают (+30% защиты 1 ход)` });
    } else if (cls.id === "chrono") {
      d.enemyStun = (d.enemyStun || 0) + 1;
      log.push({ who: "gen", text: `${cls.icon} Стоп-время! ${enemy.name} теряет следующий ход` });
    } else if (cls.id === "summoner") {
      const dmg = hit(2.6);
      log.push({ who: "gen", text: `${cls.icon} Шторм стихий бушует! ${dmg} урона` });
    } else if (cls.id === "warlord") {
      stats.buffs = (stats.buffs || []).filter(b => b.id !== "cls_warlord");
      stats.buffs.push({ id: "cls_warlord", type: "atk", power: 0.5, turns: 3, icon: "📯" });
      log.push({ who: "gen", text: `${cls.icon} Боевой клич! +50% атаки на 3 хода` });
    } else if (cls.id === "guardian") {
      stats.buffs = (stats.buffs || []).filter(b => b.id !== "cls_guardian");
      stats.buffs.push({ id: "cls_guardian", type: "def", power: 0.8, turns: 2, icon: "🛡️" });
      log.push({ who: "gen", text: `${cls.icon} Несокрушимая стена! +80% защиты на 2 хода` });
    } else if (cls.id === "alchemist") {
      const roll = Math.floor(Math.random() * 3);
      if (roll === 0) { const heal = Math.round(stats.maxHp * 0.4); stats.hp = Math.min(stats.maxHp, stats.hp + heal); log.push({ who: "gen", text: `${cls.icon} Эликсир жизни! +${heal} HP` }); }
      else if (roll === 1) { stats.mp = Math.min(stats.maxMp, stats.mp + 60); log.push({ who: "gen", text: `${cls.icon} Эликсир маны! +60 🔷` }); }
      else { const dmg = hit(1.5); log.push({ who: "gen", text: `${cls.icon} Взрывное зелье! ${dmg} урона` }); }
    } else if (cls.id === "shadow") {
      const dmg = Math.max(1, Math.round((stats.atk * 2.5 * cpw * cMagic - enemy.def * 0.3) * 1.6));
      enemy.hp = Math.max(0, enemy.hp - dmg);
      const heal = Math.round(stats.maxHp * 0.15);
      stats.hp = Math.min(stats.maxHp, stats.hp + heal);
      log.push({ who: "gen", text: `${cls.icon} Удар из тьмы! 💥${dmg} урона, +${heal} HP` });
    } else {
      return { ok: false, why: "Неизвестный класс" };
    }
  } else if (action === "flee") {
    d.over = true; d.result = "flee";
    log.push({ who: "sys", text: "🏃 Вы отступили из подземелья. Награды потеряны." });
    d.log = log;
    return { ok: true, result: "flee" };
  } else {
    return { ok: false, why: "Неизвестное действие" };
  }

  // враг повержен?
  if (enemy.hp <= 0) {
    log.push({ who: "sys", text: `${enemy.icon} ${enemy.name} повержен!` });
    d.killed = d.killed || [];
    d.killed.push(enemy.id);
    if (d.room >= d.totalRooms) return finishDungeonWin(s, d, log);
    d.room++;
    stats.hp = Math.min(stats.maxHp, stats.hp + Math.round(stats.maxHp * 0.15));
    stats.mp = Math.min(stats.maxMp, stats.mp + Math.round(stats.maxMp * 0.20));
    stats.defending = false;
    stats.buffs = [];
    d.enemy = makeEnemy(dg, d.room, d.floor);
    log.push({ who: "sys", text: `Комната ${d.room}/${d.totalRooms}: ${d.enemy.icon} ${d.enemy.name} преграждает путь!` });
    d.log = log;
    return { ok: true, room: d.room };
  }

  // ход врага
  enemyTurn(s, d, log);

  // генерал пал?
  if (stats.hp <= 0) {
    d.over = true; d.result = "lose";
    log.push({ who: "sys", text: `💀 ${g.name} пал в подземелье... Отступление без наград.` });
    d.log = log;
    return { ok: true, result: "lose" };
  }

  // конец хода: сброс блока, тик баффов, пассивная реген маны
  stats.defending = false;
  stats.buffs = (stats.buffs || []).filter(b => { b.turns--; return b.turns > 0; });
  stats.mp = Math.min(stats.maxMp, stats.mp + 6);

  d.log = log;
  return { ok: true };
}

/* Спуститься на следующий этаж: враги сильнее (+22% за этаж), награды жирнее (+35%).
   Между этажами генерал восстанавливает 25% HP/MP (передышка). */
function dungeonDescend(s) {
  const d = s.dungeon;
  if (!d || !d.canDescend) return { ok: false, why: "Спуститься можно только после победы на этаже" };
  if ((d.floor || 1) >= (d.maxFloors || 1)) return { ok: false, why: "Это самый глубокий этаж" };
  const dg = dungeonById(d.dungeonId);
  const g = s.generals[d.gi];
  d.floor = (d.floor || 1) + 1;
  d.room = 1;
  d.killed = [];
  d.over = false;
  d.result = null;
  d.rewards = null;
  d.canDescend = false;
  d.enemyStun = 0;
  if (g) {
    d.gen.hp = Math.min(d.gen.maxHp, d.gen.hp + Math.round(d.gen.maxHp * 0.25));
    d.gen.mp = Math.min(d.gen.maxMp, d.gen.mp + Math.round(d.gen.maxMp * 0.25));
    d.gen.defending = false;
    d.gen.buffs = [];
  }
  d.enemy = makeEnemy(dg, 1, d.floor);
  bumpCounter(s, "floors", 1);
  d.log = (d.log || []).concat([{ who: "sys", text: `⬇️ Этаж ${d.floor}/${d.maxFloors}: ${d.enemy.icon} ${d.enemy.name} встречает в глубине! (+25% HP/маны за передышку)` }]);
  return { ok: true, floor: d.floor };
}

/* Закрыть подземелье (вернуться на экран выбора). */
function dungeonClose(s) {
  s.dungeon = null;
  return { ok: true };
}

/* Экипировать предмет из сумки подземелий (бесплатно, старый предмет возвращается в сумку). */
function equipFromBag(s, gi, itemId) {
  const g = s.generals[gi];
  const item = EQUIP_ITEMS.find(x => x.id === itemId);
  if (!g || !item) return { ok: false, why: "Не найдено" };
  if (!g.alive) return { ok: false, why: "Генерал пал" };
  s.equipBag = s.equipBag || [];
  const bagIdx = s.equipBag.indexOf(itemId);
  if (bagIdx < 0) return { ok: false, why: "Предмета нет в сумке" };
  const old = g.equip[item.slot];
  if (old) {
    const oldItem = EQUIP_ITEMS.find(x => x.id === old);
    if (oldItem) for (const [p, v] of Object.entries(oldItem.params)) g.params[p] = (g.params[p] || 0) - v;
    s.equipBag.push(old);
  }
  s.equipBag.splice(bagIdx, 1);
  g.equip[item.slot] = itemId;
  for (const [p, v] of Object.entries(item.params)) g.params[p] = (g.params[p] || 0) + v;
  g.history = g.history || [];
  g.history.push({ text: `Экипировано из сумки: ${item.name}`, ts: Date.now() });
  return { ok: true, item };
}

/* Купить зелье за золото. */
function buyPotion(s, potionId) {
  const pd = POTION_DEFS.find(x => x.id === potionId);
  if (!pd) return { ok: false, why: "Зелье не найдено" };
  const cost = { gold: pd.buy };
  if (!canAfford(s, cost)) return { ok: false, why: `Нужно 💰${pd.buy}`, cost };
  payCost(s, cost);
  s.potions = s.potions || { hp: 0, mp: 0 };
  s.potions[potionId] = (s.potions[potionId] || 0) + 1;
  return { ok: true };
}

function potionCount(s, id) { return (s.potions || {})[id] || 0; }
/* ================= ВЕЛИКИЙ МИР: СТРАНСТВИЯ ГЕНЕРАЛА ================= */
/* Генералы странствуют по карте в дикие земли: подземелья, пещеры, вершины,
   топи, леса, святилища и поселения. Странствие занимает реальное время;
   по прибытии — событие: бой со стражами локации, благословение или открытие земель. */

function journeyMult(s, gi) {
  const g = s.generals[gi];
  let m = 1;
  if (g) m += (g.params.career || 0) * 0.02; // карьера: быстрее путь
  return m;
}

function journeyDist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function journeyTimeMs(s, gi, fromObj, toObj) {
  const dist = journeyDist(fromObj, toObj);
  return Math.max(JOURNEY_CFG.minMs, Math.round(dist * JOURNEY_CFG.msPerUnit / journeyMult(s, gi)));
}

function canJourney(s, gi, targetId) {
  const g = s.generals[gi];
  if (!g) return { ok: false, why: "Генерал не найден" };
  if (!g.alive) return { ok: false, why: "Генерал пал" };
  if (s.journey) return { ok: false, why: "Генерал уже в странствии" };
  if (s.dungeon && !s.dungeon.over) return { ok: false, why: "Генерал в подземелье" };
  const target = objById(s, targetId);
  if (!target) return { ok: false, why: "Локация не найдена" };
  if (target.id === "cap_" + s.faction) return { ok: false, why: "Генерал и так в столице" };
  if (target.type === "lair") return { ok: false, why: "Логова — для охоты армией" };
  return { ok: true, target };
}

function startJourney(s, gi, targetId) {
  const chk = canJourney(s, gi, targetId);
  if (!chk.ok) return chk;
  const target = chk.target;
  const home = objById(s, "cap_" + s.faction);
  const ms = journeyTimeMs(s, gi, home, target);
  s.journey = {
    gi: gi, toId: target.id,
    fromX: home.x, fromY: home.y, toX: target.x, toY: target.y,
    startTime: Date.now(), endTime: Date.now() + ms,
  };
  return { ok: true, ms };
}

function cancelJourney(s) {
  if (!s.journey) return { ok: false, why: "Нет странствия" };
  s.journey = null;
  return { ok: true };
}

/* Эффекты утилитарных локаций: ресурсы, золото, энергия, благословение, открытие земель. */
function applyLocEffect(s, loc) {
  const e = loc.effect || {};
  const parts = [];
  if (e.res) {
    for (const [k, v] of Object.entries(e.res)) { s.res[k] = (s.res[k] || 0) + v; parts.push(`${RES_ICON[k] || ""}+${v}`); }
  }
  if (e.gold) {
    const gold = e.gold[0] + Math.floor(Math.random() * (e.gold[1] - e.gold[0] + 1));
    s.res.gold = (s.res.gold || 0) + gold;
    parts.push(`💰+${gold}`);
  }
  if (e.energy) {
    s.energy = Math.min(ENERGY_MAX, (s.energy || 0) + e.energy);
    s.lastEnergy = Date.now();
    parts.push(`⚡+${e.energy}`);
  }
  if (e.buff) {
    s.buffs = s.buffs || {};
    s.buffs.expedition = { atkPct: e.buff.atkPct || 0, defPct: e.buff.defPct || 0, until: Date.now() + (e.buff.ms || 0) };
    parts.push(`⚔️+${e.buff.atkPct}% 🛡️+${e.buff.defPct}% на 2ч`);
  }
  if (e.reveal) {
    s.discovered = s.discovered || [];
    const undiscovered = WORLD_LOCS.filter(l => !s.discovered.includes(l.id) && l.id !== loc.id);
    for (let i = 0; i < e.reveal && undiscovered.length; i++) {
      const pick = undiscovered.splice(Math.floor(Math.random() * undiscovered.length), 1)[0];
      s.discovered.push(pick.id);
      parts.push(`🗺️ ${pick.name}`);
    }
  }
  s.cleared = s.cleared || {};
  s.cleared[loc.id] = Date.now();
  addGeneralXp(s, 12 + (loc.tier || 1) * 4);
  return `✨ ${loc.icon} «${loc.name}»: ${parts.join(" ") || "тихая молитва"}`;
}

/* Прибытие генерала в локацию: бой, событие или разведка. */
function resolveJourney(s, now) {
  const j = s.journey;
  if (!j) return null;
  s.journey = null;
  const target = objById(s, j.toId);
  if (!target) return { text: "🐎 Странствие окончилось в пустошах." };
  const g = s.generals[j.gi];
  const gname = g ? g.name : "Генерал";
  s.discovered = s.discovered || [];
  if (!s.discovered.includes(target.id)) s.discovered.push(target.id);

  // Дикая земля: бой со стражами или событие локации
  const loc = worldLocById(target.id);
  if (loc) {
    if (loc.kind === "combat") {
      // Кулдаун зачистки: стражи возрождаются через WILD_COOLDOWN (как логова).
      const last = (s.cleared || {})[loc.id] || 0;
      if (last && Date.now() - last < WILD_COOLDOWN) {
        addGeneralXp(s, 4);
        return { text: `🕊️ ${gname}: стражи «${loc.name}» ещё не разошлись — земли будут свободны позже.` };
      }
      const r = startDungeon(s, loc.id, j.gi);
      if (!r.ok) return { text: `${loc.icon} ${gname} добрался до «${loc.name}», но ${r.why}.` };
      if (s.dungeon) s.dungeon.fromJourney = true;
      return { text: `${loc.icon} ${gname} входит в «${loc.name}»! Стражи преграждают путь...`, combat: true };
    }
    const last = (s.cleared || {})[loc.id] || 0;
    if (loc.cd && Date.now() - last < loc.cd) {
      addGeneralXp(s, 4);
      return { text: `🕊️ ${gname}: духи «${loc.name}» затихли — вернись позже.` };
    }
    return { text: applyLocEffect(s, loc) };
  }

  // Своя столица: доклад и отдых
  if (target.type === "capital" && target.faction === s.faction) {
    addGeneralXp(s, 6);
    return { text: `👑 ${gname} доложил из столицы и отдыхает в покоях.` };
  }

  // Чужой или нейтральный объект: разведка
  s.scouted = s.scouted || [];
  if (!s.scouted.includes(target.id)) {
    s.scouted.push(target.id);
    addGeneralXp(s, 8);
    return { text: `🔭 ${gname} разведывает «${target.name}» — земли открываются.` };
  }
  addGeneralXp(s, 3);
  return { text: `🐎 ${gname} завершил странствие у «${target.name}».` };
}

/* ================= ДВИЖЕНИЕ ГЕРОЯ ПО КАРТЕ ЗА ЭНЕРГИЮ ================= */
/* Прямое перемещение героя по мир-карте (как в HoMM3, но без тайлов): тап по
   локации → герой приходит туда, тратя энергию по дистанции. По прибытии —
   событие локации: бой со стражами (боевые дикие земли), эффект святилища/
   оазиса или разведка земель. Герой не может двигаться, пока в подземелье или
   в странствии. */

const HERO_MOVE_DIV = 220; // сколько дистанции карты стоит 1 энергия

function heroCurrentPos(s) {
  if (s.heroPos && typeof s.heroPos.x === "number") return s.heroPos;
  const cap = objById(s, "cap_" + s.faction);
  return { x: cap ? cap.x : 500, y: cap ? cap.y : 350 };
}

function moveEnergyCost(from, to) {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  return Math.max(1, Math.round(dist / HERO_MOVE_DIV));
}

function canMoveHero(s, targetId) {
  const target = objById(s, targetId);
  if (!target) return { ok: false, why: "Локация не найдена" };
  if (s.dungeon && !s.dungeon.over) return { ok: false, why: "Герой в подземелье" };
  if (s.journey) return { ok: false, why: "Герой в странствии" };
  const from = heroCurrentPos(s);
  const dist = Math.hypot(from.x - target.x, from.y - target.y);
  if (dist < 1) return { ok: false, why: "Герой уже здесь" };
  const cost = moveEnergyCost(from, target);
  if ((s.energy || 0) < cost) return { ok: false, why: `Нужно ⚡${cost} энергии`, cost };
  return { ok: true, cost, target, dist };
}

function moveHero(s, targetId) {
  const c = canMoveHero(s, targetId);
  if (!c.ok) return c;
  s.energy -= c.cost;
  s.lastEnergy = Date.now();
  s.heroPos = { x: c.target.x, y: c.target.y };
  s.heroAt = c.target.id;
  s.discovered = s.discovered || [];
  if (!s.discovered.includes(c.target.id)) s.discovered.push(c.target.id);
  const t = c.target;
  const loc = (typeof worldLocById === "function") ? worldLocById(t.id) : null;

  // Боевая дикая земля → бой со стражами (кулдаун зачистки, как у странствия)
  if (loc && loc.kind === "combat") {
    const last = (s.cleared || {})[loc.id] || 0;
    if (last && Date.now() - last < WILD_COOLDOWN) {
      return { ok: true, cost: c.cost, target: t, text: `🕊️ Герой у «${loc.name}», но стражи ещё не разошлись.` };
    }
    const r = startDungeon(s, loc.id, s.activeGeneral);
    if (!r.ok) return { ok: true, cost: c.cost, target: t, text: `${loc.icon} Герой у «${loc.name}», но ${r.why}.` };
    if (s.dungeon) s.dungeon.fromMove = true;
    return { ok: true, cost: c.cost, target: t, combat: true, text: `${loc.icon} Герой входит в «${loc.name}»! Стражи преграждают путь...` };
  }

  // Полезная локация → эффект (ресурсы/золото/энергия/благословение/разкрытие)
  if (loc) return { ok: true, cost: c.cost, target: t, text: applyLocEffect(s, loc) };

  // Прочие объекты → разведка / доклад из столицы
  addGeneralXp(s, 6);
  const text = (t.type === "capital" && t.faction === s.faction)
    ? `👑 Герой доложил из столицы и отдыхает.`
    : `🔭 Герой осмотрел «${t.name}» — земли открываются.`;
  return { ok: true, cost: c.cost, target: t, text };
}


/* ================= ПОГОДА И МИРОВЫЕ СОБЫТИЯ ================= */

/* Погода обновляется раз в 2–6 часов; влияет на урон в подземельях. */
function rollWeather(s) {
  const now = Date.now();
  if (s.weather && (s.weatherUntil || 0) > now) return s.weather;
  const total = WEATHER.reduce((a, w) => a + w.weight, 0);
  let r = Math.random() * total;
  for (const w of WEATHER) { r -= w.weight; if (r <= 0) { s.weather = w.id; break; } }
  s.weatherUntil = now + (2 + Math.random() * 4) * 3600000;
  return s.weather;
}

function weatherDmgMul(s) {
  const w = (typeof weatherById === "function") && weatherById(s.weather);
  return w ? (w.dmgMul || 1) : 1;
}

/* Мировое событие: бросок не чаще часа, шанс 35%, длится 4–8 часов. */
function rollWorldEvent(s) {
  const now = Date.now();
  if (s.worldEvent && (s.worldEvent.until || 0) > now) return s.worldEvent;
  s.worldEvent = null;
  if ((s.lastEventRoll || 0) > now - 3600000) return null;
  s.lastEventRoll = now;
  if (Math.random() >= 0.35) return null;
  const total = WORLD_EVENTS.reduce((a, e) => a + e.weight, 0);
  let r = Math.random() * total;
  for (const e of WORLD_EVENTS) { r -= e.weight; if (r <= 0) { s.worldEvent = { id: e.id, until: now + e.dur }; return s.worldEvent; } }
  return null;
}

function activeWorldEvent(s) {
  if (!s.worldEvent || (s.worldEvent.until || 0) <= Date.now()) return null;
  return WORLD_EVENTS.find(e => e.id === s.worldEvent.id) || null;
}

/* ================= РЕЙДЫ ВЛАДЫК ================= */

function todayKey(d) { return (d || new Date()).toISOString().slice(0, 10); }

/* Сила игрока: постройки + генералы + армия + артефакты + достижения + захваты. */
function playerPower(s) {
  let p = 0;
  for (const lvl of Object.values(s.buildings || {})) p += (lvl || 0) * 10;
  for (const g of s.generals || []) p += (g.lvl || 1) * 25 + (g.alive === false ? -10 : 0);
  for (const n of Object.values(s.army || {})) p += (n || 0) * 3;
  p += Object.keys(s.artifacts || {}).length * 5;
  p += Object.keys(s.ach || {}).length * 10;
  p += (s.captured || []).length * 20;
  if (typeof cityDefense === "function") p += Math.round(cityDefense(s) * 200);
  return Math.max(10, Math.round(p));
}

/* Цели недели: 6 владык, детерминированно от недели (mulberry32). */
function raidTargets(s) {
  const rnd = mulberry32(weekSeed() * 31 + 7);
  const myP = playerPower(s);
  const out = [];
  for (let i = 0; i < RAID_CFG.count; i++) {
    const power = Math.max(20, Math.round(myP * (0.5 + rnd() * 1.6)));
    const wh = {
      gold: Math.round((200 + power * 1.8) * (0.8 + rnd() * 0.5)),
      wood: Math.round((150 + power * 1.2) * (0.8 + rnd() * 0.5)),
      stone: Math.round((150 + power * 1.2) * (0.8 + rnd() * 0.5)),
      iron: Math.round((120 + power * 1.0) * (0.8 + rnd() * 0.5)),
      food: Math.round((120 + power * 1.0) * (0.8 + rnd() * 0.5)),
    };
    out.push({
      id: "rl" + i,
      name: RAID_NAMES[(weekSeed() + i) % RAID_NAMES.length],
      icon: RAID_ICONS[(weekSeed() + i) % RAID_ICONS.length],
      power, warehouse: wh, garrison: Math.round(power * 0.8),
    });
  }
  return out;
}

function raidAttemptsLeft(s) {
  const day = todayKey();
  const used = (s.raidAttempts && s.raidAttempts.day === day) ? s.raidAttempts.used : 0;
  return { left: Math.max(0, RAID_CFG.daily - used), used, max: RAID_CFG.daily };
}

/* Набег: шанс = 50% ± 90% от соотношения сил; победа = 20–55% склада владыки. */
function raidLord(s, lordId) {
  const now = Date.now();
  const att = raidAttemptsLeft(s);
  if (att.left <= 0) return { ok: false, why: "Набеги на сегодня кончились — вернитесь завтра" };
  const t = raidTargets(s).find(x => x.id === lordId);
  if (!t) return { ok: false, why: "Цель не найдена" };
  const cd = (s.raided || {})[t.id];
  if (cd && now - cd < RAID_CFG.cooldown) return { ok: false, why: "Этот владыка уже отбит — подождите 12 часов" };
  s.raided = s.raided || {};
  s.raided[t.id] = now;
  s.raidAttempts = { day: todayKey(), used: att.used + 1 };
  const myP = playerPower(s);
  const chance = Math.max(0.05, Math.min(0.95, 0.5 + (myP - t.power) / Math.max(1, t.power) * 0.9));
  const win = Math.random() < chance;
  if (!win) return { ok: true, win: false, why: `${t.name} отражает набег и разбивает ваш отряд` };
  const margin = Math.max(0.1, Math.min(1, chance + 0.15));
  const loot = {};
  const lootParts = [];
  for (const [k, v] of Object.entries(t.warehouse)) {
    const amt = Math.round(v * (0.2 + 0.35 * margin));
    s.res[k] = (s.res[k] || 0) + amt;
    loot[k] = amt;
    lootParts.push(`${RES_ICON[k] || ""}${amt}`);
  }
  s.raidWins = (s.raidWins || 0) + 1;
  bumpCounter(s, "raids", 1);
  return { ok: true, win: true, loot, lootText: lootParts.join(" ") };
}

/* Недельная таблица: 9 AI-владык + игрок, сортировка по силе. */
function leaderboard(s) {
  const myP = playerPower(s);
  const rnd = mulberry32(weekSeed() * 17 + 3);
  const lords = [];
  for (let i = 0; i < 9; i++) {
    lords.push({ id: "lb" + i, name: RAID_NAMES[(i + 3) % RAID_NAMES.length], power: Math.max(15, Math.round(myP * (0.4 + rnd() * 1.8))) });
  }
  lords.push({ id: "me", name: s.nickname || "Вы", power: myP, me: true });
  lords.sort((a, b) => b.power - a.power);
  return lords.slice(0, 10);
}

/* ================= ДОСТИЖЕНИЯ И СЕРИЯ ВХОДОВ ================= */

function checkAchievements(s) {
  s.ach = s.ach || {};
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (s.ach[a.id]) continue;
    let ok = false;
    try { ok = !!a.check(s); } catch (e) { ok = false; }
    if (ok) { s.ach[a.id] = Date.now(); fresh.push(a); chronicleAdd(s, a.icon, `Достижение: ${a.name}`, false); }
  }
  return fresh;
}

/* ================= ЛЕТОПИСЬ =================
   Журналы великих дел: захваты, боссы, достижения, артефакты, уровень.
   Пишется чистым стейтом (без DOM), показывается книжной модалкой (visuals.js). */
function chronicleAdd(s, icon, text, major) {
  if (!s) return;
  s.chronicle = s.chronicle || [];
  s.chronicle.push({
    icon: icon || "📜",
    text: text || "",
    major: !!major,
    ts: Date.now(),
    date: new Date().toLocaleDateString("ru-RU", { day: "numeric", month: "short" }),
  });
  if (s.chronicle.length > 80) s.chronicle = s.chronicle.slice(-80);
}

/* Сумма бонусов выполненных достижений (для effectMult). */
function achievementsDone(s) {
  const out = {};
  for (const id of Object.keys(s.ach || {})) {
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (a && a.bonus) for (const [k, v] of Object.entries(a.bonus)) out[k] = (out[k] || 0) + v;
  }
  return out;
}

/* Серия входов: день считается активным, если заходил сегодня или вчера. */
function streakInfo(s) {
  const st = s.streak || { count: 0, lastDay: "" };
  const today = todayKey();
  const yest = todayKey(new Date(Date.now() - 86400000));
  const alive = st.lastDay === today || st.lastDay === yest;
  const count = alive ? st.count : 0;
  return { count, canClaim: st.lastDay !== today, next: STREAK_REWARDS[Math.min(count, STREAK_REWARDS.length - 1)] };
}

function claimStreak(s) {
  const info = streakInfo(s);
  if (!info.canClaim) return { ok: false, why: "Награда уже получена сегодня" };
  s.streak = { count: info.count + 1, lastDay: todayKey() };
  const rw = STREAK_REWARDS[Math.min(s.streak.count - 1, STREAK_REWARDS.length - 1)];
  const parts = [];
  if (rw.gold) { s.res.gold = (s.res.gold || 0) + rw.gold; parts.push(`💰${rw.gold}`); }
  for (const [k, v] of Object.entries(rw)) {
    if (k === "gold") continue;
    s.res[k] = (s.res[k] || 0) + v;
    parts.push(`${RES_ICON[k] || ""}${v}`);
  }
  return { ok: true, count: s.streak.count, text: parts.join(" ") };
}


/* ================= v5: ПИТОМЦЫ, КАМПАНИЯ, ГИЛЬДИИ, ГЕМЫ, ЗАДАНИЯ, СЕЗОНЫ ================= */

/* ---------- Питомцы ---------- */
function petDef(id) { return PETS.find(p => p.id === id) || null; }
function petBonus(s) { const p = petDef(s.activePet); return p ? p.bonus : null; }
function petOwned(s) { return Object.keys(s.pets || {}).filter(id => (s.pets || {})[id] > 0); }
function grantPet(s, petId) {
  s.pets = s.pets || {};
  s.pets[petId] = (s.pets[petId] || 0) + 1;
  if (!s.activePet) s.activePet = petId;
}
function setActivePet(s, petId) {
  if (!(s.pets && s.pets[petId] > 0)) return { ok: false, why: "Питомец не найден" };
  s.activePet = petId;
  return { ok: true };
}
function rollPetDrop(s, tier) {
  if (Math.random() >= PET_DROP_CHANCE(tier)) return null;
  const total = PETS.reduce((a, p) => a + PET_RARITY_W[p.rarity], 0);
  let r = Math.random() * total;
  for (const p of PETS) {
    r -= PET_RARITY_W[p.rarity];
    if (r <= 0) { grantPet(s, p.id); return p.id; }
  }
  return null;
}

/* ---------- Самоцветы (гемы) ---------- */
function gemDef(id) { return GEMS.find(g => g.id === id) || null; }
function grantGem(s, gemId) { s.gems = s.gems || {}; s.gems[gemId] = (s.gems[gemId] || 0) + 1; }
function gemInInventory(s) { return Object.entries(s.gems || {}).filter(([, n]) => n > 0); }
function rollGemDrop(s, tier) {
  if (Math.random() >= GEM_DROP_CHANCE(tier)) return null;
  const total = GEMS.reduce((a, g) => a + GEM_RARITY_W[g.rarity], 0);
  let r = Math.random() * total;
  for (const g of GEMS) {
    r -= GEM_RARITY_W[g.rarity];
    if (r <= 0) { grantGem(s, g.id); return g.id; }
  }
  return null;
}
function socketGem(s, gi, slot, gemId) {
  const gem = gemDef(gemId);
  if (!gem) return { ok: false, why: "Нет такого самоцвета" };
  s.gems = s.gems || {};
  if ((s.gems[gemId] || 0) < 1) return { ok: false, why: "Нет самоцветов этого типа" };
  const g = s.generals[gi];
  if (!g || !g.equip || !g.equip[slot]) return { ok: false, why: "В этом слоте нет экипировки" };
  s.sockets = s.sockets || {};
  const key = gi + ":" + slot;
  const cur = s.sockets[key];
  if (cur && cur.gemId === gemId && cur.lvl < GEM_MAX_LVL) {
    cur.lvl += 1; // улучшение того же самоцвета
  } else {
    if (cur) grantGem(s, cur.gemId); // старый самоцвет возвращается в сумку
    s.sockets[key] = { gemId, lvl: 1 };
  }
  s.gems[gemId] -= 1;
  return { ok: true, lvl: s.sockets[key].lvl };
}
function gemStatSums(s, gi) {
  const out = { atk: 0, def: 0, maxHp: 0, maxMp: 0, gold: 0, luck: 0 };
  s.sockets = s.sockets || {};
  const prefix = gi + ":";
  for (const [key, sk] of Object.entries(s.sockets)) {
    if (!key.startsWith(prefix)) continue;
    const gem = gemDef(sk.gemId);
    if (!gem) continue;
    const stat = GEM_STAT_KEY[gem.stat];
    if (stat in out) out[stat] += gem.val * sk.lvl;
  }
  return out;
}
/* Боевые статы из гемов (для generalCombatStats) */
function gemCombatBonus(s, gi) {
  if (gi == null || gi < 0) return null;
  const t = gemStatSums(s, gi);
  return { atk: Math.round(t.atk), def: Math.round(t.def), maxHp: Math.round(t.maxHp), maxMp: Math.round(t.maxMp), luck: t.luck || 0 };
}
/* Экономические статы из гемов (для effectMult) */
function gemEconBonus(s, gi) {
  if (gi == null || gi < 0) return null;
  const t = gemStatSums(s, gi);
  return { gold: t.gold, luck: t.luck };
}

/* ---------- Гильдии ---------- */
function guildDef(id) { return GUILDS.find(g => g.id === id) || null; }
function guildXpNeeded(level) { return level * GUILD_XP_PER_LEVEL; }
function joinGuild(s, gid) {
  const gd = guildDef(gid);
  if (!gd) return { ok: false, why: "Нет такой гильдии" };
  if (s.guild) return { ok: false, why: "Вы уже в гильдии" };
  s.guild = { id: gid, xp: 0, level: 1, bossHp: 0, bossWeek: "", bossKills: 0, lastHit: 0 };
  return { ok: true };
}
function leaveGuild(s) {
  if (!s.guild) return { ok: false, why: "Вы не в гильдии" };
  s.guild = null;
  return { ok: true };
}
function contributeToGuild(s, resType, amount) {
  if (!s.guild) return { ok: false, why: "Вы не в гильдии" };
  const have = Math.floor(s.res[resType] || 0);
  amount = Math.min(amount, have);
  if (amount <= 0) return { ok: false, why: "Недостаточно ресурсов" };
  s.res[resType] -= amount;
  const xp = Math.round(amount * GUILD_XP_PER_RES);
  s.guild.xp += xp;
  let ups = 0;
  while (s.guild.xp >= guildXpNeeded(s.guild.level)) {
    s.guild.xp -= guildXpNeeded(s.guild.level);
    s.guild.level++;
    ups++;
  }
  return { ok: true, xp, ups };
}
function guildBonus(s) {
  if (!s.guild) return null;
  const gd = guildDef(s.guild.id);
  if (!gd) return null;
  const mul = 1 + (s.guild.level - 1) * GUILD_LVL_BONUS_MUL;
  const out = {};
  for (const [k, v] of Object.entries(gd.bonus)) out[k] = v * mul;
  return out;
}
function weekKey(d) {
  const dt = d || new Date();
  const onejan = new Date(dt.getFullYear(), 0, 1);
  const wk = Math.ceil(((dt - onejan) / 86400000 + onejan.getDay() + 1) / 7);
  return dt.getFullYear() + "-W" + wk;
}
function guildBossMax(s) {
  const wkNum = parseInt((weekKey().split("-W")[1] || "1"), 10);
  return Math.round(GUILD_BOSS_CFG.baseHp * (1 + (wkNum % 12) * 0.25));
}
function guildBossState(s) {
  if (!s.guild) return null;
  const wk = weekKey();
  if (s.guild.bossWeek !== wk) {
    s.guild.bossWeek = wk;
    s.guild.bossHp = guildBossMax(s);
    s.guild.bossKills = 0;
  }
  const now = Date.now();
  return {
    hp: s.guild.bossHp,
    max: guildBossMax(s),
    week: wk,
    canHit: s.guild.bossHp > 0 && (!s.guild.lastHit || now - s.guild.lastHit >= GUILD_BOSS_CFG.hitCooldownH * 3600000),
    kills: s.guild.bossKills || 0,
  };
}
function guildBossHit(s) {
  if (!s.guild) return { ok: false, why: "Вы не в гильдии" };
  const st = guildBossState(s);
  if (st.hp <= 0) return { ok: false, why: "Босс уже повержен до конца недели" };
  if (!st.canHit) return { ok: false, why: `Босс отдыхает ещё ${Math.ceil((GUILD_BOSS_CFG.hitCooldownH * 3600000 - (Date.now() - s.guild.lastHit)) / 3600000)} ч.` };
  const dmg = Math.max(1, Math.round(playerPower(s) * GUILD_BOSS_CFG.dmgPowerMul * (1 - GUILD_BOSS_CFG.dmgVar + Math.random() * GUILD_BOSS_CFG.dmgVar * 2)));
  s.guild.bossHp = Math.max(0, st.hp - dmg);
  s.guild.lastHit = Date.now();
  s.guild.bossKills = (s.guild.bossKills || 0) + 1;
  const out = { ok: true, dmg, killed: s.guild.bossHp <= 0 };
  if (out.killed) {
    s.res.gold = (s.res.gold || 0) + GUILD_BOSS_CFG.rewardGold;
    for (const [k, v] of Object.entries(GUILD_BOSS_CFG.rewardRes)) s.res[k] = (s.res[k] || 0) + v;
    if (Math.random() < GUILD_BOSS_CFG.artChance) grantArtifact(s, rollArtifact(artifactPoolForTier(3)));
    bumpCounter(s, "guildBoss", 1);
    chronicleAdd(s, "⚔️", "Гильдейский босс повержен!", true);
  }
  return out;
}

/* ---------- Счётчики и задания (день/неделя) ---------- */
function bumpCounter(s, metric, n = 1) {
  s.counters = s.counters || { day: "", daily: {}, week: "", weekly: {} };
  const day = todayKey();
  const wk = weekKey();
  if (s.counters.day !== day) { s.counters.day = day; s.counters.daily = {}; }
  if (s.counters.week !== wk) { s.counters.week = wk; s.counters.weekly = {}; }
  s.counters.daily[metric] = (s.counters.daily[metric] || 0) + n;
  s.counters.weekly[metric] = (s.counters.weekly[metric] || 0) + n;
}
function seededRng(seed) {
  let x = seed >>> 0;
  return function () {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    return x / 0x7fffffff;
  };
}
function questListFor(period) {
  const pool = period === "week" ? WEEKLY_POOL : DAILY_POOL;
  const key = period === "week" ? weekKey() : todayKey();
  let seed = 7;
  for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = seededRng(seed);
  const picks = [];
  const used = new Set();
  let guard = 0;
  while (picks.length < 3 && used.size < pool.length && guard++ < 200) {
    const idx = Math.floor(rnd() * pool.length);
    if (!used.has(idx)) { used.add(idx); picks.push(pool[idx]); }
  }
  return picks;
}
function questProgress(s, q, period) {
  const c = period === "week" ? (s.counters.weekly || {}) : (s.counters.daily || {});
  return Math.min(c[q.metric] || 0, q.target);
}
function questIdsDone(s, period) {
  const store = period === "week" ? s.wqDone : s.dqDone;
  const key = period === "week" ? weekKey() : todayKey();
  if (!store || store.key !== key) return [];
  return store.ids || [];
}
function claimQuest(s, qid, period) {
  const list = questListFor(period);
  const q = list.find(x => x.id === qid);
  if (!q) return { ok: false, why: "Задание не найдено" };
  if (questProgress(s, q, period) < q.target) return { ok: false, why: "Задание ещё не выполнено" };
  const key = period === "week" ? weekKey() : todayKey();
  const store = period === "week" ? s.wqDone : s.dqDone;
  if (!store || store.key !== key) {
    if (period === "week") s.wqDone = { key, ids: [] };
    else s.dqDone = { key, ids: [] };
  }
  const st = period === "week" ? s.wqDone : s.dqDone;
  if (st.ids.includes(qid)) return { ok: false, why: "Награда уже получена" };
  st.ids.push(qid);
  if (q.reward.gold) s.res.gold = (s.res.gold || 0) + q.reward.gold;
  for (const [k, v] of Object.entries(q.reward.res || {})) s.res[k] = (s.res[k] || 0) + v;
  return { ok: true };
}
function claimQuestChest(s, period) {
  const list = questListFor(period);
  const done = questIdsDone(s, period);
  if (!list.every(q => done.includes(q.id))) return { ok: false, why: "Сначала выполни все 3 задания" };
  const key = period === "week" ? weekKey() : todayKey();
  if (period === "week") {
    if (s.chestWeek === key) return { ok: false, why: "Недельный сундук уже открыт" };
    s.chestWeek = key;
  } else {
    if (s.chestDay === key) return { ok: false, why: "Дневной сундук уже открыт" };
    s.chestDay = key;
  }
  const chest = period === "week" ? WEEKLY_CHEST : DAILY_CHEST;
  if (chest.gold) s.res.gold = (s.res.gold || 0) + chest.gold;
  for (const [k, v] of Object.entries(chest.res || {})) s.res[k] = (s.res[k] || 0) + v;
  /* v6.4: звук сундука + вибро */
  if (typeof Snd !== "undefined") { try { Snd.chest(); } catch (e) {} }
  if (typeof fxHaptic === "function") { try { fxHaptic("success"); } catch (e) {} }
  if (chest.artChance && Math.random() < chest.artChance) grantArtifact(s, rollArtifact(artifactPoolForTier(3)));
  return { ok: true };
}

/* ---------- Кампания (сюжетные миссии) ---------- */
function campaignState(s) {
  const done = (s.campaign && s.campaign.done) || [];
  const idx = CAMPAIGN.findIndex(m => !done.includes(m.id));
  return { done, next: idx >= 0 ? idx : -1, allDone: idx < 0 };
}
function campaignStart(s, idx) {
  const m = CAMPAIGN[idx];
  if (!m) return { ok: false, why: "Миссия не найдена" };
  const st = campaignState(s);
  if (st.done.includes(m.id)) return { ok: false, why: "Миссия уже пройдена" };
  if (idx !== st.next) return { ok: false, why: "Сначала пройди предыдущую миссию" };
  const lvl = playerLevel(s);
  if (lvl < m.reqLvl) return { ok: false, why: `Нужен уровень ${m.reqLvl}` };
  const g = activeGeneral(s);
  if (!g) return { ok: false, why: "Нужен живой генерал" };
  const stats = generalCombatStats(s, g);
  s.campaignFight = {
    mi: idx,
    gi: s.generals.indexOf(g),
    ghp: stats.maxHp, gmax: stats.maxHp, gat: stats.atk, gdef: stats.def,
    gluck: stats.luck || 0, gmor: stats.morale || 0,
    bhp: m.boss.hp, bmax: m.boss.hp, batk: m.boss.atk, bdef: m.boss.def,
    defending: false,
    log: [{ who: "sys", text: `${m.icon} ${m.name}: ${m.lore}` }],
    over: false, won: null,
  };
  return { ok: true };
}
function campaignAction(s, choice) {
  const f = s.campaignFight;
  if (!f || f.over) return { ok: false, why: "Бой не активен" };
  const m = CAMPAIGN[f.mi];
  const g = s.generals[f.gi];
  const push = (who, text) => f.log.push({ who, text });
  if (choice === "attack") {
    const lm = lmRoll(f.gluck, f.gmor);
    const dmg = Math.max(1, Math.round(f.gat * lm.luckMul * (0.9 + Math.random() * 0.2) - f.bdef * 0.5));
    f.bhp -= dmg;
    push("gen", `⚔️ ${g.name} бьёт ${m.boss.name}: ${dmg} урона${lm.lucky ? " 🍀счастливый удар ×2!" : ""}`);
    if (lm.extra && f.bhp > 0) {
      const dmg2 = Math.max(1, Math.round(f.gat * 0.7 * (0.9 + Math.random() * 0.2) - f.bdef * 0.5));
      f.bhp -= dmg2;
      push("gen", `💪 Боевой дух! ${g.name} бьёт повторно: ${dmg2} урона!`);
    }
  } else if (choice === "defend") {
    f.defending = true;
    push("gen", `🛡️ ${g.name} занимает оборонительную стойку`);
  } else if (choice === "potion") {
    s.potions = s.potions || { hp: 0, mp: 0 };
    if ((s.potions.hp || 0) <= 0) return { ok: false, why: "Нет зелий лечения" };
    s.potions.hp--;
    const heal = Math.round(f.gmax * 0.3);
    f.ghp = Math.min(f.gmax, f.ghp + heal);
    push("gen", `🧪 Эликсир выпит: +${heal} HP`);
  } else if (choice === "flee") {
    f.over = true; f.won = false;
    push("sys", "🏳️ Вы отступили. Миссию можно пройти снова.");
    return { ok: true, over: true, won: false };
  } else return { ok: false, why: "Неизвестное действие" };

  if (f.bhp <= 0) {
    f.bhp = 0; f.over = true; f.won = true;
    push("sys", `🏆 ${m.boss.name} повержен!`);
    campaignComplete(s, f.mi);
    return { ok: true, over: true, won: true };
  }
  // ход босса
  let bdmg = Math.max(1, Math.round(f.batk * (0.9 + Math.random() * 0.2) - f.gdef * 0.5));
  if (f.defending) { bdmg = Math.max(1, Math.round(bdmg * 0.5)); f.defending = false; }
  f.ghp -= bdmg;
  push("boss", `${m.boss.icon} ${m.boss.name} отвечает: ${bdmg} урона`);
  if (f.ghp <= 0) {
    f.ghp = 0; f.over = true; f.won = false;
    if (g) { g.alive = false; g.hp = 0; }
    push("sys", `💀 ${g.name} пал в бою…`);
    return { ok: true, over: true, won: false };
  }
  return { ok: true };
}
function campaignComplete(s, idx) {
  const m = CAMPAIGN[idx];
  s.campaign = s.campaign || { done: [] };
  if (!s.campaign.done.includes(m.id)) s.campaign.done.push(m.id);
  s.res.gold = (s.res.gold || 0) + m.reward.gold;
  for (const [k, v] of Object.entries(m.reward.res || {})) s.res[k] = (s.res[k] || 0) + v;
  if (Math.random() < m.artChance) grantArtifact(s, rollArtifact(artifactPoolForTier(Math.min(6, 1 + Math.floor(idx / 3)))));
  bumpCounter(s, "campaignWins", 1);
  chronicleAdd(s, "🏅", `Миссия «${m.name}» пройдена`, true);
  /* v6.8: слава и склонение фракции для кампании-2 */
  if (typeof cmpOnComplete === "function") cmpOnComplete(s, idx);
}

/* ---------- Сезон ---------- */
function seasonNum(d) {
  const dt = d || new Date();
  return dt.getFullYear() * 12 + dt.getMonth();
}
function seasonInfo(now) {
  const num = seasonNum(now ? new Date(now) : null);
  const end = new Date();
  end.setMonth(end.getMonth() + 1, 1);
  end.setHours(0, 0, 0, 0);
  return {
    num,
    name: SEASON_NAMES[num % 12],
    title: SEASON_TITLES[num % 12],
    daysLeft: Math.max(0, Math.ceil((end - (now || Date.now())) / 86400000)),
    endsAt: end.getTime(),
  };
}
function ensureSeason(s, now) {
  const info = seasonInfo(now);
  s.season = s.season || { num: -1, claimed: false };
  if (s.season.num !== info.num) {
    if (s.season.num >= 0 && s.season.claimed) {
      s.seasonTitles = s.seasonTitles || [];
      const oldTitle = SEASON_TITLES[s.season.num % 12];
      if (!s.seasonTitles.includes(oldTitle)) s.seasonTitles.push(oldTitle);
    }
    s.season = { num: info.num, claimed: false };
  }
  return info;
}
function claimSeasonReward(s, now) {
  const info = ensureSeason(s, now);
  if (s.season.claimed) return { ok: false, why: "Награда сезона уже получена" };
  const p = playerPower(s);
  let tier = 0;
  if (p >= 4000) tier = 3;
  else if (p >= 2000) tier = 2;
  else if (p >= 800) tier = 1;
  const rewards = [
    { gold: 500 },
    { gold: 1500, res: { iron: 500 } },
    { gold: 4000, res: { iron: 1500, stone: 1500 } },
    { gold: 10000, res: { iron: 3000, stone: 3000, wood: 3000, food: 3000 } },
  ];
  const rw = rewards[tier];
  s.res.gold = (s.res.gold || 0) + rw.gold;
  for (const [k, v] of Object.entries(rw.res || {})) s.res[k] = (s.res[k] || 0) + v;
  if (tier >= 2) grantArtifact(s, rollArtifact(artifactPoolForTier(2 + tier)));
  s.season.claimed = true;
  s.seasonTitles = s.seasonTitles || [];
  if (!s.seasonTitles.includes(info.title)) s.seasonTitles.push(info.title);
  return { ok: true, tier, title: info.title };
}

/* ================= v6.4: НАСТРОЕНИЕ И РЕЧЬ ГЕРОЯ ================= */
/* Настроение лица советника выводится из состояния игры. */
function heroMood(s) {
  if (!s) return "idle";
  if (s.starving) return "tired";
  const e = s.energy || 0;
  if (e >= 90) return "happy";
  if (e <= 15) return "tired";
  const d = s.dungeon;
  if (d && d.gen && d.gen.hp > 0 && d.gen.maxHp && d.gen.hp / d.gen.maxHp < 0.3) return "hurt";
  return "idle";
}

/* Реплики-облачка советника на события. */
const HERO_REACT = {
  levelup: ["Становлюсь сильнее!", "Чувствую прилив сил!"],
  win: ["Победа! Заслуженно.", "Так держать — враги дрожат."],
  lose: ["Отступаем… но вернёмся.", "Бой — это урок."],
  chest: ["Блестящая находка!", "Сокровище наше!"],
  discover: ["Земли открываются!", "Что там, за холмом?"],
  build: ["Стены растут!", "Строим будущее!"],
};
function heroReactLine(kind) {
  const arr = HERO_REACT[kind] || HERO_REACT.levelup;
  return arr[Math.floor(Math.random() * arr.length)];
}
