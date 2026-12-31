// Быстрая проверка механики удачи/морали (lmRoll + применение в бою)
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

// 1. lmRoll: luck/morale срабатывают детерминированно при форсе Math.random
check("lmRoll: luck=1 → luckMul=2 (random=0)", run(`(function(){ var o=Math.random; Math.random=function(){return 0.0;}; var r=lmRoll(1,0); Math.random=o; return r.luckMul; })()`) === 2);
check("lmRoll: luck=0 → luckMul=1", run(`(function(){ var o=Math.random; Math.random=function(){return 0.0;}; var r=lmRoll(0,0); Math.random=o; return r.luckMul; })()`) === 1);
check("lmRoll: morale=1 → extra=true (random=0)", run(`(function(){ var o=Math.random; Math.random=function(){return 0.0;}; var r=lmRoll(0,1); Math.random=o; return r.extra; })()`) === true);
check("lmRoll: morale=0 → extra=false", run(`(function(){ var o=Math.random; Math.random=function(){return 0.0;}; var r=lmRoll(0,0); Math.random=o; return r.extra; })()`) === false);
check("lmRoll: кап шанса 0.5 — luck=5 с random=0.6 не срабатывает", run(`(function(){ var o=Math.random; Math.random=function(){return 0.6;}; var r=lmRoll(5,0); Math.random=o; return r.luckMul === 1 && r.lucky === false; })()`) === true);

// 2. generalCombatStats отдаёт luck/morale
const stats = run(`(function(){
  var s = newState('ЛМК','kageri');
  s.generals.push({ name:'Т', title:'т', rarity:'common', faction:'kageri', lvl:10, xp:0, alive:true,
    params:{ atk:10, def:10, cmdAtk:5, cmdDef:5, medicine:5, career:5, war:5 }, equip:{}, history:[] });
  s.activeGeneral = 0;
  var st = generalCombatStats(s, s.generals[0]);
  return JSON.stringify({ hasLuck: 'luck' in st, hasMorale: 'morale' in st, luck: st.luck, morale: st.morale });
})()`);
const st = JSON.parse(stats);
check("generalCombatStats: содержит luck", st.hasLuck === true);
check("generalCombatStats: содержит morale", st.hasMorale === true);

// 3. Бой в подземелье: с высокой удачей/моралом в логе появляются срабатывания
const combatLog = run(`(function(){
  var s = newState('ЛМБ','kageri');
  s.generals.push({ name:'Удачливый', title:'—', rarity:'epic', faction:'kageri', lvl:50, xp:0, alive:true,
    params:{ atk:100, def:50, cmdAtk:50, cmdDef:50, medicine:50, career:50, war:50 }, equip:{}, history:[] });
  s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
  startDungeon(s, 'dg_goblin', 0);
  // форсируем 100% срабатывание luck/morale
  s.dungeon.gen.luck = 1; s.dungeon.gen.morale = 1;
  // усилим врага, чтобы не убить с одного удара
  s.dungeon.enemy.hp = 100000; s.dungeon.enemy.maxHp = 100000;
  var origRandom = Math.random; Math.random = function(){ return 0.0; }; // всегда крит+срабатывание
  var r = dungeonAction(s, 'attack');
  Math.random = origRandom;
  var log = s.dungeon.log.map(function(l){ return l.text; }).join(' | ');
  return JSON.stringify({ lucky: log.indexOf('счастливый удар') >= 0, morale: log.indexOf('Боевой дух') >= 0 });
})()`);
const cl = JSON.parse(combatLog);
check("бой в подземелье: срабатывает удача (×2)", cl.lucky === true);
check("бой в подземелье: срабатывает мораль (доп.атака)", cl.morale === true);

// 4. Без luck/morale — срабатываний нет (детерминированно)
const noProc = run(`(function(){
  var s = newState('ЛМН','kageri');
  s.generals.push({ name:'Обычный', title:'—', rarity:'common', faction:'kageri', lvl:10, xp:0, alive:true,
    params:{ atk:10, def:10, cmdAtk:5, cmdDef:5, medicine:5, career:5, war:5 }, equip:{}, history:[] });
  s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
  startDungeon(s, 'dg_goblin', 0);
  s.dungeon.gen.luck = 0; s.dungeon.gen.morale = 0;
  s.dungeon.enemy.hp = 100000; s.dungeon.enemy.maxHp = 100000;
  var r = dungeonAction(s, 'attack');
  var log = s.dungeon.log.map(function(l){ return l.text; }).join(' | ');
  return JSON.stringify({ lucky: log.indexOf('счастливый удар') >= 0, morale: log.indexOf('Боевой дух') >= 0 });
})()`);
const np = JSON.parse(noProc);
check("без luck/morale: нет срабатываний", np.lucky === false && np.morale === false);

console.log(`\nLM-тест: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);