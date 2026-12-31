/* dungeonmap.js — пространственная карта подземелья в духе Heroes of Might & Magic 3.
   Генерал (герой) ходит по сетке за энергию, встречает случайных монстров,
   собирает банки энергии и тайники с снаряжением, добивается выхода.
   Чистая логика (без DOM). Зависит от: data.js, logic.js (dungeonById/makeEnemy/
   rollDamage/generalCombatStats/dgRooms/dungeonEquipPool/rollArtifact), state.js (hashId), hero.js.
   Загружается ДО ui.js. Состояние карты хранится в s.dungeonMap. */

/* ================= СЛУЧАЙНОСТЬ (детерминированный mulberry32) ================= */
function mapRng(seed) {
  let t = (seed >>> 0) || 1;
  return function () {
    t = (t + 0x6D2B79F5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/* Типы клеток карты. */
const MAP_CELL = {
  EMPTY: "empty", WALL: "wall", START: "start", EXIT: "exit",
  MONSTER: "monster", ENERGY: "energy", EQUIP: "equip",
};

/* Стоимость одного шага героя по карте (в энергии). */
const MAP_STEP_COST = 1;
/* Разовая стоимость энергии за вход на пространственную карту. */
const MAP_ENTRY_COST = 5;
/* Радиус раскрытия тумана войны (манхэттен). */
const MAP_FOG_RADIUS = 2;

function mapCellAt(map, x, y) {
  if (!map || x < 0 || y < 0 || x >= map.w || y >= map.h) return null;
  return map.cells[y][x];
}

/* ================= ГЕНЕРАЦИЯ КАРТЫ ================= */
function genDungeonMap(s, dungeonId, gi, seed) {
  const dg = dungeonById(dungeonId);
  if (!dg) return { ok: false, why: "Подземелье не найдено" };
  const g = s.generals && s.generals[gi];
  if (!g || !g.alive) return { ok: false, why: "Генерал недоступен" };

  const tier = dg.tier || 1;
  const size = 6 + tier;                 // tier1→7 … tier4→10
  const w = size, h = size;
  const useSeed = (seed != null) ? seed : hashId(dungeonId + ":" + gi + ":" + Date.now());
  const rng = mapRng(useSeed);

  // Пустая сетка
  const cells = [];
  for (let y = 0; y < h; y++) {
    cells[y] = [];
    for (let x = 0; x < w; x++) cells[y][x] = { x, y, type: MAP_CELL.EMPTY, revealed: false, content: null };
  }

  // Старт и выход — противоположные углы
  const sx = 0, sy = h - 1;
  const ex = w - 1, ey = 0;
  cells[sy][sx].type = MAP_CELL.START;
  cells[ey][ex].type = MAP_CELL.EXIT;

  const isSpecial = (x, y) => (x === sx && y === sy) || (x === ex && y === ey);
  const nearSpecial = (x, y) =>
    Math.abs(x - sx) + Math.abs(y - sy) <= 1 || Math.abs(x - ex) + Math.abs(y - ey) <= 1;

  // Древо препятствий (плотность растёт с тиром), не рядом со стартом/выходом
  const wallDensity = 0.08 + tier * 0.02;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (isSpecial(x, y) || nearSpecial(x, y)) continue;
    if (rng() < wallDensity) cells[y][x].type = MAP_CELL.WALL;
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
        if (cells[ny][nx].type === MAP_CELL.WALL) continue;
        const k = nx + "," + ny;
        if (seen.has(k)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    return false;
  }
  if (!reachable(sx, sy, ex, ey)) {
    for (let x = sx; x <= ex; x++) if (cells[sy][x].type === MAP_CELL.WALL) cells[sy][x].type = MAP_CELL.EMPTY;
    for (let y = ey; y <= sy; y++) if (cells[y][ex].type === MAP_CELL.WALL) cells[y][ex].type = MAP_CELL.EMPTY;
  }

  // Свободные достижимые клетки (кроме старта/выхода) для раскладки контента
  const open = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (cells[y][x].type !== MAP_CELL.EMPTY || isSpecial(x, y)) continue;
    if (!reachable(sx, sy, x, y)) continue;
    open.push({ x, y });
  }
  for (let i = open.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = open[i]; open[i] = open[j]; open[j] = t;
  }
  let oi = 0;
  const take = () => open[oi++];

  // Контент: монстры, банки энергии, тайники
  const nMonsters = 4 + tier * 2;
  const nEnergy = 2 + Math.floor(tier / 2);
  const nEquip = 2 + (tier >= 3 ? 1 : 0);
  for (let i = 0; i < nMonsters; i++) { const c = take(); if (!c) break; cells[c.y][c.x].type = MAP_CELL.MONSTER; }
  for (let i = 0; i < nEnergy; i++) {
    const c = take(); if (!c) break;
    cells[c.y][c.x].type = MAP_CELL.ENERGY;
    cells[c.y][c.x].content = { amount: 12 + tier * 4 };
  }
  for (let i = 0; i < nEquip; i++) { const c = take(); if (!c) break; cells[c.y][c.x].type = MAP_CELL.EQUIP; }

  // Страж у выхода — босс этого подземелья
  let guard = null, bestD = 1e9;
  for (const c of open) {
    if (cells[c.y][c.x].type !== MAP_CELL.EMPTY) continue;
    const d = Math.abs(c.x - ex) + Math.abs(c.y - ey);
    if (d > 0 && d < bestD) { bestD = d; guard = c; }
  }
  if (guard) {
    cells[guard.y][guard.x].type = MAP_CELL.MONSTER;
    cells[guard.y][guard.x].content = { guardian: true };
  }

  const cs = generalCombatStats(s, g);
  const monstersLeft = nMonsters + (guard ? 1 : 0);
  const map = {
    dungeonId, gi, w, h, cells,
    startX: sx, startY: sy, exitX: ex, exitY: ey,
    heroX: sx, heroY: sy, prevX: sx, prevY: sy,
    hp: cs.maxHp, maxHp: cs.maxHp,
    over: false, result: null, combat: null,
    log: [{ who: "sys", text: `${dg.icon} Вы входите в «${dg.name}». Найдите выход ‼️, но на пути — враги и сокровища.` }],
    explored: 1,
    monstersTotal: monstersLeft, monstersLeft,
    seed: useSeed >>> 0,
    startedAt: Date.now(),
  };
  revealMapFog(map, MAP_FOG_RADIUS);
  return { ok: true, map };
}

/* ================= ТУМАН ВОЙНЫ ================= */
function revealMapFog(map, radius) {
  radius = radius == null ? MAP_FOG_RADIUS : radius;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > radius) continue;
      const c = mapCellAt(map, map.heroX + dx, map.heroY + dy);
      if (c) c.revealed = true;
    }
  }
}

/* ================= ХОД ГЕРОЯ ================= */
function canMapMove(s, map, x, y) {
  if (!map) return { ok: false, why: "Карта не активна" };
  if (map.over) return { ok: false, why: "Подземелье завершено" };
  if (map.combat) return { ok: false, why: "Идёт бой — сначала одолейте врага" };
  const dist = Math.abs(x - map.heroX) + Math.abs(y - map.heroY);
  if (dist !== 1) return { ok: false, why: "Только на соседнюю клетку" };
  const c = mapCellAt(map, x, y);
  if (!c) return { ok: false, why: "За пределами карты" };
  if (c.type === MAP_CELL.WALL) return { ok: false, why: "Каменная стена" };
  if ((s.energy || 0) < MAP_STEP_COST) return { ok: false, why: "Не хватает энергии для шага", cost: { energy: MAP_STEP_COST } };
  return { ok: true };
}

function mapMove(s, x, y) {
  const map = s.dungeonMap;
  const chk = canMapMove(s, map, x, y);
  if (!chk.ok) return chk;

  s.energy = (s.energy || 0) - MAP_STEP_COST;
  s.lastEnergy = Date.now();
  map.prevX = map.heroX; map.prevY = map.heroY;
  map.heroX = x; map.heroY = y;
  map.explored = (map.explored || 0) + 1;
  revealMapFog(map, MAP_FOG_RADIUS);

  const c = mapCellAt(map, x, y);
  const log = map.log;

  if (c.type === MAP_CELL.MONSTER) {
    return mapStartCombat(s, map, c);
  }
  if (c.type === MAP_CELL.ENERGY) {
    const amount = (c.content && c.content.amount) || 10;
    s.energy = (s.energy || 0) + amount;
    // часть энергии возвращается в HP героя
    const heal = Math.round(amount / 2);
    map.hp = Math.min(map.maxHp, map.hp + heal);
    c.type = MAP_CELL.EMPTY; c.content = null;
    log.push({ who: "sys", text: `⚡ Банк энергии: +${amount} энергии, +${heal} HP героя.` });
    return { ok: true, event: "energy", amount };
  }
  if (c.type === MAP_CELL.EQUIP) {
    const loot = grantMapLoot(s, map);
    c.type = MAP_CELL.EMPTY; c.content = null;
    log.push({ who: "sys", text: loot.text });
    return { ok: true, event: "equip", loot };
  }
  if (c.type === MAP_CELL.EXIT) {
    return mapFinish(s, map);
  }
  // EMPTY / START — просто прошли
  return { ok: true, event: "move" };
}

/* ================= ТАЙНИКИ (лут) ================= */
function grantMapLoot(s, map) {
  const dg = dungeonById(map.dungeonId);
  const tier = dg.tier || 1;
  const roll = Math.random();
  // 40% — снаряжение в сумку, 25% — артефакт, 20% — случайный навык, 15% — зелье
  if (roll < 0.40) {
    const pool = dungeonEquipPool(tier);
    const eid = pool[Math.floor(Math.random() * pool.length)];
    s.equipBag = s.equipBag || [];
    s.equipBag.push(eid);
    const item = (typeof EQUIP_ITEMS !== "undefined") && EQUIP_ITEMS.find(x => x.id === eid);
    return { kind: "equip", id: eid, text: `🎒 Тайник: ${item ? item.icon + " " + item.name : eid} — в сумку.` };
  }
  if (roll < 0.65) {
    const pool = artifactPoolForTier(Math.min(6, tier + 1));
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

/* Случайно выдать навык герою (как в HoMM3 — находка/награда).
   Возвращает { ok, skillId, text } или { ok:false, why }. */
function grantRandomSkill(s, gi) {
  const g = s.generals && s.generals[gi];
  if (!g || !g.alive) return { ok: false, why: "Герой недоступен" };
  if (typeof SKILLS === "undefined") return { ok: false, why: "Навыки не загружены" };
  // candidatos: навык не максимального уровня, есть очки, есть место (лимит 8)
  const count = Object.keys(skillsOf(g)).length;
  const candidates = SKILLS.filter(def => {
    const cur = skillLevel(g, def.id);
    if (cur >= def.maxLevel) return false;
    if (cur === 0 && count >= SKILL_MAX_COUNT) return false;
    return true;
  });
  if (!candidates.length) return { ok: false, why: "Нет доступных навыков" };
  if (unspentSkillPoints(g) < 1) return { ok: false, why: "Нет свободных очков навыков" };
  const def = candidates[Math.floor(Math.random() * candidates.length)];
  learnSkill(s, gi, def.id);
  const lvl = skillLevel(g, def.id);
  return { ok: true, skillId: def.id, text: `Навык «${def.name}» ${def.icon} поднимается до ${lvl} ур.!` };
}

/* ================= БОЙ ВСТРЕЧИ ================= */
function mapStartCombat(s, map, cell) {
  const dg = dungeonById(map.dungeonId);
  const g = s.generals[map.gi];
  const cs = generalCombatStats(s, g);
  let enemy;
  if (cell.content && cell.content.guardian) enemy = makeEnemy(dg, dgRooms(dg));   // босс-страж
  else enemy = makeEnemy(dg, 1);
  map.combat = {
    enemy,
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

function mapCombatAction(s, action, payload) {
  payload = payload || {};
  const map = s.dungeonMap;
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
    // отступление: герой отходит на предыдущую клетку, монстр остаётся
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
    const cell = mapCellAt(map, combat.cellX, combat.cellY);
    if (cell) { cell.type = MAP_CELL.EMPTY; cell.content = null; }
    map.monstersLeft = Math.max(0, (map.monstersLeft || 1) - 1);
    // герой остаётся на клетке; HP переносим с частичным восстановлением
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
    map.log.push({ who: "sys", text: `💀 ${g.name} пал в подземелье... Отступление без наград.` });
    combat.over = true; combat.result = "lose"; combat.log = log;
    return { ok: true, event: "combatLose", result: "lose", log };
  }

  // конец хода: сброс блока, тик баффов, реген маны
  stats.defending = false;
  stats.buffs = (stats.buffs || []).filter(b => { b.turns--; return b.turns > 0; });
  stats.mp = Math.min(stats.maxMp, stats.mp + 6);

  combat.log = log;
  return { ok: true, log };
}

/* ================= ЗАВЕРШЕНИЕ (выход найден) ================= */
function mapFinish(s, map) {
  const dg = dungeonById(map.dungeonId);
  const g = s.generals[map.gi];
  const r = dg.reward || { gold: [0, 0], res: {}, xp: 0, potions: {}, artChance: 0, equipChance: 0, artTier: 1 };
  const rewards = { gold: 0, res: {}, xp: 0, potions: {}, artifact: null, equip: null };

  rewards.gold = r.gold[0] + Math.floor(Math.random() * (r.gold[1] - r.gold[0] + 1));
  s.res.gold = (s.res.gold || 0) + rewards.gold;
  for (const [k, v] of Object.entries(r.res)) { s.res[k] = (s.res[k] || 0) + v; rewards.res[k] = v; }

  const xpAmt = Math.ceil((r.xp || 0) * (1 + (g.params.career || 0) * 0.1));
  g.xp = (g.xp || 0) + xpAmt;
  g.lvl = 1 + Math.floor(g.xp / 100);
  rewards.xp = xpAmt;

  s.potions = s.potions || { hp: 0, mp: 0 };
  for (const [pid, n] of Object.entries(r.potions || {})) { s.potions[pid] = (s.potions[pid] || 0) + n; rewards.potions[pid] = n; }

  if (Math.random() < (r.artChance || 0)) {
    const pool = artifactPoolForTier(Math.min(6, (r.artTier || 1) + 1));
    const aid = rollArtifact(pool);
    s.artifacts = s.artifacts || {};
    grantArtifact(s, aid);
    rewards.artifact = aid;
  }
  if (Math.random() < (r.equipChance || 0)) {
    const pool = dungeonEquipPool(dg.tier);
    const eid = pool[Math.floor(Math.random() * pool.length)];
    s.equipBag = s.equipBag || [];
    s.equipBag.push(eid);
    rewards.equip = eid;
  }

  // отметка зачистки + убийства (как в обычных подземельях)
  s.cleared = s.cleared || {};
  s.cleared[dg.id] = Date.now();
  g.history = g.history || [];
  g.history.push({ text: `Пройдена карта: ${dg.name}`, ts: Date.now() });

  s.dungeonStats = s.dungeonStats || { runs: 0, wins: 0 };
  s.dungeonStats.wins++;

  map.over = true; map.result = "win"; map.rewards = rewards;
  map.log.push({ who: "sys", text: "🏆 Выход найден! Подземелье пройдено." });
  return { ok: true, result: "win", rewards };
}

/* Закрыть карту (вернуться к выбору подземелий). */
function mapClose(s) {
  s.dungeonMap = null;
  return { ok: true };
}

/* Сводка для UI: энергия, HP, прогресс. */
function mapSummary(s, map) {
  if (!map) return null;
  return {
    energy: s.energy || 0,
    hp: map.hp, maxHp: map.maxHp,
    monstersLeft: map.monstersLeft || 0,
    explored: map.explored || 0,
    over: map.over, result: map.result,
    inCombat: !!map.combat,
  };
}

/* ================= ВХОД И ВЫХОД ================= */

// Вход на карту: списывает энергию за вход, генерирует карту, кладёт в s.dungeonMap.
function startSpatialDungeon(s, dungeonId, gi) {
  const dg = dungeonById(dungeonId);
  if (!dg) return { ok: false, why: "Подземелье не найдено" };
  const g = s.generals && s.generals[gi];
  if (!g || !g.alive) return { ok: false, why: "Генерал не найден" };
  if (g.lvl < dg.reqLvl) return { ok: false, why: `Нужен генерал ур. ${dg.reqLvl}+` };
  if (s.dungeonMap) return { ok: false, why: "Карта уже исследуется" };
  if ((s.energy || 0) < MAP_ENTRY_COST) return { ok: false, why: `Нужно ⚡${MAP_ENTRY_COST} энергии для входа на карту` };

  s.energy = (s.energy || 0) - MAP_ENTRY_COST;
  s.dungeonStats = s.dungeonStats || { runs: 0, wins: 0 };
  s.dungeonStats.runs = (s.dungeonStats.runs || 0) + 1;

  const seed = (Date.now() ^ (Math.floor(Math.random() * 0x7fffffff))) >>> 0;
  const res = genDungeonMap(s, dungeonId, gi, seed);
  if (!res.ok) { s.energy += MAP_ENTRY_COST; return { ok: false, why: res.why }; }
  s.dungeonMap = res.map;
  return { ok: true, map: s.dungeonMap };
}

// Выход с карты. При поражении генерал погибает (воскрешение за золото — как в обычном подземелье).
function spatialClose(s) {
  const m = s.dungeonMap;
  if (m && m.over && m.result === "lose" && m.gi != null) {
    const g = s.generals && s.generals[m.gi];
    const dg = dungeonById(m.dungeonId);
    if (g) {
      g.alive = false;
      g.history = g.history || [];
      g.history.unshift({ text: `Пал на карте «${dg ? dg.name : "?"}»`, ts: Date.now() });
    }
  }
  s.dungeonMap = null;
  return { ok: true };
}