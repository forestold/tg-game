/* js/artifacts.js — v7.1 #2: Кузница артефактов.
   Кража/добыча материалов → ковка артефактов (16 шт., 3 слота, редкости),
   экипировка на генералов (до 3), бонусы к бою. Интеграция: generalCombatStats. */

const FORGE_ARTS = [
  // common
  { id: "af_ironblade", name: "Железный клинок", icon: "🗡️", slot: "weapon", rarity: "common", cost: { iron: 200, gold: 150 }, effects: { atk: 6 }, lore: "Просто клинок. Но свой." },
  { id: "af_oakshield", name: "Дубовый щит", icon: "🛡️", slot: "armor", rarity: "common", cost: { wood: 250, gold: 100 }, effects: { def: 5 }, lore: "Из векового дуба." },
  { id: "af_boneamulet", name: "Костяной амулет", icon: "🦴", slot: "trinket", rarity: "common", cost: { stone: 200, gold: 120 }, effects: { hp: 40 }, lore: "Тёплый на ощупь. Странно." },
  { id: "af_hunterbow", name: "Охотничий лук", icon: "🏹", slot: "weapon", rarity: "common", cost: { wood: 300, iron: 100 }, effects: { atk: 5, def: 1 }, lore: "Трофей первого зверя." },
  { id: "af_leatherarmor", name: "Кожаная броня", icon: "🥋", slot: "armor", rarity: "common", cost: { food: 300, gold: 80 }, effects: { def: 3, hp: 25 }, lore: "Лёгкая и незаметная." },
  // rare
  { id: "af_flamebrand", name: "Пламенный меч", icon: "⚔️", slot: "weapon", rarity: "rare", cost: { iron: 500, stone: 300, gold: 500 }, effects: { atk: 14 }, lore: "Не гаснет в дождь." },
  { id: "af_guardwall", name: "Стена стража", icon: "🏰", slot: "armor", rarity: "rare", cost: { stone: 600, iron: 300, gold: 400 }, effects: { def: 12, hp: 60 }, lore: "За ней — дом." },
  { id: "af_moonpendant", name: "Лунный кулон", icon: "🌙", slot: "trinket", rarity: "rare", cost: { gold: 700, food: 300 }, effects: { hp: 90, atk: 4 }, lore: "Светит в полной фазе." },
  { id: "af_stormboots", name: "Сапоги бури", icon: "👢", slot: "trinket", rarity: "rare", cost: { iron: 350, gold: 450 }, effects: { atk: 7, def: 4 }, lore: "Быстрее ветра слухов." },
  { id: "af_drakescale", name: "Чешуя дракона", icon: "🐉", slot: "armor", rarity: "rare", cost: { iron: 450, gold: 600 }, effects: { def: 9, hp: 80 }, lore: "Тепло от пламени древних." },
  // epic
  { id: "af_kingsblade", name: "Клинок королей", icon: "👑", slot: "weapon", rarity: "epic", cost: { iron: 1200, stone: 800, gold: 2000 }, effects: { atk: 26, def: 6 }, lore: "Кован в звёздный полдень." },
  { id: "af_aegis", name: "Эгида пяти земель", icon: "✨", slot: "armor", rarity: "epic", cost: { stone: 1500, iron: 900, gold: 1800 }, effects: { def: 22, hp: 150 }, lore: "Щит пяти фракций." },
  { id: "af_heartmountain", name: "Сердце горы", icon: "💎", slot: "trinket", rarity: "epic", cost: { stone: 1800, gold: 1500 }, effects: { hp: 260, def: 8 }, lore: "Бьётся в такт землетрясениям." },
  { id: "af_phoenixfeather", name: "Перо феникса", icon: "🔥", slot: "trinket", rarity: "epic", cost: { gold: 2500, food: 1000 }, effects: { atk: 18, hp: 120 }, lore: "Возрождает в пепле." },
  { id: "af_voidreaper", name: "Жнец пустоты", icon: "🌑", slot: "weapon", rarity: "epic", cost: { iron: 1600, gold: 2200 }, effects: { atk: 32 }, lore: "Режет и тень, и время." },
  { id: "af_worldtree", name: "Клок мирового древа", icon: "🌳", slot: "armor", rarity: "epic", cost: { wood: 2000, stone: 1000, gold: 1200 }, effects: { def: 16, hp: 200 }, lore: "Корни до неба, ветви в бездну." },
];

const AF_RARITY_NAME = { common: "обычный", rare: "редкий", epic: "эпический" };
const AF_SLOT_NAME = { weapon: "оружие", armor: "доспех", trinket: "безделушка" };

function afState(s) {
  if (!s.af) s.af = { owned: [], equipped: {} };
  return s.af;
}

function afById(id) { return FORGE_ARTS.find(a => a.id === id) || null; }

function afCanForge(s, id) {
  const a = afById(id);
  if (!a) return { ok: false, why: "Артефакт не найден" };
  if (afState(s).owned.includes(id)) return { ok: false, why: "Уже выкован" };
  if (!canAfford(s, a.cost)) return { ok: false, why: "Не хватает материалов" };
  return { ok: true };
}

function afForge(s, id) {
  const chk = afCanForge(s, id);
  if (!chk.ok) return chk;
  const a = afById(id);
  payCost(s, a.cost);
  afState(s).owned.push(id);
  return { ok: true, artifact: a };
}

/* Экипировка: до 3 артефактов, по одному каждого типа слота */
function afEquip(s, genIdx, artId) {
  const af = afState(s);
  const g = (s.generals || [])[genIdx];
  if (!g) return { ok: false, why: "Генерал не найден" };
  const a = afById(artId);
  if (!a) return { ok: false, why: "Артефакт не найден" };
  if (!af.owned.includes(artId)) return { ok: false, why: "Артефакт не выкован" };
  const eq = af.equipped[genIdx] || {};
  // артефакт не может быть в двух генералах одновременно
  for (const [gi, list] of Object.entries(af.equipped)) {
    if (+gi !== genIdx && Object.values(list).includes(artId)) return { ok: false, why: "Уже надет на другого генерала" };
  }
  if (eq[a.slot] === artId) return { ok: false, why: "Уже надет" };
  eq[a.slot] = artId;
  af.equipped[genIdx] = eq;
  return { ok: true };
}

function afUnequip(s, genIdx, slot) {
  const af = afState(s);
  const eq = af.equipped[genIdx];
  if (!eq || !eq[slot]) return { ok: false, why: "Нечего снимать" };
  delete eq[slot];
  return { ok: true };
}

/* Суммарный бонус генерала от артефактов */
function afBonus(s, genIdx) {
  const out = { atk: 0, def: 0, hp: 0 };
  const eq = afState(s).equipped[genIdx];
  if (!eq) return out;
  for (const artId of Object.values(eq)) {
    const a = afById(artId);
    if (!a) continue;
    for (const [k, v] of Object.entries(a.effects)) out[k] = (out[k] || 0) + v;
  }
  return out;
}

/* Рендер кузницы */
function renderForge(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const af = afState(s);
  const gens = s.generals || [];

  let html = `<div class="af-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>⚒️ Кузница артефактов</b><span class="head-note">выковано: ${af.owned.length}/${FORGE_ARTS.length}</span></div>
    ${featureBanner("af_forge", "⚒️ Кузница артефактов", "⚒️")}

    <section class="panel">
      <div class="panel-head">🔥 Горн</div>
      <div class="af-grid">
        ${FORGE_ARTS.map(a => {
          const owned = af.owned.includes(a.id);
          const can = canAfford(s, a.cost);
          const costStr = Object.entries(a.cost).map(([r, v]) => `${RES_ICON[r] || r}${v}`).join(" ");
          const effStr = Object.entries(a.effects).map(([k, v]) => `+${v} ${{ atk: "⚔️", def: "🛡️", hp: "❤️" }[k] || k}`).join(" ");
          return `<div class="af-card r-${a.rarity} ${owned ? "owned" : ""}">
            <div class="af-ico">${artImg("artf_" + a.id.replace(/^af_/, ""), a.icon)}</div>
            <div class="af-info"><b>${a.name}</b> <small>${AF_RARITY_NAME[a.rarity]} · ${AF_SLOT_NAME[a.slot]}</small>
              <div class="muted">${effStr}</div>
              <div class="muted af-lore">${a.lore}</div>
              ${owned ? `<div class="af-owned">✅ выкован</div>` : `<div class="af-cost">${costStr}</div><button class="btn ghost sm" data-afforge="${a.id}" ${can ? "" : "disabled"}>Выковать</button>`}
            </div>
          </div>`;
        }).join("")}
      </div>
    </section>

    ${gens.length ? `<section class="panel"><div class="panel-head">🎖️ Снаряжение генералов</div>
      ${gens.map((g, gi) => {
        const eq = af.equipped[gi] || {};
        const bonus = afBonus(s, gi);
        return `<div class="af-gen"><b>${g.name}</b> <small>${g.title || ""}</small>
          <div class="af-slots">${["weapon", "armor", "trinket"].map(slot => {
            const artId = eq[slot];
            const a = artId ? afById(artId) : null;
            return `<div class="af-slot ${a ? "filled" : ""}">${a ? `${a.icon} ${a.name}` : `— ${AF_SLOT_NAME[slot]} —`}${a ? ` <button class="btn ghost sm" data-afunequip="${gi}:${slot}">✕</button>` : ""}</div>`;
          }).join("")}</div>
          <div class="muted">Бонус: ⚔️+${bonus.atk || 0} 🛡️+${bonus.def || 0} ❤️+${bonus.hp || 0}</div>
          <div class="af-equiprow">${af.owned.filter(id => !Object.values(eq).includes(id)).slice(0, 6).map(id => {
            const a = afById(id);
            return `<button class="btn ghost sm" data-afequip="${gi}:${id}" title="${a.name}">${a.icon}</button>`;
          }).join("") || "<span class='muted'>нет свободных артефактов</span>"}</div>
        </div>`;
      }).join("")}
    </section>` : `<section class="panel"><p class="muted">⚔️ Сначала найми генерала (Зал генералов), чтобы снаряжать артефакты.</p></section>`}
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-afforge]").forEach(b => b.onclick = () => {
    const r = afForge(s, b.dataset.afforge);
    if (!r.ok) { toast(r.why); return; }
    toast(`⚒️ Выкован: ${r.artifact.icon} ${r.artifact.name}!`);
    render();
  });
  host.querySelectorAll("[data-afequip]").forEach(b => b.onclick = () => {
    const [gi, id] = b.dataset.afequip.split(":");
    const r = afEquip(s, +gi, id);
    if (!r.ok) { toast(r.why); return; }
    render();
  });
  host.querySelectorAll("[data-afunequip]").forEach(b => b.onclick = () => {
    const [gi, slot] = b.dataset.afunequip.split(":");
    afUnequip(s, +gi, slot);
    render();
  });
}