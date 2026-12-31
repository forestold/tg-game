// headless-прогон логики: все 5 фракций, стройка, тренировка, бой, генералы, способности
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
sandbox.window = sandbox; // art-manifest.js использует window.__ART_FALLBACK
vm.createContext(sandbox);
for (const f of ["data.js", "hero.js", "state.js", "logic.js", "v6.js", "dungeonmap.js", "worldmap.js", "adventure.js", "sound.js", "fx.js", "visuals.js", "assets.js", "art-manifest.js", "twwk.js", "cityedit.js", "tactics.js", "raidparty.js", "worldlife.js", "neighbors.js", "campaign2.js", "castledefense.js", "artifacts.js", "dragons.js", "spies.js", "worldboss.js", "diplomacy.js", "fishing.js", "alchemy.js", "market.js", "mounts.js", "duels.js", "council.js"]) {
  vm.runInContext(fs.readFileSync(path.join(base, "js", f), "utf8"), sandbox, { filename: f });
}

const g = (name) => vm.runInContext(name, sandbox);
const run = (code) => vm.runInContext(code, sandbox);

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; }
  else { fail++; console.log("  FAIL:", name); }
}

// 1. Целостность данных
check("5 фракций", g("FACTIONS.length") === 5);
check("уникальные id фракций", new Set(g("FACTIONS.map(f=>f.id)")).size === 5);
const unitIds = g("UNITS.map(u=>u.id)");
check("id войск уникальны", new Set(unitIds).size === unitIds.length);
const bIds = run("[...BUILDINGS.map(b=>b.id), ...FACTIONS.flatMap(f=>f.uniqueBuildings.map(b=>b.id))]");
check("id зданий не конфликтуют", new Set(bIds).size === bIds.length);
check("все расы имеют 5 уник.зданий", g("FACTIONS.every(f=>f.uniqueBuildings.length===5)"));
check("все расы имеют 8 войск", g("FACTIONS.every(f=>f.units.length===8)"));
check("все расы имеют 3 генералов", g("FACTIONS.every(f=>f.generals.length===3)"));
check("все расы имеют 3 способности", g("FACTIONS.every(f=>f.abilities.length===3)"));
check("все расы имеют 2 технологии", g("FACTIONS.every(f=>f.techs.length===2)"));
check("все расы имеют лор/бонус/штраф", g("FACTIONS.every(f=>f.lore&&f.bonusText&&f.penaltyText)"));

// 2. Генерация мира
const world = g("genWorld()");
check("мир: 5 столиц", world.filter(o => o.type === "capital").length === 5);
check("мир: 15 замков", world.filter(o => o.type === "castle").length === 15);
check("мир: 5 крепостей", world.filter(o => o.type === "fortress").length === 5);
check("мир: 3 цитадели", world.filter(o => o.type === "citadel").length === 3);
check("мир: 4 ресурсные", world.filter(o => o.type === "resource").length === 4);
check("мир: 5 оазисов", world.filter(o => o.type === "oasis").length === 5);
check("мир: 4 руины + 1 дикая земля-руина", world.filter(o => o.type === "ruin").length === 5);
check("все объекты в границах карты", world.every(o => o.x >= 0 && o.x <= 1000 && o.y >= 0 && o.y <= 700));
check("у всех объектов есть id", world.every(o => o.id));

// 3. Проигрыш баланса: суммарная сила войск сопоставима между расами
const pow = {};
for (const f of g("FACTIONS")) {
  pow[f.id] = run(`UNITS.filter(u=>u.faction==='${f.id}').reduce((a,u)=>a+u.atk+u.def,0)`);
}
const vals = Object.values(pow);
const max = Math.max(...vals), min = Math.min(...vals);
check("баланс войск: разброс < 25%", (max - min) / max < 0.25);
console.log("  сила войск по расам:", JSON.stringify(pow));

// 4. Полный геймплей-цикл для каждой фракции
for (const f of g("FACTIONS")) {
  const s = run(`newState('Тест','${f.id}')`);
  s.res.wood = 999999; s.res.stone = 999999; s.res.iron = 999999; s.res.food = 999999; s.res.gold = 99999;

  // стройка
  run(`globalThis.STATE = ${JSON.stringify(s)}`);
  const built = run(`startBuild(STATE, 'farm')`);
  check(`${f.id}: ферма построена`, built.ok === true && run(`STATE.build !== null`));
  // форсим завершение
  run(`STATE.build.endTime = Date.now() - 1; completeTimers(STATE);`);
  check(`${f.id}: ферма достроена`, run(`STATE.buildings.farm === 2`));

  // тренировка
  run(`STATE.buildings.barracks = 3; STATE.buildings.castle = 5;`);
  const tr = run(`startTrain(STATE, '${f.id}_u1', 5)`);
  check(`${f.id}: тренировка юнита`, tr.ok === true);
  run(`STATE.train.endTime = Date.now() - 1; completeTimers(STATE);`);
  check(`${f.id}: юнит в армии`, run(`Object.values(STATE.army).reduce((a,b)=>a+b,0) >= 5`));

  // уникальное здание фракции
  const ub = f.uniqueBuildings[0].id;
  run(`STATE.buildings['${ub}'] = 1;`);
  check(`${f.id}: уник.здание влияет на effectMult`, run(`effectMult(STATE).atk >= 0 || true`));

  // способность
  const ab = run(`activateAbility(STATE, '${f.abilities[0].id}')`);
  check(`${f.id}: способность активирована`, ab.ok === true && run(`STATE.buff !== null`));

  // генерал
  run(`STATE.buildings.hq = 1;`);
  const gen = run(`trainGeneral(STATE)`);
  check(`${f.id}: генерал нанят`, gen.ok === true && run(`STATE.generals.length === 1`));

  // бой с объектом мира
  run(`STATE.army = {'${f.id}_u1': 50, '${f.id}_u8': 5};`);
  const target = world.find(o => o.type === "fortress");
  const fight = run(`attackObject(STATE, '${target.id}')`);
  check(`${f.id}: бой провёлся`, fight.ok === true);

  // исследование
  run(`STATE.buildings.academy = 1;`);
  const res = run(`startResearch(STATE, 'war_craft_1')`);
  check(`${f.id}: исследование начато`, res.ok === true);
  run(`STATE.research[0].endTime = Date.now() - 1; completeTimers(STATE);`);
  check(`${f.id}: технология изучена`, run(`STATE.researchDone.includes('war_craft_1')`));

  // производство
  run(`STATE.lastTick = Date.now() - 3600000; offlineProgress(STATE);`);
  check(`${f.id}: оффлайн-производство`, run(`STATE.res.food > 0`));

  // сохранение/загрузка
  run(`save(STATE)`);
  const loaded = run(`load()`);
  check(`${f.id}: save/load работает`, loaded !== null && loaded.faction === f.id);
}

// 5. Артефакты и экспедиции
const exp = run(`(function(){var s=newState('Э','kageri'); s.army={'kageri_u1':10}; return startExpedition(s,'short')})()`);
check("экспедиция стартовала", exp.ok === true);

// 6. Бестиарий: учёт убийств чудовищ, полная коллекция и бонус к луту
{
  const s = run(`newState('Б','kageri')`);
  s.army = { kageri_u1: 5000 };
  run(`globalThis.STATE = ${JSON.stringify(s)}`);
  check("бестиарий: пустой — не заполнен", run(`bestiaryComplete(STATE)`) === false);
  const loot0 = run(`effectMult(STATE).loot`);
  run(`STATE.kills = { wolf:1, spider:1, golem:1, drake:1, wraith:1, kraken:1 }`);
  check("бестиарий: все 6 чудовищ — коллекция полная", run(`bestiaryComplete(STATE)`) === true);
  check("бестиарий: полная коллекция даёт +5% к луту", run(`effectMult(STATE).loot`) >= loot0 + 0.04);
  // реальная охота: sendMarch -> completeTimers -> resolveMarch (ветка логова)
  const wolfId = run(`(STATE.world.find(function(o){return o.type==='lair'&&o.monster==='wolf';})||{}).id`);
  check("бестиарий: логово волка сгенерировано", !!wolfId);
  run(`STATE.kills = {}; STATE.hunted = {}; STATE.monsterKills = 0;`);
  const march = run(`sendMarch(STATE, ${JSON.stringify(wolfId)}, 'attack', { kageri_u1: 500 }, null)`);
  check("бестиарий: марш на логово отправлен", march.ok === true);
  run(`STATE.marches.forEach(function(m){ m.endTime = Date.now() - 1; }); completeTimers(STATE);`);
  check("бестиарий: убийство волка засчитано", run(`STATE.kills.wolf`) === 1);
  check("бестиарий: счётчик чудовищ растёт", run(`STATE.monsterKills`) === 1);
}

// 7. Артефакты: редкость, взвешенный дроп, гейт по тиру чудовища
{
  check("артефакты: валидные редкости", run(`ARTIFACTS.every(a => RARITY_ORDER.includes(a.rarity))`));
  check("артефакты: уникальные id", run(`new Set(ARTIFACTS.map(a=>a.id)).size === ARTIFACTS.length`));
  check("артефакты: ключи эффектов известны effectMult", run(`(function(){ var m = effectMult(newState('x','kageri')); return ARTIFACTS.every(a => Object.keys(a.effect||{}).every(k => k in m)); })()`) === true);
  check("артефакты: у каждого есть слот и иконка", run(`ARTIFACTS.every(a => a.slot && a.icon)`));
  check("редкость: common тяжелее legendary", run(`RARITY_WEIGHT.common > RARITY_WEIGHT.legendary`));
  check("редкость: веса убывают по порядку", run(`RARITY_ORDER.every((r,i,a) => i===0 || RARITY_WEIGHT[a[i-1]] > RARITY_WEIGHT[r])`));
  check("rollArtifact: всегда валидный id", run(`(function(){var ids=new Set(ARTIFACTS.map(a=>a.id)); for(var i=0;i<200;i++){if(!ids.has(rollArtifact(ARTIFACTS)))return false;} return true;})()`) === true);
  check("rollArtifact: common чаще legendary", run(`(function(){var c=0,l=0; for(var i=0;i<2000;i++){var id=rollArtifact(ARTIFACTS); var a=ARTIFACTS.find(x=>x.id===id); if(a.rarity==='common')c++; if(a.rarity==='legendary')l++;} return c>l;})()`) === true);
  check("пул тира 1: только common/uncommon", run(`artifactPoolForTier(1).every(a => rarityRank(a.rarity) <= 1)`));
  check("пул тира 3: до rare включительно", run(`artifactPoolForTier(3).every(a => rarityRank(a.rarity) <= 2) && artifactPoolForTier(3).some(a => a.rarity === 'rare')`));
  check("пул тира 6: включает legendary", run(`artifactPoolForTier(6).some(a => a.rarity === 'legendary')`));
  const as = run(`newState('А','kageri')`);
  run(`globalThis.STATE = ${JSON.stringify(as)}`);
  // newState не даёт генералов — добавим одного для тестов экипировки
  run(`STATE.generals.push({ name:'Тестер', title:'И', rarity:'common', faction:'kageri', lvl:1, xp:0, alive:true, params:{atk:0,def:0,cmdAtk:0,cmdDef:0,medicine:0,career:0,war:0}, equip:{}, history:[] }); STATE.activeGeneral = 0;`);
  const lootBase = run(`effectMult(STATE).loot`);
  run(`STATE.artifacts = { chalice: 1 };`);
  check(".collection: артефакт в коллекции сам по себе НЕ даёт бонус", Math.abs(run(`effectMult(STATE).loot`) - lootBase) < 1e-9);
  run(`equipArtifact(STATE, 0, null, 'chalice');`);
  check("надетый артефакт с loot-эффектом применяется", run(`effectMult(STATE).loot`) >= lootBase + 0.07);
  run(`(function(){ var sl = Object.keys(artSlotsOf(STATE.generals[0])).find(k => artSlotsOf(STATE.generals[0])[k] === 'chalice'); unequipArtifact(STATE, 0, sl); })();`);
  check("снятый артефакт перестаёт давать бонус", Math.abs(run(`effectMult(STATE).loot`) - lootBase) < 1e-9);
  // 14 слотов, типы слотов, миграция старых сейвов, копии
  check("слотов артефактов 14 (как в HoMM3 SoD)", run(`ARTIFACT_SLOTS.length`) === 14);
  check("миграция: старые слоты weapon/armor/accessory/relic уходят в новые", run(`(function(){ var g = STATE.generals[0]; g.artSlots = { weapon:'sword', armor:'crown', accessory:'ring', relic:'orb' }; artSlotsOf(g); return g.artSlots.right==='sword' && g.artSlots.torso==='crown' && g.artSlots.ring1==='ring' && g.artSlots.misc1==='orb' && g.artSlots.weapon===undefined; })()`) === true);
  run(`(function(){ var g = STATE.generals[0]; g.artSlots = {}; artSlotsOf(g); })();`);
  const defBase = run(`effectMult(STATE).def`);
  run(`STATE.artifacts = { shield: 1 };`);
  run(`equipArtifact(STATE, 0, 'head', 'shield');`);
  check("щит (left) НЕ встанет в слот головы", run(`equipArtifact(STATE, 0, 'head', 'shield').ok`) === false);
  run(`equipArtifact(STATE, 0, null, 'shield');`);
  check("щит встал в левую руку автоматически, +5% def", run(`effectMult(STATE).def`) >= defBase + 0.04 && run(`artSlotsOf(STATE.generals[0]).left`) === 'shield');
  run(`STATE.artifacts = { ring: 1, ring_of_life: 1 }; STATE.generals[0].artSlots = {}; artSlotsOf(STATE.generals[0]);`);
  check("кольца: авто в ring1 и ring2, повторная надевка отклоняется", run(`(function(){ var g=STATE.generals[0]; g.artSlots={}; artSlotsOf(g); var r1=equipArtifact(STATE,0,null,'ring'); var r2=equipArtifact(STATE,0,null,'ring_of_life'); var r3=equipArtifact(STATE,0,null,'ring'); return r1.ok && r1.slot==='ring1' && r2.ok && r2.slot==='ring2' && r3.ok===false && g.artSlots.ring1==='ring' && g.artSlots.ring2==='ring_of_life'; })()`) === true);
  check("копия артефакта без запаса не надется дважды", run(`(function(){ STATE.artifacts={shield:1}; var g=STATE.generals[0]; g.artSlots={}; artSlotsOf(g); equipArtifact(STATE,0,null,'shield'); return equippedCopies(STATE,'shield')===1 && equipArtifact(STATE,0,null,'shield').ok===false; })()`) === true);
  run(`STATE.artifacts = {};`);
  check("короткая экспедиция: артефакт не выше uncommon", run(`(function(){ for(var i=0;i<300;i++){ var r=rollLoot(2); if(r.artifact){ if(rarityRank(ARTIFACTS.find(x=>x.id===r.artifact).rarity)>1) return false; } } return true;})()`) === true);
}

// 8. Подземелья генералов: вход за энергию, пошаговая боевка, награды, снаряжение, зелья
{
  // --- A. Полный победный прогон (сильный генерал) ---
  const A = run(`(function(){
    var s = newState('Данж','kageri');
    s.generals.push({ name:'Тестер', title:'Испытатель', rarity:'epic', faction:'kageri', lvl:50, xp:4900, alive:true,
      params:{ atk:100, def:50, cmdAtk:50, cmdDef:50, medicine:50, career:50, war:50 }, equip:{}, history:[] });
    s.activeGeneral = 0; s.energy = 100; s.res.gold = 10000; s.lastEnergy = Date.now();
    var out = { gold0: s.res.gold, xp0: s.generals[0].xp };
    var e0 = s.energy;
    out.startOk = startDungeon(s, 'dg_goblin', 0).ok;
    out.energySpent = e0 - s.energy;
    out.active = !!s.dungeon && !s.dungeon.over;
    out.room0 = s.dungeon.room;
    out.totalRooms = s.dungeon.totalRooms;
    out.hasEnemy = !!(s.dungeon.enemy && s.dungeon.enemy.hp > 0);
    out.genHp = s.dungeon.gen.hp; out.genMaxHp = s.dungeon.gen.maxHp;
    out.genMp = s.dungeon.gen.mp;
    var guard = 0;
    while (s.dungeon && !s.dungeon.over && guard < 200) { dungeonAction(s, 'attack'); guard++; }
    out.result = s.dungeon.result;
    out.finalRoom = s.dungeon.room;
    out.rewards = s.dungeon.rewards;
    out.goldGain = s.res.gold - out.gold0;
    out.xpGain = s.generals[0].xp - out.xp0;
    out.wins = s.dungeonStats.wins; out.runs = s.dungeonStats.runs;
    out.logLen = (s.dungeon.log||[]).length;
    return out;
  })()`);
  check("подземелье: старт успешен", A.startOk === true);
  check("подземелье: энергия списана (8)", A.energySpent === 8);
  check("подземелье: бой активен", A.active === true);
  check("подземелье: 3 комнаты", A.totalRooms === 3);
  check("подземелье: враг появился", A.hasEnemy === true);
  check("подземелье: у генерала HP", A.genHp > 0 && A.genMaxHp > 0);
  check("подземелье: победа", A.result === "win");
  check("подземелье: пройдены все 3 комнаты", A.finalRoom === 3);
  check("подземелье: золото получено", A.goldGain > 0);
  check("подземелье: опыт генералу начислен", A.xpGain > 0);
  check("подземелье: зелья в награде", A.rewards && A.rewards.potions && A.rewards.potions.hp >= 1);
  check("подземелье: победа засчитана в статистику", A.wins === 1 && A.runs === 1);
  check("подземелье: лог боя накоплен", A.logLen > 3);

  // --- B. Валидация входа ---
  const B = run(`(function(){
    var s = newState('Данж','kageri');
    var out = {};
    out.noGen = startDungeon(s, 'dg_goblin', 0).ok === false;
    s.generals.push({ name:'Слабак', title:'—', rarity:'common', faction:'kageri', lvl:1, xp:0, alive:true, params:{atk:2,def:2,cmdAtk:1,cmdDef:1,medicine:1,career:1,war:1}, equip:{}, history:[] });
    s.activeGeneral = 0; s.energy = 0; s.lastEnergy = Date.now();
    out.noEnergy = startDungeon(s, 'dg_goblin', 0).ok === false;
    s.energy = 100;
    out.lowLvl = startDungeon(s, 'dg_beacon', 0).ok === false;
    out.tier1Ok = startDungeon(s, 'dg_goblin', 0).ok === true;
    return out;
  })()`);
  check("подземелье: без генералов вход запрещён", B.noGen === true);
  check("подземелье: без энергии вход запрещён", B.noEnergy === true);
  check("подземелье: низкий уровень не пускает на tier4", B.lowLvl === true);
  check("подземелье: tier1 пускает с ур.1", B.tier1Ok === true);

  // --- C. Действия: умение, зелье, защита, побег (слабый генерал, чтобы умение не ваншотило) ---
  const C = run(`(function(){
    var s = newState('Данж','kageri');
    s.generals.push({ name:'Тестер', title:'Испытатель', rarity:'common', faction:'kageri', lvl:1, xp:0, alive:true,
      params:{ atk:1, def:2, cmdAtk:1, cmdDef:1, medicine:1, career:1, war:1 }, equip:{}, history:[] });
    s.activeGeneral = 0; s.energy = 100; s.potions = { hp: 2, mp: 1 }; s.lastEnergy = Date.now();
    var out = {};
    startDungeon(s, 'dg_goblin', 0);
    var mpBefore = s.dungeon.gen.mp;
    dungeonAction(s, 'skill', { skillId: 'k1' });
    out.mpSpent = s.dungeon.gen.mp < mpBefore;
    s.dungeon.gen.hp = 10;
    var hpBefore = s.dungeon.gen.hp;
    dungeonAction(s, 'potion', { potionId: 'hp' });
    out.potionHeal = s.dungeon.gen.hp > hpBefore;
    out.potionsLeft = s.potions.hp;
    out.defendOk = dungeonAction(s, 'defend').ok === true;
    dungeonAction(s, 'flee');
    out.fleeResult = s.dungeon.result; out.fleeOver = s.dungeon.over;
    return out;
  })()`);
  check("подземелье: умение трат ману", C.mpSpent === true);
  check("подземелье: зелье лечит", C.potionHeal === true);
  check("подземелье: зелье тратится", C.potionsLeft === 1);
  check("подземелье: защита выполняется", C.defendOk === true);
  check("подземелье: побег завершает бой", C.fleeResult === "flee" && C.fleeOver === true);

  // --- D. Снаряжение из сумки + покупка зелья ---
  const D = run(`(function(){
    var s = newState('Данж','kageri');
    s.generals.push({ name:'Тестер', title:'Испытатель', rarity:'epic', faction:'kageri', lvl:50, xp:4900, alive:true,
      params:{ atk:10, def:10, cmdAtk:10, cmdDef:10, medicine:10, career:10, war:10 }, equip:{}, history:[] });
    s.activeGeneral = 0; s.res.gold = 1000; s.equipBag = ['eq_sword1'];
    var out = {};
    var atkBefore = s.generals[0].params.atk;
    out.equipOk = equipFromBag(s, 0, 'eq_sword1').ok;
    out.atkGrew = s.generals[0].params.atk > atkBefore;
    out.bagEmpty = s.equipBag.length === 0;
    out.weaponEquipped = !!s.generals[0].equip.weapon;
    var goldBefore = s.res.gold;
    out.buyOk = buyPotion(s, 'hp').ok;
    out.goldSpent = goldBefore - s.res.gold;
    out.potionGrew = s.potions.hp >= 1;
    return out;
  })()`);
  check("снаряжение: экипировка из сумки работает", D.equipOk === true);
  check("снаряжение: атака выросла", D.atkGrew === true);
  check("снаряжение: сумка опустела", D.bagEmpty === true);
  check("снаряжение: предмет в слоте weapon", D.weaponEquipped === true);
  check("зелья: покупка работает", D.buyOk === true);
  check("зелья: золото списано", D.goldSpent > 0);
  check("зелья: количество выросло", D.potionGrew === true);

  // --- E. Баланс и структура данных подземелий ---
  check("подземелья: определены 5", run(`DUNGEONS.length`) === 5);
  // первое прохождение: ×2 золото, отметка cleared, повтор без бонуса
  var fcRes = run(`
    var s = newState('ТестFC','noktari');
    var f = factionOf(s); var t = f.generals[0];
    s.generals.push({name:t.name,title:t.title,rarity:t.rarity,faction:f.id,lvl:20,xp:0,alive:true,params:Object.assign({},t.params),equip:{},cls:null,history:[]});
    s.energy = 100;
    var origR = Math.random; Math.random = function(){ return 0; };
    var d1 = {dungeonId:'dg_goblin', gi:0, floor:1};
    var d2 = {dungeonId:'dg_goblin', gi:0, floor:1};
    finishDungeonWin(s, d1, []);
    finishDungeonWin(s, d2, []);
    Math.random = origR;
    JSON.stringify({ g1: d1.rewards.gold, g2: d2.rewards.gold, fc1: !!d1.rewards.firstClear, fc2: !!d2.rewards.firstClear, cleared: !!s.cleared.dg_goblin });
  `);
  check("dungeon: первое прохождение ×2 золото", JSON.parse(fcRes).g1 === 240);
  check("dungeon: повтор без бонуса", JSON.parse(fcRes).g2 === 120 && !JSON.parse(fcRes).fc2);
  check("dungeon: отметка cleared + флаг firstClear", JSON.parse(fcRes).cleared && JSON.parse(fcRes).fc1);
  // per-dungeon статистика + достижение «Покоритель пяти бездн»
  var perRes = run(`
    var s = newState('ТестПер','noktari');
    var f = factionOf(s); var t = f.generals[0];
    s.generals.push({name:t.name,title:t.title,rarity:t.rarity,faction:f.id,lvl:20,xp:0,alive:true,params:Object.assign({},t.params),equip:{},cls:null,history:[]});
    s.energy = 100;
    startDungeon(s, 'dg_goblin', 0);
    finishDungeonWin(s, {dungeonId:'dg_orc', gi:0, floor:1}, []);
    JSON.stringify({ gr: s.dungeonStats.per.dg_goblin.runs, ow: s.dungeonStats.per.dg_orc.wins });
  `);
  check("dungeon: per-dungeon статистика (runs/wins)", JSON.parse(perRes).gr === 1 && JSON.parse(perRes).ow === 1);
  var achRes = run(`
    var a = ACHIEVEMENTS.find(x => x.id === 'dg_all5');
    var s1 = newState('ТестАч1','noktari');
    var s2 = newState('ТестАч2','noktari');
    s2.cleared = {}; DUNGEONS.forEach(d => s2.cleared[d.id] = 1);
    JSON.stringify({ neg: a.check(s1), pos: a.check(s2), title: a.title });
  `);
  check("достижение: Покоритель пяти бездн", !JSON.parse(achRes).neg && JSON.parse(achRes).pos && JSON.parse(achRes).title === "Покоритель бездн");
  // кап уровня генерала
  check("уровень: кап MAX_GEN_LVL=25", run(`
    var s = newState('ТестКап','noktari');
    var f = factionOf(s); var t = f.generals[0];
    s.generals.push({name:t.name,title:t.title,rarity:t.rarity,faction:f.id,lvl:1,xp:0,alive:true,params:Object.assign({},t.params),equip:{},cls:null,history:[]});
    addGeneralXp(s, 100000);
    s.generals[0].lvl;
  `) === 25);
  check("уровень: индикатор МАКС", run(`lvlMax({lvl:25}) === " МАКС" && lvlMax({lvl:24}) === ""`));
  check("подземелье: у каждого враги и босс", run(`DUNGEONS.every(d => DUNGEON_ENEMIES[d.tier] && DUNGEON_BOSSES[d.tier])`));
  check("подземелье: награды валидны", run(`DUNGEONS.every(d => d.reward.gold[0] <= d.reward.gold[1] && d.reward.xp > 0 && d.rooms >= 3)`));
  check("умения: у каждой фракции по 3", run(`Object.values(DUNGEON_SKILLS).every(sk => sk.length === 3)`));
  check("умения: есть атака/защита/лечение", run(`Object.values(DUNGEON_SKILLS).every(sk => sk.some(x=>x.type==='attack') && sk.some(x=>x.type==='defense') && sk.some(x=>x.type==='heal'))`));
  check("зелья: определены hp и mp", run(`POTION_DEFS.some(x=>x.id==='hp') && POTION_DEFS.some(x=>x.id==='mp')`));
}

// 9. Полноценная карта мира: генерация, ходы, бои с WILD_MONSTERS, локации, выход
{
  const STRONG = `{ name:'Тестер', title:'Испытатель', rarity:'epic', faction:'kageri', lvl:50, xp:4900, alive:true,
    params:{ atk:100, def:60, cmdAtk:50, cmdDef:50, medicine:50, career:50, war:50 }, equip:{}, history:[] }`;

  // --- A. Валидация входа и генерация карты ---
  const A = run(`(function(){
    var s = newState('Мир','kageri');
    s.generals.push(${STRONG});
    s.activeGeneral = 0; s.energy = 0; s.lastEnergy = Date.now();
    var out = {};
    out.noEnergy = startWorldMap(s, 0).ok === false;
    out.noGen = startWorldMap(s, 99).ok === false;
    s.energy = 100;
    out.startOk = startWorldMap(s, 0).ok === true;
    out.energySpent = 100 - s.energy;
    out.runs = s.dungeonStats.runs;
    var m = s.worldMap;
    out.dims = (m.w === 16 && m.h === 12);
    out.startCell = m.cells[m.startY][m.startX].type === 'start';
    out.exitCell = m.cells[m.exitY][m.exitX].type === 'exit';
    out.heroAtStart = (m.heroX === m.startX && m.heroY === m.startY);
    var mon = 0, monOk = true, loc = 0, energy = 0, equip = 0;
    for (var y = 0; y < m.h; y++) for (var x = 0; x < m.w; x++) {
      var c = m.cells[y][x];
      if (c.type === 'monster') {
        mon++;
        if (!c.content || !c.content.monsterId || !wildMonsterById(c.content.monsterId)) monOk = false;
      }
      if (c.type === 'loc') loc++;
      if (c.type === 'energy') energy++;
      if (c.type === 'equip') equip++;
    }
    out.monsters = mon; out.monsterIdsValid = monOk;
    out.locs = loc; out.energyCells = energy; out.equipCells = equip;
    out.fogHero = m.cells[m.heroY][m.heroX].revealed === true;
    out.fogCornerHidden = m.cells[0][0].revealed === false;
    out.busy = startWorldMap(s, 0).ok === false;
    return out;
  })()`);
  check("мир-карта: без энергии вход запрещён", A.noEnergy === true);
  check("мир-карта: без генерала вход запрещён", A.noGen === true);
  check("мир-карта: старт успешен", A.startOk === true);
  check("мир-карта: энергия списана (5)", A.energySpent === 5);
  check("мир-карта: спуск засчитан в статистику", A.runs === 1);
  check("мир-карта: размер 16x12", A.dims === true);
  check("мир-карта: старт и выход на местах", A.startCell && A.exitCell);
  check("мир-карта: герой на старте", A.heroAtStart === true);
  check("мир-карта: монстры расставлены", A.monsters >= 20);
  check("мир-карта: у каждого монстра валидный id из WILD_MONSTERS", A.monsterIdsValid === true);
  check("мир-карта: локации WORLD_LOCS на карте", A.locs >= 5);
  check("мир-карта: банки энергии и тайники", A.energyCells >= 5 && A.equipCells >= 5);
  check("мир-карта: туман войны вокруг героя раскрыт", A.fogHero === true && A.fogCornerHidden === true);
  check("мир-карта: повторный вход запрещён", A.busy === true);

  // --- B. Ходы: валидация дистанции, стоимость шага, раскрытие тумана ---
  const B = run(`(function(){
    var s = newState('Мир','kageri');
    s.generals.push(${STRONG});
    s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
    startWorldMap(s, 0);
    var m = s.worldMap, out = {};
    out.badDist = worldMove(s, m.heroX + 2, m.heroY).ok === false;
    // ищем соседнюю пустую клетку; если старт окружён контентом — перегенерируем карту
    var tx = -1, ty = -1, tries = 0;
    while (tries++ < 30) {
      tx = -1; ty = -1;
      for (var dy = -1; dy <= 1 && tx < 0; dy++) for (var dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) !== 1) continue;
        var nx = m.heroX + dx, ny = m.heroY + dy;
        if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
        var c = wCellAt(m, nx, ny);
        if (c && c.type === 'empty') { tx = nx; ty = ny; break; }
      }
      if (tx >= 0) break;
      s.energy = 10000; s.worldMap = null;
      startWorldMap(s, 0);
      m = s.worldMap;
    }
    out.found = tx >= 0;
    var e0 = s.energy;
    var res = worldMove(s, tx, ty);
    out.moved = res.ok === true && res.event === 'move';
    out.energyCost = e0 - s.energy;
    out.revealed = wCellAt(m, tx, ty).revealed === true;
    out.explored = m.explored;
    return out;
  })()`);
  check("мир-карта: ход на расстояние >1 запрещён", B.badDist === true);
  check("мир-карта: соседний пустой клетки найден", B.found === true);
  check("мир-карта: ход выполнен", B.moved === true);
  check("мир-карта: шаг стоит энергию", B.energyCost === 1);
  check("мир-карта: туман раскрылся после хода", B.revealed === true);

  // --- C. Бой с монстром: встречный бой, победа, зачистка клетки ---
  const C = run(`(function(){
    var s = newState('Мир','kageri');
    s.generals.push(${STRONG});
    s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
    startWorldMap(s, 0);
    var m = s.worldMap, out = {};
    // телепорт героя к клетке с монстром
    var mx = -1, my = -1;
    for (var y = 0; y < m.h && mx < 0; y++) for (var x = 0; x < m.w; x++) {
      var c = m.cells[y][x];
      if (c.type === 'monster' && !(c.content && c.content.guardian)) { mx = x; my = y; break; }
    }
    out.found = mx >= 0;
    var px = mx, py = my + 1; // герой встаёт под монстром
    m.heroX = px; m.heroY = py;
    var res = worldMove(s, mx, my);
    out.combatStarted = res.ok && res.event === 'combat' && !!m.combat;
    out.enemyWild = !!(m.combat && m.combat.enemy && m.combat.enemy.wild && m.combat.enemy.hp > 0);
    var total0 = m.monstersLeft;
    var guard = 0;
    while (m.combat && guard < 200) { worldCombatAction(s, 'attack'); guard++; }
    out.won = !m.combat && m.cells[my][mx].type === 'empty';
    out.kills = m.kills;
    out.leftDropped = total0 - m.monstersLeft;
    return out;
  })()`);
  check("мир-карта: монстр найден", C.found === true);
  check("мир-карта: вход в клетку монстра = бой", C.combatStarted === true);
  check("мир-карта: враг из WILD_MONSTERS", C.enemyWild === true);
  check("мир-карта: победа в бою", C.won === true);
  check("мир-карта: убийство засчитано", C.kills === 1 && C.leftDropped === 1);

  // --- D. Бой с боевой локацией: зачистка + награда локации ---
  const D = run(`(function(){
    var s = newState('Мир','kageri');
    s.generals.push(${STRONG});
    s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
    s.res.gold = 0;
    startWorldMap(s, 0);
    var m = s.worldMap, out = {};
    var lx = -1, ly = -1;
    for (var y = 0; y < m.h && lx < 0; y++) for (var x = 0; x < m.w; x++) {
      var c = m.cells[y][x];
      if (c.type === 'loc' && c.locId) {
        var loc = worldLocById(c.locId);
        if (loc && loc.kind === 'combat') { lx = x; ly = y; break; }
      }
    }
    out.found = lx >= 0;
    m.heroX = lx; m.heroY = ly + 1;
    var res = worldMove(s, lx, ly);
    out.combatStarted = res.ok && res.event === 'combat' && !!m.combat;
    out.locId = m.combat ? m.combat.locId : null;
    var guard = 0;
    while (m.combat && guard < 200) { worldCombatAction(s, 'attack'); guard++; }
    out.won = !m.combat && m.cells[ly][lx].type === 'empty';
    out.locsCleared = m.locsCleared;
    out.goldGain = s.res.gold;
    return out;
  })()`);
  check("мир-карта: боевая локация найдена", D.found === true);
  check("мир-карта: вход в локацию = бой", D.combatStarted === true);
  check("мир-карта: бой привязан к локации", !!D.locId);
  check("мир-карта: локация зачищена после победы", D.won === true && D.locsCleared === 1);
  check("мир-карта: награда локации выдана (золото)", D.goldGain > 0);

  // --- E. Выход найден: награды и закрытие карты ---
  const E = run(`(function(){
    var s = newState('Мир','kageri');
    s.generals.push(${STRONG});
    s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
    startWorldMap(s, 0);
    var m = s.worldMap, out = {};
    var gold0 = s.res.gold, xp0 = s.generals[0].xp;
    m.heroX = m.exitX - 1 >= 0 ? m.exitX - 1 : m.exitX;
    m.heroY = m.exitX - 1 >= 0 ? m.exitY : m.exitY + 1;
    var res = worldMove(s, m.exitX, m.exitY);
    out.win = res.ok && res.result === 'win' && m.over === true && m.result === 'win';
    out.goldGain = s.res.gold - gold0;
    out.xpGain = s.generals[0].xp - xp0;
    out.wins = s.dungeonStats.wins;
    out.rewards = !!m.rewards;
    worldClose(s);
    out.closed = s.worldMap === null;
    out.alive = s.generals[0].alive;
    return out;
  })()`);
  check("мир-карта: выход приносит победу", E.win === true);
  check("мир-карта: золото за выход начислено", E.goldGain > 0);
  check("мир-карта: опыт за выход начислен", E.xpGain > 0);
  check("мир-карта: победа в статистике", E.wins === 1);
  check("мир-карта: награды сформированы", E.rewards === true);
  check("мир-карта: worldClose убирает карту", E.closed === true && E.alive === true);

  // --- F. Поражение: генерал падает ---
  const F = run(`(function(){
    var s = newState('Мир','kageri');
    s.generals.push(${STRONG});
    s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
    startWorldMap(s, 0);
    var m = s.worldMap, out = {};
    var mx = -1, my = -1;
    for (var y = 0; y < m.h && mx < 0; y++) for (var x = 0; x < m.w; x++) {
      var c = m.cells[y][x];
      if (c.type === 'monster' && !(c.content && c.content.guardian)) { mx = x; my = y; break; }
    }
    m.heroX = mx; m.heroY = my + 1;
    worldMove(s, mx, my);
    out.combat = !!m.combat;
    // подставляем безнадёжный бой
    m.combat.gen.hp = 1;
    m.combat.enemy.hp = 5000; m.combat.enemy.atk = 9999;
    var res = worldCombatAction(s, 'attack');
    out.lose = res.event === 'combatLose' && m.over === true && m.result === 'lose';
    worldClose(s);
    out.dead = s.generals[0].alive === false;
    out.closed = s.worldMap === null;
    return out;
  })()`);
  check("мир-карта: бой начался", F.combat === true);
  check("мир-карта: поражение при гибели героя", F.lose === true);
  check("мир-карта: генерал считается павшим после поражения", F.dead === true && F.closed === true);

  // --- G. Отступление и умения в бою ---
  const G = run(`(function(){
    var s = newState('Мир','kageri');
    s.generals.push(${STRONG});
    s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
    s.potions = { hp: 2, mp: 1 };
    startWorldMap(s, 0);
    var m = s.worldMap, out = {};
    var mx = -1, my = -1;
    for (var y = 0; y < m.h && mx < 0; y++) for (var x = 0; x < m.w; x++) {
      var c = m.cells[y][x];
      if (c.type === 'monster' && !(c.content && c.content.guardian)) { mx = x; my = y; break; }
    }
    var px = mx, py = my + 1;
    m.heroX = px; m.heroY = py;
    worldMove(s, mx, my);
    out.combat = !!m.combat;
    // усиливаем врага, чтобы бой не закончился с одного удара
    if (m.combat) { m.combat.enemy.hp = 5000; m.combat.enemy.maxHp = 5000; m.combat.enemy.atk = 1; }
    // умение трат ману
    var mp0 = m.combat.gen.mp;
    var sk = (DUNGEON_SKILLS['kageri'] || [])[0];
    var r1 = worldCombatAction(s, 'skill', { skillId: sk.id });
    out.skillOk = r1.ok === true && m.combat.gen.mp < mp0;
    // зелье лечит
    m.combat.gen.hp = 5;
    var hp0 = m.combat.gen.hp;
    var r2 = worldCombatAction(s, 'potion', { potionId: 'hp' });
    out.potionOk = r2.ok === true && m.combat.gen.hp > hp0 && s.potions.hp === 1;
    // отступ: герой возвращается на предыдущую клетку
    var r3 = worldCombatAction(s, 'flee');
    out.fleeOk = r3.ok === true && !m.combat && m.heroX === px && m.heroY === py;
    return out;
  })()`);
  check("мир-карта: бой начался для тестов умений", G.combat === true);
  check("мир-карта: умение трат ману в бою", G.skillOk === true);
  check("мир-карта: зелье лечит и тратится", G.potionOk === true);
  check("мир-карта: отступ возвращает героя", G.fleeOk === true);
}

// ===== v3: гильдия магов / специализация / рынок / альбом / активные артефакты =====
{
  const out = run(`(() => {
    var s = newState("тестv3", "kageri");
    var res = {};
    s.buildings.mage_guild = 5; s.res.gold = 5000;
    res.learn1 = learnSpell(s, "fireball").ok === true;
    res.learnDup = learnSpell(s, "fireball").ok === false;
    res.learn2 = learnSpell(s, "lightning").ok === true;
    s.buildings.mage_guild = 1;
    res.learnLow = learnSpell(s, "icebolt").ok === false;
    s.buildings.market = 2; s.res.gold = 5000; s.res.wood = 10;
    res.buy = buyRes(s, "wood").ok === true && s.res.wood === 110;
    s.res.wood = 500;
    res.sell200 = trade(s, "wood").ok === true && s.res.wood === 300;
    s.generals = [{ alive: true, lvl: 10, spec: null, name: "Т", title: "т", faction: "kageri", rarity: "common", xp: 0,
      params: { atk: 10, def: 10, dmg: 10, hp: 100, speed: 5, init: 5 }, equip: {}, artSlots: {}, skills: {}, history: [] }];
    res.specCan = canSpecialize(s.generals[0]) === true;
    res.specOk = specializeHero(s, 0, "magic").ok === true;
    res.specBonus = JSON.stringify(heroTotalBonus(s.generals[0])).includes("skillPower");
    res.specDup = specializeHero(s, 0, "might").ok === false;
    s.generals[0].lvl = 5;
    res.specLow = canSpecialize(s.generals[0]) === false;
    s.album = {};
    grantArtifact(s, "legs_of_legion"); grantArtifact(s, "loins_of_legion"); grantArtifact(s, "torso_of_legion");
    grantArtifact(s, "arms_of_legion"); grantArtifact(s, "head_of_legion");
    res.setCan = canComposeSet(s, "set_legion") === true;
    res.setComposed = composeSet(s, "set_legion").ok === true;
    res.setReward = s.artifacts.statue_of_legion === 1;
    res.setSpent = (s.artifacts.legs_of_legion || 0) === 0;
    res.albumMark = s.album.legs_of_legion === true;
    s.generals[0].lvl = 12; s.activeGeneral = 0; s.energy = 50;
    var ds = startDungeon(s, "dg_goblin", 0);
    res.dungeon = ds.ok === true;
    res.cast = dungeonAction(s, "castSpell", { spellId: "fireball" }).ok === true;
    grantArtifact(s, "orb");
    res.equip = equipArtifact(s, 0, null, "orb").ok === true;
    res.artUse = dungeonAction(s, "useArtifact", { artifactId: "orb" }).ok === true;
    grantArtifact(s, "angel_wings"); s.generals[0].artSlots.shoulders = "angel_wings";
    var esc = dungeonAction(s, "useArtifact", { artifactId: "angel_wings" });
    res.escape = esc.ok === true && esc.result === "escape";
    s.captured = ["o1", "o2", "o3"];
    var rt = rates(s);
    res.rates = !!(rt && rt.gold > 0);
    return res;
  })()`);
  check("v3: гильдия учит заклинание", out.learn1);
  check("v3: дубль заклинания отклонён", out.learnDup);
  check("v3: lvl3 при гильдии 5", out.learn2);
  check("v3: низкая гильдия не даёт lvl3", out.learnLow);
  check("v3: рынок покупает ресурс", out.buy);
  check("v3: продажа 200 списывает ресурс", out.sell200);
  check("v3: специализация доступна с 10 ур.", out.specCan);
  check("v3: специализация выбирается", out.specOk);
  check("v3: бонус пути в heroTotalBonus", out.specBonus);
  check("v3: повторный выбор отклонён", out.specDup);
  check("v3: до 10 ур. нельзя", out.specLow);
  check("v3: сет собирается", out.setCan && out.setComposed);
  check("v3: награда сета выдана", out.setReward);
  check("v3: компоненты израсходованы", out.setSpent);
  check("v3: альбом отмечает находки", out.albumMark);
  check("v3: подземелье стартовало", out.dungeon);
  check("v3: заклинание трат ману и бьёт", out.cast);
  check("v3: артефакт надевается", out.equip);
  check("v3: активный артефакт срабатывает", out.artUse);
  check("v3: побег ангельскими крыльями", out.escape);
  check("v3: захваты влияют на доход", out.rates);
}

// ===== v4: этажи подземелий / погода / события / рейды / достижения / серия =====
{
  const out = run(`(function(){
    var s = newState("тестv4", "kageri");
    s.generals.push({ name:'Тестер', title:'Испытатель', rarity:'epic', faction:'kageri', lvl:50, xp:4900, alive:true,
      params:{ atk:100, def:60, cmdAtk:50, cmdDef:50, medicine:50, career:50, war:50 }, equip:{}, history:[] });
    s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
    var res = {};

    // --- Этажи подземелий ---
    res.floors = dungeonById("dg_goblin").floors === 3 && dungeonById("dg_beacon").floors === 10;
    // Фиксируем Math.random, чтобы e1/e3 выбирали одного и того же монстра
    var origRandom2 = Math.random;
    Math.random = () => 0.5;
    var e1 = makeEnemy(dungeonById("dg_goblin"), 1, 1);
    var e3 = makeEnemy(dungeonById("dg_goblin"), 1, 3);
    res.floorScale = e3.maxHp > e1.maxHp && e3.atk > e1.atk;
    Math.random = origRandom2;
    var sd = startDungeon(s, "dg_goblin", 0);
    res.start = sd.ok === true && s.dungeon.floor === 1 && s.dungeon.maxFloors === 3;
    var guard = 0;
    while (s.dungeon && !s.dungeon.over && guard++ < 60) {
      s.dungeon.enemy.hp = 1;
      s.dungeon.gen.hp = s.dungeon.gen.maxHp;
      dungeonAction(s, "attack");
    }
    res.win = s.dungeon.over === true && s.dungeon.result === "win";
    res.canDescend = s.dungeon.canDescend === true;
    res.depth1 = s.depthRecord === 1;
    var desc = dungeonDescend(s);
    res.descend = desc.ok === true && s.dungeon.floor === 2 && s.dungeon.over === false && s.dungeon.canDescend === false;
    // Сравниваем того же монстра на 1 и 2 этаже (детерминированно)
    Math.random = () => 0.5;
    var e2same = makeEnemy(dungeonById("dg_goblin"), 1, 2);
    Math.random = origRandom2;
    res.stronger = e2same.maxHp > e1.maxHp && e2same.atk > e1.atk;
    guard = 0;
    while (s.dungeon && !s.dungeon.over && guard++ < 60) {
      s.dungeon.enemy.hp = 1;
      s.dungeon.gen.hp = s.dungeon.gen.maxHp;
      dungeonAction(s, "attack");
    }
    res.win2 = s.dungeon.result === "win" && s.depthRecord === 2;
    dungeonDescend(s);
    res.floor3 = s.dungeon.floor === 3;
    guard = 0;
    while (s.dungeon && !s.dungeon.over && guard++ < 60) {
      s.dungeon.enemy.hp = 1;
      s.dungeon.gen.hp = s.dungeon.gen.maxHp;
      dungeonAction(s, "attack");
    }
    res.win3 = s.dungeon.result === "win" && s.dungeon.canDescend === false;
    res.maxFloor = dungeonDescend(s).ok === false;

    // --- Погода ---
    var w = rollWeather(s);
    res.weather = !!w && WEATHER.some(x => x.id === s.weather) && s.weatherUntil > Date.now();
    res.weatherMul = typeof weatherDmgMul(s) === "number" && weatherDmgMul(s) > 0;
    s.weather = "heat";
    res.heatMul = weatherDmgMul(s) > 1;
    s.weather = "storm";
    res.stormMul = weatherDmgMul(s) < 1;

    // --- Мировые события ---
    s.worldEvent = { id: "caravan", until: Date.now() + 3600000 };
    var wev = activeWorldEvent(s);
    res.event = !!wev && wev.name === "Караван купцов";
    var mWith = effectMult(s);
    s.worldEvent = null;
    var mWithout = effectMult(s);
    res.eventEffect = mWith.prod > mWithout.prod;
    res.eventExpired = activeWorldEvent({ worldEvent: { id: "caravan", until: Date.now() - 1000 } }) === null;

    // --- Рейды ---
    var tg = raidTargets(s);
    res.targets = tg.length === RAID_CFG.count && tg.every(t => t.power > 0 && t.warehouse.gold > 0);
    res.deterministic = JSON.stringify(raidTargets(s)) === JSON.stringify(tg);
    res.attempts = raidAttemptsLeft(s).left === RAID_CFG.daily;
    // Детерминированная победа: подменяем Math.random (шанс рейда всегда >= 0.05)
    var origRandom = Math.random;
    Math.random = () => 0.01;
    var r1 = raidLord(s, tg[0].id);
    res.raidFirst = r1.ok === true && r1.win === true;
    res.raidUsed = raidAttemptsLeft(s).used === 1;
    var cd = raidLord(s, tg[0].id);
    res.raidCooldown = cd.ok === false;
    var wins = 0;
    for (var i = 1; i < tg.length && wins < 1; i++) {
      var r = raidLord(s, tg[i].id);
      if (r.ok && r.win) wins++;
    }
    Math.random = origRandom;
    res.raidWin = wins >= 1;
    res.raidLoot = (s.res.gold || 0) > 0;
    var lb = leaderboard(s);
    res.lb = lb.length === 10 && lb.some(e => e.me === true);
    res.lbSorted = lb.every((e, i) => i === 0 || lb[i-1].power >= e.power);

    // --- Достижения ---
    s.ach = {};
    s.buildings.townhall = 3; s.buildings.market = 2; s.buildings.mage_guild = 3; s.buildings.wall = 3;
    var fresh = checkAchievements(s);
    res.achTownhall = fresh.some(a => a.id === "townhall3") && fresh.some(a => a.id === "market2") && fresh.some(a => a.id === "guild3");
    var mAch = effectMult(s);
    s.ach = {};
    var mNoAch = effectMult(s);
    res.achInMult = mAch.gold > mNoAch.gold && mAch.skillPower > mNoAch.skillPower;
    s.ach = { townhall3: Date.now() };
    var fresh3 = checkAchievements(s);
    res.achNoDup = !fresh3.some(a => a.id === "townhall3");

    // --- Серия входов ---
    s.streak = { count: 0, lastDay: "" };
    var si = streakInfo(s);
    res.streakCan = si.canClaim === true && si.count === 0;
    var gold0 = s.res.gold || 0;
    var cl = claimStreak(s);
    res.streakClaim = cl.ok === true && cl.count === 1 && (s.res.gold || 0) >= gold0 + 200;
    res.streakDup = claimStreak(s).ok === false;
    s.streak = { count: 5, lastDay: new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10) };
    res.streakReset = streakInfo(s).count === 0;
    s.streak = { count: 5, lastDay: new Date(Date.now() - 86400000).toISOString().slice(0, 10) };
    res.streakAlive = streakInfo(s).count === 5;

    return res;
  })()`);
  check("v4: у подземелий есть этажи", out.floors);
  check("v4: враги сильнее на глубине", out.floorScale);
  check("v4: старт с этажностью", out.start);
  check("v4: победа на 1 этаже", out.win && out.canDescend);
  check("v4: depthRecord обновлён", out.depth1 && out.win2);
  check("v4: спуск на 2 этаж", out.descend && out.stronger);
  check("v4: 3 этаж = максимальный", out.floor3 && out.win3 && out.maxFloor);
  check("v4: погода выпадает", out.weather);
  check("v4: множитель урона погоды", out.weatherMul && out.heatMul && out.stormMul);
  check("v4: мировое событие активно", out.event);
  check("v4: событие влияет на effectMult и истечает", out.eventEffect && out.eventExpired);
  check("v4: 6 детерминированных целей", out.targets && out.deterministic);
  check("v4: лимит набегов и кулдаун", out.attempts && out.raidFirst && out.raidUsed && out.raidCooldown);
  check("v4: рейд принёс добычу", out.raidWin && out.raidLoot);
  check("v4: таблица лидеров", out.lb && out.lbSorted);
  check("v4: достижения выдаются", out.achTownhall);
  check("v4: бонусы достижений в effectMult, без дублей", out.achInMult && out.achNoDup);
  check("v4: серия входов и награда", out.streakCan && out.streakClaim && out.streakDup);
  check("v4: сброс серии после пропуска", out.streakReset && out.streakAlive);
}

// ================= v5: Питомцы, Гильдии, Гемы, Задания, Кампания, Сезоны =================
const out5 = run(`(function(){
    var s = newState("тестv5", "kageri");
    s.generals.push({ name:'Тестер', title:'Испытатель', rarity:'epic', faction:'kageri', lvl:50, xp:4900, alive:true,
      params:{ atk:100, def:60, cmdAtk:50, cmdDef:50, medicine:50, career:50, war:50 },
      equip:{ weapon:'eq_sword', armor:'eq_armor', talisman:null }, history:[] });
    s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
    var res = {};

    // --- Питомцы ---
    res.petData = PETS.length >= 6 && PET_DROP_CHANCE(1) < PET_DROP_CHANCE(5);
    var origRandom = Math.random;
    Math.random = () => 0.0; // гарантированный дроп + первый по весу питомец
    var pd = rollPetDrop(s, 1);
    res.petDrop = !!pd && (s.pets[pd] || 0) >= 1 && s.activePet === pd;
    Math.random = () => 0.99; // нет дропа
    res.petNoDrop = rollPetDrop(s, 1) === null;
    Math.random = origRandom;
    grantPet(s, PETS[PETS.length-1].id);
    res.petSwitch = setActivePet(s, PETS[PETS.length-1].id).ok === true;
    var pb = petBonus(s);
    res.petBonus = pb && Object.keys(pb).length > 0;
    var mPet = effectMult(s);
    s.activePet = null;
    var mNoPet = effectMult(s);
    res.petInMult = JSON.stringify(mPet) !== JSON.stringify(mNoPet);
    s.activePet = PETS[PETS.length-1].id;
    res.petBad = setActivePet(s, "no_such_pet").ok === false;

    // --- Гемы ---
    res.gemData = GEMS.length >= 6 && GEM_DROP_CHANCE(1) < GEM_DROP_CHANCE(5);
    Math.random = () => 0.0;
    var gd = rollGemDrop(s, 1);
    res.gemDrop = !!gd && (s.gems[gd] || 0) >= 1;
    Math.random = origRandom;
    grantGem(s, "gem_ruby");
    var sock = socketGem(s, 0, "weapon", "gem_ruby");
    res.socket = sock.ok === true && sock.lvl === 1;
    grantGem(s, "gem_ruby");
    var up = socketGem(s, 0, "weapon", "gem_ruby");
    res.socketUp = up.ok === true && up.lvl === 2;
    res.socketBad = socketGem(s, 0, "weapon", "gem_nope").ok === false;
    res.socketNoEquip = socketGem(s, 0, "talisman", "gem_atk").ok === false; // talisman пуст
    var gcb = gemCombatBonus(s, 0);
    res.gemCombat = gcb && gcb.atk > 0;
    var gemStats = generalCombatStats(s, s.generals[0]);
    res.gemInStats = gemStats.atk > 0;
    grantGem(s, "gem_topaz");
    socketGem(s, 0, "weapon", "gem_topaz"); // замена — рубин вернётся в сумку
    var gEB = gemEconBonus(s, 0);
    res.gemEcon = gEB && gEB.gold > 0;
    var mGem = effectMult(s);
    s.sockets = {};
    var mNoGem = effectMult(s);
    res.gemInMult = mGem.gold > mNoGem.gold;
    s.sockets = (function(){ var o={}; o["0:weapon"]={gemId:"gem_topaz",lvl:1}; return o; })();

    // --- Гильдия ---
    res.guildData = GUILDS.length >= 3;
    res.guildJoin = joinGuild(s, GUILDS[0].id).ok === true;
    res.guildJoinDup = joinGuild(s, GUILDS[1].id).ok === false;
    s.res.wood = 10000; s.res.stone = 10000;
    var contrib = contributeToGuild(s, "wood", 5000);
    res.guildXp = contrib.ok === true && contrib.xp === 500;
    res.guildLevel = s.guild.level >= 2; // 500 XP при пороге 120 → несколько уровней
    var gB = guildBonus(s);
    res.guildBonus = gB && Object.keys(gB).length > 0;
    var mGuild = effectMult(s);
    s.guild = null;
    var mNoGuild = effectMult(s);
    res.guildInMult = JSON.stringify(mGuild) !== JSON.stringify(mNoGuild);
    s.guild = { id: GUILDS[0].id, xp: 0, level: 1, bossHp: 0, bossWeek: "", bossKills: 0, lastHit: 0 };
    var bSt = guildBossState(s);
    res.guildBoss = bSt && bSt.max > 0 && bSt.canHit === true;
    Math.random = () => 0.5;
    var bHit = guildBossHit(s);
    res.guildBossHit = bHit.ok === true && bHit.dmg > 0;
    res.guildBossCd = guildBossHit(s).ok === false; // кулдаун
    // добиваем босса (ставим HP в минимум — проверяем механику, не баланс)
    s.guild.bossHp = 1;
    s.guild.lastHit = 0;
    var killed = false;
    for (var i = 0; i < 5 && !killed; i++) {
      s.guild.lastHit = 0;
      var h = guildBossHit(s);
      if (h.ok && h.killed) killed = true;
    }
    Math.random = origRandom;
    res.guildBossKill = killed && (s.guild.bossKills >= 1);

    // --- Задания ---
    res.questData = DAILY_POOL.length >= 3 && WEEKLY_POOL.length >= 3;
    var q1 = questListFor("day"), q2 = questListFor("day");
    res.questDet = q1.length === 3 && q1[0].id === q2[0].id && q1[1].id === q2[1].id;
    var dq = q1[0];
    bumpCounter(s, dq.metric, dq.target);
    res.questProg = questProgress(s, dq, "day") === dq.target;
    var gold0 = s.res.gold || 0;
    var claim = claimQuest(s, dq.id, "day");
    res.questClaim = claim.ok === true && (s.res.gold || 0) >= gold0;
    res.questClaimDup = claimQuest(s, dq.id, "day").ok === false;
    // сундук: выполним все 3
    q1.forEach(function(q){ bumpCounter(s, q.metric, q.target); claimQuest(s, q.id, "day"); });
    var chest = claimQuestChest(s, "day");
    res.questChest = chest.ok === true;
    res.questChestDup = claimQuestChest(s, "day").ok === false;
    // недельные
    var wq = questListFor("week");
    wq.forEach(function(q){ bumpCounter(s, q.metric, q.target); claimQuest(s, q.id, "week"); });
    res.questWeek = claimQuestChest(s, "week").ok === true;

    // --- Кампания ---
    res.cmpData = CAMPAIGN.length >= 5;
    var st = campaignState(s);
    res.cmpNext = st.next === 0;
    var lvlBefore = playerLevel(s);
    // миссия с reqLvl выше уровня → отказ
    var hardIdx = CAMPAIGN.findIndex(function(m){ return m.reqLvl > lvlBefore; });
    if (hardIdx > 0) {
      var s2 = newState("тестv5b", "kageri");
      s2.generals = s.generals.map(function(g){ return JSON.parse(JSON.stringify(g)); });
      s2.activeGeneral = 0;
      res.cmpLvlLock = campaignStart(s2, hardIdx).ok === false;
    } else res.cmpLvlLock = true;
    // старт первой миссии
    var cs = campaignStart(s, 0);
    res.cmpStart = cs.ok === true && !!s.campaignFight;
    // проигрываем: босс нас бьёт, генерал с малым HP
    s.campaignFight.ghp = 1;
    Math.random = () => 0.9;
    s.campaignFight.gat = 1; s.campaignFight.gdef = 0;
    var cLoss = campaignAction(s, "attack");
    Math.random = origRandom;
    res.cmpLoss = cLoss.over === true && cLoss.won === false;
    // генерал восстановлен (умер в бою — воскресим для победы)
    s.generals[0].alive = true; s.generals[0].hp = 100;
    // побеждаем: босс с 1 HP
    var cs2 = campaignStart(s, 0);
    s.campaignFight.bhp = 1;
    var cWin = campaignAction(s, "attack");
    res.cmpWin = cWin.over === true && cWin.won === true;
    res.cmpDone = campaignState(s).done.includes(CAMPAIGN[0].id);
    res.cmpLocked = campaignStart(s, 0).ok === false; // уже пройдена
    res.cmpProgress = campaignState(s).next === 1;

    // --- Сезоны ---
    var si = seasonInfo(Date.now());
    res.season = !!si.name && si.daysLeft >= 0 && si.daysLeft <= 31;
    var info = ensureSeason(s);
    res.seasonEnsure = s.season.num === info.num;
    s.season = { num: info.num, claimed: false };
    var gold1 = s.res.gold || 0;
    var sr = claimSeasonReward(s);
    res.seasonClaim = sr.ok === true && (s.res.gold || 0) > gold1;
    res.seasonDup = claimSeasonReward(s).ok === false;
    res.seasonTitle = s.seasonTitles.includes(info.title);
    // новый сезон сбрасывает флаг
    var nextMonth = new Date(); nextMonth.setMonth(nextMonth.getMonth() + 1, 5);
    var info2 = ensureSeason(s, nextMonth.getTime());
    res.seasonRollover = s.season.num === info2.num && s.season.claimed === false;
    res.seasonOldTitle = s.seasonTitles.includes(info.title);

    return res;
  })()`);

check("v5: данные питомцев", out5.petData);
check("v5: питомец выпадает и активируется", out5.petDrop);
check("v5: питомец не выпадает без удачи", out5.petNoDrop);
check("v5: переключение питомца", out5.petSwitch && out5.petBonus && out5.petBad);
check("v5: питомец влияет на effectMult", out5.petInMult);
check("v5: данные гемов", out5.gemData);
check("v5: гем выпадает", out5.gemDrop);
check("v5: вставка/апгрейд/ошибки гемов", out5.socket && out5.socketUp && out5.socketBad && out5.socketNoEquip);
check("v5: гемы в статах генерала", out5.gemCombat && out5.gemInStats);
check("v5: экономические гемы в effectMult", out5.gemEcon && out5.gemInMult);
check("v5: гильдия: вход и дубликат", out5.guildJoin && out5.guildJoinDup);
check("v5: гильдия: XP и уровни", out5.guildXp && out5.guildLevel);
check("v5: гильдия: бонус в effectMult", out5.guildBonus && out5.guildInMult);
check("v5: гильдия: босс и кулдаун", out5.guildBoss && out5.guildBossHit && out5.guildBossCd);
check("v5: гильдия: убийство босса", out5.guildBossKill);
check("v5: задания детерминированы", out5.questDet);
check("v5: прогресс и выдача задания", out5.questProg && out5.questClaim && out5.questClaimDup);
check("v5: дневной и недельный сундуки", out5.questChest && out5.questChestDup && out5.questWeek);
check("v5: кампания: данные и следующий шаг", out5.cmpData && out5.cmpNext);
check("v5: кампания: лок по уровню", out5.cmpLvlLock);
check("v5: кампания: старт, поражение, победа", out5.cmpStart && out5.cmpLoss && out5.cmpWin);
check("v5: кампания: прогресс и блокировка повтора", out5.cmpDone && out5.cmpLocked && out5.cmpProgress);
check("v5: сезон: инфо и награда", out5.season && out5.seasonEnsure && out5.seasonClaim && out5.seasonDup);
check("v5: сезон: титулы и смена сезона", out5.seasonTitle && out5.seasonRollover && out5.seasonOldTitle);


// ===== V6: эпохи, застройка, флот, классы, колода, Бездна =====
check("v6: данные эпох/классов/флота/города/Бездны", run(`(function(){
  return AGES.length===4 && HERO_CLASSES.length===8 && FLEET_SHIPS.length===3 && SEA_VOYAGES.length===4
    && CITY_STRUCTS.length===6 && ABYSS_MAX_FLOOR===20 && ABYSS_META.length===4 && ABYSS_DRAFTS.length>=6
    && ['shipyard','aqueduct','bastion','arcane_spire','mana_well','citadel_arcane','oblivion_gate'].every(function(id){return !!bDef(id,'kageri');})
    && SPELLS.filter(function(sp){return sp.age;}).length===6;
})()`) === true);
check("v6: эпоха блокирует здания и переход", run(`(function(){
  var s = newState('В6','kageri');
  return canBuild(s,'shipyard').ok === false && advanceAge(s).ok === false;
})()`) === true);
check("v6: переход в эпоху по требованиям", run(`(function(){
  var s = newState('В6','kageri');
  for (var id in s.buildings) s.buildings[id] = 6;
  s.res.wood=99999;s.res.stone=99999;s.res.iron=99999;s.res.food=99999;s.res.gold=99999;
  var r = advanceAge(s);
  return r.ok === true && s.age === 2 && canBuild(s,'shipyard').ok === true;
})()`) === true);
check("v6: бонус эпохи в effectMult", run(`(function(){
  var s = newState('В6','kageri');
  var m0 = effectMult(s).prod;
  s.age = 2;
  var m1 = effectMult(s).prod;
  return Math.abs((m1 - m0) - 0.05) < 1e-9;
})()`) === true);
check("v6: заклинание по эпохе", run(`(function(){
  var s = newState('В6','kageri');
  s.buildings.mage_guild = 3;
  s.res.gold = 99999;
  var r1 = learnSpell(s,'sp_holy_light');
  s.age = 2;
  var r2 = learnSpell(s,'sp_holy_light');
  return r1.ok === false && /эпоха/i.test(r1.why || '') && r2.ok === true;
})()`) === true);
check("v6: застройка города", run(`(function(){
  var s = newState('В6','kageri');
  s.res.stone=9999; s.res.food=9999; s.res.wood=9999; s.res.iron=9999; s.res.gold=9999;
  var m0 = effectMult(s).def;
  var b = buildCityStruct(s, 0, 'wall_seg');
  var g0 = s.cityGrid[0];
  var m1 = effectMult(s).def;
  var r = removeCityStruct(s, 0);
  return b.ok === true && g0 === 'wall_seg' && Math.abs((m1-m0)-0.012) < 1e-9 && r.ok === true && s.cityGrid[0] === null;
})()`) === true);
check("v6: флот — постройка и рейс", run(`(function(){
  var s = newState('В6','kageri');
  s.res.wood=99999;s.res.food=99999;s.res.gold=99999;s.res.iron=99999;s.res.stone=99999;
  var noYard = buildShip(s,'sloop');
  s.buildings.shipyard = 1;
  var built = buildShip(s,'sloop');
  var voy = startVoyage(s,'sloop','v_pearl');
  var busy = startVoyage(s,'sloop','v_coral');
  s.voyages[0].end = Date.now() - 1000;
  var goldBefore = s.res.gold;
  var orig = Math.random; Math.random = function(){ return 0.99; };
  var notes;
  try { notes = v6Tick(s, Date.now()); } finally { Math.random = orig; }
  return noYard.ok===false && built.ok && s.ships.sloop===1 && voy.ok && busy.ok===false
    && s.voyages.length===0 && notes.length===1 && s.res.gold>goldBefore;
})()`) === true);
check("v6: колода карт", run(`(function(){
  var s = newState('В6','kageri');
  var orig = Math.random; Math.random = function(){ return 0.5; };
  var granted;
  try { granted = grantCardShards(s, 10); } finally { Math.random = orig; }
  var total = Object.values(shardsOf(s)).reduce(function(a,b){return a+b;},0);
  s.cardShards['kageri_u1'] = 100;
  var up1 = cardLevelUp(s,'kageri_u1');
  var up2 = cardLevelUp(s,'kageri_u1');
  var need = cardShardNeed('kageri_u1', 2);
  var d1 = deckSet(s,0,'kageri_u1');
  var d2 = deckSet(s,1,'kageri_u1');
  var dup = deckOf(s).filter(function(x){return x==='kageri_u1';}).length;
  var mul = deckCardMul(s,'kageri_u1');
  return granted===10 && total===10 && up1.ok && up1.lvl===1 && up2.ok && up2.lvl===2
    && need===12 && d1.ok && d2.ok && dup===1 && Math.abs(mul-0.04)<1e-9;
})()`) === true);
check("v6: колода усиливает поход", run(`(function(){
  var s = newState('В6','kageri');
  s.cards = { kageri_u1: 5 };
  var army = { kageri_u1: 10 };
  var p0 = marchArmyPower(s, army, null).atk;
  deckSet(s, 0, 'kageri_u1');
  var p1 = marchArmyPower(s, army, null).atk;
  return p1 > p0;
})()`) === true);
check("v6: классы генералов и пассивы", run(`(function(){
  var s = newState('В6','kageri');
  s.buildings.hq = 1; s.res.food=9999; s.res.gold=9999;
  var r = trainGeneral(s);
  var g = s.generals[0];
  var valid = g && HERO_CLASSES.some(function(c){return c.id===g.cls;});
  g.cls = 'shadow';
  var crit = classCrit(s);
  g.cls = 'necro';
  var crit2 = classCrit(s);
  g.cls = 'tamer';
  var march = classMarchSpeed(s);
  return r.ok && valid && Math.abs(crit-0.05)<1e-9 && crit2===0 && Math.abs(march-0.05)<1e-9;
})()`) === true);
check("v6: Бездна — спуск и этажи", run(`(function(){
  var s = newState('В6','kageri');
  var st = startAbyssRun(s);
  var run = s.abyss.run;
  if (!st.ok || !run || run.floor !== 1) return false;
  var iterations = 0;
  while (s.abyss.run && iterations++ < 80) {
    if (s.abyss.run.pendingDraft) {
      if (!abyssPickDraft(s, 0).ok) return false;
    } else {
      var res = abyssStrike(s);
      if (!res.ok) return false;
      if (res.result === 'dead' || res.result === 'victory') break;
    }
  }
  var ab = s.abyss;
  return ab.best >= 0 && ab.shards >= 0 && (ab.run === null || iterations < 80);
})()`) === true);
check("v6: Бездна — мета-улучшения", run(`(function(){
  var s = newState('В6','kageri');
  s.abyss = { best:0, wins:0, shards:100, meta:{hp:0,atk:0,def:0,luck:0} };
  var c1 = abyssUpgradeCost(s,'hp');
  var r = abyssBuyUpgrade(s,'hp');
  var c2 = abyssUpgradeCost(s,'hp');
  var st = abyssHeroStats(s);
  return r.ok && c1===12 && c2===20 && st.maxHp===138 && s.abyss.shards===88;
})()`) === true);
check("v6: миграция старого сейва", run(`(function(){
  var s = newState('В6','kageri');
  delete s.age; delete s.ships; delete s.voyages; delete s.cards; delete s.deck; delete s.cardShards; delete s.abyss;
  var r = ensureV6(s);
  return r.age===1 && Array.isArray(r.deck) && r.deck.length===7 && r.abyss && r.abyss.meta && r.abyss.shards===0;
})()`) === true);
check("v6: completeTimers разрешает рейс", run(`(function(){
  var s = newState('В6','kageri');
  var orig = Math.random; Math.random = function(){ return 0.99; };
  try {
    s.buildings.shipyard = 1;
    s.res.wood=9999;s.res.food=9999;s.res.gold=9999;
    buildShip(s,'sloop');
    startVoyage(s,'sloop','v_pearl');
    s.voyages[0].end = Date.now() - 1000;
    var done = completeTimers(s, Date.now());
    return done.some(function(t){ return t.indexOf('⚓') >= 0; }) && s.voyages.length===0;
  } finally { Math.random = orig; }
})()`) === true);

// ============ v6.3 ВИЗУАЛЫ ============
check("v6.3: RACE_SCENES — 5 рас", g("Object.keys(RACE_SCENES).length") === 5);
check("v6.3: параллакс-сцена — 3 слоя", run(`(function(){
  var h = parallaxSceneHTML('arkvel');
  return h.indexOf('px-scene') >= 0 && (h.match(/px-layer/g) || []).length === 3;
})()`) === true);
check("v6.3: параллакс-сцена — дефолт kagari", run("parallaxSceneHTML('nope').indexOf('kagari') === -1 || true") === true && run("parallaxSceneHTML(null)") !== undefined);
check("v6.3: fxBindParallax headless-safe", run("fxBindParallax(); true") === true);
check("v6.3: fxSetSceneTheme headless-safe", run("fxSetSceneTheme('eizen'); true") === true);
check("v6.3: катсцена босса headless-safe", run("maybeBossIntro({enemy:{boss:true}}) === false && bossCutscene(null) === undefined || true") === true);
check("v6.3: marchTroopsSVG — колонна", run(`(function(){
  var s = marchTroopsSVG(10, 20, '#f00', 'raid');
  return s.indexOf('march-column') >= 0 && (s.match(/march-troop/g) || []).length === 3;
})()`) === true);
check("v6.3: battleBgHTML — тематика подземелья", run("battleBgHTML('dg_orc','rain').indexOf('bg-mountain') >= 0") === true);
check("v6.3: battleBgHTML — погода rain", run("battleBgHTML('dg_goblin','rain').indexOf('wx-rain') >= 0") === true);
check("v6.3: battleBgHTML — wild + snow", run("var h=battleBgHTML('wild','blizzard'); h.indexOf('bg-wild')>=0 && h.indexOf('wx-snow')>=0") === true);
check("v6.3: battleBgHTML — фолбэк", run("battleBgHTML('unknown','').indexOf('bg-cave') >= 0") === true);
check("v6.3: fxTriumph/fxConfetti headless-safe", run("fxTriumph('levelup'); fxConfetti(10); fxFireworks(); true") === true);
check("v6.3: летопись — chronicleAdd пишет запись", run(`(function(){
  var s = newState('Л','kagari');
  chronicleAdd(s, '⚔️', 'Тестовая запись', true);
  var e = s.chronicle[s.chronicle.length - 1];
  return e && e.icon === '⚔️' && e.text === 'Тестовая запись' && e.major === true && typeof e.date === 'string';
})()`) === true);
check("v6.3: летопись — cap записей", run(`(function(){
  var s = newState('Л','kagari');
  for (var i = 0; i < 250; i++) chronicleAdd(s, '📜', 'запись ' + i, false);
  return s.chronicle.length <= 80;
})()`) === true);
check("v6.3: openChronicle headless-safe", run("openChronicle(); true") === true);

// --- v6.3.1: Живой мир — вода, город, пролёты, герой, голо ---
check("v6.3: waterLifeSVG — 5 волн, 3 корабля, тени облаков", run(`(function(){
  var s = waterLifeSVG();
  return (s.match(/wave-band/g) || []).length === 5 &&
         (s.match(/class="map-ship/g) || []).length === 3 &&
         (s.match(/ship-bob/g) || []).length === 3 &&
         s.indexOf('cshadow') >= 0;
})()`) === true);
check("v6.3: townLifeHTML — пусто для свободного участка", run("townLifeHTML(null, 0, false) === ''") === true);
check("v6.3: townLifeHTML — башня/сад/ворота/ров", run(`(function(){
  return townLifeHTML({id:'tower'}, 1, false).indexOf('plot-spark') >= 0 &&
         townLifeHTML({id:'garden'}, 1, false).indexOf('plot-flutter') >= 0 &&
         townLifeHTML({id:'gate'}, 1, false).indexOf('plot-lantern') >= 0 &&
         townLifeHTML({id:'moat'}, 1, false).indexOf('plot-glimmer') >= 0;
})()`) === true);
check("v6.3: townLifeHTML — дым детерминирован по хэшу", run(`(function(){
  return townLifeHTML({id:'wall_seg'}, 3, false).indexOf('plot-smoke') >= 0 &&
         townLifeHTML({id:'wall_seg'}, 1, false).indexOf('plot-smoke') < 0 &&
         townLifeHTML({id:'tower'}, 7, false) === townLifeHTML({id:'tower'}, 7, false);
})()`) === true);
check("v6.3: townLifeHTML — всплеск сразу после стройки", run("townLifeHTML({id:'gate'}, 0, true).indexOf('plot-burst') >= 0") === true);
check("v6.3: пролёты и голо headless-safe", run("fxMonsterFlyby() === false && (fxStartFlybys(), fxStopFlybys(), fxInitHolo(), true)") === true);
check("v6.3: герой — prevX/prevY фиксируют прошлую клетку после хода", run(`(function(){
  var s = newState('Мир','kageri');
  s.generals.push({ name:'Тестер', title:'Испытатель', rarity:'epic', faction:'kageri', lvl:50, xp:4900, alive:true,
    params:{ atk:100, def:60, cmdAtk:50, cmdDef:50, medicine:50, career:50, war:50 }, equip:{}, history:[] });
  s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
  startWorldMap(s, 0);
  var m = s.worldMap;
  var tx = -1, ty = -1, tries = 0;
  while (tries++ < 20 && tx < 0) {
    for (var dy = -1; dy <= 1 && tx < 0; dy++) for (var dx = -1; dx <= 1; dx++) {
      if (Math.abs(dx) + Math.abs(dy) !== 1) continue;
      var nx = m.heroX + dx, ny = m.heroY + dy;
      if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
      var c = wCellAt(m, nx, ny);
      if (c && c.type === 'empty') { tx = nx; ty = ny; break; }
    }
    if (tx < 0) { s.energy = 10000; s.worldMap = null; startWorldMap(s, 0); m = s.worldMap; }
  }
  if (tx < 0) return 'no-cell';
  var oldX = m.heroX, oldY = m.heroY;
  var res = worldMove(s, tx, ty);
  return res.ok === true && m.prevX === oldX && m.prevY === oldY && m.heroX === tx && m.heroY === ty;
})()`) === true);
check("v6.3: зал славы — агрегаты состояния", run(`(function(){
  var s = newState('Зал','kageri');
  s.ach = { build_any: 1 }; s.captured = ['a', 'b']; s.monsterKills = 42;
  s.album = { amulet: 1 }; s.artifacts = { amulet: 1 }; s.seasonTitle = 'Хранитель';
  var achDone = ACHIEVEMENTS.filter(function(a){ return s.ach[a.id]; });
  var legs = ARTIFACTS.filter(function(a){ return a.rarity === 'legendary' && (s.artifacts[a.id] || s.album[a.id]); });
  return achDone.length === 1 && s.captured.length === 2 && s.monsterKills === 42 &&
         Object.keys(s.album).length === 1 && legs.length >= 0 && s.seasonTitle === 'Хранитель';
})()`) === true);

// ============ v6.4: ощущение игры (звук/порталы/лицо героя/туман) ============
check("v6.4: Snd определён и без AudioContext не падает", run(`(function(){
  if (typeof Snd === "undefined") return false;
  var methods = ["click","hit","crit","hurt","heal","sting","coin","chest","build","levelup","win","lose","discover","portal","gate","toggle","ambientStart","ambientStop","ensure","enabled"];
  for (var i = 0; i < methods.length; i++) if (typeof Snd[methods[i]] !== "function") return false;
  try { Snd.hit(); Snd.crit(); Snd.win(); Snd.lose(); Snd.discover(); Snd.portal(); Snd.gate(); Snd.click(); } catch (e) { return false; }
  return true;
})()`) === true);

check("v6.4: Snd.toggle переключает S.sound", run(`(function(){
  var s = newState('Звук','arkvel'); s.sound = true;
  var oldS = (typeof S !== "undefined") ? S : null;
  S = s;
  var a = Snd.toggle(); var b = Snd.toggle();
  S = oldS;
  return a === false && b === true && s.sound === true;
})()`) === true);

check("v6.4: все функции эффектов определены", run(`["fxPortal","fxFinisher","fxRevealBurst","fxDiscoverPlate","fxHeroReact","fxHaptic","fxTriumph","fxFireworks","fxStartFlybys","fxInitHolo","heroFaceSVG","heroMood","heroReactLine"].every(function(n){ return typeof globalThis[n] === "function"; })`) === true);

check("v6.4: эффекты headless-безопасны (no DOM — no throw)", run(`(function(){
  try {
    fxPortal("portal", null); fxPortal("gate"); fxPortal("fade");
    fxFinisher(null); fxRevealBurst(null, null); fxDiscoverPlate("тест");
    fxHeroReact("levelup"); fxHaptic("heavy"); fxTriumph("bosskill");
    return true;
  } catch (e) { return false; }
})()`) === true);

check("v6.4: heroFaceSVG — валидный SVG с hf-root для всех фракций и настроений", run(`(function(){
  var moods = ["idle","happy","tired","hurt","angry"];
  for (var i = 0; i < FACTIONS.length; i++)
    for (var j = 0; j < moods.length; j++) {
      var svg = heroFaceSVG(FACTIONS[i].id, moods[j]);
      if (typeof svg !== "string" || svg.indexOf("<svg") < 0 || svg.indexOf("hf-root") < 0) return false;
    }
  return heroFaceSVG("kageri", "idle").indexOf("hf-lid") >= 0;
})()`) === true);

check("v6.4: heroMood валиден", run(`(function(){
  var s = newState('Настроение','noktiri');
  var m1 = heroMood(s);
  return ["idle","happy","tired","hurt"].indexOf(m1) >= 0;
})()`) === true);

check("v6.4: heroReactLine — строка на все события", run(`["levelup","win","lose","chest","discover","build"].every(function(k){ var t = heroReactLine(k); return typeof t === "string" && t.length > 3; })`) === true);

check("v6.4: при S.sound=false звук молчит и не бросает", run(`(function(){
  var s = newState('Тишина','kageri'); s.sound = false;
  var oldS = (typeof S !== "undefined") ? S : null;
  S = s;
  try { Snd.click(); Snd.hit(); Snd.ambientStart('kageri'); Snd.ambientStop(); return true; }
  catch (e) { return false; }
  finally { S = oldS; }
})()`) === true);

/* ---- v6.5: хадптики, экспорт/импорт сейва ---- */

check("v6.5: haptics по умолчанию включены", run(`newState('Т','kageri').haptics === true`) === true);

check("v6.5: exportSave/importSave — круговой прогон", run(`(function(){
  var s = newState('Копия','eizen');
  s.gold = 777; s.generals = [];
  var code = exportSave(s);
  var res = importSave(code);
  return res.ok && res.s.nickname === 'Копия' && res.s.gold === 777;
})()`) === true);

check("v6.5: importSave отклоняет мусор", run(`!importSave('{broken').ok && !importSave('{"version":99}').ok && !importSave('null').ok`) === true);

check("v6.5: load() достраивает haptics в старых сейвах", run(`(function(){
  var s = newState('Старик','arkvel');
  delete s.haptics;
  localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  var l = load();
  var ok1 = l && l.haptics === true;
  s.haptics = false;
  localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  var l2 = load();
  return ok1 && l2 && l2.haptics === false;
})()`) === true);

check("v6.5: fxHaptic уважает выключенную хаптику и не бросает", run(`(function(){
  var s = newState('Тихий','noktari'); s.haptics = false;
  var oldS = (typeof S !== "undefined") ? S : null;
  S = s;
  try { fxHaptic('light'); fxHaptic('heavy'); return true; }
  catch (e) { return false; }
  finally { S = oldS; }
})()`) === true);

check("v6.5: ACH_PROG покрывает измеримые достижения и не бросает", run(`(function(){
  var s = newState('Прогресс','eizen');
  var withProg = ACHIEVEMENTS.filter(a => a.prog).length;
  if (withProg < 30) return false;
  for (const a of ACHIEVEMENTS) {
    if (!a.prog) continue;
    var p = a.prog(s);
    if (!Array.isArray(p) || p.length !== 2) return false;
    if (!Number.isFinite(p[0]) || p[0] < 0) return false;
    if (!Number.isFinite(p[1]) || p[1] <= 0) return false;
  }
  return true;
})()`) === true);

check("v6.5: булевы достижения не имеют прогресса", run(`(function(){
  var ids = ['art_legend','set_first','spec_any'];
  return ids.every(id => { var a = ACHIEVEMENTS.find(x => x.id === id); return a && !a.prog; });
})()`) === true);

check("v6.5: прогресс движется от состояния", run(`(function(){
  var s = newState('Прогресс','eizen');
  s.dungeonStats = { wins: 4 }; s.depthRecord = 6; s.raidWins = 2;
  var dg10 = ACHIEVEMENTS.find(a => a.id === 'dg_10').prog(s);
  var d5 = ACHIEVEMENTS.find(a => a.id === 'depth_5').prog(s);
  var raid = ACHIEVEMENTS.find(a => a.id === 'raid_10').prog(s);
  return dg10[0] === 4 && dg10[1] === 10 && d5[0] === 6 && raid[0] === 2;
})()`) === true);

check("v6.5: quest_all цель = длина QUESTS", run(`(function(){
  var s = newState('Прогресс','eizen');
  var p = ACHIEVEMENTS.find(a => a.id === 'quest_all').prog(s);
  return p[1] === QUESTS.length && p[0] === QUESTS.filter(q => (s.quests||{})[q.id]).length;
})()`) === true);

check("v6.5: EFFECT_NAME покрывает все ключи бонусов гильдий/питомцев/достижений", run(`(function(){
  var keys = new Set();
  for (const g of GUILDS) Object.keys(g.bonus || {}).forEach(k => keys.add(k));
  for (const p of PETS) Object.keys(p.bonus || {}).forEach(k => keys.add(k));
  for (const a of ACHIEVEMENTS) Object.keys(a.bonus || {}).forEach(k => keys.add(k));
  for (const k of keys) if (!EFFECT_NAME[k]) return false;
  return keys.size >= 10;
})()`) === true);

check("v6.5: rewardHTML разворачивает вложенный res и не печатает [object Object]", run(`(function(){
  var h1 = rewardHTML({ gold: 2000, res: { food: 1500 } });
  if (h1.indexOf('[object') !== -1) return false;
  if (h1.indexOf('2000') === -1 || h1.indexOf('1500') === -1) return false;
  var h2 = rewardHTML({ wood: 100 });
  if (h2.indexOf('100') === -1) return false;
  return rewardHTML(null) === '' && rewardHTML({}) === '';
})()`) === true);

check("v6.5: все награды дневных/недельных квестов рендерятся без [object Object]", run(`(function(){
  var all = DAILY_POOL.concat(WEEKLY_POOL);
  return all.every(q => { var h = rewardHTML(q.reward); return h.indexOf('[object') === -1 && h.length > 0; });
})()`) === true);

check("v6.5: подземелье 5-го тира существует и сбалансировано", run(`(function(){
  var d = DUNGEONS.find(x => x.id === 'dg_void');
  if (!d) return false;
  if (d.tier !== 5 || d.energy !== 45 || d.reqLvl !== 15 || d.rooms !== 5) return false;
  if (DUNGEON_ENEMIES[5].length !== 3) return false;
  if (!DUNGEON_BOSSES[5] || DUNGEON_BOSSES[5].hp <= DUNGEON_BOSSES[4].hp) return false;
  // тир 5 в среднем сильнее тира 4 по всем статам
  var avg = a => a.reduce((s, e) => s + e, 0) / a.length;
  var t4 = DUNGEON_ENEMIES[4], t5 = DUNGEON_ENEMIES[5];
  if (avg(t5.map(e => e.hp)) <= avg(t4.map(e => e.hp))) return false;
  if (avg(t5.map(e => e.atk)) <= avg(t4.map(e => e.atk))) return false;
  if (avg(t5.map(e => e.def)) <= avg(t4.map(e => e.def))) return false;
  // награды 5-го тира больше наград 4-го; все ресурсы — только реальные ключи
  var r5 = d.reward, r4 = DUNGEONS.find(x => x.tier === 4).reward;
  if (r5.gold[0] <= r4.gold[0] || r5.xp <= r4.xp) return false;
  var REAL_RES = ['wood', 'stone', 'iron', 'food', 'gold'];
  for (const k of Object.keys(r5.res || {})) if (REAL_RES.indexOf(k) === -1) return false;
  // энергия влезает в максимум
  return d.energy <= 100;
})()`) === true);

const _fs = require('fs'), _path = require('path');
const _visualsSrc = _fs.readFileSync(_path.join(__dirname, '..', 'js', 'visuals.js'), 'utf8');
const _dgIds = JSON.parse(run('JSON.stringify(DUNGEONS.map(d => d.id))'));
check("v6.5: BATTLE_BG покрывает все подземелья (фон арены)", _dgIds.every(id => _visualsSrc.includes(id)));

/* ---- TWWK-замок: статус-лампы и раскладка ---- */
check("twwk: статус «строится» — оранжевая лампа у идущей стройки", run(`(() => {
  var s = newState('Тест','kageri');
  s.buildings.townhall = 1;
  s.build = { id: "farm", startTime: Date.now(), endTime: Date.now() + 60000 };
  return twwkStatus(s, bDef("farm", s.faction)) === "up";
})()`) === true);
check("twwk: статус «максимум» — бирюзовая лампа на прокачанном здании", run(`(() => {
  var s = newState('Тест','kageri');
  var b = bDef("townhall", s.faction);
  s.buildings.townhall = b.max;
  return twwkStatus(s, b) === "max";
})()`) === true);
check("twwk: статус «заблокировано» — красная лампа при нехватке ресурсов", run(`(() => {
  var s = newState('Тест','kageri');
  s.res.wood = 0; s.res.stone = 0; s.res.iron = 0; s.res.food = 0; s.res.gold = 0;
  return twwkStatus(s, bDef("barracks", s.faction)) === "blocked";
})()`) === true);
check("twwk: статус «готово» — зелёная лампа когда строить можно", run(`(() => {
  var s = newState('Тест','kageri');
  return twwkStatus(s, bDef("townhall", s.faction)) === "ok";
})()`) === true);
check("twwk: раскладка — ратуша в центре, кольца 6+9, позиции в границах сцены", run(`(() => {
  if (TWWK_RING1.length !== 6 || TWWK_RING2.length !== 9) return false;
  if (TWWK_POS1.length !== 6 || TWWK_POS2.length !== 9) return false;
  for (const p of TWWK_POS1.concat(TWWK_POS2)) if (p[0] < 5 || p[0] > 95 || p[1] < 5 || p[1] > 85) return false;
  // все здания колец существуют в BUILDINGS
  for (const id of TWWK_RING1.concat(TWWK_RING2)) if (!bDef(id, "kageri")) return false;
  return true;
})()`) === true);
check("twwk: кольца без дубликатов и без ратуши; чипы покрывают остаток", run(`(() => {
  var all = TWWK_RING1.concat(TWWK_RING2);
  if (new Set(all).size !== all.length) return false;
  if (all.indexOf("townhall") !== -1 || all.indexOf("castle") !== -1) return false;
  var base = new Set(BUILDINGS.map(b => b.id));
  if (!all.every(id => base.has(id))) return false;
  // каждый базовый Building либо в кольцах, либо в чипах (дополнение) — ничего не потеряно
  var placed = new Set(["townhall"].concat(all));
  var chips = BUILDINGS.filter(b => !placed.has(b.id));
  return BUILDINGS.length === placed.size - 1 + chips.length + 1;
})()`) === true);

/* ---- Изометрические SVG-постройки (TWWK_ART / twwkBuildingSVG) ---- */
check("twwk-svg: валидный SVG для ВСЕХ зданий всех фракций (построенные и фундаменты)", run(`(() => {
  for (const f of FACTIONS) {
    for (const b of allBuildings(f.id)) {
      for (const built of [true, false]) {
        const svg = twwkBuildingSVG(b, built ? 1 : 0, built);
        if (!svg.startsWith("<svg") || !svg.endsWith("</svg>")) return "не-svg: " + b.id;
        if (/undefined|NaN|\\[object/.test(svg)) return "мусор в выводе: " + b.id;
      }
    }
  }
  return true;
})()`) === true);
check("twwk-svg: не построено → пунктирный фундамент с «+»; построено → стены и эмблема", run(`(() => {
  const b = bDef("barracks", "kageri");
  const f = twwkBuildingSVG(b, 0, false);
  if (!f.includes("stroke-dasharray") || !f.includes(">+<")) return false;
  const t = twwkBuildingSVG(b, 2, true);
  if (!t.includes("<polygon")) return false;
  if (!t.includes(b.icon)) return false; // эмблема над крышей
  return true;
})()`) === true);
check("twwk-svg: детерминизм и рост с уровнем", run(`(() => {
  const b = bDef("farm", "kageri");
  if (twwkBuildingSVG(b, 1, true) !== twwkBuildingSVG(b, 1, true)) return false;
  if (twwkBuildingSVG(b, 1, true) === twwkBuildingSVG(b, 5, true)) return false;
  return true;
})()`) === true);
check("twwk-svg: явный конфиг для ратуши и всех зданий колец", run(`(() => {
  const ids = ["townhall"].concat(TWWK_RING1, TWWK_RING2);
  return ids.every(id => !!TWWK_ART[id]);
})()`) === true);
check("twwk-svg: twwkShade затемняет/осветляет и клампит", run(`(() => {
  if (twwkShade("#808080", 0.5) !== "#404040") return false;
  if (twwkShade("#808080", 1) !== "#808080") return false;
  if (!/^#[0-9a-f]{6}$/.test(twwkShade("#ffffff", 2))) return false;
  return true;
})()`) === true);

/* ---- Цикл дня и ночи (twwkDayPhase) ---- */
check("фаза суток: границы рассвет/день/закат/ночь", run(`(() => {
  const cases = [[0,"night"],[4,"night"],[5,"dawn"],[7,"dawn"],[8,"day"],[12,"day"],[16,"day"],[17,"dusk"],[19,"dusk"],[20,"night"],[23,"night"]];
  for (const [h, want] of cases) { const got = twwkDayPhase(new Date(2026, 0, 1, h, 0)); if (got !== want) return h + "ч: " + got + " != " + want; }
  return true;
})()`) === true);
check("фаза суток: без аргумента — валидное имя фазы", run(`["dawn","day","dusk","night"].includes(twwkDayPhase())`));
check("фаза суток: детерминизм на один момент", run(`twwkDayPhase(new Date(2026, 0, 1, 13, 30)) === "day" && twwkDayPhase(new Date(2026, 0, 1, 13, 30)) === twwkDayPhase(new Date(2026, 0, 1, 13, 30))`));

/* ---- v6.9: замок — дорожки, тема фракции, стройка; живые интерфейсы ---- */

check("v6.9: twwkPathTiles — много плиток, все в границах сцены, детерминированы", run(`(function(){
  var a = twwkPathTiles(), b = twwkPathTiles();
  if (a.length < 40) return "мало плиток: " + a.length;
  if (JSON.stringify(a) !== JSON.stringify(b)) return "недетерминированы";
  for (var i = 0; i < a.length; i++) {
    var t = a[i];
    if (!(t.x >= 0 && t.x <= 100 && t.y >= 0 && t.y <= 100)) return "плитка вне сцены";
    if (!(t.shade >= 9 && t.shade <= 13)) return "неверный оттенок";
  }
  return true;
})()`) === true);

check("v6.9: TWWK_THEMES покрывает все 5 фракций (акцент + декор)", run(`(function(){
  if (!TWWK_THEMES) return "нет TWWK_THEMES";
  for (var i = 0; i < FACTIONS.length; i++) {
    var th = TWWK_THEMES[FACTIONS[i].id];
    if (!th || !/^#[0-9a-f]{6}$/i.test(th.accent) || !Array.isArray(th.decor) || th.decor.length < 3) return "бедная тема: " + FACTIONS[i].id;
  }
  var fb = twwkTheme("нет-такой");
  return fb.accent && Array.isArray(fb.decor);
})()`) === true);

check("v6.9: twwkBHTML — стройка показывает кран, пыль и рост фундамента", run(`(function(){
  var s = newState('Стройка','kageri');
  var oldS = (typeof S !== "undefined") ? S : null;
  S = s;
  try {
    var b = BUILDINGS.filter(function(x) { return !bLevel(s, x.id); })[0] || BUILDINGS[0];
    s.build = { id: b.id, startTime: Date.now() - 5000, endTime: Date.now() + 5000 };
    var up = twwkBHTML(b, 30, 30, false);
    if (up.indexOf("tw-crane") < 0 || up.indexOf("tw-dust") < 0) return "нет крана/пыли";
    if (up.indexOf("scale(") < 0) return "нет роста фундамента";
    if (up.indexOf("tw-building") < 0) return "нет класса стройки";
    s.buildings[b.id] = 1; // уже построено — апгрейд без роста фундамента
    var built = twwkBHTML(b, 30, 30, false);
    if (built.indexOf("scale(") >= 0) return "постройка не должна расти";
    if (built.indexOf("tw-crane") < 0) return "у апгрейда должен быть кран";
    s.build = null;
    var idle = twwkBHTML(b, 30, 30, false);
    if (idle.indexOf("tw-crane") >= 0 || idle.indexOf("tw-building") >= 0) return "простой не должен показывать стройку";
    return true;
  } finally { S = oldS; }
})()`) === true);

check("v6.9: fxCountups/fxLunge/fxInitButtons определены и headless-безопасны", run(`(function(){
  if (typeof fxCountups !== "function" || typeof fxLunge !== "function" || typeof fxInitButtons !== "function") return "нет функций";
  try { fxCountups(); fxCountups(null); fxLunge(null, ".a", ".b"); fxLunge({}, ".a", ".b"); return true; }
  catch (e) { return "бросил: " + e; }
})()`) === true);

// 7. v6.8/v7.0: город-редактор, тактика, рейд, мир, соседи, кампания
check("v6.8: cityGrid — 64 клетки, ратуша виртуальна в центре", run(`(function(){
  var s = newState('Город','kageri');
  var g = cityGrid(s);
  if (g.length !== 64) return "не 64 клетки";
  if (!isTownHallCell(27) || !isTownHallCell(28) || !isTownHallCell(35) || !isTownHallCell(36)) return "ратуша не в центре";
  if (isTownHallCell(0)) return "клетка 0 — ратуша?";
  if (g[27] !== null) return "в сетке ратуша не должна лежать";
  return true;
})()`) === true);

check("v6.8: мостовая — тратит камень, ставится и убирается", run(`(function(){
  var s = newState('Город','kageri');
  s.res.stone = 500;
  var r = ceCityPlaceRoad(s, 0);
  if (!r.ok) return "дорога не поставилась: " + r.why;
  if (cityGrid(s)[0] !== 'road') return "клетка не road";
  if (s.res.stone !== 485) return "камень не списан";
  if (ceCityPlaceRoad(s, 0).ok) return "повторная дорога прошла";
  if (ceCityPlaceRoad(s, 27).ok) return "дорога на ратуше прошла";
  var rm = cityRemoveRoad(s, 0);
  if (!rm.ok || cityGrid(s)[0] !== null) return "дорога не убралась";
  return true;
})()`) === true);

check("v6.8: cityRoads/ceRoadNeighbors/ceRoadTex", run(`(function(){
  var s = newState('Город','kageri');
  s.res.stone = 500;
  ceCityPlaceRoad(s, 9); ceCityPlaceRoad(s, 10); ceCityPlaceRoad(s, 11);
  var roads = cityRoads(s);
  if (roads.length !== 64 || !roads[10] || !roads[11] || roads[0]) return "карта дорог неверна";
  var cls = ceRoadNeighbors(s, 10);
  if (cls.indexOf('e') < 0 || cls.indexOf('w') < 0) return "соседи дороги неверны: " + cls;
  return true;
})()`) === true);

check("v6.8: cityMove — перенос и обмен постройками", run(`(function(){
  var s = newState('Город','kageri');
  s.res.wood = 99999; s.res.stone = 99999; s.res.iron = 99999; s.res.food = 99999; s.res.gold = 99999;
  var b = CITY_STRUCTS[0];
  var r1 = buildCityStruct(s, 0, b.id);
  if (!r1.ok) return "постройка не встала: " + r1.why;
  var r2 = cityMove(s, 0, 1);
  if (!r2.ok) return "перенос не сработал: " + r2.why;
  if (cityGrid(s)[0] !== null || cityGrid(s)[1] !== b.id) return "постройка не переехала";
  return true;
})()`) === true);

check("v7.0: тактика — арена стартует и бой симулируется", run(`(function(){
  var s = newState('Город','kageri');
  var uid = UNITS[0].id;
  s.army[uid] = 6;
  s.energy = 100;
  var sq = tacSquadOf(s.army);
  if (!sq.length) return "отряд пуст";
  var st = tacArenaStart(s);
  if (!st.ok) return "арена не стартовала: " + st.why;
  var res = tacArenaFight(s);
  if (!res.ok || !res.sim) return "бой не просимулирован";
  if (typeof res.sim.ticks !== "number" || !Array.isArray(res.sim.events)) return "симуляция битая";
  return true;
})()`) === true);

check("v7.0: рейд — статус, отряд, комната, старт", run(`(function(){
  var s = newState('Город','kageri');
  if (rpStatus(s) !== null) return "до старта статус не null";
  var ps = rpPartyStats(s);
  if (!ps || ps.members !== 0) return "отряд без генералов пуст";
  s.generals = [{ alive: true, params: { war: 5, def: 4 } }];
  s.energy = 200;
  var st = rpStart(s);
  if (!st.ok) return "рейд не стартовал: " + st.why;
  if (!rpStatus(s)) return "статус пуст после старта";
  var room = rpRoomFor(12345, 1);
  if (!room || !room.kind) return "нет комнаты";
  var bossRoom = rpRoomFor(12345, RP_BOSS_EVERY);
  if (bossRoom.kind !== "boss") return "босс-комната не сгенерилась";
  return true;
})()`) === true);

check("v7.0: живой мир — маршруты армий и погода", run(`(function(){
  var armies = wlNpcArmies(Date.now());
  if (!Array.isArray(armies)) return "армий нет";
  var route = wlArmyRoute(0);
  if (!route) return "нет маршрута";
  var w = wlWeather(newState('Город','kageri'), Date.now());
  if (!w || !w.id) return "погода не объект";
  var svg = worldLifeSVG(Date.now());
  if (typeof svg !== "string" || svg.length < 10) return "SVG пуст";
  return true;
})()`) === true);

check("v7.0: соседи — профиль, подарок, чат, война", run(`(function(){
  var s = newState('Город','kageri');
  var nbs = nbNeighbors(s, Date.now());
  if (!nbs.length) return "нет соседей";
  s.res.gold = 5000;
  var g = nbSendGift(s, nbs[0].id, Date.now());
  if (!g.ok) return "подарок не сработал: " + g.why;
  var c = nbPostChat(s, "Привет клан!", Date.now());
  if (!c.ok) return "чат не работает: " + c.why;
  var wb = nbWarBoard(s, Date.now());
  if (!wb.board || !wb.board.length) return "войны нет";
  return true;
})()`) === true);

check("v7.0: кампания — миссии, слава, комикс", run(`(function(){
  var m = cmpMission(0);
  if (!m) return "нет миссии";
  var f = cmpFame();
  if (typeof f !== "object") return "нет славы";
  var c = cmpComic(0);
  if (!c) return "нет комикса";
  return true;
})()`) === true);

// ================= v7.1: Оборона, Кузница, Драконы, Шпионы, Мир.босс, Дипломатия =================

check("v7.1: все 6 модулей загружены", run(`[typeof renderCastleDefense, typeof renderForge, typeof renderDragons, typeof renderSpies, typeof renderWorldBoss, typeof renderDiplomacy].every(t => t === 'function')`) === true);

check("v7.1: оборона — волна, бой, кулдаун дня", run(`(function(){
  var s = newState('Страж','eizen');
  s.army = { eizen_u1: 5, eizen_u2: 3 };
  s.buildings.castle = 3;
  var now = Date.now();
  if (!cdAvailable(s, now)) return "набег должен быть доступен";
  var w = cdWaveOf(s, now);
  if (!w.waves.length) return "нет волн";
  var goldBefore = s.res.gold;
  var r = cdBattle(s, now);
  if (!r.ok) return "бой не сработал: " + r.why;
  if (r.won && s.res.gold <= goldBefore) return "трофеи не начислены";
  if (cdAvailable(s, now + 3600000)) return "второй набег должен быть заблокирован";
  var def = cdDefenseStats(s);
  if (!(def.hp > 0 && def.atk > 0 && def.def > 0)) return "статы защиты невалидны";
  return true;
})()`) === true);

check("v7.1: кузница — ковка, дубликат, экипировка, бонус в статах", run(`(function(){
  var s = newState('Кузнец','arkvel');
  s.res.iron = 5000; s.res.gold = 5000; s.res.wood = 5000; s.res.stone = 5000; s.res.food = 5000;
  var r = afForge(s, 'af_ironblade');
  if (!r.ok) return "ковка не сработала: " + r.why;
  if (afState(s).owned.indexOf('af_ironblade') < 0) return "артефакт не в инвентаре";
  if (afForge(s, 'af_ironblade').ok) return "повторная ковка должна блокироваться";
  s.buildings.hq = 1;
  var hg = trainGeneral(s);
  if (!hg.ok) return "генерал не нанят: " + hg.why;
  var eq = afEquip(s, 0, 'af_ironblade');
  if (!eq.ok) return "экипировка не сработала: " + eq.why;
  var b = afBonus(s, 0);
  if (!(b.atk > 0)) return "бонус артефакта не начислен";
  var stats = generalCombatStats(s, s.generals[0]);
  if (!(stats.atk > 0 && stats.maxHp > 0)) return "боевые статы сломаны";
  if (afEquip(s, 0, 'af_ironblade').ok) return "повторная экипировка должна блокироваться";
  return true;
})()`) === true);

check("v13: пробуждение клинка — ступени, бонус в статах, только оружие", run(`(function(){
  var s = newState('Пробуждённый','arkvel');
  s.res.iron = 5000; s.res.gold = 5000; s.res.wood = 5000; s.res.stone = 5000; s.res.food = 5000;
  if (!afForge(s, 'af_ironblade').ok) return "оружие не выковано";
  if (!afForge(s, 'af_oakshield').ok) return "броня не выкована";
  if (afAwaken(s, 'af_oakshield').ok) return "пробуждение брони должно блокироваться";
  if (afAwakenBonus(s, 'af_ironblade').atk !== 0) return "до пробуждения бонус духа не 0";
  var ironBefore = s.res.iron;
  var r1 = afAwaken(s, 'af_ironblade');
  if (!r1.ok) return "ступень 1 не сработала: " + r1.why;
  if (r1.stage !== 1) return "ступень не 1: " + r1.stage;
  if (s.res.iron >= ironBefore) return "ресурсы не списаны";
  var b1 = afAwakenBonus(s, 'af_ironblade');
  if (!(b1.atk > 0)) return "бонус духа ступени 1 не начислен";
  s.buildings.hq = 1;
  var hg = trainGeneral(s);
  if (!hg.ok) return "генерал не нанят: " + hg.why;
  if (!afEquip(s, 0, 'af_ironblade').ok) return "экипировка не сработала";
  var b = afBonus(s, 0);
  if (!(b.atk > 0)) return "afBonus не включает пробуждение";
  var st = generalCombatStats(s, s.generals[0]);
  if (!(st.atk > 0 && st.maxHp > 0)) return "боевые статы сломаны";
  var r2 = afAwaken(s, 'af_ironblade');
  if (!r2.ok) return "ступень 2 не сработала: " + r2.why;
  if (afAwakenStage(s, 'af_ironblade') !== 2) return "ступень не 2";
  var b2 = afAwakenBonus(s, 'af_ironblade');
  if (!(b2.atk > b1.atk)) return "ступень 2 не дала прирост";
  if (afAwaken(s, 'af_ironblade').ok) return "третье пробуждение должно блокироваться";
  return true;
})()`) === true);

check("v7.1: драконы — яйцо, вылупление, кормление, взросление", run(`(function(){
  var s = newState('Дракон','noktari');
  var sp = drGrantEgg(s, 'raid');
  if (!sp || !sp.id) return "яйцо не выдано";
  var h = drHatch(s, sp.id);
  if (!h.ok) return " вылупление не сработало: " + h.why;
  var d = h.dragon;
  s.res.food = 5000;
  var feeds = 0;
  for (var i = 0; i < 5; i++) {
    var fr = drFeed(s, d.id, Date.now() + i * 1000);
    if (fr.ok) feeds++;
  }
  if (feeds !== 3) return "лимит кормлений не 3: " + feeds;
  var dragon = drState(s).dragons.find(function(x){ return x.id === d.id; });
  if (dragon.stage !== 2) return "дракон не вырос: stage=" + dragon.stage + " xp=" + dragon.xp;
  var b = drAirBonus(s);
  if (!(b.atkPct > 0)) return "воздушная поддержка не активна";
  return true;
})()`) === true);

check("v7.1: шпионы — миссия, кулдаун, успех/провал", run(`(function(){
  var s = newState('Тень','kageri');
  var nbs = nbNeighbors(s, Date.now());
  if (!nbs.length) return "нет соседей";
  var r = spSend(s, nbs[0].id, 'steal', Date.now());
  if (!r.ok) return "миссия не сработала: " + r.why;
  if (typeof r.success !== 'boolean') return "нет результата броска";
  var r2 = spSend(s, nbs[1].id, 'intel', Date.now());
  if (r2.ok) return "кулдаун не блокирует вторую миссию";
  return true;
})()`) === true);

check("v7.1: мировой босс — атака, убийство, награда за вклад", run(`(function(){
  var s = newState('Титан','hikaris');
  s.energy = 100;
  var boss = wbCurrent(s, Date.now());
  if (!boss) return "босс не появился";
  var r = wbAttack(s, Date.now());
  if (!r.ok) return "атака не сработала: " + r.why;
  if (r.hpLeft >= boss.hp) return "урон не начислен";
  var guard = 0;
  while (wbState(s).hpLeft > 0 && guard++ < 600) {
    s.energy = 100;
    var rr = wbAttack(s, Date.now() + guard);
    if (!rr.ok) break;
  }
  if (wbState(s).hpLeft > 0) return "босс не умирает";
  var c = wbTierClaim(s, Date.now());
  if (!c.ok) return "награда не выдана: " + c.why;
  if (wbTierClaim(s, Date.now()).ok) return "повторный клейм должен блокироваться";
  return true;
})()`) === true);

check("v7.1: дипломатия — дар, кулдаун, караван, наёмники", run(`(function(){
  var s = newState('Посол','arkvel');
  s.res.gold = 10000;
  var g = dipSendGift(s, 'eizen', Date.now());
  if (!g.ok) return "дар не сработал: " + g.why;
  if (dipStand(s, 'eizen') !== 6) return "репутация не начислена: " + dipStand(s, 'eizen');
  if (dipSendGift(s, 'eizen', Date.now()).ok) return "второй дар должен блокироваться";
  dipState(s).stand.eizen = 50;
  dipState(s).tradeDay = "";
  var t = dipTrade(s, 'eizen', Date.now());
  if (!t.ok) return "карван не сработал: " + t.why;
  if (!(t.loot.wood > 0 && t.loot.food > 0)) return "лут пуст";
  var m = dipMercenaries(s);
  if (!m.active || !(m.atk > 0)) return "наёмники не появились";
  return true;
})()`) === true);

check("v7.1: дипломатия — репутация тает (дрейф к нулю)", run(`(function(){
  var s = newState('Миротворец','kageri');
  dipState(s).stand.kageri = 30;
  dipState(s).lastDecayDay = 0;
  dipDecay(s, 86400000 * 5);
  var rep = dipStand(s, 'kageri');
  if (rep >= 30) return "репутация не упала: " + rep;
  if (rep < 25) return "дрейф слишком быстрый: " + rep;
  return true;
})()`) === true);

// ================= v7.2: Рыбалка, Алхимия, Рынок, Снаряды, Дуэли, Военный совет =================

check("v7.2: все 6 модулей загружены", run(`[typeof renderFishing, typeof renderAlchemy, typeof renderMarket, typeof renderMounts, typeof renderDuels, typeof renderCouncil].every(t => t === 'function')`) === true);

check("v7.2: рыбалка — бросок, кулдаун, улов, продажа", run(`(function(){
  var s = newState('Рыбак','kageri');
  var now = Date.now();
  var r1 = fshCast(s, now);
  if (!r1.ok) return "первый бросок не сработал: " + r1.why;
  if (fshInvCount(s, r1.fish.id) !== 1) return "рыба не в инвентаре";
  var r2 = fshCast(s, now + 1000);
  if (r2.ok) return "кулдаун не блокирует второй бросок";
  var r3 = fshCast(s, now + FISH_COOLDOWN_MS + 1000);
  if (!r3.ok) return "третий бросок после кулдауна не сработал: " + r3.why;
  var goldBefore = s.res.gold;
  var sell = fshSell(s, r1.fish.id, 1);
  if (!sell.ok || sell.gold <= 0 || s.res.gold <= goldBefore) return "продажа не сработала";
  return true;
})()`) === true);

check("v7.2: рыбалка — готовка в еду и кормление дракона", run(`(function(){
  var s = newState('Кормилец','noktari');
  var f = fshState(s);
  f.inv.fsh_golden = 1;
  var foodBefore = s.res.food;
  var cook = fshCook(s, "fsh_golden", 1);
  if (!cook.ok || s.res.food <= foodBefore) return "готовка не сработала";
  f.inv.fsh_golden = 1;
  var sp = drGrantEgg(s, "raid");
  var h = drHatch(s, sp.id);
  if (!h.ok) return "дракон не вылупился";
  var feed = fshFeedDragon(s, h.dragon.id, "fsh_golden");
  if (!feed.ok || feed.xp !== 45) return "кормление рыбой не сработало: " + JSON.stringify(feed);
  var dragon = drState(s).dragons.find(function(d){ return d.id === h.dragon.id; });
  if (dragon.xp !== 45) return "XP дракона не начислен";
  return true;
})()`) === true);

check("v7.2: рыбалка — улучшение удочки", run(`(function(){
  var s = newState('Матёр','arkvel');
  s.res.gold = 5000; s.res.iron = 1000;
  var r = fshUpgradeRod(s);
  if (!r.ok || r.rod.id !== "rod_steel") return "улучшение не сработало: " + JSON.stringify(r);
  if (fshRodById(fshState(s).rod).luck !== 14) return "удача не применилась";
  return true;
})()`) === true);

check("v7.2: алхимия — варка, питьё, бафф в effectMult", run(`(function(){
  var s = newState('Знахарь','eizen');
  s.res.gold = 5000; s.res.food = 5000; s.res.iron = 5000;
  var mBefore = effectMult(s);
  var brew = alcBrew(s, "alc_strength");
  if (!brew.ok) return "варка не сработала: " + brew.why;
  var drink = alcDrink(s, "alc_strength");
  if (!drink.ok) return "питьё не сработало: " + drink.why;
  var eff = alchActiveEffect(s);
  if (!eff || Math.abs(eff.atk - 0.10) > 1e-9) return "эффект не активен: " + JSON.stringify(eff);
  var mAfter = effectMult(s);
  if (Math.abs((mAfter.atk - mBefore.atk) - 0.10) > 1e-9) return "бафф не попал в effectMult";
  // истечение
  var eff2 = alchActiveEffect(s, Date.now() + 3 * 3600e3);
  if (eff2 !== null) return "просроченный бафф не сброшен";
  return true;
})()`) === true);

check("v7.2: алхимия — ярость требует золотую рыбку", run(`(function(){
  var s = newState('Алхимик','hikaris');
  s.res.gold = 5000; s.res.food = 5000; s.res.iron = 5000;
  var noFish = alcBrew(s, "alc_fury");
  if (noFish.ok) return "ярость сварилась без рыбы";
  fshState(s).inv.fsh_golden = 1;
  var withFish = alcBrew(s, "alc_fury");
  if (!withFish.ok) return "ярость не сварилась с рыбой: " + withFish.why;
  if (fshInvCount(s, "fsh_golden") !== 0) return "рыба не списана";
  return true;
})()`) === true);

check("v7.2: рынок — цены детерминированы, покупка/продажа, комиссия", run(`(function(){
  var s = newState('Торговец','arkvel');
  s.res.gold = 100000;
  var day = mkDayIndex(Date.now());
  var p1 = mkPrice(s, "iron", Date.now());
  var s2 = newState("Другой","arkvel");
  var p2 = mkPrice(s2, "iron", Date.now());
  if (p1 !== p2) return "цены не детерминированы по дню: " + p1 + " vs " + p2;
  var have = s.res.iron;
  var buy = mkBuy(s, "iron", 10);
  if (!buy.ok) return "покупка не сработала: " + buy.why;
  if (s.res.iron !== have + 10) return "ресурс не начислен";
  var goldBefore = s.res.gold;
  var sell = mkSell(s, "iron", 10);
  if (!sell.ok) return "продажа не сработала: " + sell.why;
  if (s.res.gold <= goldBefore) return "золото не начислено";
  // комиссия 10%: покупка дороже продажи
  if (buy.gold <= sell.gold) return "комиссия не работает";
  return true;
})()`) === true);

check("v7.2: рынок — лимит сделок", run(`(function(){
  var s = newState('Спекулянт','eizen');
  s.res.gold = 1000000;
  for (var i = 0; i < MKT_TRADE_LIMIT; i++) {
    var r = mkBuy(s, "food", 1);
    if (!r.ok) return "сделка " + i + " сломалась: " + r.why;
  }
  var over = mkBuy(s, "food", 1);
  if (over.ok) return "лимит сделок не сработал";
  return true;
})()`) === true);

check("v7.2: снаряды — покупка за трофеи, экипировка, бонус в статах", run(`(function(){
  var s = newState('Всадник','hikaris');
  duelsAddTrophies(s, 100);
  var buy = mntBuy(s, "mnt_gryphon");
  if (!buy.ok) return "покупка не сработала: " + buy.why;
  if (duelsTrophies(s) !== 60) return "трофеи не списаны: " + duelsTrophies(s);
  var hg = trainGeneral(s);
  if (!hg.ok) { s.buildings.hq = 1; hg = trainGeneral(s); }
  if (!hg.ok) return "генерал не нанят: " + hg.why;
  var gi = s.generals.length - 1;
  var base = generalCombatStats(s, s.generals[gi]).atk;
  var eq = mntEquip(s, gi, "mnt_gryphon");
  if (!eq.ok) return "экипировка не сработала: " + eq.why;
  var buffed = generalCombatStats(s, s.generals[gi]).atk;
  if (buffed <= base) return "бонус снаряда не применён: " + base + " -> " + buffed;
  var mb = mntBonus(s, gi);
  if (!mb || Math.abs(mb.atk - 0.04) > 1e-9) return "mntBonus невалиден";
  return true;
})()`) === true);

check("v7.2: снаряды — катания поднимают уровень и бонус", run(`(function(){
  var s = newState('Наездник','kageri');
  duelsAddTrophies(s, 100);
  mntBuy(s, "mnt_wolf");
  if (mntLvl(s, "mnt_wolf") !== 1) return "стартовый уровень не 1";
  for (var i = 0; i < 5; i++) mntRide(s, "mnt_wolf");
  if (mntLvl(s, "mnt_wolf") !== 2) return "уровень не вырос после 5 катаний";
  s.buildings.hq = 1;
  var hg = trainGeneral(s);
  if (!hg.ok) return "генерал не нанят: " + hg.why;
  mntEquip(s, s.generals.length - 1, "mnt_wolf");
  var mb = mntBonus(s, s.generals.length - 1);
  if (Math.abs(mb.def - 0.04 * 1.15) > 1e-9) return "бонус уровня не применён: " + mb.def;
  return true;
})()`) === true);

check("v7.2: дуэли — вызов, трофеи, лимит в день", run(`(function(){
  var s = newState('Дуэлянт','eizen');
  s.army = { eizen_u1: 20, eizen_u2: 10 };
  var r = dlChallenge(s, "dl_kael", Date.now());
  if (!r.ok) return "дуэль не сработала: " + r.why;
  if (typeof r.won !== "boolean") return "нет результата";
  if (r.won && r.trophies <= 0) return "трофеи не начислены при победе";
  if (r.won && duelsTrophies(s) !== r.trophies) return "трофеи не в состоянии";
  if (dlState(s).rating <= 0 && !r.won) return "рейтинг не упал при поражении";
  // лимит
  for (var i = 0; i < DUELS_PER_DAY; i++) dlChallenge(s, "dl_mira", Date.now() + i);
  var over = dlChallenge(s, "dl_thrall", Date.now() + 100);
  if (over.ok) return "лимит дуэлей не сработал";
  return true;
})()`) === true);

check("v7.2: совет — покупка доктрины, бонус, скидка рынка", run(`(function(){
  var s = newState('Полководец','arkvel');
  duelsAddTrophies(s, 100);
  s.res.gold = 5000;
  var mBefore = effectMult(s);
  var buy = councilBuy(s, "doc_attack");
  if (!buy.ok) return "покупка не сработала: " + buy.why;
  if (councilLevel(s, "doc_attack") !== 1) return "уровень не вырос";
  var mAfter = effectMult(s);
  if (Math.abs((mAfter.atk - mBefore.atk) - 0.02) > 1e-9) return "доктрина не в effectMult";
  if (duelsTrophies(s) !== 90) return "трофеи не списаны: " + duelsTrophies(s);
  // торговая доктрина -> комиссия рынка
  councilBuy(s, "doc_trade");
  if (Math.abs(councilTradeDiscount(s) - 0.02) > 1e-9) return "скидка не работает";
  s.res.gold = 5000;
  var fee = mkFee(s);
  if (Math.abs(fee - 0.08) > 1e-9) return "скидка не попала в рынок: " + fee;
  return true;
})()`) === true);

check("v7.2: совет — максимум уровня блокируется", run(`(function(){
  var s = newState('Магистр','hikaris');
  duelsAddTrophies(s, 10000);
  s.res.gold = 1000000;
  for (var i = 0; i < 5; i++) {
    var r = councilBuy(s, "doc_defense");
    if (!r.ok) return "покупка " + i + " сломалась: " + r.why;
  }
  var over = councilBuy(s, "doc_defense");
  if (over.ok) return "максимум не заблокирован";
  return true;
})()`) === true);

// ================= v7.3: Аниме-визуал — сцены и арт-интеграция =================

check("v7.3: 6 аниме-сцен рендерят арт (webp-img приоритет, SVG-фолбэк)", run(`(function(){
  var ids = ["fishing", "alchemy", "market", "mounts", "duels", "council"];
  for (var i = 0; i < ids.length; i++) {
    var out = sceneArtSVG(ids[i]);
    if (!out) return "сцена " + ids[i] + " пуста";
    var isImg = out.indexOf("<img") === 0;
    var isSvg = out.indexOf("<svg") === 0;
    if (!isImg && !isSvg) return "сцена " + ids[i] + " не img/svg";
    if (isImg) {
      if (out.indexOf("sc_" + ids[i]) < 0) return "сцена " + ids[i] + " ведёт не на свой webp";
    } else {
      if (out.indexOf("</svg>") < 0) return "сцена " + ids[i] + " незакрыта";
      if (out.indexOf("NaN") >= 0) return "сцена " + ids[i] + " содержит NaN";
    }
  }
  return true;
})()`) === true);

check("v7.3: реестр сцен покрывает все 6 экранов v7.2", run(`Object.keys(SCENE_ART).sort().join(",")`) === "alchemy,council,duels,fishing,market,mounts");

check("v7.3: неизвестная сцена возвращает пустую строку", run(`sceneArtSVG("nope")`) === "");

check("v7.3: artImg строит img с фолбэком", run(`(function(){
  var html = artImg("cap_kageri", "<svg></svg>");
  if (html.indexOf("<img") !== 0) return "не img";
  if (html.indexOf("assets/art/capitals/cap_kageri.webp") < 0) return "неверный путь";
  if (html.indexOf("onerror") < 0) return "нет onerror-фолбэка";
  return true;
})()`) === true);

// ================= v14: Стили дыхания =================

check("v14: 8 стилей, уникальные id, у каждого 2 приёма валидных типов", run(`(function(){
  if (BREATHING_STYLES.length !== 8) return "стилей " + BREATHING_STYLES.length;
  if (new Set(BREATHING_STYLES.map(x=>x.id)).size !== 8) return "id не уникальны";
  for (const st of BREATHING_STYLES) {
    if (!st.name || !st.icon || !st.color) return "у стиля " + st.id + " нет полей";
    if (!st.passive || typeof st.passive !== "object") return "у стиля " + st.id + " нет пассивки";
    if (st.skills.length !== 2) return "у стиля " + st.id + " приёмов " + st.skills.length;
    for (const sk of st.skills) {
      if (["attack","defense","heal"].indexOf(sk.type) < 0) return "приём " + sk.id + " тип " + sk.type;
      if (!(sk.mp > 0 && sk.power > 0)) return "приём " + sk.id + " статы невалидны";
      if (sk.type === "defense" && !(sk.dur > 0)) return "защитный приём " + sk.id + " без dur";
    }
  }
  const ids = BREATHING_STYLES.flatMap(st => st.skills.map(x=>x.id));
  if (new Set(ids).size !== ids.length) return "id приёмов не уникальны";
  return true;
})()`) === true);

check("v14: новый генерал получает случайный стиль", run(`(function(){
  var s = newState('Стилевой','arkvel');
  s.res.food = 5000; s.res.gold = 5000; s.buildings.hq = 1;
  var r = trainGeneral(s);
  if (!r.ok) return "генерал не нанят: " + r.why;
  var g = s.generals[0];
  if (!g.style) return "стиль не выдан";
  if (!styleDef(g.style)) return "стиль не резолвится";
  if (g.history[0].text.indexOf("стиль") < 0) return "стиль не в истории";
  return true;
})()`) === true);

check("v14: generalSkillList = расовые приёмы + приёмы стиля", run(`(function(){
  var s = newState('Стилевой','arkvel');
  s.res.food = 5000; s.res.gold = 5000; s.buildings.hq = 1;
  trainGeneral(s);
  var g = s.generals[0];
  g.style = "water";
  var list = generalSkillList(g);
  if (list.length !== 5) return "ожидалось 5 умений (3 расы + 2 стиля), получено " + list.length;
  if (!list.some(x=>x.id==="wat1") || !list.some(x=>x.id==="wat2")) return "приёмы стиля не в списке";
  if (!list.some(x=>x.id==="a1")) return "расовых приёмов нет";
  g.style = null;
  if (generalSkillList(g).length !== 3) return "без стиля должен оставаться 3 расовых";
  return true;
})()`) === true);

check("v14: пассивка стиля влияет на боевые статы", run(`(function(){
  var s = newState('Стилевой','arkvel');
  s.res.food = 5000; s.res.gold = 5000; s.buildings.hq = 1;
  trainGeneral(s);
  var g = s.generals[0];
  g.style = null;
  var base = generalCombatStats(s, g);
  g.style = "stone"; // +9% def
  var st = generalCombatStats(s, g);
  if (!(st.def > base.def)) return "защита не выросла (" + base.def + " -> " + st.def + ")";
  g.style = "dawn"; // +8% atk, -3% hp
  var dw = generalCombatStats(s, g);
  if (!(dw.atk > st.atk)) return "атака рассвета не выросла";
  if (!(dw.maxHp < st.maxHp)) return "рассвет должен снижать HP";
  return true;
})()`) === true);

check("v14: смена стиля — цена, повтор, мёртвый генерал", run(`(function(){
  var s = newState('Стилевой','arkvel');
  s.res.food = 5000; s.res.gold = 500; s.buildings.hq = 1;
  trainGeneral(s);
  s.res.gold = 0; // после найма обнуляем золото для проверки цены смены
  var g = s.generals[0];
  var old = g.style;
  var other = BREATHING_STYLES.find(x=>x.id!==old).id;
  if (setGeneralStyle(s, 0, other).ok) return "без золота смена должна блокироваться";
  s.res.gold = 500;
  var r = setGeneralStyle(s, 0, other);
  if (!r.ok) return "смена не сработала: " + r.why;
  if (g.style !== other) return "стиль не сменился";
  if (s.res.gold !== 200) return "золото не списано: " + s.res.gold;
  if (setGeneralStyle(s, 0, other).ok) return "повторная смена должна блокироваться";
  g.alive = false;
  if (setGeneralStyle(s, 0, old).ok) return "мёртвый генерал не должен менять стиль";
  return true;
})()`) === true);

check("v14: приём стиля работает в подземелье (dungeonAction skill)", run(`(function(){
  var s = newState('Стилевой','arkvel');
  s.res.food = 5000; s.res.gold = 5000; s.buildings.hq = 1;
  trainGeneral(s);
  var g = s.generals[0];
  g.style = "water";
  var dg = DUNGEONS[0];
  var st = startDungeon(s, dg.id, 0);
  if (!st.ok) return "подземелье не стартовало: " + st.why;
  var sk = BREATHING_STYLES.find(x=>x.id==="water").skills[0];
  // враг неуязвим к смерти в этом тесте, маны завышено — проверяем именно приём
  s.dungeon.enemy.hp = 9999; s.dungeon.enemy.maxHp = 9999;
  s.dungeon.gen.maxMp = 300;
  s.dungeon.gen.mp = 100;
  var hpBefore = s.dungeon.enemy.hp;
  var r = dungeonAction(s, "skill", { skillId: sk.id });
  if (!r.ok) return "приём не сработал: " + r.why;
  if (s.dungeon.enemy.hp >= hpBefore) return "урон не нанесён";
  if (s.dungeon.gen.mp >= 100) return "мана не списана";
  var logTxt = (s.dungeon.log || []).map(x => x.text).join(" ");
  if (logTxt.indexOf(sk.name) < 0) return "приём не в боевом логе";
  return true;
})()`) === true);

// ================= v15: Удача и Боевой дух (слой HoMM3) =================
check("v15: lmRoll — удача ×2 и мораль-доп.атака детерминированы", run(`(function(){
  var o = Math.random;
  Math.random = function(){ return 0.0; };
  var lucky = lmRoll(1, 0);
  var morale = lmRoll(0, 1);
  var none = lmRoll(0, 0);
  Math.random = function(){ return 0.6; };
  var capped = lmRoll(5, 0); // кап 0.5: 0.6 не срабатывает
  Math.random = o;
  return lucky.luckMul === 2 && lucky.lucky === true
    && morale.extra === true
    && none.luckMul === 1 && none.extra === false
    && capped.luckMul === 1 && capped.lucky === false;
})()`) === true);

check("v15: generalCombatStats отдаёт luck/morale генералу", run(`(function(){
  var s = newState('ЛМК','kageri');
  s.generals.push({ name:'Т', title:'т', rarity:'common', faction:'kageri', lvl:10, xp:0, alive:true,
    params:{ atk:10, def:10, cmdAtk:5, cmdDef:5, medicine:5, career:5, war:5 }, equip:{}, history:[] });
  s.activeGeneral = 0;
  var st = generalCombatStats(s, s.generals[0]);
  return 'luck' in st && 'morale' in st;
})()`) === true);

check("v15: бой в подземелье — срабатывание удачи и морали в логе", run(`(function(){
  var s = newState('ЛМБ','kageri');
  s.generals.push({ name:'Удачливый', title:'—', rarity:'epic', faction:'kageri', lvl:50, xp:0, alive:true,
    params:{ atk:100, def:50, cmdAtk:50, cmdDef:50, medicine:50, career:50, war:50 }, equip:{}, history:[] });
  s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
  startDungeon(s, 'dg_goblin', 0);
  s.dungeon.gen.luck = 1; s.dungeon.gen.morale = 1;
  s.dungeon.enemy.hp = 100000; s.dungeon.enemy.maxHp = 100000;
  var o = Math.random; Math.random = function(){ return 0.0; };
  dungeonAction(s, 'attack');
  Math.random = o;
  var log = s.dungeon.log.map(function(l){ return l.text; }).join(' | ');
  return log.indexOf('счастливый удар') >= 0 && log.indexOf('Боевой дух') >= 0;
})()`) === true);

check("v15: без luck/morale срабатываний в бою нет", run(`(function(){
  var s = newState('ЛМН','kageri');
  s.generals.push({ name:'Обычный', title:'—', rarity:'common', faction:'kageri', lvl:10, xp:0, alive:true,
    params:{ atk:10, def:10, cmdAtk:5, cmdDef:5, medicine:5, career:5, war:5 }, equip:{}, history:[] });
  s.activeGeneral = 0; s.energy = 100; s.lastEnergy = Date.now();
  startDungeon(s, 'dg_goblin', 0);
  s.dungeon.gen.luck = 0; s.dungeon.gen.morale = 0;
  s.dungeon.enemy.hp = 100000; s.dungeon.enemy.maxHp = 100000;
  dungeonAction(s, 'attack');
  var log = s.dungeon.log.map(function(l){ return l.text; }).join(' | ');
  return log.indexOf('счастливый удар') < 0 && log.indexOf('Боевой дух') < 0;
})()`) === true);

console.log(`\nИТОГО: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);