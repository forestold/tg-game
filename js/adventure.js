/* adventure.js — КАРТА ПРИКЛЮЧЕНИЙ: постоянный мир в духе Heroes of Might & Magic 3.
   Не разовый ран (как worldMap), а персистентная карта в s.adventure: герой-генерал
   ходит по тайлам за энергию, раскрывает туман войны, торгует и heals'ится в городах,
   захватывает шахты (недельная добыча), бьёт бродячих монстров (растут каждую неделю),
   посещает объекты (Ящик Пандоры, Лагерь, Сепука, Учёный, Сокровище, Колодец, Алтарь)
   и локации-памятники (WORLD_LOCS). Реальный недельный цикл: производство шахт,
   доход городов, рост стаков монстров. Чистая логика (без DOM).
   Зависит от: data.js (WILD_MONSTERS/WORLD_LOCS/worldLocById/locReward/UNITS/unitDef/
   RES_ICON/DUNGEON_SKILLS/POTION_DEFS/ARTIFACTS/EQUIP_ITEMS/FACTIONS),
   logic.js (generalCombatStats/rollDamage/applyLocEffect/addGeneralXp/canAfford/payCost/
   armyPop/rates/factionById), dungeonmap.js (mapRng/grantRandomSkill),
   worldmap.js (worldMakeEnemy/worldPickMonster), state.js (hashId).
   Загружается ПОСЛЕ worldmap.js, ДО ui.js. */

/* ================= КОНСТАНТЫ ================= */
const ADV_W = 24;
const ADV_H = 18;
const ADV_VISION = 2;                       // радиус зрения (манхэттен)
const ADV_WEEK_MS = 7 * 24 * 3600 * 1000;   // реальная неделя
const ADV_DAY_MS = 24 * 3600 * 1000;

/* Местность: cost — энергия за шаг; cost < 0 — непроходима. */
const ADV_TERRAIN = {
  road:     { name: "Дорога",  icon: "➖", color: "#57534e", cost: 1 },
  plains:   { name: "Равнины", icon: "🌾", color: "#4d7c0f", cost: 1 },
  forest:   { name: "Лес",     icon: "🌲", color: "#166534", cost: 1 },
  hills:    { name: "Холмы",   icon: "⛰️", color: "#78716c", cost: 2 },
  sand:     { name: "Пески",   icon: "🏜️", color: "#a16207", cost: 2 },
  snow:     { name: "Снега",   icon: "❄️", color: "#475569", cost: 2 },
  swamp:    { name: "Топи",    icon: "🌿", color: "#3f6212", cost: 3 },
  volcano:  { name: "Вулканы", icon: "🌋", color: "#7f1d1d", cost: 2 },
  mountain: { name: "Горы",    icon: "🗻", color: "#292524", cost: -1 },
  water:    { name: "Вода",    icon: "🌊", color: "#1e3a8a", cost: -1 },
  river:    { name: "Река",    icon: "🌊", color: "#1d4ed8", cost: 1 },
};

/* Объекты карты: type → {icon, name}. weekly=true — обновляются раз в неделю. */
const ADV_OBJECTS = {
  pandora:  { icon: "📦", name: "Ящик Пандоры" },
  camp:     { icon: "⛺", name: "Лагерь" },
  seer:     { icon: "🔮", name: "Хижина Сепуки" },
  scholar:  { icon: "📚", name: "Учёный" },
  treasure: { icon: "💰", name: "Сокровище" },
  well:     { icon: "⛲", name: "Колодец исцеления", weekly: true },
  altar:    { icon: "🗿", name: "Алтарь стихий" },
};

const FREE_TOWN_NAMES = ["Вольная Гавань", "Торговая Гряда"];

/* ================= ХЕЛПЕРЫ ================= */
function advTile(a, x, y) {
  if (!a || x < 0 || y < 0 || x >= a.w || y >= a.h) return null;
  return a.tiles[y][x];
}
function advPassable(t) { return t && ADV_TERRAIN[t] && ADV_TERRAIN[t].cost >= 0; }
function advTownAt(a, x, y) { return (a.towns || []).find(t => t.x === x && t.y === y) || null; }
function advHero(a) { return a ? (a.heroGi != null ? a.heroGi : null) : null; }

function advWeekInfo(a) {
  if (!a) return null;
  const now = Date.now();
  const left = Math.max(0, a.weekTs + ADV_WEEK_MS - now);
  return { week: a.week || 1, daysLeft: Math.ceil(left / ADV_DAY_MS), hoursLeft: Math.ceil(left / 3600000) };
}

/* Враг из бродячего монстра: сток count масштабирует HP/ATK. */
function advWandererEnemy(w) {
  const m = (typeof wildMonsterById === "function") ? wildMonsterById(w.monsterId) : null;
  const base = m || { id: "stray", name: "Заблудившееся чудовище", icon: "👹", hp: 90, atk: 16, def: 6 };
  const hpMult = 0.7 + 0.15 * (w.count || 2);
  const atkMult = 0.85 + 0.03 * (w.count || 2);
  const hp = Math.max(20, Math.round(base.hp * hpMult));
  return { id: base.id, name: base.name, icon: base.icon, wild: true, boss: false, hp, maxHp: hp, atk: Math.round(base.atk * atkMult), def: base.def, count: w.count || 2 };
}

/* Свободная клетка в заданном наборе (спираль вокруг точки). */
function advNearestOpen(a, set, x, y) {
  if (set.has(x + "," + y)) return { x, y };
  for (let r = 1; r <= 6; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const nx = x + dx, ny = y + dy;
      if (set.has(nx + "," + ny)) return { x: nx, y: ny };
    }
  }
  return null;
}

/* ================= ГЕНЕРАЦИЯ ================= */
function genAdventure(s) {
  const gi = (s.generals || []).findIndex(g => g.alive);
  if (gi < 0) return { ok: false, why: "Нет живых генералов" };

  const w = ADV_W, h = ADV_H;
  const seed = (hashId("adv:" + s.faction + ":" + Date.now()) ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
  const rng = mapRng(seed);

  // 1) Тайлы: биомы через вонои-диаграмму с джиттером
  const biomeKeys = ["plains", "plains", "forest", "hills", "sand", "snow", "swamp", "volcano"];
  const centers = biomeKeys.map(k => ({ k, x: rng() * w, y: rng() * h }));
  const tiles = [];
  for (let y = 0; y < h; y++) {
    tiles[y] = [];
    for (let x = 0; x < w; x++) {
      let best = centers[0], bd = 1e9;
      for (const c of centers) {
        const d = Math.hypot(x - c.x, y - c.y) + (rng() * 4 - 2);
        if (d < bd) { bd = d; best = c; }
      }
      tiles[y][x] = { t: best.k, rev: false };
    }
  }

  // 2) Города: столица игрока слева-снизу, остальные веером по карте
  const towns = [];
  const capF = factionById(s.faction);
  const townSpots = [{ x: 2, y: h - 3 }];
  let tries = 0;
  while (townSpots.length < 7 && tries++ < 600) {
    const cx = 1 + Math.floor(rng() * (w - 2)), cy = 1 + Math.floor(rng() * (h - 2));
    const minD = townSpots.length < 4 ? 7 : 5;
    if (townSpots.every(p => Math.abs(p.x - cx) + Math.abs(p.y - cy) >= minD)) townSpots.push({ x: cx, y: cy });
  }
  while (townSpots.length < 7) townSpots.push({ x: 2 + Math.floor(rng() * (w - 4)), y: 2 + Math.floor(rng() * (h - 4)) });

  const otherFactions = FACTIONS.filter(f => f.id !== s.faction);
  townSpots.forEach((p, i) => {
    const tile = tiles[p.y][p.x];
    tile.t = "plains";
    if (i === 0) {
      towns.push({ id: "town_0", x: p.x, y: p.y, faction: s.faction, name: capF.capital, level: 3, income: 120, discovered: false });
    } else if (i <= 5) {
      const f = otherFactions[(i - 1) % otherFactions.length];
      towns.push({ id: "town_" + i, x: p.x, y: p.y, faction: f.id, name: f.capital, level: 2, income: 80, discovered: false });
    } else {
      towns.push({ id: "town_" + i, x: p.x, y: p.y, faction: "free", name: FREE_TOWN_NAMES[(i - 6) % FREE_TOWN_NAMES.length], level: 2, income: 80, discovered: false });
    }
  });
  const nearTown = (x, y, r) => towns.some(t => Math.abs(t.x - x) + Math.abs(t.y - y) <= r);

  // 3) Горы и озёра (не трогаем клетки городов и их окрестностей)
  const blob = (terr, count) => {
    let x = 1 + Math.floor(rng() * (w - 2)), y = 1 + Math.floor(rng() * (h - 2));
    for (let i = 0; i < count; i++) {
      if (x >= 0 && y >= 0 && x < w && y < h && !nearTown(x, y, 1)) tiles[y][x].t = terr;
      x += Math.floor(rng() * 3) - 1; y += Math.floor(rng() * 3) - 1;
      x = Math.max(0, Math.min(w - 1, x)); y = Math.max(0, Math.min(h - 1, y));
    }
  };
  blob("mountain", 16 + Math.floor(rng() * 10));
  blob("water", 9 + Math.floor(rng() * 6));

  // 3.5) Реки: 1–2 извилистые полосы от верхнего края вниз. Проходимы вброд (cost 1),
  // связность не рвут; не пересекают города, озёра и горные хребты.
  const nRivers = rng() < 0.5 ? 2 : 1;
  for (let ri = 0; ri < nRivers; ri++) {
    let rx = 2 + Math.floor(rng() * Math.max(1, w - 4));
    let ry = 0;
    let dx = 0, dy = 1;
    let guard = 0;
    while (ry < h && guard++ < 260) {
      if (advTownAt({ towns }, rx, ry)) break;
      const tile = tiles[ry][rx];
      if (!tile || tile.t === "mountain" || tile.t === "river" || tile.t === "water") break;
      tile.t = "river";
      // иногда расширяем русло вбок
      if (rng() < 0.28 && rx + 1 < w) {
        const side = tiles[ry][rx + 1];
        if (side && side.t !== "water" && side.t !== "mountain" && side.t !== "river" && !advTownAt({ towns }, rx + 1, ry)) side.t = "river";
      }
      // извилистость: поворот или разворот
      const tr = rng();
      if (tr < 0.26) {
        if (dy !== 0) { dx = rng() < 0.5 ? -1 : 1; dy = 0; }
        else { dx = 0; dy = rng() < 0.6 ? 1 : -1; }
      } else if (tr < 0.36) {
        if (dx !== 0) dx = -dx; else if (dy < 0) dy = 1;
      }
      const nx = rx + dx, ny = ry + dy;
      if (nx < 0 || nx >= w || ny < 0 || ny >= h) break;
      rx = nx; ry = ny;
    }
  }

  // 4) Связность: BFS от столицы; недостижимые города прорубаем L-путь
  const bfsReach = (sx, sy) => {
    const seen = new Set([sx + "," + sy]);
    const q = [[sx, sy]];
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const k = nx + "," + ny;
        if (seen.has(k) || !advPassable(tiles[ny][nx].t)) continue;
        seen.add(k); q.push([nx, ny]);
      }
    }
    return seen;
  };
  let reach = bfsReach(towns[0].x, towns[0].y);
  for (const t of towns) {
    if (reach.has(t.x + "," + t.y)) continue;
    // прорубка: сначала по X, потом по Y
    const stepX = t.x > towns[0].x ? 1 : -1;
    for (let x = towns[0].x; x !== t.x; x += stepX) if (!advPassable(tiles[towns[0].y][x].t)) tiles[towns[0].y][x].t = "plains";
    const stepY = t.y > towns[0].y ? 1 : -1;
    for (let y = towns[0].y; y !== t.y; y += stepY) if (!advPassable(tiles[y][t.x].t)) tiles[y][t.x].t = "plains";
    reach = bfsReach(towns[0].x, towns[0].y);
  }

  // 5) Дороги: кольцевой маршрут между городами (отсортированными по углу)
  const dijkstra = (sx, sy, tx, ty) => {
    const dist = {}, prev = {}, pq = [[0, sx, sy]];
    dist[sx + "," + sy] = 0;
    while (pq.length) {
      pq.sort((a, b) => a[0] - b[0]);
      const [d, x, y] = pq.shift();
      if (d > (dist[x + "," + y] ?? 1e9)) continue;
      if (x === tx && y === ty) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const c = ADV_TERRAIN[tiles[ny][nx].t].cost;
        if (c < 0) continue;
        const nd = d + c, k = nx + "," + ny;
        if (nd < (dist[k] ?? 1e9)) { dist[k] = nd; prev[k] = x + "," + y; pq.push([nd, nx, ny]); }
      }
    }
    const tk = tx + "," + ty;
    if (dist[tk] == null) return null;
    const path = [];
    let cur = tk;
    while (cur) {
      const [px, py] = cur.split(",").map(Number);
      path.push({ x: px, y: py });
      cur = prev[cur];
    }
    return path.reverse();
  };
  const cx = towns.reduce((s2, t) => s2 + t.x, 0) / towns.length;
  const cy = towns.reduce((s2, t) => s2 + t.y, 0) / towns.length;
  const ring = towns.slice().sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const path = dijkstra(a.x, a.y, b.x, b.y);
    if (!path) continue;
    for (const p of path) {
      const tile = tiles[p.y][p.x];
      if (!advTownAt({ towns }, p.x, p.y) && tile.t !== "road") tile.t = "road";
    }
  }

  // 6) Достижимое множество для раскладки контента
  reach = bfsReach(towns[0].x, towns[0].y);
  const openSet = new Set();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (reach.has(x + "," + y) && !advTownAt({ towns }, x, y) && tiles[y][x].t !== "river") openSet.add(x + "," + y);
  }
  const openList = [...openSet].map(k => { const [x, y] = k.split(",").map(Number); return { x, y }; });
  for (let i = openList.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [openList[i], openList[j]] = [openList[j], openList[i]]; }
  let oi = 0;
  const takeOpen = (minDistFromTown) => {
    while (oi < openList.length) {
      const p = openList[oi++];
      if (minDistFromTown && nearTown(p.x, p.y, minDistFromTown)) continue;
      return p;
    }
    return null;
  };

  // 7) Шахты: 5 золотых + 9 ресурсных; тир≥2 — с охраной
  const mines = [];
  const minePlan = [
    ...Array(5).fill("gold"), ...Array(2).fill("wood"), ...Array(2).fill("stone"), ...Array(2).fill("iron"), ...Array(3).fill("food"),
  ];
  minePlan.forEach((kind, i) => {
    const p = takeOpen(2);
    if (!p) return;
    const tier = kind === "gold" ? 1 + Math.floor(rng() * 3) : 1 + Math.floor(rng() * 2);
    const mine = { id: "mine_" + i, x: p.x, y: p.y, kind, res: kind === "gold" ? null : kind, tier, owner: null, stock: 0, guard: null };
    if (tier >= 2) {
      const mon = worldPickMonster(tier + 1);
      mine.guard = { monsterId: mon.id, count: 2 + Math.floor(tier / 2), alive: true };
    }
    mines.push(mine);
  });

  // 8) Бродячие монстры: тир растёт с расстоянием от столицы
  const wanderers = [];
  for (let i = 0; i < 26; i++) {
    const p = takeOpen(3);
    if (!p) break;
    const d = Math.abs(p.x - towns[0].x) + Math.abs(p.y - towns[0].y);
    const tier = d < 6 ? 1 : d < 10 ? 2 : d < 14 ? 3 : d < 18 ? 4 : d < 22 ? 5 : 6;
    const mon = worldPickMonster(tier);
    wanderers.push({ id: "w_" + i, x: p.x, y: p.y, monsterId: mon.id, count: 2 + Math.floor(rng() * 3), alive: true });
  }

  // 9) Объекты
  const objects = [];
  const objPlan = ["pandora", "pandora", "pandora", "pandora", "camp", "camp", "camp", "seer", "seer", "scholar", "scholar",
    "treasure", "treasure", "treasure", "treasure", "treasure", "well", "well", "altar", "altar"];
  objPlan.forEach((type, i) => {
    const p = takeOpen(2);
    if (!p) return;
    objects.push({ id: "obj_" + i, type, x: p.x, y: p.y, used: false, weekUsed: 0 });
  });

  // 10) Локации-памятники (WORLD_LOCS), отмасштабированные в сетку
  const landmarks = [];
  if (typeof WORLD_LOCS !== "undefined") {
    for (const loc of WORLD_LOCS) {
      const gx = Math.max(0, Math.min(w - 1, Math.round((loc.x / 1000) * (w - 1))));
      const gy = Math.max(0, Math.min(h - 1, Math.round((loc.y / 700) * (h - 1))));
      const spot = openSet.has(gx + "," + gy) ? { x: gx, y: gy } : advNearestOpen({ w, h }, openSet, gx, gy);
      if (!spot) continue;
      if (landmarks.some(l => l.x === spot.x && l.y === spot.y)) continue;
      // не ставим памятник на клетку, уже занятую шахтой/бродягой/объектом
      const occupied = mines.some(m => m.x === spot.x && m.y === spot.y) ||
        wanderers.some(w2 => w2.x === spot.x && w2.y === spot.y) ||
        objects.some(o => o.x === spot.x && o.y === spot.y);
      if (occupied) continue;
      landmarks.push({ locId: loc.id, x: spot.x, y: spot.y, cleared: false });
    }
  }

  const a = {
    seed, w, h, tiles, towns, mines, wanderers, objects, landmarks,
    heroGi: gi, heroX: towns[0].x, heroY: towns[0].y, prevX: towns[0].x, prevY: towns[0].y,
    heroHp: 0, week: 1, weekTs: Date.now(),
    kills: 0, steps: 0, captured: 0,
    log: [{ who: "sys", text: `🗺️ Карта приключений создана. Столица «${towns[0].name}» ждёт героя. Города дают доход и войска, шахты — еженедельную добычу.` }],
    combat: null,
  };
  const g0 = s.generals[gi];
  a.heroHp = generalCombatStats(s, g0).maxHp;
  advReveal(a, a.heroX, a.heroY, ADV_VISION);
  s.adventure = a;
  return { ok: true, a };
}

/* ================= ТУМАН ВОЙНЫ ================= */
function advReveal(a, x, y, radius) {
  radius = radius == null ? ADV_VISION : radius;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (Math.abs(dx) + Math.abs(dy) > radius) continue;
      const t = advTile(a, x + dx, y + dy);
      if (t) t.rev = true;
    }
  }
  // города раскрываются, когда их клетка стала известна
  for (const town of a.towns || []) {
    const t = advTile(a, town.x, town.y);
    if (t && t.rev) town.discovered = true;
  }
}

/* ================= НЕДЕЛЬНЫЙ ЦИКЛ ================= */
function advTick(s) {
  const a = s.adventure;
  if (!a) return null;
  const now = Date.now();
  if (now - (a.weekTs || now) < ADV_WEEK_MS) return null;
  a.week = (a.week || 1) + 1;
  a.weekTs = now;
  const parts = [];

  // Шахты игрока копят добычу (кап — 2 недели)
  let mineGold = 0, mineRes = 0;
  for (const m of a.mines) {
    if (m.owner !== "player") continue;
    const prod = m.kind === "gold" ? 150 * m.tier : 100 * m.tier;
    m.stock = Math.min((m.stock || 0) + prod, prod * 2);
    if (m.kind === "gold") mineGold += prod; else mineRes++;
  }
  // Доход обнаруженных городов
  let income = 0;
  for (const t of a.towns) if (t.discovered) income += t.income || 0;
  if (income > 0) { s.res.gold = (s.res.gold || 0) + income; parts.push(`💰+${income} доход городов`); }
  if (mineGold > 0 || mineRes > 0) parts.push(`⛏️ шахты копят: ${mineGold ? `💰${mineGold}` : ""}${mineRes ? ` ресурс×${mineRes}` : ""}`);

  // Стоки монстров растут
  for (const w of a.wanderers) if (w.alive) w.count = Math.min(6, (w.count || 2) + 1);

  // До 2 погибших бродяг возрождаются вдалеке от героя
  const dead = a.wanderers.filter(w => !w.alive);
  let reborn = 0;
  for (const w of dead) {
    if (reborn >= 2) break;
    for (let att = 0; att < 30; att++) {
      const x = Math.floor(Math.random() * a.w), y = Math.floor(Math.random() * a.h);
      const t = advTile(a, x, y);
      if (!t || !advPassable(t.t) || advTownAt(a, x, y) || t.t === "river") continue;
      if (Math.abs(x - a.heroX) + Math.abs(y - a.heroY) < 8) continue;
      if (a.wanderers.some(o => o.alive && o.x === x && o.y === y)) continue;
      w.x = x; w.y = y; w.alive = true; w.count = 2; reborn++;
      break;
    }
  }
  if (reborn) parts.push(`👹 забрели ${reborn} новых чудовищ`);

  // Колодцы обновляются
  for (const o of a.objects) if (ADV_OBJECTS[o.type] && ADV_OBJECTS[o.type].weekly) o.weekUsed = 0;

  a.log.push({ who: "sys", text: `📅 Неделя ${a.week}: ${parts.join(" · ") || "тишина в землях"}. Заходите в шахты за добычей и в города за войском.` });
  return { week: a.week, income, parts };
}

/* ================= БОЙ ================= */
function advCombatStart(s, enemy, source) {
  const a = s.adventure;
  if (!a) return { ok: false, why: "Карта не активна" };
  const g = s.generals[a.heroGi];
  if (!g || !g.alive) return { ok: false, why: "Герой недоступен" };
  const cs = generalCombatStats(s, g);
  a.combat = {
    enemy, source: source || null,
    gen: {
      hp: Math.max(1, Math.min(cs.maxHp, a.heroHp || cs.maxHp)), maxHp: cs.maxHp,
      mp: cs.maxMp, maxMp: cs.maxMp, atk: cs.atk, def: cs.def,
      luck: cs.luck || 0, morale: cs.morale || 0, defending: false, buffs: [],
    },
    log: [{ who: "sys", text: `${enemy.icon} ${enemy.name}${enemy.count > 1 ? ` (стак ×${enemy.count})` : ""} преграждает путь!` }],
    over: false,
  };
  a.log.push({ who: "sys", text: `⚔️ Бой: ${enemy.icon} ${enemy.name}!` });
  return { ok: true, event: "combat", enemy };
}

/* Награда за зачистку локации-памятника (как в worldmap). */
function advGrantLocReward(s, loc) {
  const rw = (typeof locReward === "function") ? locReward(loc.tier) : null;
  if (!rw) return [];
  const parts = [];
  const gold = rw.gold[0] + Math.floor(Math.random() * (rw.gold[1] - rw.gold[0] + 1));
  s.res.gold = (s.res.gold || 0) + gold;
  parts.push(`💰+${gold}`);
  for (const [k, v] of Object.entries(rw.res || {})) { s.res[k] = (s.res[k] || 0) + v; parts.push(`${RES_ICON[k] || ""}+${v}`); }
  addGeneralXp(s, rw.xp || 0);
  parts.push(`✨+${rw.xp || 0} оп.`);
  for (const [pid, n] of Object.entries(rw.potions || {})) {
    s.potions = s.potions || { hp: 0, mp: 0 };
    s.potions[pid] = (s.potions[pid] || 0) + n;
    parts.push(`🧪+${n}`);
  }
  if (Math.random() < (rw.artChance || 0)) {
    const aid = rollArtifact(artifactPoolForTier(rw.artTier || 2));
    s.artifacts = s.artifacts || {};
    grantArtifact(s, aid);
    const art = (typeof ARTIFACTS !== "undefined") && ARTIFACTS.find(x => x.id === aid);
    parts.push(`🏺${art ? art.name : aid}`);
  }
  if (Math.random() < (rw.equipChance || 0)) {
    const pool = dungeonEquipPool(2);
    const eid = pool[Math.floor(Math.random() * pool.length)];
    s.equipBag = s.equipBag || [];
    s.equipBag.push(eid);
    const eq = (typeof EQUIP_ITEMS !== "undefined") && EQUIP_ITEMS.find(x => x.id === eid);
    parts.push(`⚔️${eq ? eq.name : eid}`);
  }
  return parts;
}

function advCombatAction(s, action, payload) {
  payload = payload || {};
  const a = s.adventure;
  if (!a) return { ok: false, why: "Карта не активна" };
  const combat = a.combat;
  if (!combat || combat.over) return { ok: false, why: "Нет активного боя" };
  const g = s.generals[a.heroGi];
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
    a.combat = null;
    a.heroX = a.prevX; a.heroY = a.prevY;
    a.heroHp = stats.hp;
    a.log.push({ who: "sys", text: "🏃 Герой отступил — враг остался на пути." });
    return { ok: true, event: "flee" };
  } else {
    return { ok: false, why: "Неизвестное действие" };
  }

  // Враг повержен?
  if (enemy.hp <= 0) {
    log.push({ who: "sys", text: `${enemy.icon} ${enemy.name} повержен!` });
    const src = combat.source || {};
    const cs = generalCombatStats(s, g);
    if (src.type === "wanderer") {
      const w = a.wanderers.find(x => x.id === src.id);
      if (w) w.alive = false;
      a.kills = (a.kills || 0) + 1;
      const gold = 25 + (enemy.tier || 2) * 12 + (w ? w.count : 2) * 10;
      s.res.gold = (s.res.gold || 0) + gold;
      const resKeys = ["wood", "stone", "iron", "food"];
      const rk = resKeys[Math.floor(Math.random() * resKeys.length)];
      const rv = 15 + (w ? w.count : 2) * 8;
      s.res[rk] = (s.res[rk] || 0) + rv;
      addGeneralXp(s, 8 + (w ? w.count : 2) * 3);
      log.push({ who: "sys", text: `🎒 Добыча: 💰+${gold}, ${RES_ICON[rk]}+${rv}` });
    } else if (src.type === "guard") {
      const m = a.mines.find(x => x.id === src.id);
      if (m) {
        if (m.guard) m.guard.alive = false;
        m.owner = "player";
        a.captured = (a.captured || 0) + 1;
        const gold = 40 + m.tier * 25;
        s.res.gold = (s.res.gold || 0) + gold;
        addGeneralXp(s, 10 + m.tier * 5);
        log.push({ who: "sys", text: `⛏️ Шахта захвачена! 💰+${gold}. Добыча будет копиться еженедельно.` });
      }
    } else if (src.type === "pandora") {
      const o = a.objects.find(x => x.id === src.id);
      if (o) o.used = true;
      const resKeys = ["wood", "stone", "iron", "food"];
      const parts = [];
      for (let i = 0; i < 2; i++) {
        const rk = resKeys[Math.floor(Math.random() * resKeys.length)];
        const rv = 120 + Math.floor(Math.random() * 200);
        s.res[rk] = (s.res[rk] || 0) + rv;
        parts.push(`${RES_ICON[rk]}+${rv}`);
      }
      const gold = 100 + Math.floor(Math.random() * 180);
      s.res.gold = (s.res.gold || 0) + gold;
      parts.push(`💰+${gold}`);
      addGeneralXp(s, 15);
      log.push({ who: "sys", text: `📦 Ящик Пандоры раскрыт: ${parts.join(" ")}` });
    } else if (src.type === "landmark") {
      const lm = a.landmarks.find(x => x.locId === src.locId);
      if (lm) lm.cleared = true;
      const loc = (typeof worldLocById === "function") ? worldLocById(src.locId) : null;
      const parts = loc ? advGrantLocReward(s, loc) : [];
      log.push({ who: "sys", text: `🏆 «${loc ? loc.name : "Локация"}» зачищена: ${parts.join(" ") || "пусто"}` });
    }
    // победный регенер + сохранение HP героя
    a.heroHp = Math.min(cs.maxHp, stats.hp + Math.round(cs.maxHp * 0.15));
    a.combat = null;
    combat.over = true; combat.result = "win"; combat.log = log;
    return { ok: true, event: "combatWin", log };
  }

  // Ход врага
  let reduction = 0;
  if (stats.defending) reduction = Math.max(reduction, 0.5);
  for (const b of stats.buffs) if (b.type === "def") reduction = Math.max(reduction, b.power);
  reduction = Math.min(0.75, reduction);
  let edmg = Math.max(1, Math.round(enemy.atk * (0.85 + Math.random() * 0.3) - stats.def * 0.6));
  edmg = Math.max(1, Math.round(edmg * (1 - reduction)));
  stats.hp = Math.max(0, stats.hp - edmg);
  log.push({ who: "enemy", text: `${enemy.icon} ${enemy.name} бьёт в ответ: ${edmg} урона${reduction > 0 ? " (блок!)" : ""}` });

  // Поражение: отступление в ближайший город (постоянный мир — без пермасмерти)
  if (stats.hp <= 0) {
    const town = advNearestTown(a, a.heroX, a.heroY);
    if (town) { a.heroX = town.x; a.heroY = town.y; }
    a.heroHp = Math.max(1, Math.round(generalCombatStats(s, g).maxHp * 0.5));
    const lost = Math.floor((s.res.gold || 0) * 0.15);
    s.res.gold = Math.max(0, (s.res.gold || 0) - lost);
    a.log.push({ who: "sys", text: `💀 ${g.name} отбит и доставлен в ${town ? `«${town.name}»` : "город"}. Потеряно 💰${lost}. Герой жив — мир постоянный.` });
    combat.over = true; combat.result = "lose"; combat.log = log;
    a.combat = null;
    return { ok: true, event: "combatLose", log };
  }

  stats.defending = false;
  stats.buffs = (stats.buffs || []).filter(b => { b.turns--; return b.turns > 0; });
  stats.mp = Math.min(stats.maxMp, stats.mp + 6);
  a.heroHp = stats.hp;

  combat.log = log;
  return { ok: true, log };
}

function advNearestTown(a, x, y) {
  let best = null, bd = 1e9;
  for (const t of a.towns) {
    const d = Math.abs(t.x - x) + Math.abs(t.y - y);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

/* ================= ХОД ГЕРОЯ ================= */
function advStep(s, x, y) {
  const a = s.adventure;
  if (!a) return { ok: false, why: "Карта не активна" };
  if (a.combat) return { ok: false, why: "Идёт бой — сначала одолейте врага" };
  const dist = Math.abs(x - a.heroX) + Math.abs(y - a.heroY);
  if (dist !== 1) return { ok: false, why: "Только на соседнюю клетку" };
  const tile = advTile(a, x, y);
  if (!tile) return { ok: false, why: "За пределами карты" };
  const cost = ADV_TERRAIN[tile.t].cost;
  if (cost < 0) return { ok: false, why: `${ADV_TERRAIN[tile.t].name}: непроходимо` };
  if ((s.energy || 0) < cost) return { ok: false, why: `Не хватает энергии: нужно ⚡${cost}`, need: cost };

  s.energy = (s.energy || 0) - cost;
  s.lastEnergy = Date.now();
  a.steps = (a.steps || 0) + 1;
  a.prevX = a.heroX; a.prevY = a.heroY;
  a.heroX = x; a.heroY = y;
  advReveal(a, x, y, ADV_VISION);

  const town = advTownAt(a, x, y);
  if (town && !town.discovered) {
    town.discovered = true;
    a.log.push({ who: "sys", text: `🏰 Обнаружен город «${town.name}»! Доход 💰${town.income}/нед.` });
  }

  // Бродячий монстр
  const w = a.wanderers.find(o => o.alive && o.x === x && o.y === y);
  if (w) return advCombatStart(s, advWandererEnemy(w), { type: "wanderer", id: w.id });

  // Шахта
  const m = a.mines.find(o => o.x === x && o.y === y);
  if (m) {
    if (m.guard && m.guard.alive) {
      const enemy = advWandererEnemy({ monsterId: m.guard.monsterId, count: m.guard.count });
      enemy.boss = true;
      return advCombatStart(s, enemy, { type: "guard", id: m.id });
    }
    if (m.owner !== "player") {
      m.owner = "player";
      a.captured = (a.captured || 0) + 1;
      const text = `⛏️ Шахта «${m.kind === "gold" ? "золотая" : RES_ICON[m.res] + " " + m.res}» (тир ${m.tier}) захвачена!`;
      a.log.push({ who: "sys", text });
      return { ok: true, event: "capture", text };
    }
    if (m.stock > 0) {
      const amount = m.stock;
      if (m.kind === "gold") s.res.gold = (s.res.gold || 0) + amount;
      else s.res[m.res] = (s.res[m.res] || 0) + amount;
      m.stock = 0;
      const text = `⛏️ Добыча шахты: ${m.kind === "gold" ? "💰" : RES_ICON[m.res]}+${amount}`;
      a.log.push({ who: "sys", text });
      return { ok: true, event: "collect", text, amount };
    }
    return { ok: true, event: "move" };
  }

  // Объект
  const o = a.objects.find(ob => ob.x === x && ob.y === y);
  if (o) {
    const def = ADV_OBJECTS[o.type];
    const weekly = def && def.weekly;
    if (weekly ? (o.weekUsed === a.week) : o.used) return { ok: true, event: "move" };
    if (o.type === "treasure") {
      o.used = true;
      const gold = 150 + Math.floor(Math.random() * 350);
      s.res.gold = (s.res.gold || 0) + gold;
      const resKeys = ["wood", "stone", "iron", "food"];
      const parts = [`💰+${gold}`];
      for (let i = 0; i < 2; i++) {
        const rk = resKeys[Math.floor(Math.random() * resKeys.length)];
        const rv = 80 + Math.floor(Math.random() * 120);
        s.res[rk] = (s.res[rk] || 0) + rv;
        parts.push(`${RES_ICON[rk]}+${rv}`);
      }
      const text = `${def.icon} Сокровище: ${parts.join(" ")}`;
      a.log.push({ who: "sys", text });
      return { ok: true, event: "object", text };
    }
    if (o.type === "camp") {
      o.used = true;
      const g = s.generals[a.heroGi];
      const stat = Math.random() < 0.5 ? "atk" : "def";
      g.params[stat] = (g.params[stat] || 0) + 2;
      const text = `${def.icon} Лагерь: ${g.name} — ${stat === "atk" ? "⚔️ атака" : "🛡️ защита"} +2 (навсегда)`;
      a.log.push({ who: "sys", text });
      return { ok: true, event: "object", text };
    }
    if (o.type === "seer") {
      o.used = true;
      const keys = Object.keys(s.artifacts || {}).filter(k => s.artifacts[k] > 0);
      if (keys.length) {
        const aid = keys[Math.floor(Math.random() * keys.length)];
        s.artifacts[aid]--;
        if (s.artifacts[aid] <= 0) delete s.artifacts[aid];
        const gold = 150 + Math.floor(Math.random() * 150);
        s.res.gold = (s.res.gold || 0) + gold;
        addGeneralXp(s, 20);
        const art = (typeof ARTIFACTS !== "undefined") && ARTIFACTS.find(x => x.id === aid);
        const text = `${def.icon} Сепука: артефакт ${art ? art.icon + " " + art.name : aid} → 💰+${gold}, ✨+20 оп.`;
        a.log.push({ who: "sys", text });
        return { ok: true, event: "object", text };
      }
      addGeneralXp(s, 10);
      const text = `${def.icon} Сепука: артефактов нет — только✨+10 оп.`;
      a.log.push({ who: "sys", text });
      return { ok: true, event: "object", text };
    }
    if (o.type === "scholar") {
      o.used = true;
      const sk = (typeof grantRandomSkill === "function") ? grantRandomSkill(s, a.heroGi) : { ok: false };
      if (sk.ok) {
        const text = `${def.icon} Учёный: 📜 ${sk.text}`;
        a.log.push({ who: "sys", text });
        return { ok: true, event: "object", text };
      }
      addGeneralXp(s, 15);
      const text = `${def.icon} Учёный: нет нового знания — ✨+15 оп.`;
      a.log.push({ who: "sys", text });
      return { ok: true, event: "object", text };
    }
    if (o.type === "well") {
      o.weekUsed = a.week;
      const g = s.generals[a.heroGi];
      const cs = generalCombatStats(s, g);
      a.heroHp = cs.maxHp;
      s.energy = Math.min(ENERGY_MAX, (s.energy || 0) + 15);
      s.lastEnergy = Date.now();
      const text = `${def.icon} Колодец: полное исцеление + ⚡+15 (обновляется еженедельно)`;
      a.log.push({ who: "sys", text });
      return { ok: true, event: "object", text };
    }
    if (o.type === "altar") {
      o.used = true;
      s.buffs = s.buffs || {};
      s.buffs.expedition = { atkPct: 10, defPct: 10, until: Date.now() + 2 * 3600 * 1000 };
      addGeneralXp(s, 12);
      const text = `${def.icon} Алтарь: ⚔️+10% 🛡️+10% на 2 часа, ✨+12 оп.`;
      a.log.push({ who: "sys", text });
      return { ok: true, event: "object", text };
    }
    if (o.type === "pandora") {
      o.used = true;
      if (Math.random() < 0.5) {
        const tier = 3 + Math.floor(Math.random() * 3);
        const mon = worldPickMonster(tier);
        const enemy = advWandererEnemy({ monsterId: mon.id, count: 3 });
        enemy.boss = true;
        return advCombatStart(s, enemy, { type: "pandora", id: o.id });
      }
      const resKeys = ["wood", "stone", "iron", "food"];
      const parts = [];
      for (let i = 0; i < 2; i++) {
        const rk = resKeys[Math.floor(Math.random() * resKeys.length)];
        const rv = 150 + Math.floor(Math.random() * 200);
        s.res[rk] = (s.res[rk] || 0) + rv;
        parts.push(`${RES_ICON[rk]}+${rv}`);
      }
      const gold = 100 + Math.floor(Math.random() * 150);
      s.res.gold = (s.res.gold || 0) + gold;
      parts.push(`💰+${gold}`);
      addGeneralXp(s, 10);
      const text = `📦 Ящик Пандоры: ${parts.join(" ")}`;
      a.log.push({ who: "sys", text });
      return { ok: true, event: "object", text };
    }
  }

  // Локация-памятник
  const lm = a.landmarks.find(l => l.x === x && l.y === y && !l.cleared);
  if (lm) {
    const loc = (typeof worldLocById === "function") ? worldLocById(lm.locId) : null;
    if (loc) {
      if (loc.kind === "combat") {
        const enemy = worldMakeEnemy(loc.tier, { loc, boss: true });
        const r = advCombatStart(s, enemy, { type: "landmark", locId: loc.id });
        return r;
      }
      lm.cleared = true;
      const text = (typeof applyLocEffect === "function") ? applyLocEffect(s, loc) : `✨ ${loc.icon} «${loc.name}»`;
      a.log.push({ who: "sys", text });
      return { ok: true, event: "object", text };
    }
  }

  if (town) {
    return { ok: true, event: "town", town };
  }
  return { ok: true, event: "move" };
}

/* Авто-path (Дейкстра) от героя до клетки. Возвращает путь БЕЗ стартовой клетки. */
function advPath(s, tx, ty) {
  const a = s.adventure;
  if (!a) return { ok: false, why: "Карта не активна" };
  if (a.combat) return { ok: false, why: "Идёт бой" };
  if (tx < 0 || ty < 0 || tx >= a.w || ty >= a.h) return { ok: false, why: "За пределами карты" };
  if (tx === a.heroX && ty === a.heroY) return { ok: false, why: "Герой уже здесь" };
  const start = a.heroX + "," + a.heroY;
  const target = tx + "," + ty;
  const dist = { [start]: 0 }, prev = {};
  const pq = [[0, a.heroX, a.heroY]];
  while (pq.length) {
    pq.sort((p, q) => p[0] - q[0]);
    const [d, x, y] = pq.shift();
    const k = x + "," + y;
    if (d > (dist[k] ?? 1e9)) continue;
    if (k === target) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
      const tile = a.tiles[ny][nx];
      const c = ADV_TERRAIN[tile.t].cost;
      if (c < 0) continue;
      const nd = d + c, nk = nx + "," + ny;
      if (nd < (dist[nk] ?? 1e9)) { dist[nk] = nd; prev[nk] = k; pq.push([nd, nx, ny]); }
    }
  }
  if (dist[target] == null) return { ok: false, why: "Путь не найден — местность непроходима" };
  const path = [];
  let cur = target;
  while (cur && cur !== start) {
    const [px, py] = cur.split(",").map(Number);
    path.push({ x: px, y: py });
    cur = prev[cur];
  }
  path.reverse();
  return { ok: true, path, cost: dist[target] };
}

/* ================= ГОРОДА ================= */
function advTownUnits(s, town) {
  if (!town) return [];
  if (town.faction === "free") return UNITS.map(u => u.id);
  return UNITS.filter(u => u.faction === town.faction).map(u => u.id);
}

function advTownAction(s, action, payload) {
  payload = payload || {};
  const a = s.adventure;
  if (!a) return { ok: false, why: "Карта не активна" };
  if (a.combat) return { ok: false, why: "Идёт бой" };
  const town = advTownAt(a, a.heroX, a.heroY);
  if (!town) return { ok: false, why: "Герой не в городе" };
  const g = s.generals[a.heroGi];
  if (!g || !g.alive) return { ok: false, why: "Герой недоступен" };

  if (action === "rest") {
    const cs = generalCombatStats(s, g);
    a.heroHp = cs.maxHp;
    a.log.push({ who: "sys", text: `💚 ${g.name} отдохнул в «${town.name}»: HP восстановлено.` });
    return { ok: true, event: "rest" };
  }

  if (action === "switch") {
    const ng = s.generals[payload.gi];
    if (!ng || !ng.alive) return { ok: false, why: "Генерал недоступен" };
    if (payload.gi === a.heroGi) return { ok: false, why: "Это и есть текущий герой" };
    a.heroGi = payload.gi;
    a.heroHp = generalCombatStats(s, ng).maxHp;
    a.log.push({ who: "sys", text: `🎖️ В городе герой сменился: теперь ведёт ${ng.name}.` });
    return { ok: true, event: "switch" };
  }

  if (action === "hire") {
    const uid = payload.uid, n = Math.max(1, Math.min(10, payload.n || 1));
    const u = (typeof unitDef === "function") ? unitDef(uid) : UNITS.find(x => x.id === uid);
    if (!u) return { ok: false, why: "Юнит не найден" };
    const allowed = town.faction === "free" || u.faction === town.faction;
    if (!allowed) return { ok: false, why: "Этот город не нанимает такие войска" };
    const mult = town.faction === "free" ? 1.25 : 1;
    const cost = {};
    for (const [res, v] of Object.entries(u.cost)) cost[res] = Math.ceil(v * mult) * n;
    const r = rates(s);
    if (armyPop(s) + u.cap * n > r.popCap) return { ok: false, why: `Не хватает населения (${armyPop(s)}/${r.popCap})` };
    if (!canAfford(s, cost)) return { ok: false, why: "Не хватает ресурсов", cost };
    payCost(s, cost);
    s.army[uid] = (s.army[uid] || 0) + n;
    a.log.push({ who: "sys", text: `⚔️ В «${town.name}» нанято: ${u.name} ×${n}` });
    return { ok: true, event: "hire", cost, n };
  }

  return { ok: false, why: "Неизвестное действие" };
}

/* ================= ОТКРЫТЬ/ЗАКРЫТЬ ================= */
function advEnter(s, gi) {
  if (s.dungeon && !s.dungeon.over) return { ok: false, why: "Генерал в подземелье" };
  if (s.worldMap) return { ok: false, why: "Идёт исследование карты мира" };
  if (s.dungeonMap) return { ok: false, why: "Идёт карта подземелья" };
  if (!s.adventure) {
    const r = genAdventure(s);
    if (!r.ok) return r;
  }
  const a = s.adventure;
  advTick(s);
  // валидный герой?
  let hg = s.generals[a.heroGi];
  if (!hg || !hg.alive) {
    const next = (s.generals || []).findIndex(x => x.alive);
    if (next < 0) return { ok: false, why: "Нет живых генералов" };
    a.heroGi = next;
    a.heroHp = generalCombatStats(s, s.generals[next]).maxHp;
  }
  if (gi != null) {
    const g = s.generals[gi];
    if (!g || !g.alive) return { ok: false, why: "Генерал недоступен" };
    a.heroGi = gi;
    a.heroHp = generalCombatStats(s, g).maxHp;
  }
  return { ok: true, a };
}

function advSummary(s) {
  const a = s.adventure;
  if (!a) return null;
  const g = s.generals[a.heroGi];
  const cs = g ? generalCombatStats(s, g) : { maxHp: 0, maxMp: 0 };
  return {
    week: a.week || 1,
    daysLeft: advWeekInfo(a).daysLeft,
    heroName: g ? g.name : "—",
    hp: a.heroHp || 0, maxHp: cs.maxHp,
    kills: a.kills || 0, captured: a.captured || 0, steps: a.steps || 0,
    towns: a.towns.filter(t => t.discovered).length, townsTotal: a.towns.length,
    mines: a.mines.filter(m => m.owner === "player").length, minesTotal: a.mines.length,
    inCombat: !!a.combat,
    onTown: !!advTownAt(a, a.heroX, a.heroY),
    energy: s.energy || 0,
  };
}