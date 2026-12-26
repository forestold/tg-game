// Верификация 6 визуальных стадий зданий (по 5 уровней на стадию, до 30)
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const base = path.resolve(__dirname, "..");
const sandbox = { console, Math, JSON, Object, Array, String, Number, parseInt, parseFloat, isNaN, Date };
vm.createContext(sandbox);
for (const f of ["data.js", "assets.js"]) {
  vm.runInContext(fs.readFileSync(path.join(base, "js", f), "utf8"), sandbox, { filename: f });
}
const run = (code) => vm.runInContext(code, sandbox);

let pass = 0, fail = 0;
const check = (name, cond, extra) => {
  if (cond) pass++;
  else { fail++; console.log("  FAIL:", name, extra !== undefined ? "-> " + JSON.stringify(extra) : ""); }
};

const b = run("BUILDINGS.find(x => x.id === 'farm')");
const fid = "kageri";
const plot = (lvl, ring = 1, idx = 0) =>
  run(`cityPlotSVG(${JSON.stringify(fid)}, ${JSON.stringify(b)}, ${lvl}, ${ring}, ${idx}, ${JSON.stringify(b)}, false)`);

// 1. Валидность на всех уровнях 0..30
for (let lvl = 0; lvl <= 30; lvl++) {
  const svg = plot(lvl);
  check(`lvl ${lvl}: валидный SVG без NaN/undefined`,
    svg.includes("<g") && !svg.includes("NaN") && !svg.includes("undefined"), svg.slice(0, 80));
}

// 2. Материал рамки по стадиям (дерево→бронза→камень→серебро→золото→лучезарное)
const frameByStage = [
  ["#78350f", 1], ["#b45309", 6], ["#78716c", 11],
  ["#94a3b8", 16], ["#f59e0b", 21], ["#fde047", 26],
];
for (const [color, lvl] of frameByStage) {
  check(`стадия lvl ${lvl}: рамка ${color}`, plot(lvl).includes(`stroke="${color}"`), plot(lvl).slice(0, 120));
}

// 3. Число ярусов растёт со стадией (0 линий на st.0 → 5 на st.5)
const floorCount = (lvl) => (plot(lvl).match(/<line /g) || []).length;
check("стадия 0: 0 ярусов", floorCount(1) === 0, floorCount(1));
check("стадия 1: 1 ярус", floorCount(6) === 1, floorCount(6));
check("стадия 5: 5 ярусов", floorCount(26) === 5, floorCount(26));

// 4. Свечение появляется со стадии 2 (уникальная opacity 0.22)
check("стадия 1: нет свечения", !plot(6).includes('opacity="0.22"'));
check("стадия 2: свечение есть", plot(11).includes('opacity="0.22"'));

// 5. Пульс только на лучезарной стадии (5)
check("стадия 5: пульс есть", plot(26).includes('values="1;.35;1"'));
check("стадия 4: пульса нет", !plot(21).includes('values="1;.35;1"'));

// 6. Незастроенный участок (lvl 0, постройка есть) — тёмно-серая рамка, без номера уровня
const unbuilt = plot(0);
check("lvl 0: серая рамка незастроенного", unbuilt.includes('stroke="#3f3f46"'), unbuilt.slice(0, 100));
check("lvl 0: нет номера уровня", !/font-weight="bold">\d+<\/text>/.test(unbuilt));

// 6b. Пустой участок (b=null) — нейтральная рамка #27272a и «?»
const empty = run(`cityPlotSVG(${JSON.stringify(fid)}, null, 0, 1, 0, null, false)`);
check("пустой участок: рамка #27272a", empty.includes('stroke="#27272a"'), empty.slice(0, 100));
check("пустой участок: знак вопроса", empty.includes("❓"));

// 7. Построенный показывает номер уровня
check("lvl 12: номер уровня виден", /font-weight="bold">12<\/text>/.test(plot(12)));

// 8. 6 стадий дают 6 различных обликов (после нормализации номера уровня)
const norm = (s) => s.replace(/font-weight="bold">\d+<\/text>/, 'font-weight="bold">N</text>');
const stageSet = new Set([1, 6, 11, 16, 21, 26].map(lvl => norm(plot(lvl))));
check("6 стадий различаются (норм. номер)", stageSet.size === 6, stageSet.size);

console.log(`\nИТОГО: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);