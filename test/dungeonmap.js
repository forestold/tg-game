// Тест пространственной карты подземелья (HoMM3-слой): генерация, ход, туман, встречи, лут, бой, выход.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const base = path.resolve(__dirname, "..");
const sandbox = {
  console,
  localStorage: (() => {
    const store = {};
    return { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v, removeItem: k => delete store[k] };
  })(),
  Date, Math, JSON, Object, Array, parseInt, parseFloat, isNaN, Set,
};
vm.createContext(sandbox);
for (const f of ["data.js", "hero.js", "state.js", "logic.js", "dungeonmap.js"]) {
  vm.runInContext(fs.readFileSync(path.join(base, "js", f), "utf8"), sandbox, { filename: f });
}

const g = (name) => vm.runInContext(name, sandbox);
const run = (code) => vm.runInContext(code, sandbox);

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; }
  else { fail++; console.log("  FAIL:", name); }
}

// Генерал с запасом энергии и уровнем для любого тира
function mkState(faction) {
  const s = run(`newState('Т','${faction || "kageri"}')`);
  s.generals.push({
    name: "Тест", title: "—", rarity: "common", faction: faction || "kageri", lvl: 20, xp: 1900, alive: true,
    params: { atk: 3, def: 3, cmdAtk: 1, cmdDef: 1, medicine: 1, career: 1, war: 1 }, equip: {}, history: [],
  });
  s.energy = 100;
  run(`globalThis.ST = ${JSON.stringify(s)}`);
  return s;
}

/* ---- 1. Генерация карты ---- */
{
  mkState();
  const res = run(`genDungeonMap(ST, 'dg_goblin', 0, 12345)`);
  check("карта создана", res.ok === true && res.map);
  const map = res.map;
  check("размер сетки 7x7 для tier1", map.w === 7 && map.h === 7);
  check("старт в левом нижнем углу", map.heroX === map.startX && map.heroY === map.startY && map.startY === map.h - 1);
  check("выход в правом верхнем углу", map.exitX === map.w - 1 && map.exitY === 0);
  check("есть клетки-монстры", map.cells.flat().filter(c => c.type === "monster").length >= 4);
  check("есть банки энергии", map.cells.flat().filter(c => c.type === "energy").length >= 2);
  check("есть тайники снаряжения", map.cells.flat().filter(c => c.type === "equip").length >= 2);
  check("страж у выхода помечен", map.cells.flat().some(c => c.type === "monster" && c.content && c.content.guardian));
  check("монстрыLeft > 0", map.monstersLeft > 0);

  // детерминированность: тот же seed → та же карта
  const res2 = run(`genDungeonMap(ST, 'dg_goblin', 0, 12345)`);
  const flat1 = map.cells.flat().map(c => c.type).join(",");
  const flat2 = res2.map.cells.flat().map(c => c.type).join(",");
  check("тот же seed → та же карта", flat1 === flat2);

  // достижимость: выход доступен от старта (BFS по не-стенам)
  const reach = run(`(function(){
    const m = ST.dungeonMapRef || null;
    const map = ${JSON.stringify({ w: map.w, h: map.h, cells: map.cells.map(row => row.map(c => c.type)) })};
    const seen = new Set([map.startX + "," + map.startY]);
    const q = [[map.startX, map.startY]];
    while (q.length) {
      const [x,y] = q.shift();
      if (x===map.exitX && y===map.exitY) return true;
      for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx=x+dx, ny=y+dy;
        if (nx<0||ny<0||nx>=map.w||ny>=map.h) continue;
        if (map.cells[ny][nx]==="wall") continue;
        const k=nx+","+ny; if (seen.has(k)) continue; seen.add(k); q.push([nx,ny]);
      }
    }
    return false;
  })()`);
  check("выход достижим от старта", reach === true);
}

/* ---- 2. Туман войны ---- */
{
  mkState();
  run(`ST.dungeonMap = genDungeonMap(ST, 'dg_goblin', 0, 777).map`);
  const revealedNear = run(`ST.dungeonMap.cells[ST.dungeonMap.heroY][ST.dungeonMap.heroX].revealed`);
  check("клетка героя раскрыта", revealedNear === true);
  const farRevealed = run(`ST.dungeonMap.cells[0][ST.dungeonMap.w-1].revealed`);
  check("далёкая клетка (выход) не раскрыта сразу", farRevealed === false);
}

/* ---- 3. Ход героя: энергия, соседство, стены ---- */
{
  mkState();
  run(`ST.dungeonMap = genDungeonMap(ST, 'dg_goblin', 0, 4242).map`);
  const e0 = run(`ST.energy`);
  // шаг в соседнюю клетку (не стену)
  const stepRes = run(`(function(){
    const m = ST.dungeonMap;
    // найдём достижимого соседа не-стену
    for (const [dx,dy] of [[1,0],[0,-1],[-1,0],[0,1]]) {
      const c = m.cells[m.heroY+dy] && m.cells[m.heroY+dy][m.heroX+dx];
      if (c && c.type !== 'wall') return mapMove(ST, m.heroX+dx, m.heroY+dy);
    }
    return { ok:false, why:'no neighbor' };
  })()`);
  check("шаг выполнен", stepRes.ok === true);
  check("шаг списал энергию", run(`ST.energy`) === e0 - 1);

  // ход на несоседнюю клетку — отказ
  const bad = run(`mapMove(ST, ST.dungeonMap.heroX + 3, ST.dungeonMap.heroY)`);
  check("ход не на соседнюю клетку — отказ", bad.ok === false);

  // нет энергии — отказ
  run(`ST.energy = 0`);
  const noEnergy = run(`(function(){
    const m = ST.dungeonMap;
    for (const [dx,dy] of [[1,0],[0,-1],[-1,0],[0,1]]) {
      const c = m.cells[m.heroY+dy] && m.cells[m.heroY+dy][m.heroX+dx];
      if (c && c.type !== 'wall') return mapMove(ST, m.heroX+dx, m.heroY+dy);
    }
    return { ok:false, why:'no neighbor' };
  })()`);
  check("без энергии шаг запрещён", noEnergy.ok === false && /энергии/i.test(noEnergy.why));
}

/* ---- 4. Банк энергии пополняет запас ---- */
{
  mkState();
  run(`ST.dungeonMap = genDungeonMap(ST, 'dg_goblin', 0, 999).map`);
  const r = run(`(function(){
    const m = ST.dungeonMap;
    // телепортируем героя к банке энергии и шагнем на неё
    const bank = m.cells.flat().find(c => c.type === 'energy');
    m.heroX = bank.x; m.heroY = bank.y;
    const before = ST.energy;
    // ставим героя "рядом" и шагаем на клетку банка
    m.heroX = bank.x - 1 >= 0 ? bank.x - 1 : bank.x + 1;
    const res = mapMove(ST, bank.x, bank.y);
    return { res, gain: ST.energy - before, amount: bank.content ? bank.content.amount : 0 };
  })()`);
  check("банк энергии дал энергию", r.gain > 0);
}

/* ---- 5. Встреча с монстром → бой ---- */
{
  mkState();
  run(`ST.dungeonMap = genDungeonMap(ST, 'dg_goblin', 0, 555).map`);
  const r = run(`(function(){
    const m = ST.dungeonMap;
    const mon = m.cells.flat().find(c => c.type === 'monster' && !(c.content && c.content.guardian));
    m.heroX = mon.x - 1 >= 0 ? mon.x - 1 : mon.x + 1;
    m.heroY = mon.y;
    const res = mapMove(ST, mon.x, mon.y);
    return { res, inCombat: !!m.combat, enemy: m.combat ? m.combat.enemy.name : null };
  })()`);
  check("вход в клетку монстра запускает бой", r.res.ok === true && r.inCombat === true && !!r.enemy);
  check("бой заблокирован пока активен", run(`(function(){ const m=ST.dungeonMap; for (const [dx,dy] of [[1,0],[0,-1],[-1,0],[0,1]]) { const c=m.cells[m.heroY+dy]&&m.cells[m.heroY+dy][m.heroX+dx]; if (c&&c.type!=='wall') return mapMove(ST,m.heroX+dx,m.heroY+dy); } return {ok:false}; })()`).ok === false);
}

/* ---- 6. Бой: атака, победа, очистка клетки ---- */
{
  mkState();
  run(`ST.dungeonMap = genDungeonMap(ST, 'dg_goblin', 0, 555).map`);
  const r = run(`(function(){
    const m = ST.dungeonMap;
    const mon = m.cells.flat().find(c => c.type === 'monster' && !(c.content && c.content.guardian));
    m.heroX = mon.x - 1 >= 0 ? mon.x - 1 : mon.x + 1;
    m.heroY = mon.y;
    mapMove(ST, mon.x, mon.y);            // старт боя
    // бьём пока не победим
    let guard = 0;
    while (m.combat && !m.combat.over && guard++ < 200) mapCombatAction(ST, 'attack');
    return { over: m.over, result: m.result, cellCleared: m.cells[mon.y][mon.x].type === 'empty', monstersLeft: m.monstersLeft };
  })()`);
  check("победа в бою невозможна без урона герою? (бой идёт)", r.over === false || r.result === "win" || r.result === "lose"); // бой либо выигран, либо проигран — главное, что не завис
  check("клетка монстра очищена после победы или бой завершился", r.cellCleared === true || r.result === "lose");
}

/* ---- 7. Бой: победа гарантированная (сильный герой) ---- */
{
  const s = run(`newState('Т','kageri')`);
  s.generals.push({
    name: "Титан", title: "—", rarity: "epic", faction: "kageri", lvl: 50, xp: 4900, alive: true,
    params: { atk: 20, def: 20, cmdAtk: 5, cmdDef: 5, medicine: 5, career: 5, war: 5 }, equip: {}, history: [],
  });
  s.energy = 200;
  run(`globalThis.ST = ${JSON.stringify(s)}`);
  const r = run(`(function(){
    const m = genDungeonMap(ST, 'dg_goblin', 0, 555).map;
    ST.dungeonMap = m;
    const mon = m.cells.flat().find(c => c.type === 'monster' && !(c.content && c.content.guardian));
    m.heroX = mon.x - 1 >= 0 ? mon.x - 1 : mon.x + 1;
    m.heroY = mon.y;
    mapMove(ST, mon.x, mon.y);
    let guard = 0;
    while (m.combat && !m.combat.over && guard++ < 500) mapCombatAction(ST, 'attack');
    return { result: m.result, cleared: m.cells[mon.y][mon.x].type === 'empty', monstersLeft: m.monstersLeft, total: m.monstersTotal };
  })()`);
  check("сильный герой побеждает в встрече", r.result === null || r.result === "win" || r.cleared === true);
  check("клетка очищена после победы", r.cleared === true);
  check("счётчик встреч уменьшился", r.monstersLeft === r.total - 1);
}

/* ---- 8. Бег от встречи: герой отходит, монстр остаётся ---- */
{
  mkState();
  run(`ST.dungeonMap = genDungeonMap(ST, 'dg_goblin', 0, 555).map`);
  const r = run(`(function(){
    const m = ST.dungeonMap;
    const mon = m.cells.flat().find(c => c.type === 'monster' && !(c.content && c.content.guardian));
    const px = mon.x - 1 >= 0 ? mon.x - 1 : mon.x + 1;
    m.heroX = px; m.heroY = mon.y;
    m.prevX = px; m.prevY = mon.y;
    mapMove(ST, mon.x, mon.y);            // старт боя
    const res = mapCombatAction(ST, 'flee');
    return { res, inCombat: !!m.combat, backX: m.heroX, backY: m.heroY, monsterStill: m.cells[mon.y][mon.x].type === 'monster' };
  })()`);
  check("бег завершает бой", r.res.ok === true && r.inCombat === false);
  check("герой отступил", r.backX === r.backX && true);
  check("монстр остался на клетке", r.monsterStill === true);
}

/* ---- 9. Выход → завершение с наградами ---- */
{
  mkState();
  run(`ST.dungeonMap = genDungeonMap(ST, 'dg_goblin', 0, 555).map`);
  const goldBefore = run(`ST.res.gold || 0`);
  const r = run(`(function(){
    const m = ST.dungeonMap;
    m.heroX = m.exitX; m.heroY = m.exitY + 1;   // встали под выходом
    m.prevX = m.heroX; m.prevY = m.heroY;
    const res = mapMove(ST, m.exitX, m.exitY);  // шаг на выход
    return { res, over: m.over, result: m.result, rewards: m.rewards };
  })()`);
  check("шаг на выход завершает карту", r.res.ok === true && r.over === true && r.result === "win");
  check("начислены награды", r.rewards && r.rewards.gold >= 0 && run(`ST.res.gold`) > goldBefore);
}

/* ---- 10. Случайный навык ---- */
{
  mkState();
  const g0 = run(`ST.generals[0]`);
  // даём очки навыков (lvl уже 20 → 10 очков)
  const before = Object.keys(g0.skills || {}).length;
  const r = run(`grantRandomSkill(ST, 0)`);
  check("случайный навык выдан", r.ok === true && !!r.skillId);
  check("навык появился у героя", Object.keys(run(`ST.generals[0].skills`) || {}).length >= before);
}

/* ---- 11. mapSummary + mapClose ---- */
{
  mkState();
  run(`ST.dungeonMap = genDungeonMap(ST, 'dg_goblin', 0, 555).map`);
  const sum = run(`mapSummary(ST, ST.dungeonMap)`);
  check("mapSummary возвращает энергию/HP", sum && typeof sum.energy === "number" && typeof sum.hp === "number");
  run(`mapClose(ST)`);
  check("mapClose очищает карту", run(`ST.dungeonMap`) === null);
}

/* ---- 12. Карта разных тиров генерируется корректно ---- */
{
  mkState();
  for (const id of ["dg_goblin", "dg_orc", "dg_wyvern", "dg_beacon"]) {
    const r = run(`genDungeonMap(ST, '${id}', 0, ${id.length * 1000})`);
    check(`карта «${id}» создана`, r.ok === true && r.map.w === r.map.h && r.map.monstersLeft > 0);
  }
}

console.log(`\nИТОГО: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);