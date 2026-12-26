// Тест системы героя: слоты артефактов + второстепенные навыки (HoMM3-слой)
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
  Date, Math, JSON, Object, Array, parseInt, parseFloat, isNaN,
};
vm.createContext(sandbox);
for (const f of ["data.js", "hero.js", "state.js", "logic.js"]) {
  vm.runInContext(fs.readFileSync(path.join(base, "js", f), "utf8"), sandbox, { filename: f });
}

const g = (name) => vm.runInContext(name, sandbox);
const run = (code) => vm.runInContext(code, sandbox);

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; }
  else { fail++; console.log("  FAIL:", name); }
}

/* ---- 1. Структура данных ---- */
check("4 слота артефактов", g("ARTIFACT_SLOTS.length") === 4);
check("уникальные id слотов", new Set(g("ARTIFACT_SLOTS.map(s=>s.id)")).size === 4);
check("10 навыков определено", g("SKILLS.length") === 10);
check("уникальные id навыков", new Set(g("SKILLS.map(s=>s.id)")).size === 10);
check("у каждого навыка 3 уровня", g("SKILLS.every(s=>s.effects.length===3 && s.maxLevel===3)"));
check("эффекты навыков — только известные ключи", g(`SKILLS.every(s => s.effects.every(e => Object.keys(e).every(k => ["atk","def","prod","loot","losses","speed","genXp","luck","morale","energyRegen","skillPower"].includes(k))))`) === true);
check("лимит навыков = 8", g("SKILL_MAX_COUNT") === 8);

/* ---- 2. Слоты артефактов ---- */
{
  const s = run(`newState('Г','kageri')`);
  s.generals.push({ name:'Тест', title:'—', rarity:'common', faction:'kageri', lvl:10, xp:900, alive:true,
    params:{ atk:1,def:1,cmdAtk:1,cmdDef:1,medicine:1,career:1,war:1 }, equip:{}, history:[] });
  s.artifacts = { shield: 1, chalice: 1, sword: 1 };
  run(`globalThis.STATE = ${JSON.stringify(s)}`);
  run(`globalThis.GI = 0`);

  check("артSlots создаются пустыми", run(`JSON.stringify(artSlotsOf(STATE.generals[0]))`) === '{"weapon":null,"armor":null,"accessory":null,"relic":null}');

  const eq = run(`equipArtifact(STATE, GI, 'weapon', 'sword')`);
  check("экипировка артефакта в слот", eq.ok === true && run(`STATE.generals[0].artSlots.weapon`) === 'sword');

  const eq2 = run(`equipArtifact(STATE, GI, 'armor', 'shield')`);
  check("экипировка второго артефакта", eq2.ok === true && run(`STATE.generals[0].artSlots.armor`) === 'shield');

  // замена в занятом слоте
  run(`equipArtifact(STATE, GI, 'weapon', 'chalice')`);
  check("замена в занятом слоте", run(`STATE.generals[0].artSlots.weapon`) === 'chalice');

  // артефакта нет в коллекции — отказ
  const bad = run(`equipArtifact(STATE, GI, 'relic', 'nonexistent')`);
  check("экипировка отсутствующего артефакта запрещена", bad.ok === false);

  // heroEquipBonus суммирует надетые
  const bonus = run(`heroEquipBonus(STATE.generals[0])`);
  const chalice = g(`ARTIFACTS.find(a=>a.id==='chalice').effect`);
  const shield = g(`ARTIFACTS.find(a=>a.id==='shield').effect`);
  check("heroEquipBonus учитывает надетые", Math.abs(bonus.atk - (chalice.atk||0)) < 1e-9 && Math.abs(bonus.def - (shield.def||0)) < 1e-9);

  // снятие
  run(`unequipArtifact(STATE, GI, 'weapon')`);
  check("снятие артефакта", run(`STATE.generals[0].artSlots.weapon`) === null);
  const empty = run(`unequipArtifact(STATE, GI, 'weapon')`);
  check("снятие пустого слота — отказ", empty.ok === false);

  // equippedArtifactIds
  run(`equipArtifact(STATE, GI, 'weapon', 'sword')`);
  check("equippedArtifactIds возвращает надетые", run(`equippedArtifactIds(STATE.generals[0]).length`) === 2);
}

/* ---- 3. Навыки: очки, изучение, ограничения ---- */
{
  // A. Очки и изучение
  const s = run(`newState('Г','kageri')`);
  s.generals.push({ name:'Тест', title:'—', rarity:'common', faction:'kageri', lvl:10, xp:900, alive:true,
    params:{ atk:1,def:1,cmdAtk:1,cmdDef:1,medicine:1,career:1,war:1 }, equip:{}, history:[] });
  run(`globalThis.STATE = ${JSON.stringify(s)}`);
  run(`globalThis.GI = 0`);

  check("очки навыков от уровня (lvl10 → 5)", run(`maxSkillPoints(STATE.generals[0])`) === 5);
  check("потрачено initially 0", run(`spentSkillPoints(STATE.generals[0])`) === 0);
  check("свободно initially 5", run(`unspentSkillPoints(STATE.generals[0])`) === 5);

  const l1 = run(`learnSkill(STATE, GI, 'blade')`);
  check("изучение навыка", l1.ok === true && run(`skillLevel(STATE.generals[0],'blade')`) === 1);
  check("после изучения свободно 4", run(`unspentSkillPoints(STATE.generals[0])`) === 4);

  run(`learnSkill(STATE, GI, 'blade'); learnSkill(STATE, GI, 'blade')`);
  check("навык до 3 уровня", run(`skillLevel(STATE.generals[0],'blade')`) === 3);
  const overMax = run(`learnSkill(STATE, GI, 'blade')`);
  check("превышение макс. уровня навыка — отказ", overMax.ok === false);

  // B. Лимит 8 навыков (отдельный герой с запасом очков)
  run(`(function(){ var s=newState('Г2','kageri'); s.generals.push({ name:'Т', title:'—', rarity:'common', faction:'kageri', lvl:40, xp:3900, alive:true, params:{atk:1,def:1,cmdAtk:1,cmdDef:1,medicine:1,career:1,war:1}, equip:{}, history:[] }); globalThis.STATE3=s; })()`);
  check("lvl40 → 20 очков", run(`maxSkillPoints(STATE3.generals[0])`) === 20);
  run(`for (const id of ['blade','aegis','windstep','warlord','fortune','zen','foresight','endurance']) learnSkill(STATE3, 0, id);`);
  check("изучено 8 навыков", run(`Object.keys(STATE3.generals[0].skills).length`) === 8);
  const ninth = run(`learnSkill(STATE3, 0, 'harvest')`);
  check("9-й навык — отказ (лимит 8)", ninth.ok === false);

  // C. heroSkillBonus агрегирует
  run(`(function(){ var s=newState('Г3','kageri'); s.generals.push({ name:'Т', title:'—', rarity:'common', faction:'kageri', lvl:10, xp:900, alive:true, params:{atk:1,def:1,cmdAtk:1,cmdDef:1,medicine:1,career:1,war:1}, equip:{}, history:[] }); globalThis.STATE4=s; learnSkill(STATE4,0,'blade'); learnSkill(STATE4,0,'blade'); })()`);
  const sb = run(`heroSkillBonus(STATE4.generals[0])`);
  const bladeL2 = g(`SKILLS.find(s=>s.id==='blade').effects[1]`);
  check("heroSkillBonus = эффекты навыка 2 ур.", Math.abs(sb.atk - bladeL2.atk) < 1e-9);
}

/* ---- 4. Интеграция: effectMult применяет бонусы героя ---- */
{
  const s = run(`newState('Г','kageri')`);
  s.generals.push({ name:'Тест', title:'—', rarity:'common', faction:'kageri', lvl:10, xp:900, alive:true,
    params:{ atk:1,def:1,cmdAtk:0,cmdDef:0,medicine:0,career:0,war:0 }, equip:{}, history:[] });
  s.artifacts = { sword: 1 };
  s.activeGeneral = 0;
  run(`globalThis.STATE = ${JSON.stringify(s)}`);
  run(`globalThis.GI = 0`);

  const atkBase = run(`effectMult(STATE).atk`);
  const defBase = run(`effectMult(STATE).def`);

  // навык атаки + экипированный артефакт атаки
  run(`learnSkill(STATE, GI, 'blade')`);            // +atk
  run(`equipArtifact(STATE, GI, 'weapon', 'sword')`); // +atk (sword.effect.atk)
  const atkAfter = run(`effectMult(STATE).atk`);
  const sword = g(`ARTIFACTS.find(a=>a.id==='sword').effect`);
  const bladeL1 = g(`SKILLS.find(s=>s.id==='blade').effects[0]`);
  check("effectMult: навык+артефакт поднимают атаку", Math.abs((atkAfter - atkBase) - (bladeL1.atk + (sword.atk||0))) < 1e-9);

  // навык защиты
  run(`learnSkill(STATE, GI, 'aegis')`);
  const defAfter = run(`effectMult(STATE).def`);
  const aegisL1 = g(`SKILLS.find(s=>s.id==='aegis').effects[0]`);
  check("effectMult: навык защиты поднимает защиту", Math.abs((defAfter - defBase) - aegisL1.def) < 1e-9);

  // новые ключи присутствуют в effectMult
  check("effectMult содержит luck/morale/energyRegen/skillPower", run(`(function(){var m=effectMult(STATE); return ['luck','morale','energyRegen','skillPower'].every(k=>k in m);})()`) === true);
}

/* ---- 5. Интеграция: energyTick ускоряется навыком Дзен ---- */
{
  const s = run(`newState('Г','kageri')`);
  s.generals.push({ name:'Тест', title:'—', rarity:'common', faction:'kageri', lvl:10, xp:900, alive:true,
    params:{ atk:1,def:1,cmdAtk:0,cmdDef:0,medicine:0,career:0,war:0 }, equip:{}, history:[] });
  s.activeGeneral = 0;
  run(`globalThis.STATE = ${JSON.stringify(s)}`);

  // без навыка: скорость = 1
  check("energyRegenSpeed без героя-навыка = 1", run(`(function(){ STATE.activeGeneral=null; return energyRegenSpeed(STATE); })()`) === 1);

  // с Дзен 3 ур. (+60%) скорость = 1.6
  run(`(function(){ STATE.activeGeneral=0; learnSkill(STATE,0,'zen'); learnSkill(STATE,0,'zen'); learnSkill(STATE,0,'zen'); })()`);
  const spd = run(`energyRegenSpeed(STATE)`);
  check("energyRegenSpeed с Дзен 3 = 1.6", Math.abs(spd - 1.6) < 1e-9);

  // energyTick с ускорением даёт больше энергии за тот же промежуток
  const gain = run(`(function(){
    var s = newState('Г2','kageri');
    s.generals.push({ name:'Т', title:'—', rarity:'common', faction:'kageri', lvl:10, xp:900, alive:true, params:{atk:1,def:1,cmdAtk:0,cmdDef:0,medicine:0,career:0,war:0}, equip:{}, history:[] });
    s.activeGeneral=0; learnSkill(s,0,'zen'); learnSkill(s,0,'zen'); learnSkill(s,0,'zen');
    s.energy=0; s.lastEnergy=0;
    energyTick(s, 90000*3); // 3 базовых интервала
    return s.energy;
  })()`);
  check("energyTick с Дзен: >3 энергии за 3 базовых интервала", gain > 3);
}

/* ---- 6. heroTotalBonus объединяет экипировку и навыки ---- */
{
  const s = run(`newState('Г','kageri')`);
  s.generals.push({ name:'Тест', title:'—', rarity:'common', faction:'kageri', lvl:10, xp:900, alive:true,
    params:{ atk:1,def:1,cmdAtk:0,cmdDef:0,medicine:0,career:0,war:0 }, equip:{}, history:[] });
  s.artifacts = { sword: 1 };
  run(`globalThis.STATE = ${JSON.stringify(s)}`);
  run(`equipArtifact(STATE, 0, 'weapon', 'sword'); learnSkill(STATE, 0, 'blade');`);
  const tb = run(`heroTotalBonus(STATE.generals[0])`);
  const sword = g(`ARTIFACTS.find(a=>a.id==='sword').effect`);
  const bladeL1 = g(`SKILLS.find(s=>s.id==='blade').effects[0]`);
  check("heroTotalBonus = артефакт + навык", Math.abs(tb.atk - ((sword.atk||0) + bladeL1.atk)) < 1e-9);
}

console.log(`\nИТОГО: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);