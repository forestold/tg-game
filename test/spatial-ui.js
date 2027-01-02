// смоук-тест пространственной карты: реально рендерим renderSpatialMap /
// renderSpatialCombat / renderSpatialResult / spatialPickerModal / spatialCellHtml
// в Node с DOM-шимом (как ui-modal.js). Ловит runtime-ошибки в шаблонах UI.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const base = path.resolve(__dirname, "..");

/* ---- минимальный DOM-шим ---- */
function makeEl(tag) {
  return {
    tagName: tag, className: "", innerHTML: "", textContent: "",
    style: {}, dataset: {}, children: [],
    querySelectorAll: () => [makeEl("div")],
    querySelector: () => makeEl("div"),
    addEventListener: () => {}, removeEventListener: () => {},
    appendChild: (c) => c, remove: () => {},
    setAttribute: () => {}, getAttribute: () => null,
    classList: { add: () => {}, remove: () => {}, toggle: () => {} },
    onclick: null, onchange: null,
  };
}
const documentShim = {
  createElement: makeEl,
  addEventListener: () => {}, removeEventListener: () => {},
  querySelector: () => null, querySelectorAll: () => [],
  body: makeEl("body"), documentElement: makeEl("html"),
};

const sandbox = {
  console, Date, Math, JSON, Object, Array, parseInt, parseFloat, isNaN,
  String, Number, Boolean, Set, Map, RegExp,
  setTimeout: () => {}, clearTimeout: () => {},
  setInterval: () => {}, clearInterval: () => {},
  requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  localStorage: (() => { const st = {}; return { getItem: k => st[k] ?? null, setItem: (k, v) => st[k] = v, removeItem: k => delete st[k] }; })(),
  document: documentShim,
  window: { addEventListener: () => {}, setInterval: () => {}, clearInterval: () => {} },
};
sandbox.window.document = documentShim;
vm.createContext(sandbox);

// грузим реальные скрипты (порядок как в index.html) + dungeonmap.js + visuals (battleBgHTML для боёв)
for (const f of ["data.js", "hero.js", "state.js", "logic.js", "assets.js", "dungeonmap.js", "fx.js", "visuals.js", "ui.js"]) {
  vm.runInContext(fs.readFileSync(path.join(base, "js", f), "utf8"), sandbox, { filename: f });
}
const run = (code) => vm.runInContext(code, sandbox);

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) pass++;
  else { fail++; console.log("  FAIL:", name, extra != null ? "-> " + extra : ""); }
}
function tryRun(label, fn) {
  try { return fn(); }
  catch (e) { fail++; console.log("  ERROR", label + ":", e.message); return null; }
}

/* ---- setup: состояние + прокачанный генерал ---- */
run(`
  S = newState('Смоук','kageri');
  S.generals.push({ name:'Герой', title:'—', rarity:'epic', faction:'kageri', lvl:50, xp:4900, alive:true,
    params:{ atk:60,def:50,cmdAtk:30,cmdDef:30,medicine:20,career:20,war:30 }, equip:{}, history:[] });
  S.activeGeneral = 0;
  S.energy = 200;
  S.res.gold = 5000;
`);
const dgId = run("DUNGEONS[0].id");
console.log("dungeon id:", dgId);

/* ---- 1. вход на карту ---- */
const startRes = tryRun("startSpatialDungeon", () => run(`startSpatialDungeon(S, ${JSON.stringify(dgId)}, 0)`));
check("карта создана", startRes && startRes.ok === true, startRes && startRes.why);
check("S.dungeonMap установлен", run("!!S.dungeonMap"));

/* ---- 2. renderSpatialMap (вид карты) ---- */
const mapHost = makeEl("div");
sandbox.__host = mapHost;
try {
  vm.runInContext("renderSpatialMap(__host)", sandbox);
  check("renderSpatialMap не бросает", true);
} catch (e) { check("renderSpatialMap не бросает", false, e.message); }
const mh = mapHost.innerHTML;
check("карта: есть sm-grid", mh.includes("sm-grid"));
check("карта: есть клетки sm-cell", mh.includes("sm-cell"));
check("карта: есть герой 🧝", mh.includes("🧝"));
check("карта: HUD энергия", mh.includes("sm-hud"));
check("карта: кнопка выхода", mh.includes("data-smexit"));
check("карта: сетка не пуста", (mh.match(/sm-cell/g) || []).length > 10, (mh.match(/sm-cell/g) || []).length);

/* ---- 3. spatialCellHtml для разных типов ---- */
const cellChecks = tryRun("spatialCellHtml", () => run(`(() => {
  const m = S.dungeonMap; const out = {};
  m.cells.flat().forEach(c => c.revealed = true);   // снять туман войны для проверки иконок
  out.start = spatialCellHtml(m, m.startX, m.startY);   // на старте стоит герой
  out.exit  = spatialCellHtml(m, m.exitX, m.exitY);
  const flat = m.cells.flat();
  const mon = flat.find(c=>c.type==='monster'); if (mon) out.monster = spatialCellHtml(m, mon.x, mon.y);
  const en = flat.find(c=>c.type==='energy'); if (en) out.energy = spatialCellHtml(m, en.x, en.y);
  const eq = flat.find(c=>c.type==='equip'); if (eq) out.equip = spatialCellHtml(m, eq.x, eq.y);
  const wall = flat.find(c=>c.type==='wall'); if (wall) out.wall = spatialCellHtml(m, wall.x, wall.y);
  return out;
})()`));
if (cellChecks) {
  check("cell start: герой на старте 🧝", cellChecks.start && cellChecks.start.includes("🧝"));
  check("cell exit: 🚪", cellChecks.exit && cellChecks.exit.includes("🚪"));
  if (cellChecks.monster) check("cell monster: иконка", /👹|👿/.test(cellChecks.monster));
  if (cellChecks.energy) check("cell energy: ⚡", cellChecks.energy.includes("⚡"));
  if (cellChecks.equip) check("cell equip: 🎁", cellChecks.equip.includes("🎁"));
  if (cellChecks.wall) check("cell wall: 🪨", cellChecks.wall.includes("🪨"));
} else check("spatialCellHtml не бросает", false);

/* ---- 4. бой: запустить встречу и отрендерить ---- */
const combatSetup = tryRun("mapStartCombat", () => run(`(() => {
  const m = S.dungeonMap;
  const mon = m.cells.flat().find(c=>c.type==='monster');
  if (!mon) return { ok:false, why:'нет монстра' };
  return mapStartCombat(S, m, mon);
})()`));
check("бой начат (map.combat)", run("!!S.dungeonMap.combat"));
const cbHost = makeEl("div");
sandbox.__host = cbHost;
try { vm.runInContext("renderSpatialCombat(__host)", sandbox); check("renderSpatialCombat не бросает", true); }
catch (e) { check("renderSpatialCombat не бросает", false, e.message); }
const ch = cbHost.innerHTML;
check("бой: арена cb-arena", ch.includes("cb-arena"));
check("бой: кнопка атаки", ch.includes("data-smca=\"attack\""));
check("бой: враг отрисован", ch.includes("cb-enemy"));
check("бой: навыки генерала", ch.includes("cb-skills"));

/* ---- 5. победить врага (атата пока не умрёт) ---- */
const winRes = tryRun("mapCombatAction attack loop", () => run(`(() => {
  let guard=0;
  while (S.dungeonMap.combat && guard++ < 200) {
    const r = mapCombatAction(S, 'attack');
    if (!r.ok) return r;
    if (r.event==='combatWin' || r.event==='combatLose') return r;
  }
  return { ok:true, event:'timeout' };
})()`));
check("бой завершился", winRes && (winRes.event === "combatWin" || winRes.event === "combatLose"), winRes && winRes.event);

/* ---- 6. экран результата (победа через mapFinish) ---- */
tryRun("mapFinish", () => run(`mapFinish(S, S.dungeonMap)`));
check("map.over=true, result=win", run("S.dungeonMap.over && S.dungeonMap.result==='win'"));
check("map.rewards установлен", run("!!S.dungeonMap.rewards"));
const rsHost = makeEl("div");
sandbox.__host = rsHost;
try { vm.runInContext("renderSpatialResult(__host)", sandbox); check("renderSpatialResult не бросает", true); }
catch (e) { check("renderSpatialResult не бросает", false, e.message); }
const rh = rsHost.innerHTML;
check("результат: dr-screen", rh.includes("dr-screen"));
check("результат: заголовок победы", rh.includes("Выход найден"));
check("результат: кнопка data-smclose", rh.includes("data-smclose"));

/* ---- 7. spatialClose очищает карту ---- */
tryRun("spatialClose", () => run(`spatialClose(S)`));
check("после spatialClose карта=null", run("S.dungeonMap === null"));

/* ---- 8. spatialPickerModal ---- */
run(`spatialPick = ${JSON.stringify(dgId)};`);
const pm = tryRun("spatialPickerModal", () => run(`spatialPickerModal()`));
check("picker модалка создана", pm && typeof pm.innerHTML === "string" && pm.innerHTML.length > 0);
const ph = pm ? pm.innerHTML : "";
check("picker: список генералов", ph.includes("dgp-list"));
check("picker: кнопка «На карту»", ph.includes("data-sgostart"));
check("picker: стоимость входа", ph.includes("MAP_ENTRY_COST") === false && ph.includes("⚡"));

console.log(`\nИТОГО: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);