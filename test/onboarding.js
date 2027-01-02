// Онбординг: новый игрок должен сразу иметь путь «зал генералов → генерал → подземелье»
// Регрессия на тупик: стартовое золото 50 хватало только на постройку зала, и найм
// генерала (ещё 50) блокировался на часы. Fix: стартовое золото 250.
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const base = path.resolve(__dirname, "..");
const sandbox = {
  console,
  localStorage: (() => { const store = {}; return { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v, removeItem: k => delete store[k] }; })(),
  Date, Math, JSON, Object, Array, parseInt, parseFloat, isNaN,
};
sandbox.window = sandbox;
vm.createContext(sandbox);
for (const f of ["data.js", "hero.js", "state.js", "logic.js", "v6.js", "dungeonmap.js", "worldmap.js", "adventure.js", "sound.js", "fx.js", "visuals.js", "assets.js", "art-manifest.js", "twwk.js", "cityedit.js", "tactics.js", "raidparty.js", "worldlife.js", "neighbors.js", "campaign2.js", "castledefense.js", "artifacts.js", "dragons.js", "spies.js", "worldboss.js", "diplomacy.js", "fishing.js", "alchemy.js", "market.js", "mounts.js", "duels.js", "council.js"]) {
  vm.runInContext(fs.readFileSync(path.join(base, "js", f), "utf8"), sandbox, { filename: f });
}
const run = (code) => vm.runInContext(code, sandbox);

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) pass++; else { fail++; console.log("  FAIL:", name); } };

// 1. Стартовые ресурсы: золота хватает и на зал, и на первого генерала
const start = JSON.parse(run(`(function(){
  var s = newState('Онб','kageri');
  return JSON.stringify({ gold: s.res.gold, wood: s.res.wood, stone: s.res.stone, iron: s.res.iron, food: s.res.food });
})()`));
check("старт: золото >= 250 (зал 50 + генерал 50 + буфер)", start.gold >= 250);
check("старт: дерево/камень/железо/еда на месте", start.wood >= 1000 && start.stone >= 1000 && start.iron >= 500 && start.food >= 1000);

// 2. canBuild('hq') доступен с нуля (castle=1 → maxLevelFor=3)
const canHq = JSON.parse(run(`(function(){
  var s = newState('Онб2','kageri');
  var c = canBuild(s, 'hq');
  return JSON.stringify({ ok: c.ok, why: c.why || null });
})()`));
check("canBuild(hq) с нуля: ok", canHq.ok === true);

// 3. Полный путь: стройка зала → завершение → найм генерала → вход в подземелье
const flow = JSON.parse(run(`(function(){
  var s = newState('Онб3','kageri');
  var goldBefore = s.res.gold;
  var b1 = startBuild(s, 'hq');
  if (!b1.ok) return JSON.stringify({ step: 'startBuild', why: b1.why });
  var goldAfterBuild = s.res.gold;
  // завершаем таймеры «промоткой времени»
  completeTimers(s, Date.now() + 10 * 60 * 1000);
  var hqLvl = bLevel(s, 'hq');
  var t = trainGeneral(s);
  if (!t.ok) return JSON.stringify({ step: 'trainGeneral', why: t.why, hqLvl: hqLvl });
  var g = s.generals[0];
  // условие входа из ui.js: генерал жив и lvl >= reqLvl подземелья
  var dg = DUNGEONS.find(function(d){ return d.id === 'dg_goblin'; });
  var canEnter = s.generals.some(function(x){ return x.alive && x.lvl >= dg.reqLvl; });
  return JSON.stringify({
    step: 'done', goldSpentBuild: goldBefore - goldAfterBuild,
    goldLeft: s.res.gold, hqLvl: hqLvl, generals: s.generals.length,
    genLvl: g.lvl, genAlive: g.alive, canEnter: canEnter, reqLvl: dg.reqLvl
  });
})()`));
check("постройка зала списывает 50 золота", flow.step === 'done' && flow.goldSpentBuild === 50);
check("зал генералов построен (ур. 1)", flow.hqLvl === 1);
check("первый генерал нанят (после зала)", flow.generals === 1 && flow.genAlive === true);
check("вход в dg_goblin разблокирован (lvl >= reqLvl)", flow.canEnter === true);
check("после всего пути золото всё ещё > 0", flow.goldLeft > 0);

// 4. Регрессия старого тупика: при золоте 50 найм после зала невозможен (почему фикс именно 250)
const deadEnd = JSON.parse(run(`(function(){
  var s = newState('Онб4','kageri');
  s.res.gold = 50; // старое значение
  startBuild(s, 'hq');
  completeTimers(s, Date.now() + 10 * 60 * 1000);
  var t = trainGeneral(s);
  return JSON.stringify({ ok: t.ok, why: t.why || null });
})()`));
check("при золоте 50 (старый старт) найм заблокирован — тупик подтверждён", deadEnd.ok === false);

console.log(`\nОБОНБОРИНГ-тест: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);