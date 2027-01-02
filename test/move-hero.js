// Smoke-тест движения героя по карте за энергию (moveHero / canMoveHero).
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const dir = path.join(__dirname, '..', 'js');

const sandbox = {
  console, Date, Math, JSON,
  setTimeout: (fn) => fn,
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
};
const ctx = vm.createContext(sandbox);
for (const f of ['data.js', 'state.js', 'logic.js']) {
  vm.runInContext(fs.readFileSync(path.join(dir, f), 'utf8'), ctx, { filename: f });
}
// функции объявлены в vm-контексте — достаём их из sandbox (contextified object)
const { newState, heroCurrentPos, moveEnergyCost, moveHero, canMoveHero } = sandbox;

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) passed++;
  else { failed++; console.log('  FAIL: ' + name); }
}

const s = newState('Tester', 'kageri');
s.energy = 100;
const objs = s.world || [];   // world — массив объектов карты
check('мир содержит объекты', objs.length > 0);

// Цель — любой не-столичный объект с координатами
const target = objs.find(o => o.type !== 'capital' && typeof o.x === 'number') || objs[0];
check('есть цель для движения', !!target);

const posBefore = heroCurrentPos(s);
const before = s.energy;
const r = moveHero(s, target.id);

check('moveHero.ok === true', r.ok === true);
check('энергия потрачена', s.energy < before);
const expectedCost = moveEnergyCost(posBefore, target);
check('стоимость = дистанция/делитель (>=1)', r.cost === expectedCost && expectedCost >= 1);
check('позиция героя обновилась', s.heroPos && Math.abs(s.heroPos.x - target.x) < 0.01);
check('heroAt установлен', s.heroAt === target.id);
check('локация открыта (discovered)', (s.discovered || []).includes(target.id));

// Блок: герой в подземелье
s.dungeon = { over: false };
check('движение заблокировано в подземелье', canMoveHero(s, target.id).ok === false);
s.dungeon = null;

// Блок: герой в странствии
s.journey = { generalId: 0 };
check('движение заблокировано в странствии', canMoveHero(s, target.id).ok === false);
s.journey = null;

// Блок: нет энергии
s.energy = 0;
const far = objs.find(o => o.id !== target.id && typeof o.x === 'number');
if (far) check('движение заблокировано без энергии', canMoveHero(s, far.id).ok === false);

// Блок: уже здесь
s.energy = 100;
s.heroPos = { x: target.x, y: target.y };
check('движение заблокировано, если уже здесь', canMoveHero(s, target.id).ok === false);

console.log(`\nmoveHero smoke: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);