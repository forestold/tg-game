/* js/raidparty.js — v7.0 «Эпическое обновление» #4: Рейды в подземелья отрядом.
 * Четвёрка генералов идёт по этажам: бои, ловушки, сундуки, привалы и боссы
 * с фазами (ярость / призыв / последний рубеж). Лут с редкостями.
 * Чистая логика (rp*) тестируема headless.
 */

const RP_FLOORS = 10;          // комнат в рейде
const RP_BOSS_EVERY = 5;       // босс на 5 и 10
const RP_ENERGY_COST = 20;
const RP_RARITIES = [
  { id: "common", name: "Обычный", color: "#9ca3af", w: 0.50 },
  { id: "rare", name: "Редкий", color: "#60a5fa", w: 0.30 },
  { id: "epic", name: "Эпический", color: "#c084fc", w: 0.15 },
  { id: "legend", name: "Легендарный", color: "#fbbf24", w: 0.05 },
];
const RP_ROOM_KINDS = ["fight", "trap", "chest", "rest"];
const RP_MONSTERS = [
  ["Гоблин-мародёр", "👺"], ["Костяной страж", "💀"], ["Пещерный тролль", "👹"],
  ["Теневой клешнёвый", "🦂"], ["Багровый гарпия", "🦇"], ["Ледяной вепрь", "🐗"],
];
const RP_TRAPS = [
  ["Отравленные дротики", "🎯"], ["Падющая плита", "🪨"], ["Огненный поток", "🔥"],
  ["Липкая паутина", "🕸️"],
];
const RP_BOSSES = [
  ["Король гоблинов", "👑", "👺"], ["Пожиратель светов", "🕳️", "👾"],
  ["Драконий отродье", "🐲", "🐉"], ["Лич-архонт пепла", "🧟", "💀"],
];

function rpRng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Сила отряда из живых генералов */
function rpPartyStats(s) {
  let hp = 40, atk = 5, def = 3;
  for (const g of (s.generals || [])) {
    if (!g || g.alive === false) continue;
    const p = (g.params || {});
    hp += 40 + (p.war || 0) * 8 + (p.def || 0) * 6;
    atk += 3 + (p.cmdAtk || 0) * 4 + (p.war || 0) * 2;
    def += 2 + (p.cmdDef || 0) * 4 + (p.def || 0) * 2;
  }
  return { hp, atk, def, members: (s.generals || []).filter(g => g && g.alive !== false).length };
}

/* Детерминированная комната по этажу */
function rpRoomFor(seed, depth) {
  const rnd = rpRng(seed * 31 + depth * 7919);
  if (depth % RP_BOSS_EVERY === 0) {
    const b = RP_BOSSES[Math.floor(rnd() * RP_BOSSES.length)];
    const tier = Math.ceil(depth / RP_BOSS_EVERY);
    return {
      kind: "boss", depth, icon: b[2], name: b[0],
      hp: Math.round((160 + depth * 60) * tier), maxHp: Math.round((160 + depth * 60) * tier),
      atk: Math.round(14 + depth * 5), def: Math.round(6 + depth * 2),
      phase: "calm",
    };
  }
  const kind = RP_ROOM_KINDS[Math.floor(rnd() * RP_ROOM_KINDS.length)];
  if (kind === "fight") {
    const m = RP_MONSTERS[Math.floor(rnd() * RP_MONSTERS.length)];
    return { kind, depth, icon: m[1], name: m[0], hp: 60 + depth * 26, maxHp: 60 + depth * 26, atk: 8 + depth * 3, def: 3 + depth };
  }
  if (kind === "trap") {
    const t = RP_TRAPS[Math.floor(rnd() * RP_TRAPS.length)];
    return { kind, depth, icon: t[1], name: t[0], dmg: 12 + depth * 5 };
  }
  if (kind === "chest") return { kind, depth, icon: "🧰", name: "Пыльный сундук" };
  return { kind: "rest", depth, icon: "🏕️", name: "Тихий привал" };
}

function rpStatus(s) {
  return s.rp || null;
}

function rpStart(s) {
  if (s.rp && !s.rp.over) return { ok: false, why: "Рейд уже идёт" };
  const st = rpPartyStats(s);
  if (st.members <= 0) return { ok: false, why: "Нет живых генералов" };
  if ((s.energy || 0) < RP_ENERGY_COST) return { ok: false, why: `Нужно ⚡${RP_ENERGY_COST} энергии` };
  s.energy = (s.energy || 0) - RP_ENERGY_COST;
  const seed = (Date.now() % 999983) + st.members * 101;
  s.rp = {
    seed, depth: 1, hp: st.hp, maxHp: st.hp, atk: st.atk, def: st.def,
    room: rpRoomFor(seed, 1),
    loot: { gold: 0, res: { food: 0, wood: 0, iron: 0, stone: 0 }, items: [] },
    log: [{ who: "sys", text: `🚪 Отряд входит в подземелье. Этажей: ${RP_FLOORS}.` }],
    over: false, won: null, claimed: false, lastStand: false,
  };
  return { ok: true };
}

function rpLootRoll(s, depth, kind) {
  const rnd = rpRng(s.rp.seed * 13 + depth * 177 + (kind === "boss" ? 5 : 1));
  const r = rnd();
  let rar = RP_RARITIES[0];
  let acc = 0;
  for (const R of RP_RARITIES) { acc += R.w; if (r < acc) { rar = R; break; } }
  const mult = { common: 1, rare: 1.8, epic: 3, legend: 5.5 }[rar.id];
  const gold = Math.round((25 + depth * 12) * mult * (0.8 + rnd() * 0.4));
  const res = {};
  const kinds = ["food", "wood", "iron", "stone"];
  const nRes = 1 + Math.floor(rnd() * 2);
  for (let i = 0; i < nRes; i++) {
    const k = kinds[Math.floor(rnd() * kinds.length)];
    res[k] = (res[k] || 0) + Math.round((15 + depth * 8) * mult * (0.8 + rnd() * 0.4));
  }
  let item = null;
  if (rar.id !== "common" && rnd() < (rar.id === "legend" ? 0.5 : 0.25)) {
    const arts = (typeof ARTIFACTS !== "undefined" && ARTIFACTS.length) ? ARTIFACTS : [];
    if (arts.length) item = arts[Math.floor(rnd() * arts.length)].name || arts[Math.floor(rnd() * arts.length)].id;
  }
  return { rarity: rar, gold, res, item };
}

function rpAction(s, choice) {
  const rp = s.rp;
  if (!rp || rp.over) return { ok: false, why: "Рейд не активен" };
  const room = rp.room;
  const push = (who, text) => rp.log.push({ who, text });
  const rnd = rpRng(rp.seed * 1000 + rp.depth * 31 + Math.floor(Date.now() / 1000) % 97);

  if (choice === "flee") {
    rp.over = true; rp.won = false;
    push("sys", "🏳️ Отряд отступил. Добыча потеряна.");
    return { ok: true, over: true, won: false };
  }

  if (room.kind === "fight" || room.kind === "boss") {
    const isBoss = room.kind === "boss";
    let atkMult = 1, extra = 0;
    if (isBoss) {
      const frac = room.hp / room.maxHp;
      if (frac <= 0.15 && !rp.lastStand) { rp.lastStand = true; room.phase = "lastStand"; atkMult = 2; push("boss", `💢 ${room.name}: ПОСЛЕДНИЙ РУБЕЖ!`); }
      else if (frac <= 0.30) { extra = Math.round(room.maxHp * 0.04); room.phase = "summon"; }
      else if (frac <= 0.60) { atkMult = 1.4; room.phase = "fury"; }
      else room.phase = "calm";
    }
    if (choice === "attack") {
      const dmg = Math.max(1, Math.round((rp.atk * atkMult) * (0.9 + rnd() * 0.2) - room.def * 0.5));
      room.hp -= dmg;
      push("party", `⚔️ Отряд бьёт ${room.name}: ${dmg}`);
      if (extra) { const d2 = Math.max(1, Math.round(extra - rp.def * 0.3)); rp.hp -= d2; push("boss", `🌀 Призыв: ${d2} урона отряду`); }
      if (room.hp <= 0) {
        room.hp = 0;
        push("sys", `🏆 ${room.name} повержен!`);
        if (isBoss) {
          const loot = rpLootRoll(s, rp.depth, "boss");
          rp.loot.gold += loot.gold;
          for (const k of Object.keys(loot.res)) rp.loot.res[k] += loot.res[k];
          if (loot.item) rp.loot.items.push(loot.item);
          push("loot", `👑 Босс-добыча: ${loot.rarity.name}! +${loot.gold} 💰`);
        }
        rpAdvance(s);
        return { ok: true, advanced: true };
      }
    } else if (choice === "defend") {
      push("party", "🛡️ Отряд держит оборону");
      room.hp -= Math.max(1, Math.round(rp.atk * 0.3));
      if (room.hp <= 0) { room.hp = 0; rpAdvance(s); return { ok: true, advanced: true }; }
    } else return { ok: false, why: "Неизвестное действие" };

    // ответ врага
    let bdmg = Math.max(1, Math.round(room.atk * atkMult * (0.9 + rnd() * 0.2) - rp.def * 0.5));
    if (choice === "defend") bdmg = Math.max(1, Math.round(bdmg * 0.5));
    rp.hp -= bdmg;
    push("enemy", `${room.icon} ${room.name} отвечает: ${bdmg}`);
    if (rp.hp <= 0) {
      rp.hp = 0; rp.over = true; rp.won = false;
      push("sys", "💀 Отряд пал в подземелье…");
      return { ok: true, over: true, won: false };
    }
    return { ok: true };
  }

  if (room.kind === "trap") {
    if (choice === "disarm") {
      const okRoll = rnd() < Math.min(0.85, 0.35 + rp.def * 0.01);
      if (okRoll) { push("party", `🔧 Ловушка обезврежена: ${room.name}`); }
      else {
        const d = Math.round(room.dmg * 0.7);
        rp.hp -= d;
        push("enemy", `💥 ${room.name}: ${d} урона при обезвреживании!`);
        if (rp.hp <= 0) { rp.hp = 0; rp.over = true; rp.won = false; push("sys", "💀 Отряд пал…"); return { ok: true, over: true, won: false }; }
      }
    } else {
      const d = room.dmg;
      rp.hp -= d;
      push("enemy", `🩸 Отряд проходит сквозь ${room.name}: ${d} урона`);
      if (rp.hp <= 0) { rp.hp = 0; rp.over = true; rp.won = false; push("sys", "💀 Отряд пал…"); return { ok: true, over: true, won: false }; }
    }
    rpAdvance(s);
    return { ok: true, advanced: true };
  }

  if (room.kind === "chest") {
    if (choice === "open") {
      const loot = rpLootRoll(s, rp.depth, "chest");
      rp.loot.gold += loot.gold;
      for (const k of Object.keys(loot.res)) rp.loot.res[k] += loot.res[k];
      if (loot.item) rp.loot.items.push(loot.item);
      push("loot", `🧰 ${loot.rarity.name} сундук: +${loot.gold} 💰${loot.item ? ", " + loot.item : ""}`);
    } else {
      push("sys", "🚶 Отряд обходит сундук стороной.");
    }
    rpAdvance(s);
    return { ok: true, advanced: true };
  }

  if (room.kind === "rest") {
    if (choice === "rest") {
      const heal = Math.round(rp.maxHp * 0.22);
      rp.hp = Math.min(rp.maxHp, rp.hp + heal);
      push("party", `🏕️ Привал: +${heal} HP`);
    } else {
      push("sys", "🚶 Отряд идёт мимо привала.");
    }
    rpAdvance(s);
    return { ok: true, advanced: true };
  }
  return { ok: false, why: "Неизвестная комната" };
}

function rpAdvance(s) {
  const rp = s.rp;
  if (rp.depth >= RP_FLOORS) {
    rp.over = true; rp.won = true;
    rp.log.push({ who: "sys", text: "🎉 Все этажи пройдены! Подземелье зачищено." });
    return;
  }
  rp.depth++;
  rp.room = rpRoomFor(rp.seed, rp.depth);
  rp.log.push({ who: "sys", text: `⬇️ Спуск на этаж ${rp.depth}/${RP_FLOORS}…` });
}

function rpClaim(s) {
  const rp = s.rp;
  if (!rp || !rp.over || !rp.won) return { ok: false, why: "Рейд ещё не закончен" };
  if (rp.claimed) return { ok: false, why: "Добыча уже получена" };
  rp.claimed = true;
  s.res.gold = (s.res.gold || 0) + rp.loot.gold;
  for (const k of Object.keys(rp.loot.res)) s.res[k] = (s.res[k] || 0) + rp.loot.res[k];
  return { ok: true, gold: rp.loot.gold, res: rp.loot.res, items: rp.loot.items };
}

/* ---------- Рендер ---------- */
function renderRaidParty(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const rp = rpStatus(s);
  let html = `<div class="rp-wrap">
    <div class="rp-topbar"><button class="btn ghost sm" data-back="1">← Назад</button></div>
    <div class="rp-title">🐲 Рейд отряда</div>
    ${featureBanner("rp_raid", "🐲 Рейд отряда", "🐉")}`;
  if (!rp) {
    const st = rpPartyStats(s);
    html += `<div class="rp-sub">Генералов в отряде: ${st.members} · HP ${st.hp} · ATK ${st.atk} · DEF ${st.def}</div>
      <div class="rp-sub dim">Пройдите ${RP_FLOORS} этажей. Боссы на ${RP_BOSS_EVERY} и ${RP_FLOORS}. Цена входа: ⚡${RP_ENERGY_COST}.</div>
      <button class="tw-btn" data-rp="start">🚪 Начать рейд (⚡${RP_ENERGY_COST})</button>`;
  } else if (rp.over && rp.won && !rp.claimed) {
    html += `<div class="rp-result rp-win">🎉 Подземелье зачищено!</div>
      <div class="rp-loot">💰 ${rp.loot.gold} · 🌾 ${rp.loot.res.food || 0} · 🪵 ${rp.loot.res.wood || 0} · ⛏️ ${rp.loot.res.iron || 0} · 🪨 ${rp.loot.res.stone || 0}${rp.loot.items.length ? " · " + rp.loot.items.join(", ") : ""}</div>
      <button class="tw-btn" data-rp="claim">🎁 Забрать добычу</button>
      <button class="tw-btn ghost" data-rp="reset">🔄 Новый рейд</button>`;
  } else if (rp.over) {
    html += `<div class="rp-result rp-lose">💀 Отряд погиб на этаже ${rp.depth}…</div>
      <button class="tw-btn ghost" data-rp="reset">🔄 Попробовать снова</button>`;
  } else {
    const room = rp.room;
    const frac = Math.max(0, rp.hp / rp.maxHp);
    html += `<div class="rp-hp"><i style="width:${Math.round(frac * 100)}%"></i><span>❤️ ${rp.hp}/${rp.maxHp}</span></div>
      <div class="rp-floor">Этаж ${rp.depth}/${RP_FLOORS}</div>
      <div class="rp-room rp-room-${room.kind}">
        <div class="rp-room-ico">${room.icon}</div>
        <div class="rp-room-name">${room.name}</div>`;
    if (room.kind === "fight" || room.kind === "boss") {
      const bfrac = Math.max(0, room.hp / room.maxHp);
      html += `<div class="rp-room-hp"><i style="width:${Math.round(bfrac * 100)}%"></i><span>${room.hp}/${room.maxHp}</span></div>`;
      if (room.kind === "boss") html += `<div class="rp-phase rp-phase-${room.phase}">${room.phase === "fury" ? "🔥 ЯРОСТЬ" : room.phase === "summon" ? "🌀 ПРИЗЫВ" : room.phase === "lastStand" ? "💢 ПОСЛЕДНИЙ РУБЕЖ" : "😤 Спокоен"}</div>`;
      html += `<div class="rp-actions">
        <button class="tw-btn" data-rp="attack">⚔️ В атаку</button>
        <button class="tw-btn ghost" data-rp="defend">🛡️ Оборона</button>
        <button class="tw-btn ghost" data-rp="flee">🏳️ Отступить</button></div>`;
    } else if (room.kind === "trap") {
      html += `<div class="rp-actions">
        <button class="tw-btn" data-rp="disarm">🔧 Обезвредить</button>
        <button class="tw-btn ghost" data-rp="tank">🩸 Продеть напролом (−${room.dmg} HP)</button></div>`;
    } else if (room.kind === "chest") {
      html += `<div class="rp-actions">
        <button class="tw-btn" data-rp="open">🧰 Открыть</button>
        <button class="tw-btn ghost" data-rp="skip">🚶 Обойти</button></div>`;
    } else {
      html += `<div class="rp-actions">
        <button class="tw-btn" data-rp="rest">🏕️ Отдохнуть (+22% HP)</button>
        <button class="tw-btn ghost" data-rp="skip">🚶 Идти дальше</button></div>`;
    }
    html += `</div>`;
    const last = rp.log.slice(-4).map(l => `<div class="rp-log rp-log-${l.who}">${l.text}</div>`).join("");
    html += `<div class="rp-logbox">${last}</div>`;
  }
  html += `</div>`;
  host.innerHTML = html;
  const rpBack = host.querySelector("[data-back]");
  if (rpBack) rpBack.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-rp]").forEach(btn => {
    btn.addEventListener("click", () => {
      const act = btn.getAttribute("data-rp");
      let r;
      if (act === "start") r = rpStart(s);
      else if (act === "claim") { r = rpClaim(s); if (r.ok && typeof showFx === "function") showFx(`+${r.gold} 💰`); }
      else if (act === "reset") { s.rp = null; renderRaidParty(host); return; }
      else r = rpAction(s, act === "tank" ? "tank" : act);
      if (r && !r.ok && typeof toast === "function") toast(r.why);
      renderRaidParty(host);
    });
  });
}