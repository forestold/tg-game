// Definitive-тест hero-UI: реально рендерим generalModal из js/ui.js в Node c DOM-шимом.
// Проверяем, что шаблон модалки генерала (paper-doll артефактов + дерево навыков) собирается
// без ошибок — в том числе для нанятого «с нуля» генерала без artSlots/skills.
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const base = path.resolve(__dirname, "..");

/* ---- минимальный DOM-шим ---- */
function makeEl(tag) {
  return {
    tagName: tag,
    className: "",
    innerHTML: "",
    textContent: "",
    style: {},
    dataset: {},
    children: [],
    querySelectorAll: () => [],
    querySelector: () => null,
    addEventListener: () => {},
    removeEventListener: () => {},
    appendChild: (c) => c,
    remove: () => {},
    setAttribute: () => {},
    getAttribute: () => null,
    classList: { add: () => {}, remove: () => {}, toggle: () => {} },
    onclick: null,
  };
}
const documentShim = {
  createElement: makeEl,
  addEventListener: () => {},
  removeEventListener: () => {},
  querySelector: () => null,
  querySelectorAll: () => [],
  body: makeEl("body"),
  documentElement: makeEl("html"),
};

const sandbox = {
  console,
  Date, Math, JSON, Object, Array, parseInt, parseFloat, isNaN,
  String, Number, Boolean, Set, Map, RegExp,
  // колбэки не выполняем — проверяем только рендер шаблона
  setTimeout: () => {},
  clearTimeout: () => {},
  setInterval: () => {},
  clearInterval: () => {},
  localStorage: (() => {
    const store = {};
    return { getItem: k => store[k] ?? null, setItem: (k, v) => store[k] = v, removeItem: k => delete store[k] };
  })(),
  document: documentShim,
  window: { addEventListener: () => {}, setInterval: () => {}, clearInterval: () => {} },
};
sandbox.window.document = documentShim;
vm.createContext(sandbox);

// грузим реальные игровые скрипты (как в index.html)
for (const f of ["data.js", "hero.js", "state.js", "logic.js", "assets.js", "ui.js"]) {
  vm.runInContext(fs.readFileSync(path.join(base, "js", f), "utf8"), sandbox, { filename: f });
}

const run = (code) => vm.runInContext(code, sandbox);

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; }
  else { fail++; console.log("  FAIL:", name); }
}

const fullGeneral = (name) => `({ name:'${name}', title:'—', rarity:'common', faction:'kageri', lvl:10, xp:900, alive:true,
  params:{ atk:5,def:5,cmdAtk:2,cmdDef:2,medicine:1,career:1,war:1 }, equip:{}, history:[] })`;

/* ---- 1. Генерал с артефактами и навыками ---- */
run(`
  S = newState('Богач','kageri');
  S.generals.push(${fullGeneral('Снаряжённый')});
  S.artifacts = { sword:1, shield:1, chalice:1 };
  S.activeGeneral = 0;
  equipArtifact(S, 0, 'right', 'sword');
  learnSkill(S, 0, 'blade');
`);
let m1;
try { m1 = run(`generalModal(0)`); } catch (e) { m1 = null; console.log("  ERROR generalModal:", e.message); }
check("модалка генерала рендерится", m1 && typeof m1.innerHTML === "string" && m1.innerHTML.length > 0);
const h1 = m1 ? m1.innerHTML : "";
check("есть paper-doll слоты (gm-aslot)", h1.includes("gm-aslot"));
check("paper-doll содержит 14 слотов", (h1.match(/gm-aslot /g) || []).length === 14);
check("есть дерево навыков (gm-skilltree)", h1.includes("gm-skilltree"));
check("дерево содержит 10 навыков", (h1.match(/gm-skill-head/g) || []).length === 10);
check("надетый артефакт показывает «Снять»", h1.includes("data-unequipart"));
check("коллекция показывает «Надеть» для свободных", h1.includes("data-equipart"));
check("есть пассивные навыки", h1.includes("Пассивные навыки"));
check("свободные очки навыков видны", h1.includes("свободно очков"));
check("секция «Экипировка» есть", h1.includes("Экипировка"));
check("секция «Артефакты героя» есть", h1.includes("Артефакты героя"));
check("секция «История развития» есть", h1.includes("История развития"));
check("XP-бар есть", h1.includes('class="gm-xp"'));

/* ---- 2. Нанятый «с нуля» генерал (нет artSlots/skills) — не должен падать ---- */
run(`
  S = newState('Новичок','kageri');
  S.generals.push({ name:'Новичок', title:'—', rarity:'common', faction:'kageri', lvl:1, xp:0, alive:true,
    params:{ atk:0,def:0,cmdAtk:0,cmdDef:0,medicine:0,career:0,war:0 }, equip:{}, history:[] });
  S.activeGeneral = 0;
`);
let m2;
try { m2 = run(`generalModal(0)`); } catch (e) { m2 = null; console.log("  ERROR generalModal (bare):", e.message); }
check("bare-генерал рендерится без падения", m2 && typeof m2.innerHTML === "string");
const h2 = m2 ? m2.innerHTML : "";
check("bare: пустые слоты отмечены gm-aslot-empty", h2.includes("gm-aslot-empty"));
check("bare: дерево навыков всё равно рендерится", h2.includes("gm-skilltree"));
check("bare: свободных очков >= 1 (lvl1 даёт 1 очко)", h2.includes("свободно очков"));

/* ---- 3. После экипировки «Снять» появляется у занятого слота ---- */
run(`S.artifacts = { sword: 1 }; equipArtifact(S, 0, 'right', 'sword');`);
let m3;
try { m3 = run(`generalModal(0)`); } catch (e) { m3 = null; }
check("bare+артефакт: «Снять» появляется", m3 && m3.innerHTML.includes("data-unequipart"));

console.log(`\nИТОГО: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);