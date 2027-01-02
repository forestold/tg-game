// Cross-check: every global identifier ui.js calls / every data constant it references
// must be defined in ui.js or the engine files (data/logic/state/assets).
// Fixes over the old version:
//  - method calls (obj.fn()) are no longer mistaken for global calls (negative lookbehind on '.')
//  - constants defined in ui.js itself (TABS, ARMY_TABS, SPEC_CLS) are recognised
//  - comments are stripped before extraction, so words inside comments aren't read as code
const fs = require('fs');
const path = require('path');
const read = f => fs.readFileSync(__dirname + '/../' + f, 'utf8');
// Движок = все js-модули игры кроме ui.js (ui.js вызовы из него проверяются).
// Список расширен после перехода на модульную структуру (visuals/fx/tactics/raidparty/...).
const jsDir = path.join(__dirname, '..', 'js');
const files = fs.readdirSync(jsDir).filter(f => f.endsWith('.js') && f !== 'ui.js').map(f => 'js/' + f);

// Remove /* */ block comments and // line comments (but keep https:// intact).
const stripComments = s => s
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/(^|[^:])\/\/[^\n]*/g, '$1');

const engine = stripComments(files.map(read).join('\n'));
const ui = stripComments(read('js/ui.js'));

const definedInUi = new Set([...ui.matchAll(/(?:function\s+([a-zA-Z_$][\w$]*)|(?:const|let|var)\s+([a-zA-Z_$][\w$]*)\s*=)/g)]
  .map(m => m[1] || m[2]));

const builtin = new Set(['if', 'for', 'while', 'switch', 'catch', 'function', 'return', 'typeof', 'Math', 'Object', 'Array', 'Number', 'String', 'Date', 'JSON', 'parseInt', 'parseFloat', 'isNaN', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'document', 'window', 'console', 'new', 'Map', 'Set', 'Promise', 'Error', 'Boolean', 'RegExp', 'encodeURIComponent', 'decodeURIComponent', 'requestAnimationFrame', 'cancelAnimationFrame', 'alert', 'confirm', 'prompt', 'fetch', 'e', 'w', 'btn', 'res', 't', 'a', 'g', 'b', 'p', 'r', 'c', 'x', 'o', 'n', 'v', 'i', 's', 'd', 'h', 'm', 'f', 'u', 'el', 'q', 'k', 'j']);

// SCREAMING_CASE words that are genre/flavour text, not data constants.
const textWords = new Set(['MMO']);
// CSS/SVG paint & transform fns that appear inside style/transform strings, not JS calls.
const cssFns = new Set(['url', 'translate', 'scale', 'rotate', 'matrix', 'translateX', 'translateY', 'skew']);
// Function parameter names (e.g. confirmBox's `onYes`) — calling a param is not an undefined global.
const params = new Set([...ui.matchAll(/function\s*[a-zA-Z_$\w]*\s*\(([^)]*)\)/g)]
  .flatMap(m => m[1].split(',').map(p => p.trim().split(/[=,\s]/)[0]).filter(Boolean)));

// Global function calls only: a call NOT preceded by '.' or a word char (so obj.method() is skipped).
const called = new Set([...ui.matchAll(/(?<![.\w$])([a-zA-Z_$][\w$]*)\s*\(/g)].map(m => m[1]));
const missing = [];
for (const name of called) {
  if (builtin.has(name) || definedInUi.has(name) || params.has(name) || cssFns.has(name)) continue;
  const re = new RegExp(`(?:function\\s+${name}\\b|(?:const|let|var)\\s+${name}\\s*=|${name}\\s*:\\s*(?:function|\\()|class\\s+${name}\\b)`);
  if (!re.test(engine)) missing.push(name);
}

// Data constants referenced by ui.js (SCREAMING_CASE / known data names).
// A reference is OK if it's defined in ui.js itself OR in the engine files.
const refs = new Set([...ui.matchAll(/\b([A-Z][A-Z0-9_]{2,}|[A-Z][a-zA-Z]*_(?:DEF|DATA)|FACTIONS|UNITS|TECHS|ACTIONS|QUESTS|ARTIFACTS|EXPEDITIONS|MAP_TYPES|MAP_FILTERS|RES|RES_ICON|RES_NAME|UNIT_CLASSES|ENERGY_MAX|EQUIP_SLOTS|EQUIP_ITEMS|GENERAL_ABILITIES|GENERAL_PASSIVES|GENERAL_PARAMS|CAPTURABLE_TYPES|CAPITAL_POS)\b/g)].map(m => m[1]));
const missingRefs = [];
for (const name of refs) {
  if (builtin.has(name) || definedInUi.has(name) || textWords.has(name)) continue; // ui.js-local const / builtin / flavour text
  const re = new RegExp(`(?:const|let|var)\\s+${name}\\b|function\\s+${name}\\b|class\\s+${name}\\b`);
  if (!re.test(engine)) missingRefs.push(name);
}

console.log('MISSING CALLS:', missing.join(', ') || 'none');
console.log('MISSING CONSTS:', missingRefs.join(', ') || 'none');
const ok = missing.length === 0 && missingRefs.length === 0;
console.log(ok ? 'RESULT: clean' : 'RESULT: issues found');
process.exit(ok ? 0 : 1);