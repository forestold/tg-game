// Карта приключений (adventure.js): генерация, ход, туман войны, шахты, города,
// недельный цикл, объекты, бои, поражение/отступление, персистентность.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const base = path.resolve(__dirname, "..");
const sandbox = {
  console,
  localStorage: (() => { const st = {}; return { getItem: k => st[k] ?? null, setItem: (k, v) => st[k] = v, removeItem: k => delete st[k] }; })(),
  Date, Math, JSON, Object, Array, parseInt, parseFloat, isNaN, setInterval: () => 0, clearInterval: () => {},
};
vm.createContext(sandbox);
for (const f of ["data.js", "hero.js", "state.js", "logic.js", "dungeonmap.js", "worldmap.js", "adventure.js"]) {
  vm.runInContext(fs.readFileSync(path.join(base, "js", f), "utf8"), sandbox, { filename: f });
}
const g = (name) => vm.runInContext(name, sandbox);
const run = (code) => vm.runInContext(code, sandbox);
const advPassable = g("advPassable");

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) pass++;
  else { fail++; console.log("  FAIL:", name); }
}

// Слияние "на месте", чтобы ссылки на объекты в тестах оставались валидными
function merge(dst, src) {
  for (const k of Object.keys(src)) {
    const v = src[k];
    if (Array.isArray(v)) {
      if (Array.isArray(dst[k]) && dst[k].length === v.length) {
        v.forEach((el, i) => {
          if (el && typeof el === "object" && dst[k][i] && typeof dst[k][i] === "object") merge(dst[k][i], el);
          else dst[k][i] = el;
        });
      } else dst[k] = v;
    } else if (v && typeof v === "object" && !Array.isArray(v) && dst[k] && typeof dst[k] === "object" && !Array.isArray(dst[k])) merge(dst[k], v);
    else dst[k] = v;
  }
}
function withState(s, code) {
  run(`globalThis.STATE = ${JSON.stringify(s)}`);
  const out = run(`(function(){ ${code} })()`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  return out;
}
function strongState(faction) {
  const s = run(`newState('Тест','${faction || "kageri"}')`);
  s.res.wood = 999999; s.res.stone = 999999; s.res.iron = 999999; s.res.food = 999999; s.res.gold = 999999;
  s.generals.push({
    name: "Тестер", title: "Испытатель", rarity: "epic", faction: faction || "kageri", lvl: 50, xp: 4900, alive: true,
    params: { atk: 500, def: 200, cmdAtk: 50, cmdDef: 50, medicine: 50, career: 50, war: 50 }, equip: {}, history: [],
  });
  s.generals.push({
    name: "Второй", title: "Резерв", rarity: "rare", faction: faction || "kageri", lvl: 20, xp: 100, alive: true,
    params: { atk: 50, def: 50, cmdAtk: 20, cmdDef: 20, medicine: 20, career: 20, war: 20 }, equip: {}, history: [],
  });
  return s;
}
function adjacentOpen(a, x, y) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
    if (advPassable(a.tiles[ny][nx].t)) return { x: nx, y: ny };
  }
  return null;
}
function ADV_TERRAIN_COST(t) {
  return { road: 1, plains: 1, forest: 1, hills: 2, sand: 2, snow: 2, swamp: 3, volcano: 2 }[t];
}

// ============ 1. ГЕНЕРАЦИЯ ============
{
  const s = strongState("kageri");
  const r = run(`(function(){ globalThis.STATE = ${JSON.stringify(s)}; return genAdventure(STATE); })()`);
  check("генерация ok", r.ok === true);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  check("размер карты 24x18", a.w === 24 && a.h === 18);
  check("7 городов", a.towns.length === 7);
  check("столица игрока — town_0", a.towns[0].faction === s.faction && a.towns[0].income === 120);
  check("вольный город есть", a.towns.filter(t => t.faction === "free").length === 1);
  check("14 шахт", a.mines.length === 14);
  check("5 золотых шахт", a.mines.filter(m => m.kind === "gold").length === 5);
  check("26 бродяг", a.wanderers.length === 26);
  check("20 объектов", a.objects.length === 20);
  check("памятники >= 10", a.landmarks.length >= 10);
  check("герой в столице", a.heroX === a.towns[0].x && a.heroY === a.towns[0].y);
  check("heroHp > 0", a.heroHp > 0);
  check("туман: стартовая клетка открыта", a.tiles[a.heroY][a.heroX].rev === true);
  const dFar = Math.abs(0 - a.heroX) + Math.abs(0 - a.heroY);
  if (dFar > 2) check("туман: дальние клетки скрыты", a.tiles[0][0].rev === false);
  const reach = withState(s, `
    var a = STATE.adventure, seen = new Set([a.heroX+","+a.heroY]), q = [[a.heroX, a.heroY]];
    while (q.length) { var p = q.shift();
      for (var d of [[1,0],[-1,0],[0,1],[0,-1]]) { var nx=p[0]+d[0], ny=p[1]+d[1];
        if (nx<0||ny<0||nx>=a.w||ny>=a.h) continue; var k=nx+","+ny;
        if (seen.has(k)||!advPassable(a.tiles[ny][nx].t)) continue; seen.add(k); q.push([nx,ny]); } }
    return a.towns.every(t => seen.has(t.x+","+t.y));`);
  check("все города достижимы", reach === true);
  const onPassable = withState(s, `var a = STATE.adventure;
    var ok = m => advPassable(a.tiles[m.y][m.x].t);
    return a.mines.every(ok) && a.wanderers.every(ok) && a.objects.every(ok) && a.landmarks.every(ok);`);
  check("весь контент на проходимых клетках", onPassable === true);
  check("шахты тир>=2 с охраной", withState(s, `return STATE.adventure.mines.filter(m=>m.tier>=2).every(m=>m.guard&&m.guard.alive)`));
  check("шахты тир1 без охраны", withState(s, `return STATE.adventure.mines.filter(m=>m.tier===1).every(m=>!m.guard)`));
  check("бродяги: count 2..4", withState(s, `return STATE.adventure.wanderers.every(w=>w.count>=2&&w.count<=4)`));
  check("на карте есть дороги", withState(s, `return STATE.adventure.tiles.flat().some(t=>t.t==="road")`));
  check("бродяги: monsterId задан", withState(s, `return STATE.adventure.wanderers.every(w=>typeof w.monsterId==="string"&&w.monsterId.length>0)`));
}

// ============ 2. advOpen / блокировки ============
{
  const s = strongState("kageri");
  check("advOpen без карты — создаёт", withState(s, `return advEnter(STATE)`).ok === true);
  s.dungeon = { over: false };
  check("advOpen в подземелье — отказ", withState(s, `return advEnter(STATE)`).ok === false);
  s.dungeon = null;
  s.worldMap = { x: 1 };
  check("advOpen на карте мира — отказ", withState(s, `return advEnter(STATE)`).ok === false);
  s.worldMap = null;
  check("advOpen повторно — та же карта", withState(s, `return advEnter(STATE)`).ok === true);
  const s2 = run(`newState('П','kageri')`);
  check("без генералов — отказ", withState(s2, `return advEnter(STATE)`).ok === false);
}

// ============ 3. ХОД: стоимость, энергия, непроходимое ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let stepped = false;
  s.energy = 100;
  for (const [dx, dy] of dirs) {
    const nx = a.heroX + dx, ny = a.heroY + dy;
    if (nx < 0 || ny < 0 || nx >= a.w || ny >= a.h) continue;
    const t = a.tiles[ny][nx];
    if (!advPassable(t.t)) continue;
    const before = s.energy;
    const r = withState(s, `return advStep(STATE, ${nx}, ${ny})`);
    check(`шаг на ${t.t}: ok`, r.ok === true);
    check(`шаг на ${t.t}: энергия = стоимость (${ADV_TERRAIN_COST(t.t)})`, before - s.energy === ADV_TERRAIN_COST(t.t));
    stepped = true;
    break;
  }
  check("шаг вообще произошёл", stepped);
  let blockedChecked = false;
  for (let y = 0; y < a.h && !blockedChecked; y++) for (let x = 0; x < a.w && !blockedChecked; x++) {
    if (advPassable(a.tiles[y][x].t)) continue;
    const spot = adjacentOpen(a, x, y);
    if (!spot) continue;
    s.adventure.heroX = spot.x; s.adventure.heroY = spot.y; s.energy = 100;
    const r = withState(s, `return advStep(STATE, ${x}, ${y})`);
    check("непроходимо: отказ", r.ok === false && /непроходимо/.test(r.why));
    blockedChecked = true;
  }
  if (!blockedChecked) check("непроходимо: отказ (клеток нет — пропуск)", true);
  s.energy = 0;
  const spotE = adjacentOpen(a, a.heroX, a.heroY);
  if (spotE) {
    const rNoE = withState(s, `return advStep(STATE, ${spotE.x}, ${spotE.y})`);
    check("нет энергии — отказ", rNoE.ok === false);
  }
  s.energy = 100;
  const rFar = withState(s, `return advStep(STATE, STATE.adventure.heroX+5, STATE.adventure.heroY)`);
  check("далёкая клетка — отказ", rFar.ok === false);
  const w = s.adventure.wanderers.find(x => x.alive);
  const spotW = w && adjacentOpen(a, w.x, w.y);
  if (spotW) {
    s.adventure.heroX = spotW.x; s.adventure.heroY = spotW.y; s.energy = 100;
    withState(s, `return advStep(STATE, ${w.x}, ${w.y})`);
    if (s.adventure.combat) {
      const rC = withState(s, `return advStep(STATE, STATE.adventure.heroX, STATE.adventure.heroY+1)`);
      check("во время боя шаги запрещены", rC.ok === false);
    }
  }
}

// ============ 4. ПОИСК ПУТИ ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  const res = withState(s, `return advPath(STATE, STATE.adventure.heroX+3, STATE.adventure.heroY)`);
  check("advPath: ok или отказ", res.ok === true || /не найден/.test(res.why));
  if (res.ok) {
    let ok = true, prev = { x: a.heroX, y: a.heroY }, cost = 0;
    for (const p of res.path) {
      if (Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y) !== 1) { ok = false; break; }
      if (!advPassable(a.tiles[p.y][p.x].t)) { ok = false; break; }
      cost += ADV_TERRAIN_COST(a.tiles[p.y][p.x].t);
      prev = p;
    }
    check("advPath: шаги соседние и проходимые", ok);
    check("advPath: стоимость совпадает", res.cost === cost);
  }
  check("advPath: за границей — отказ", withState(s, `return advPath(STATE, -5, 5)`).ok === false);
}

// ============ 5. ШАХТЫ: захват, охрана, добыча, недельный цикл ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  const m1 = a.mines.find(m => !m.guard);
  const spot = adjacentOpen(a, m1.x, m1.y);
  check("у шахты есть подход", spot !== null);
  if (spot) {
    a.heroX = spot.x; a.heroY = spot.y; s.energy = 100;
    const r = withState(s, `return advStep(STATE, ${m1.x}, ${m1.y})`);
    check("захват шахты (без охраны)", r.ok && r.event === "capture");
    check("шахта теперь игрока", m1.owner === "player");
  }
  const prod = m1.kind === "gold" ? 150 * m1.tier : 100 * m1.tier;
  a.weekTs = Date.now() - 8 * 24 * 3600 * 1000;
  const goldBefore = s.res.gold;
  const tick = withState(s, `return advTick(STATE)`);
  check("advTick: неделя 2", tick && tick.week === 2);
  check("шахта копит добычу", m1.stock === prod);
  check("доход столицы начислен (+120)", s.res.gold >= goldBefore + 120);
  const resBefore = m1.kind === "gold" ? 0 : s.res[m1.res];
  a.heroX = spot.x; a.heroY = spot.y; s.energy = 100;
  const r2 = withState(s, `return advStep(STATE, ${m1.x}, ${m1.y})`);
  check("сбор добычи", r2.ok && r2.event === "collect" && r2.amount === prod);
  if (m1.kind === "gold") check("золото в казне", s.res.gold >= goldBefore + 120 + prod);
  else check("ресурс в казне", s.res[m1.res] === resBefore + prod);
  check("склад пуст", m1.stock === 0);
  const m2 = a.mines.find(m => m.guard);
  const spot2 = m2 && adjacentOpen(a, m2.x, m2.y);
  if (m2 && spot2) {
    a.heroX = spot2.x; a.heroY = spot2.y; s.energy = 100;
    const r3 = withState(s, `return advStep(STATE, ${m2.x}, ${m2.y})`);
    check("охрана: бой начался", r3.ok && r3.event === "combat");
    check("бой: источник guard", a.combat.source.type === "guard" && a.combat.source.id === m2.id);
    let guard = 0;
    while (a.combat && guard++ < 50) withState(s, `return advCombatAction(STATE, "attack")`);
    check("бой с охраной закончился", !a.combat);
    check("шахта захвачена после боя", m2.owner === "player" && m2.guard.alive === false);
  }
}

// ============ 6. НЕДЕЛЬНЫЙ ЦИКЛ: рост бродяг, капы ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  const w0 = a.wanderers.find(w => w.alive);
  const countBefore = w0.count;
  a.weekTs = Date.now() - 8 * 24 * 3600 * 1000;
  withState(s, `return advTick(STATE)`);
  check("бродяга вырос на +1", w0.count === Math.min(6, countBefore + 1));
  const w1 = a.wanderers.find(w => w.alive);
  const c2 = w1.count;
  const tick2 = withState(s, `return advTick(STATE)`);
  check("тик без недели — null", tick2 === null);
  check("сток не изменился", w1.count === c2);
  for (let i = 0; i < 12; i++) { a.weekTs = Date.now() - 8 * 24 * 3600 * 1000; withState(s, `return advTick(STATE)`); }
  check("бродяги не выше капа 6", a.wanderers.filter(w => w.alive).every(w => w.count <= 6));
  check("кто-то достиг капа 6", a.wanderers.some(w => w.alive && w.count === 6));
  const own = a.mines.find(m => m.owner === "player");
  if (own) {
    for (let i = 0; i < 5; i++) { a.weekTs = Date.now() - 8 * 24 * 3600 * 1000; withState(s, `return advTick(STATE)`); }
    const cap = (own.kind === "gold" ? 150 : 100) * own.tier * 2;
    check("склад шахты <= 2x добычи", own.stock <= cap);
  }
}

// ============ 7. ОБЪЕКТЫ ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  const stepTo = (o) => {
    const spot = adjacentOpen(a, o.x, o.y);
    if (!spot) return null;
    a.heroX = spot.x; a.heroY = spot.y; s.energy = 100;
    return withState(s, `return advStep(STATE, ${o.x}, ${o.y})`);
  };
  const tr = a.objects.find(o => o.type === "treasure");
  const goldBefore = s.res.gold;
  const r1 = stepTo(tr);
  check("сокровище: ok", r1 && r1.ok && r1.event === "object");
  check("сокровище: золото выдано", s.res.gold > goldBefore);
  check("сокровище: использовано", tr.used === true);
  const goldB2 = s.res.gold;
  const r1b = stepTo(tr);
  check("сокровище повторно: без золота", r1b && r1b.ok && s.res.gold === goldB2);
  const camp = a.objects.find(o => o.type === "camp");
  const sumBefore = s.generals[0].params.atk + s.generals[0].params.def;
  const r2 = stepTo(camp);
  check("лагерь: ok", r2 && r2.ok);
  check("лагерь: +2 к параметру", s.generals[0].params.atk + s.generals[0].params.def === sumBefore + 2);
  const well = a.objects.find(o => o.type === "well");
  a.heroHp = 1; s.energy = 10;
  const r3 = stepTo(well);
  check("колодец: ok", r3 && r3.ok);
  check("колодец: HP восстановлено", a.heroHp > 1);
  check("колодец: +энергия", s.energy > 10);
  const r3b = stepTo(well);
  check("колодец в той же неделе: без эффекта", r3b && r3b.event === "move");
  const altar = a.objects.find(o => o.type === "altar");
  const r4 = stepTo(altar);
  check("алтарь: ok", r4 && r4.ok);
  check("алтарь: бафф экспедиции", !!(s.buffs && s.buffs.expedition));
  const sch = a.objects.find(o => o.type === "scholar");
  const xpBefore = s.generals[0].xp;
  const r5 = stepTo(sch);
  check("учёный: ok", r5 && r5.ok);
  check("учёный: навык или опыт", Object.keys(s.generals[0].skills || {}).length > 0 || s.generals[0].xp > xpBefore);
  const seer = a.objects.find(o => o.type === "seer");
  s.artifacts = {};
  const xpB2 = s.generals[0].xp;
  const r6 = stepTo(seer);
  check("сепука: ok", r6 && r6.ok);
  check("сепука: +опыт без артефактов", s.generals[0].xp > xpB2);
}

// ============ 8. БОЙ: победа над бродягой ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  const w = a.wanderers.find(x => x.alive);
  const spot = adjacentOpen(a, w.x, w.y);
  a.heroX = spot.x; a.heroY = spot.y; s.energy = 100;
  const goldBefore = s.res.gold;
  const killsBefore = a.kills || 0;
  const r = withState(s, `return advStep(STATE, ${w.x}, ${w.y})`);
  check("бродяга: бой начался", r.ok && r.event === "combat");
  check("бренд врага — wild", a.combat.enemy.wild === true);
  check("источник — wanderer", a.combat.source.type === "wanderer");
  let guard = 0;
  while (a.combat && guard++ < 60) withState(s, `return advCombatAction(STATE, "attack")`);
  check("бой закончился", !a.combat);
  check("бродяга мёртв", w.alive === false);
  check("килл засчитан", a.kills === killsBefore + 1);
  check("золото получено", s.res.gold > goldBefore);
  check("heroHp сохранён", a.heroHp > 0);
}

// ============ 9. БОЙ: поражение → отступление в город ============
{
  const s = run(`newState('Тест','kageri')`);
  s.generals.push({
    name: "Слабак", title: "—", rarity: "common", faction: "kageri", lvl: 1, xp: 0, alive: true,
    params: { atk: 1, def: 1, cmdAtk: 1, cmdDef: 1, medicine: 1, career: 1, war: 1 }, equip: {}, history: [],
  });
  s.res.gold = 1000;
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  const w = a.wanderers.find(x => x.alive);
  const spot = adjacentOpen(a, w.x, w.y);
  a.heroX = spot.x; a.heroY = spot.y; s.energy = 100;
  a.heroHp = 5;
  const maxHp = withState(s, `return generalCombatStats(STATE, STATE.generals[0]).maxHp`);
  const r = withState(s, `return advStep(STATE, ${w.x}, ${w.y})`);
  check("слабак: бой начался", r.ok && r.event === "combat");
  a.combat.enemy.hp = 99999; a.combat.enemy.maxHp = 99999; a.combat.enemy.atk = 9999;
  a.combat.gen.hp = 1;
  const goldBefore = s.res.gold;
  const r2 = withState(s, `return advCombatAction(STATE, "attack")`);
  check("поражение: combatLose", r2.ok && r2.event === "combatLose");
  check("поражение: герой в городе", (() => {
    const t = a.towns.find(t2 => t2.x === a.heroX && t2.y === a.heroY);
    return !!t;
  })());
  check("поражение: HP 50%", a.heroHp === Math.round(maxHp * 0.5));
  check("поражение: золото потеряно", s.res.gold < goldBefore);
  check("поражение: бой закрыт", a.combat === null);
  check("поражение: бродяга жив", w.alive === true);
}

// ============ 10. БЕГСТВО ИЗ БОЯ ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  const w = a.wanderers.find(x => x.alive);
  const spot = adjacentOpen(a, w.x, w.y);
  a.heroX = spot.x; a.heroY = spot.y; s.energy = 100;
  withState(s, `return advStep(STATE, ${w.x}, ${w.y})`);
  check("бой до побега", !!a.combat);
  const px = a.prevX, py = a.prevY;
  const r = withState(s, `return advCombatAction(STATE, "flee")`);
  check("бегство: ok", r.ok && r.event === "flee");
  check("бегство: герой откатился", a.heroX === px && a.heroY === py);
  check("бегство: враг жив", w.alive === true);
  check("бегство: бой закрыт", a.combat === null);
}

// ============ 11. ГОРОДА: отдых, найм, смена героя ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  check("герой в столице", withState(s, `return !!advTownAt(STATE.adventure, STATE.adventure.heroX, STATE.adventure.heroY)`) === true);
  a.heroHp = 1;
  let r = withState(s, `return advTownAction(STATE, "rest")`);
  check("отдых: ok", r.ok);
  check("отдых: полное HP", a.heroHp > 1);
  const uid = withState(s, `return advTownUnits(STATE, STATE.adventure.towns[0])[0]`);
  const armyBefore = s.army[uid] || 0;
  const resBefore = JSON.parse(JSON.stringify(s.res));
  r = withState(s, `return advTownAction(STATE, "hire", { uid: ${JSON.stringify(uid)}, n: 3 })`);
  check("найм: ok", r.ok && r.event === "hire");
  check("найм: +3 в армии", (s.army[uid] || 0) === armyBefore + 3);
  check("найм: ресурсы списаны", Object.keys(resBefore).some(k => s.res[k] < resBefore[k]));
  const foreign = withState(s, `return UNITS.map(u=>u.id).find(id=>{var u=unitDef(id); return u&&u.faction&&u.faction!==STATE.faction})`);
  if (foreign) {
    const rf = withState(s, `return advTownAction(STATE, "hire", { uid: ${JSON.stringify(foreign)}, n: 1 })`);
    check("чужой юнит: отказ", rf.ok === false);
  }
  const free = a.towns.find(t => t.faction === "free");
  if (free) {
    a.heroX = free.x; a.heroY = free.y;
    const fu = withState(s, `return advTownUnits(STATE, STATE.adventure.towns.find(x=>x.faction==="free"))[0]`);
    const fuDef = run(`unitDef(${JSON.stringify(fu)})`);
    const before = JSON.parse(JSON.stringify(s.res));
    const rh = withState(s, `return advTownAction(STATE, "hire", { uid: ${JSON.stringify(fu)}, n: 1 })`);
    check("вольный город: найм ok", rh.ok);
    for (const [k, v] of Object.entries(fuDef.cost)) {
      check(`вольный город: ${k} ×1.25`, s.res[k] === before[k] - Math.ceil(v * 1.25));
    }
  }
  r = withState(s, `return advTownAction(STATE, "switch", { gi: 1 })`);
  check("смена героя: ok", r.ok);
  check("смена героя: heroGi=1", a.heroGi === 1);
  check("смена героя: HP полные", a.heroHp > 1);
  check("смена на себя — отказ", withState(s, `return advTownAction(STATE, "switch", { gi: 1 })`).ok === false);
  const offTown = withState(s, `STATE.adventure.heroX = 0; STATE.adventure.heroY = 0; return advTownAction(STATE, "rest")`);
  check("вне города: отказ", offTown.ok === false);
}

// ============ 12. ПОПУЛЯЦИЯ И ЛИМИТЫ ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const uid = withState(s, `return advTownUnits(STATE, STATE.adventure.towns[0])[0]`);
  let hired = 0;
  for (let i = 0; i < 300; i++) {
    const r = withState(s, `return advTownAction(STATE, "hire", { uid: ${JSON.stringify(uid)}, n: 1 })`);
    if (!r.ok) break;
    hired++;
  }
  const pop = withState(s, `return armyPop(STATE)`);
  const cap = withState(s, `return rates(STATE).popCap`);
  check("лимит населения сработал", pop <= cap);
  check("наём когда-то остановился", hired < 300);
  check("популяция > 0", pop > 0);
}

// ============ 13. ПЕРСИСТЕНТНОСТЬ ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  const back = JSON.parse(JSON.stringify(a));
  check("сериализация: размеры совпадают", back.tiles.length === a.tiles.length && back.towns.length === a.towns.length);
  check("сериализация: герой на месте", back.heroX === a.heroX && back.heroY === a.heroY);
  check("сериализация: туман сохранён", back.tiles[a.heroY][a.heroX].rev === true);
  check("сериализация: шахты/бродяги/объекты", back.mines.length === a.mines.length && back.wanderers.length === a.wanderers.length && back.objects.length === a.objects.length);
  const fresh = run(`newState('П','eizen')`);
  check("newState: adventure === null", fresh.adventure === null);
}

// ============ 14. ПАМЯТНИКИ (WORLD_LOCS) ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const a = s.adventure;
  const combatLm = a.landmarks.find(lm => {
    const loc = run(`worldLocById(${JSON.stringify(lm.locId)})`);
    return loc && loc.kind === "combat";
  });
  if (combatLm) {
    const spot = adjacentOpen(a, combatLm.x, combatLm.y);
    if (spot) {
      a.heroX = spot.x; a.heroY = spot.y; s.energy = 100;
      const r = withState(s, `return advStep(STATE, ${combatLm.x}, ${combatLm.y})`);
      check("памятник-бой: бой начался", r.ok && r.event === "combat");
      check("памятник-бой: источник landmark", a.combat && a.combat.source.type === "landmark");
      let guard = 0;
      while (a.combat && guard++ < 80) withState(s, `return advCombatAction(STATE, "attack")`);
      check("памятник: зачищен", combatLm.cleared === true);
    }
  }
  const utilLm = a.landmarks.find(lm => {
    const loc = run(`worldLocById(${JSON.stringify(lm.locId)})`);
    return loc && loc.kind !== "combat";
  });
  if (utilLm) {
    const spot = adjacentOpen(a, utilLm.x, utilLm.y);
    if (spot) {
      a.heroX = spot.x; a.heroY = spot.y; s.energy = 100;
      const r = withState(s, `return advStep(STATE, ${utilLm.x}, ${utilLm.y})`);
      check("памятник-утилита: ok", r.ok);
      check("памятник-утилита: зачищен", utilLm.cleared === true);
    }
  }
}

// ============ 15. ADV SUMMARY ============
{
  const s = strongState("kageri");
  run(`globalThis.STATE = ${JSON.stringify(s)}; genAdventure(STATE)`);
  merge(s, JSON.parse(run(`JSON.stringify(STATE)`)));
  const sum = withState(s, `return advSummary(STATE)`);
  check("summary: неделя 1", sum.week === 1);
  check("summary: имя героя", typeof sum.heroName === "string" && sum.heroName.length > 0);
  check("summary: столица обнаружена", sum.towns >= 1);
  check("summary: не в бою", sum.inCombat === false);
  check("summary: на городе", sum.onTown === true);
}

console.log(`\nИТОГО: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);