/* worldmap.js — полноценная пространственная карта мира в духе Heroes of Might & Magic 3.
   Генерал (герой) ходит по большой сетке за энергию: встречает случайных монстров
   (WILD_MONSTERS), заходит в именованные локации (WORLD_LOCS), собирает банки энергии
   и тайники с снаряжением, добивается выхода. Чистая логика (без DOM).
   Зависит от: data.js (WILD_MONSTERS/WORLD_LOCS/wildMonsterById/worldLocById/locReward/
   DUNGEON_SKILLS/EQUIP_ITEMS/POTION_DEFS/ARTIFACTS), logic.js (generalCombatStats/rollDamage/
   applyLocEffect/addGeneralXp/dungeonEquipPool/artifactPoolForTier/rollArtifact),
   dungeonmap.js (mapRng/MAP_STEP_COST/grantRandomSkill/mapCellAt-аналог), state.js (hashId).
   Состояние карты хранится в s.worldMap. Загружается ПОСЛЕ dungeonmap.js, ДО ui.js. */

/* ================= КОНСТАНТЫ КАРТЫ ================= */
const WORLD_MAP_W = 16;
const WORLD_MAP_H = 12;
const WORLD_ENTRY_COST = 5;   // разовая стоимость входа на мировую карту
const WORLD_FOG_RADIUS = 2;   // радиус раскрытия тумана войны (манхэттен)

/* Типы клеток мировой карты. */
const WCELL = {
  EMPTY: "empty", BLOCK: "block", START: "start", EXIT: "exit",
  MONSTER: "monster", ENERGY: "energy", EQUIP: "equip", LOC: "loc",
};

/* Биомы: фон клетки, плотность непроходимых препятствий. */
const WORLD_BIOMES = {
  plains:   { name: "Равнины",  icon: "🌾", color: "#4d7c0f", block: 0.03 },
  forest:   { name: "Лес",      icon: "🌲", color: "#166534", block: 0.07 },
  mountain: { name: "Горы",     icon: "⛰️", color: "#57534e", block: 0.18 },
  swamp:    { name: "Топи",     icon: "🌿", color: "#3f6212", block: 0.09 },
  desert:   { name: "Пустыня",  icon: "🏜️", color: "#a16207", block: 0.04 },
  snow:     { name: "Снега",    icon: "❄️", color: "#155e75", block: 0.11 },
  volcanic: { name: "Вулканы",  icon: "🌋", color: "#7f1d1d", block: 0.13 },
};
const WORLD_BIOME_KEYS = Object.keys(WORLD_BIOMES);

/* ================= ХЕЛПЕРЫ ================= */
function wCellAt(map, x, y) {
  if (!map || x < 0 || y < 0 || x >= map.w || y >= map.h) return null;
  return map.cells[y][x];
}

/* Случайный монстр данного тира (±1 тир) из WILD_MONSTERS. */
function worldPickMonster(tier) {
  const pool = (typeof WILD_MONSTERS !== "undefined")
    ? WILD_MONSTERS.filter(m => Math.abs(m.tier - tier) <= 1) : [];
  const p = pool.length ? pool : ((typeof WILD_MONSTERS !== "undefined") ? WILD_MONSTERS : [{ id: "x", name: "Чудовище", icon: "👹", tier: 1, hp: 60, atk: 14, def: 5 }]);
  return p[Math.floor(Math.random() * p.length)];
}

/* Собрать экземпляр врага из базовых характеристик. */
function worldFinishEnemy(b) {
  return {
    id: b.id, name: b.name, icon: b.icon, wild: true, boss: !!b.boss,
    maxHp: b.hp, hp: b.hp, atk: b.atk, def: b.def,
  };
}

/* Враг для встречи: случайный монстр тира либо страж/босс локации. */
function worldMakeEnemy(tier, opts) {
  opts = opts || {};
  let base;
  if (opts.loc) {
    const loc = opts.loc;
    if (opts.boss && loc.boss) {
      const strong = worldPickMonster(loc.tier);
      base = {
        id: "wboss_" + loc.id, name: loc.boss.name, icon: loc.boss.icon, boss: true,
        hp: Math.round(strong.hp * 1.9), atk: Math.round(strong.atk * 1.2), def: Math.round(strong.def * 1.15),
      };
      return worldFinishEnemy(base);
    }
    const pool = (loc.enemies || []).map(wildMonsterById).filter(Boolean);
    base = pool.length ? pool[Math.floor(Math.random() * pool.length)] : worldPickMonster(loc.tier);
  } else {
    base = worldPickMonster(tier);
  }
  return worldFinishEnemy(base);
}

/* ================= ГЕНЕРАЦИЯ КАРТЫ МИРА ================= */
function genWorldMap(s, gi, seed) {
  const g = s.generals && s.generals[gi];
  if (!g || !g.alive) return { ok: false, why: "Генерал недоступен" };

  const w = WORLD_MAP_W, h = WORLD_MAP_H;
  const useSeed = (seed != null) ? seed : hashId("world:" + gi + ":" + Date.now());
  const rng = mapRng(useSeed);

  // Пустая сетка с биомом и тиром (будет заполнена)
  const cells = [];
  for (let y = 0; y < h; y++) {
    cells[y] = [];
    for (let x = 0; x < w; x++) {
      cells[y][x] = { x, y, type: WCELL.EMPTY, terrain: "plains", tier: 1, revealed: false, content: null, locId: null };
    }
  }

  // Старт (левый нижний угол) и выход (правый верхний)
  const sx = 0, sy = h - 1;
  const ex = w - 1, ey = 0;
  cells[sy][sx].type = WCELL.START;
  cells[ey][ex].type = WCELL.EXIT;
  const isSpecial = (x, y) => (x === sx && y === sy) || (x === ex && y === ey);
  const nearSpecial = (x, y) =>
    Math.abs(x - sx) + Math.abs(y - sy) <= 1 || Math.abs(x - ex) + Math.abs(y - ey) <= 1;

  // Биомы на регионы 3×2 (вертикальные полосы = рост тира слева направо)
  const regionBiome = [];
  for (let r = 0; r < 6; r++) regionBiome[r] = WORLD_BIOME_KEYS[Math.floor(rng() * WORLD_BIOME_KEYS.length)];
  const regionOf = (x, y) => {
    const col = Math.min(2, Math.floor(x / (w / 3)));
    const row = Math.min(1, Math.floor(y / (h / 2)));
    return row * 3 + col;
  };

  const maxDist = (w - 1) + (h - 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = cells[y][x];
    const biomeKey = regionBiome[regionOf(x, y)];
    c.terrain = biomeKey;
    // тир растёт с манхэттен-дистанцией от старта (1..7)
    const dist = (x - sx) + (sy - y);
    c.tier = Math.max(1, Math.min(7, 1 + Math.round((dist / maxDist) * 6)));
    // непроходимые препятствия по биому (не рядом со стартом/выходом)
    if (!isSpecial(x, y) && !nearSpecial(x, y)) {
      if (rng() < WORLD_BIOMES[biomeKey].block) c.type = WCELL.BLOCK;
    }
  }

  // BFS-проверка достижимости выхода; если недостижим — проложить L-путь
  function reachable(fromX, fromY, toX, toY) {
    const seen = new Set([fromX + "," + fromY]);
    const q = [[fromX, fromY]];
    while (q.length) {
      const [x, y] = q.shift();
      if (x === toX && y === toY) return true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (cells[ny][nx].type === WCELL.BLOCK) continue;
        const k = nx + "," + ny;
        if (seen.has(k)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    return false;
  }
  if (!reachable(sx, sy, ex, ey)) {
    for (let x = sx; x <= ex; x++) if (cells[sy][x].type === WCELL.BLOCK) cells[sy][x].type = WCELL.EMPTY;
    for (let y = ey; y <= sy; y++) if (cells[y][ex].type === WCELL.BLOCK) cells[y][ex].type = WCELL.EMPTY;
  }

  // Именованные локации (WORLD_LOCS) — масштабируем мировые координаты в сетку.
  // LOC-клетки проходимы (вход = событие), поэтому достижимость не ломают.
  const occupied = new Set();
  let placedLocs = 0;
  if (typeof WORLD_LOCS !== "undefined") {
    for (const loc of WORLD_LOCS) {
      const gx = Math.max(0, Math.min(w - 1, Math.floor((loc.x / 1000) * w)));
      const gy = Math.max(0, Math.min(h - 1, Math.floor((loc.y / 700) * h)));
      const key = gx + "," + gy;
      if (occupied.has(key)) continue;
      if (isSpecial(gx, gy)) continue;
      const c = cells[gy][gx];
      if (c.type === WCELL.BLOCK) c.type = WCELL.EMPTY; // расчистить под локацию
      c.type = WCELL.LOC;
      c.locId = loc.id;
      c.content = { locId: loc.id };
      occupied.add(key);
      placedLocs++;
    }
  }

  // Свободные достижимые клетки для раскладки монстров/энергии/тайников
  const open = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = cells[y][x];
    if (c.type !== WCELL.EMPTY || isSpecial(x, y)) continue;
    if (!reachable(sx, sy, x, y)) continue;
    open.push({ x, y });
  }
  for (let i = open.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = open[i]; open[i] = open[j]; open[j] = t;
  }
  let oi = 0;
  const take = () => open[oi++];

  // Контент: случайные монстры, банки энергии, тайники
  const nMonsters = 22;
  const nEnergy = 8;
  const nEquip = 8;
  for (let i = 0; i < nMonsters; i++) {
    const c = take(); if (!c) break;
    const cc = cells[c.y][c.x];
    cc.type = WCELL.MONSTER;
    // конкретный монстр из WILD_MONSTERS виден на карте ещё до встречи (иконка/тайл)
    const mon = worldPickMonster(cc.tier);
    cc.content = { monsterId: mon.id };
  }
  for (let i = 0; i < nEnergy; i++) {
    const c = take(); if (!c) break;
    const cc = cells[c.y][c.x];
    cc.type = WCELL.ENERGY;
    cc.content = { amount: 14 + cc.tier * 3 };
  }
  for (let i = 0; i < nEquip; i++) { const c = take(); if (!c) break; cells[c.y][c.x].type = WCELL.EQUIP; }

  // Страж у выхода — босс самого высокого тира на карте
  let guard = null, bestD = 1e9;
  for (const c of open) {
    const cc = cells[c.y][c.x];
    if (cc.type !== WCELL.EMPTY) continue;
    const d = Math.abs(c.x - ex) + Math.abs(c.y - ey);
    if (d > 0 && d < bestD) { bestD = d; guard = c; }
  }
  let guardTier = 1;
  if (guard) {
    const cc = cells[guard.y][guard.x];
    guardTier = Math.max(5, cc.tier);
    cc.type = WCELL.MONSTER;
    const gMon = worldPickMonster(guardTier);
    cc.content = { guardian: true, tier: guardTier, monsterId: gMon.id };
  }

  const cs = generalCombatStats(s, g);
  const monstersLeft = nMonsters + (guard ? 1 : 0);
  const map = {
    gi, w, h, cells,
    startX: sx, startY: sy, exitX: ex, exitY: ey,
    heroX: sx, heroY: sy, prevX: sx, prevY: sy,
    hp: cs.maxHp, maxHp: cs.maxHp,
    over: false, result: null, combat: null,
    log: [{ who: "sys", text: `🌍 Вы ступаете на карту мира. Найдите выход 🚪: на пути — монстры, локации и сокровища.` }],
    explored: 1,
    kills: 0, locsCleared: 0,
    monstersTotal: monstersLeft, monstersLeft,
    seed: useSeed >>> 0,
    startedAt: Date.now(),
    seenLocs: {},             // v6.4: впервые увиденные локации (для плашек находок)
    lastRevealed: [],         // v6.4: клетки, раскрытые последним ходом
    lastDiscoveries: [],      // v6.4: впервые открытые локации последним ходом
  };
  revealWorldFog(map, WORLD_FOG_RADIUS);
  return { ok: true, map };
}

/* ================= ТУМАН ВОЙНЫ ================= */
function revealWorldFog(map, radius) {
  radius = radius == null ? WORLD_FOG_RADIUS : radius;
  const fresh = [];
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > radius) continue;
      const c = wCellAt(map, map.heroX + dx, map.heroY + dy);
      if (c && !c.revealed) {
        c.revealed = true;
        fresh.push({ x: c.x, y: c.y, locId: c.locId || null, type: c.type });
      }
    }
  }
  /* v6.4: отслеживание раскрытых клеток и находок для визуального слоя */
  map.lastRevealed = fresh;
  map.seenLocs = map.seenLocs || {};
  const disc = [];
  for (const f of fresh) {
    if (f.locId && !map.seenLocs[f.locId]) {
      map.seenLocs[f.locId] = true;
      const loc = (typeof worldLocById === "function") ? worldLocById(f.locId) : null;
      disc.push(loc ? loc.name : f.locId);
    }
  }
  map.lastDiscoveries = disc;
  return fresh;
}

/* ================= ХОД ГЕРОЯ ================= */
function canWorldMove(s, map, x, y) {
  if (!map) return { ok: false, why: "Карта не активна" };
  if (map.over) return { ok: false, why: "Исследование завершено" };
  if (map.combat) return { ok: false, why: "Идёт бой — сначала одолейте врага" };
  const dist = Math.abs(x - map.heroX) + Math.abs(y - map.heroY);
  if (dist !== 1) return { ok: false, why: "Только на соседнюю клетку" };
  const c = wCellAt(map, x, y);
  if (!c) return { ok: false, why: "За пределами карты" };
  if (c.type === WCELL.BLOCK) return { ok: false, why: "Непроходимая местность" };
  if ((s.energy || 0) < MAP_STEP_COST) return { ok: false, why: "Не хватает энергии для шага", cost: { energy: MAP_STEP_COST } };
  return { ok: true };
}

function worldMove(s, x, y) {
  const map = s.worldMap;
  const chk = canWorldMove(s, map, x, y);
  if (!chk.ok) return chk;

  s.energy = (s.energy || 0) - MAP_STEP_COST;
  s.lastEnergy = Date.now();
  map.prevX = map.heroX; map.prevY = map.heroY;
  map.heroX = x; map.heroY = y;
  map.explored = (map.explored || 0) + 1;
  revealWorldFog(map, WORLD_FOG_RADIUS);

  const c = wCellAt(map, x, y);
  const log = map.log;

  if (c.type === WCELL.MONSTER) return worldStartCombat(s, map, c);
  if (c.type === WCELL.ENERGY) {
    const amount = (c.content && c.content.amount) || 12;
    s.energy = Math.min(100, (s.energy || 0) + amount);
    const heal = Math.round(amount / 2);
    map.hp = Math.min(map.maxHp, map.hp + heal);
    c.type = WCELL.EMPTY; c.content = null;
    log.push({ who: "sys", text: `⚡ Банк энергии: +${amount} энергии, +${heal} HP героя.` });
    return { ok: true, event: "energy", amount };
  }
  if (c.type === WCELL.EQUIP) {
    const loot = worldGrantLoot(s, map, c.tier);
    c.type = WCELL.EMPTY; c.content = null;
    log.push({ who: "sys", text: loot.text });
    return { ok: true, event: "equip", loot };
  }
  if (c.type === WCELL.LOC) return worldEnterLoc(s, map, c);
  if (c.type === WCELL.EXIT) return worldFinish(s, map);
  return { ok: true, event: "move" };
}

/* ================= ЛОКАЦИИ (WORLD_LOCS) ================= */
function worldEnterLoc(s, map, c) {
  const loc = (typeof worldLocById === "function") ? worldLocById(c.locId) : null;
  if (!loc) { c.type = WCELL.EMPTY; c.locId = null; return { ok: true, event: "move" }; }

  // Боевая локация → бой со стражем локации
  if (loc.kind === "combat") {
    return worldStartCombat(s, map, c, loc);
  }
  // Утилитарная локация → эффект (ресурсы/золото/энергия/благословение/разкрытие)
  const text = (typeof applyLocEffect === "function")
    ? applyLocEffect(s, loc)
    : `✨ ${loc.icon} «${loc.name}»: тишина.`;
  map.locsCleared = (map.locsCleared || 0) + 1;
  c.type = WCELL.EMPTY; c.locId = null; c.content = null;
  map.log.push({ who: "sys", text });
  return { ok: true, event: "loc", text };
}

/* ================= ТАЙНИКИ (лут) ================= */
function worldGrantLoot(s, map, tier) {
  const equipTier = Math.max(1, Math.min(3, 1 + Math.floor((tier - 1) / 2)));
  const artTier = Math.max(1, Math.min(6, Math.ceil(tier * 0.8)));
  const roll = Math.random();
  // 40% снаряжение, 25% артефакт, 20% навык, 15% зелье
  if (roll < 0.40) {
    const pool = dungeonEquipPool(equipTier);
    const eid = pool[Math.floor(Math.random() * pool.length)];
    s.equipBag = s.equipBag || [];
    s.equipBag.push(eid);
    const item = (typeof EQUIP_ITEMS !== "undefined") && EQUIP_ITEMS.find(x => x.id === eid);
    return { kind: "equip", id: eid, text: `🎒 Тайник: ${item ? item.icon + " " + item.name : eid} — в сумку.` };
  }
  if (roll < 0.65) {
    const pool = artifactPoolForTier(artTier);
    const aid = rollArtifact(pool);
    s.artifacts = s.artifacts || {};
    grantArtifact(s, aid);
    const a = (typeof ARTIFACTS !== "undefined") && ARTIFACTS.find(x => x.id === aid);
    return { kind: "artifact", id: aid, text: `🏺 Артефакт: ${a ? a.icon + " " + a.name : aid} — в коллекцию.` };
  }
  if (roll < 0.85) {
    const sk = grantRandomSkill(s, map.gi);
    return sk.ok
      ? { kind: "skill", id: sk.skillId, text: `📜 ${sk.text}` }
      : { kind: "gold", text: `💰 Тайник был пуст — только пыль.` };
  }
  const pid = Math.random() < 0.6 ? "hp" : "mp";
  s.potions = s.potions || { hp: 0, mp: 0 };
  s.potions[pid] = (s.potions[pid] || 0) + 1;
  const pd = (typeof POTION_DEFS !== "undefined") && POTION_DEFS.find(x => x.id === pid);
  return { kind: "potion", id: pid, text: `🧪 ${pd ? pd.icon + " " + pd.name : pid} — в запас.` };
}

/* ================= БОЙ ВСТРЕЧИ ================= */
function worldStartCombat(s, map, cell, loc) {
  const g = s.generals[map.gi];
  const cs = generalCombatStats(s, g);
  let enemy;
  if (loc) {
    // страж локации: босс, если это финальная встреча, иначе один из пула
    enemy = worldMakeEnemy(loc.tier, { loc, boss: !!(cell.content && cell.content.guardian) });
  } else if (cell.content && cell.content.guardian) {
    enemy = worldMakeEnemy((cell.content && cell.content.tier) || 6, { boss: true });
  } else if (cell.content && cell.content.monsterId && typeof wildMonsterById === "function") {
    // тот самый монстр, который виден на клетке карты
    const m = wildMonsterById(cell.content.monsterId);
    enemy = m ? worldFinishEnemy(m) : worldMakeEnemy(cell.tier || 3, {});
  } else {
    enemy = worldMakeEnemy(cell.tier || 3, {});
  }
  map.combat = {
    enemy,
    locId: loc ? loc.id : null,
    gen: {
      hp: map.hp, maxHp: cs.maxHp, mp: cs.maxMp, maxMp: cs.maxMp,
      atk: cs.atk, def: cs.def, luck: cs.luck || 0, morale: cs.morale || 0, defending: false, buffs: [],
    },
    cellX: map.heroX, cellY: map.heroY,
    log: [{ who: "sys", text: `${enemy.icon} ${enemy.name}${enemy.boss ? " (страж!)" : ""} атакует!` }],
    over: false,
  };
  map.log.push({ who: "sys", text: `⚔️ Встреча: ${enemy.icon} ${enemy.name}!` });
  return { ok: true, event: "combat", enemy };
}

function worldCombatAction(s, action, payload) {
  payload = payload || {};
  const map = s.worldMap;
  if (!map) return { ok: false, why: "Карта не активна" };
  const combat = map.combat;
  if (!combat || combat.over) return { ok: false, why: "Нет активного боя" };
  const g = s.generals[map.gi];
  const stats = combat.gen, enemy = combat.enemy;
  const log = combat.log.slice();

  if (action === "attack") {
    const lm = lmRoll(stats.luck, stats.morale);
    const { dmg, crit } = rollDamage(stats.atk * lm.luckMul, enemy.def);
    enemy.hp = Math.max(0, enemy.hp - dmg);
    log.push({ who: "gen", text: `${g.name} атакует: ${dmg} урона${crit ? " 💥крит!" : ""}${lm.lucky ? " 🍀счастливый удар ×2!" : ""}` });
    if (lm.extra && enemy.hp > 0) {
      const dmg2 = Math.max(1, Math.round(stats.atk * 0.7 - enemy.def * 0.6));
      enemy.hp = Math.max(0, enemy.hp - dmg2);
      log.push({ who: "gen", text: `💪 Боевой дух! ${g.name} атакует повторно: ${dmg2} урона!` });
    }
  } else if (action === "defend") {
    stats.defending = true;
    stats.mp = Math.min(stats.maxMp, stats.mp + 10);
    log.push({ who: "gen", text: `${g.name} занимает оборонительную стойку (+10 маны)` });
  } else if (action === "skill") {
    const skills = generalSkillList(g);
    const skill = (skills || []).find(x => x.id === payload.skillId);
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
    const pd = (typeof POTION_DEFS !== "undefined") && POTION_DEFS.find(x => x.id === payload.potionId);
    if (!pd) return { ok: false, why: "Зелье не найдено" };
    s.potions = s.potions || { hp: 0, mp: 0 };
    if ((s.potions[pd.id] || 0) <= 0) return { ok: false, why: "Нет зелий" };
    s.potions[pd.id]--;
    if (pd.heal) { stats.hp = Math.min(stats.maxHp, stats.hp + pd.heal); log.push({ who: "gen", text: `${pd.icon} ${pd.name}: +${pd.heal} HP` }); }
    if (pd.mana) { stats.mp = Math.min(stats.maxMp, stats.mp + pd.mana); log.push({ who: "gen", text: `${pd.icon} ${pd.name}: +${pd.mana} маны` }); }
  } else if (action === "flee") {
    combat.over = true;
    map.combat = null;
    map.heroX = map.prevX; map.heroY = map.prevY;
    map.log.push({ who: "sys", text: "🏃 Вы отступили от врага." });
    return { ok: true, event: "flee" };
  } else {
    return { ok: false, why: "Неизвестное действие" };
  }

  // враг повержен?
  if (enemy.hp <= 0) {
    log.push({ who: "sys", text: `${enemy.icon} ${enemy.name} повержен!` });
    const cell = wCellAt(map, combat.cellX, combat.cellY);
    if (cell) {
      // если это была боевая локация — засчитываем зачистку и даём награду локации
      if (cell.type === WCELL.LOC && combat.locId) {
        const loc = worldLocById(combat.locId);
        if (loc) {
          const rw = (typeof locReward === "function") ? locReward(loc.tier) : null;
          if (rw) {
            s.res.gold = (s.res.gold || 0) + rw.gold[0] + Math.floor(Math.random() * (rw.gold[1] - rw.gold[0] + 1));
            for (const [k, v] of Object.entries(rw.res)) s.res[k] = (s.res[k] || 0) + v;
            if (Math.random() < rw.artChance) {
              const aid = rollArtifact(artifactPoolForTier(rw.artTier));
              s.artifacts = s.artifacts || {};
              grantArtifact(s, aid);
            }
          }
          map.locsCleared = (map.locsCleared || 0) + 1;
          map.log.push({ who: "sys", text: `🏆 Локация «${loc.name}» зачищена!` });
        }
      }
      cell.type = WCELL.EMPTY; cell.content = null; cell.locId = null;
    }
    map.kills = (map.kills || 0) + 1;
    map.monstersLeft = Math.max(0, (map.monstersLeft || 1) - 1);
    map.hp = Math.min(stats.maxHp, stats.hp + Math.round(stats.maxHp * 0.15));
    map.combat = null;
    map.log.push({ who: "sys", text: `Враг повержен. Осталось встреч: ${map.monstersLeft}.` });
    combat.over = true; combat.result = "win"; combat.log = log;
    return { ok: true, event: "combatWin", log };
  }

  // ход врага
  let reduction = 0;
  if (stats.defending) reduction = Math.max(reduction, 0.5);
  for (const b of stats.buffs) if (b.type === "def") reduction = Math.max(reduction, b.power);
  reduction = Math.min(0.75, reduction);
  let edmg = Math.max(1, Math.round(enemy.atk * (0.85 + Math.random() * 0.3) - stats.def * 0.6));
  edmg = Math.max(1, Math.round(edmg * (1 - reduction)));
  stats.hp = Math.max(0, stats.hp - edmg);
  log.push({ who: "enemy", text: `${enemy.icon} ${enemy.name} бьёт в ответ: ${edmg} урона${reduction > 0 ? " (блок!)" : ""}` });

  // генерал пал?
  if (stats.hp <= 0) {
    map.hp = 0;
    map.over = true; map.result = "lose";
    map.log.push({ who: "sys", text: `💀 ${g.name} пал на карте мира... Отступление без наград.` });
    combat.over = true; combat.result = "lose"; combat.log = log;
    return { ok: true, event: "combatLose", result: "lose", log };
  }

  stats.defending = false;
  stats.buffs = (stats.buffs || []).filter(b => { b.turns--; return b.turns > 0; });
  stats.mp = Math.min(stats.maxMp, stats.mp + 6);

  combat.log = log;
  return { ok: true, log };
}

/* ================= ЗАВЕРШЕНИЕ (выход найден) ================= */
function worldFinish(s, map) {
  const g = s.generals[map.gi];
  // награды масштабируются прогрессом: убийства + зачистленные локации + explored
  const kills = map.kills || 0;
  const locs = map.locsCleared || 0;
  const explored = map.explored || 0;
  const baseGold = 150 + kills * 25 + locs * 60 + explored * 4;
  const rewards = { gold: baseGold, res: {}, xp: 0, potions: {}, artifact: null, equip: null };

  s.res.gold = (s.res.gold || 0) + rewards.gold;
  const xpAmt = Math.ceil((40 + kills * 12 + locs * 30 + explored * 2) * (1 + (g.params.career || 0) * 0.1));
  g.xp = (g.xp || 0) + xpAmt;
  g.lvl = 1 + Math.floor(g.xp / 100);
  rewards.xp = xpAmt;

  s.potions = s.potions || { hp: 0, mp: 0 };
  if (locs >= 2 || kills >= 8) { s.potions.hp = (s.potions.hp || 0) + 1; rewards.potions.hp = 1; }

  // шанс артефакта растёт с зачисткой
  const artChance = Math.min(0.6, 0.15 + locs * 0.08 + kills * 0.01);
  if (Math.random() < artChance) {
    const aid = rollArtifact(artifactPoolForTier(Math.min(6, 2 + Math.floor(locs / 2))));
    s.artifacts = s.artifacts || {};
    grantArtifact(s, aid);
    rewards.artifact = aid;
  }
  if (Math.random() < 0.4) {
    const pool = dungeonEquipPool(2);
    const eid = pool[Math.floor(Math.random() * pool.length)];
    s.equipBag = s.equipBag || [];
    s.equipBag.push(eid);
    rewards.equip = eid;
  }

  g.history = g.history || [];
  g.history.push({ text: `Исследована карта мира (убит: ${kills}, локаций: ${locs})`, ts: Date.now() });
  s.dungeonStats = s.dungeonStats || { runs: 0, wins: 0 };
  s.dungeonStats.wins = (s.dungeonStats.wins || 0) + 1;

  map.over = true; map.result = "win"; map.rewards = rewards;
  map.log.push({ who: "sys", text: "🏆 Выход найден! Мир исследован." });
  return { ok: true, result: "win", rewards };
}

/* ================= ВХОД И ВЫХОД ================= */
function startWorldMap(s, gi) {
  const g = s.generals && s.generals[gi];
  if (!g || !g.alive) return { ok: false, why: "Генерал не найден" };
  if (s.worldMap) return { ok: false, why: "Карта уже исследуется" };
  if (s.dungeon && !s.dungeon.over) return { ok: false, why: "Генерал в подземелье" };
  if (s.dungeonMap) return { ok: false, why: "Генерал на карте подземелья" };
  if ((s.energy || 0) < WORLD_ENTRY_COST) return { ok: false, why: `Нужно ⚡${WORLD_ENTRY_COST} энергии для входа на карту` };

  s.energy = (s.energy || 0) - WORLD_ENTRY_COST;
  s.lastEnergy = Date.now();
  s.dungeonStats = s.dungeonStats || { runs: 0, wins: 0 };
  s.dungeonStats.runs = (s.dungeonStats.runs || 0) + 1;

  const seed = (Date.now() ^ (Math.floor(Math.random() * 0x7fffffff))) >>> 0;
  const res = genWorldMap(s, gi, seed);
  if (!res.ok) { s.energy += WORLD_ENTRY_COST; return { ok: false, why: res.why }; }
  s.worldMap = res.map;
  return { ok: true, map: s.worldMap };
}

function worldClose(s) {
  const m = s.worldMap;
  if (m && m.over && m.result === "lose" && m.gi != null) {
    const g = s.generals && s.generals[m.gi];
    if (g) {
      g.alive = false;
      g.history = g.history || [];
      g.history.unshift({ text: "Пал на карте мира", ts: Date.now() });
    }
  }
  s.worldMap = null;
  return { ok: true };
}

function worldSummary(s, map) {
  if (!map) return null;
  return {
    energy: s.energy || 0,
    hp: map.hp, maxHp: map.maxHp,
    monstersLeft: map.monstersLeft || 0,
    kills: map.kills || 0,
    locsCleared: map.locsCleared || 0,
    explored: map.explored || 0,
    over: map.over, result: map.result,
    inCombat: !!map.combat,
  };
}