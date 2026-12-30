/* js/tactics.js — v7.0 «Эпическое обновление» #2: Тактические бои отрядов.
 * Анимированная арена: два строя отрядов сходятся на поле, бьют в ближнем бою,
 * стрелки/маги стреляют снарядами, юниты падают. Чистая логика (tac*)
 * тестируема headless; рендер — в браузере.
 */

/* ---------- Детерминированный ГПСЧ ---------- */
function tacRng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TAC_ICONS = { inf: "⚔️", scout: "👁️", arch: "🏹", mag: "🔮", elite: "🗡️", beast: "🐺", cav: "🐎" };
const TAC_RANGED = { arch: 1, mag: 1 };          // стреляют через такт
const TAC_ENERGY_COST = 15;                       // стоимость боя на арене

/* Отряд из армии игрока: {uid: count} -> слоты */
function tacSquadOf(army) {
  const slots = [];
  const U = (typeof UNITS !== "undefined") ? UNITS : [];
  for (const uid of Object.keys(army || {})) {
    const n = army[uid];
    if (!n || n <= 0) continue;
    const u = U.find(x => x.id === uid);
    if (!u) continue;
    const hp = Math.round(n * (14 + u.def * 1.6));
    slots.push({
      uid, name: u.name, cls: u.cls, icon: TAC_ICONS[u.cls] || "⚔️",
      n: Math.min(999, n), atk: u.atk, def: u.def, spd: u.speed,
      maxHp: hp, hp, ranged: !!TAC_RANGED[u.cls],
    });
  }
  return slots;
}

/* Враг для арены: детерминирован по сиду; сила ~ уровню игрока */
function tacEnemyFor(seed, powerLvl) {
  const rnd = tacRng(seed);
  const fIdx = Math.floor(rnd() * FACTIONS.length);
  const f = FACTIONS[fIdx];
  const slots = [];
  const count = 2 + Math.floor(rnd() * 3);            // 2-4 типа
  const pool = f.units.slice();
  for (let i = 0; i < count && pool.length; i++) {
    const j = Math.floor(rnd() * pool.length);
    const u = pool.splice(j, 1)[0];
    const n = Math.max(4, Math.round((6 + powerLvl * 4) * (0.6 + rnd() * 0.8)));
    const hp = Math.round(n * (14 + u[3] * 1.6));
    slots.push({
      uid: "npc_" + u[1] + "_" + i, name: u[0], cls: u[1],
      icon: TAC_ICONS[u[1]] || "⚔️", n, atk: u[2], def: u[3], spd: u[4],
      maxHp: hp, hp, ranged: !!TAC_RANGED[u[1]],
    });
  }
  return { faction: f.id, factionName: f.name, color: f.color, slots };
}

/* Симуляция боя: два строя. Передний живой слот каждой стороны дерётся.
 * Возвращает {winner, ticks, events, hpA, hpB, a, b} — events для анимации. */
function tacSimulate(aSlots, bSlots, seed) {
  const rnd = tacRng(seed || 7);
  const A = aSlots.map(s => Object.assign({}, s));
  const B = bSlots.map(s => Object.assign({}, s));
  const events = [];
  let t = 0;
  const front = arr => arr.find(s => s.hp > 0);
  while (t < 150) {
    const fa = front(A), fb = front(B);
    if (!fa || !fb) break;
    t++;
    const hitA = Math.max(1, Math.round(fa.atk * Math.sqrt(fa.n) * 0.9 * (0.85 + rnd() * 0.3) - fb.def * 0.5));
    const hitB = Math.max(1, Math.round(fb.atk * Math.sqrt(fb.n) * 0.9 * (0.85 + rnd() * 0.3) - fa.def * 0.5));
    // ближники бьют каждый такт, стрелки/маги — через такт (залпы)
    if (!fa.ranged || t % 2 === 0) {
      fb.hp -= hitA;
      events.push({ t, side: "B", type: fa.ranged ? "magic" : "hit", uid: fb.uid, dmg: hitA });
    }
    if (!fb.ranged || t % 2 === 0) {
      fa.hp -= hitB;
      events.push({ t, side: "A", type: fb.ranged ? "magic" : "hit", uid: fa.uid, dmg: hitB });
    }
    if (fa.hp <= 0) { fa.hp = 0; events.push({ t, side: "A", type: "die", uid: fa.uid }); }
    if (fb.hp <= 0) { fb.hp = 0; events.push({ t, side: "B", type: "die", uid: fb.uid }); }
  }
  const sum = arr => arr.reduce((m, s) => m + Math.max(0, s.hp), 0);
  const hpA = sum(A), hpB = sum(B);
  const winner = hpA === hpB ? "draw" : (hpA > hpB ? "A" : "B");
  return { winner, ticks: t, events: events.slice(-160), hpA, hpB, a: A, b: B };
}

/* ---------- Состояние арены ---------- */
function tacArenaState(s) {
  s.tactic = s.tactic || null;
  return s.tactic;
}
function tacArenaStart(s) {
  const squad = tacSquadOf(s.army);
  if (!squad.length) return { ok: false, why: "Армия пуста — наймите юнитов в казарме" };
  if ((s.energy || 0) < TAC_ENERGY_COST) return { ok: false, why: `Нужно ⚡${TAC_ENERGY_COST} энергии` };
  const seed = (Date.now() % 1000003) + (s.armyPop || 0);
  const enemy = tacEnemyFor(seed, Math.max(1, playerLevel(s)));
  s.energy = (s.energy || 0) - TAC_ENERGY_COST;
  s.tactic = {
    seed, enemy, done: false, won: null, claimed: false,
    sim: null,
  };
  return { ok: true };
}
/* Провести бой (симуляция) и зафиксировать результат */
function tacArenaFight(s) {
  const t = s.tactic;
  if (!t || t.done) return { ok: false, why: "Бой уже проведён" };
  const squad = tacSquadOf(s.army);
  if (!squad.length) return { ok: false, why: "Армия пуста" };
  const sim = tacSimulate(squad, t.enemy.slots, t.seed);
  t.sim = { winner: sim.winner, ticks: sim.ticks, hpA: sim.hpA, hpB: sim.hpB };
  t.done = true;
  t.won = sim.winner === "A";
  return { ok: true, sim };
}
/* Забрать награду (один раз) */
function tacArenaClaim(s) {
  const t = s.tactic;
  if (!t || !t.done) return { ok: false, why: "Бой ещё не проведён" };
  if (t.claimed) return { ok: false, why: "Награда уже получена" };
  t.claimed = true;
  const lvl = Math.max(1, playerLevel(s));
  let gold, res = null;
  if (t.won) {
    gold = 80 + lvl * 30;
    res = { food: 60 + lvl * 20, iron: 40 + lvl * 15 };
  } else {
    gold = 20 + lvl * 5;
  }
  s.res.gold = (s.res.gold || 0) + gold;
  if (res) for (const k of Object.keys(res)) s.res[k] = (s.res[k] || 0) + res[k];
  return { ok: true, gold, res };
}

/* ---------- Рендер (браузер) ---------- */
function renderTacticsArena(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const t = tacArenaState(s);
  const squad = tacSquadOf(s.army);
  const myPower = squad.reduce((m, x) => m + x.n * (x.atk + x.def), 0);
  let html = `<div class="tac-wrap">
    <div class="tac-topbar"><button class="btn ghost sm" data-back="1">← Назад</button></div>
    <div class="tac-title">⚔️ Тактическая арена</div>
    <div class="tac-sub">Отряды сходятся насмерть. Цена боя: ⚡${TAC_ENERGY_COST}. Победа — золото и ресурсы.</div>
    ${featureBanner("tac_arena", "⚔️ Тактическая арена", "⚔️")}`;
  if (t && t.done && t.sim) {
    const win = t.won;
    html += `<div class="tac-result ${win ? "tac-win" : "tac-lose"}">
      ${win ? "🏆 Победа!" : "💀 Поражение"} · тактов: ${t.sim.ticks} · HP ${t.sim.hpA} vs ${t.sim.hpB}
    </div>`;
    if (!t.claimed) html += `<button class="tw-btn" data-tac="claim">🎁 Забрать награду</button>`;
    html += `<button class="tw-btn ghost" data-tac="again">🔄 Новый бой</button>`;
  } else if (t && t.enemy) {
    html += `<div class="tac-vs">
      <div class="tac-side tac-side-a"><div class="tac-side-t">🛡️ Ваш строй</div>${tacSideHtml(squad, "A")}</div>
      <div class="tac-mid">VS</div>
      <div class="tac-side tac-side-b"><div class="tac-side-t">${t.enemy.faction === (s.faction || "") ? "🏴" : "🏴‍☠️"} ${t.enemy.factionName || "Враг"}</div>${tacSideHtml(t.enemy.slots, "B")}</div>
    </div>
    <button class="tw-btn" data-tac="fight">⚔️ В бой! (⚡${TAC_ENERGY_COST})</button>`;
  } else {
    html += `<div class="tac-vs">
      <div class="tac-side tac-side-a"><div class="tac-side-t">🛡️ Ваш строй</div>${squad.length ? tacSideHtml(squad, "A") : '<div class="tac-empty">Армия пуста</div>'}</div>
      <div class="tac-mid">VS</div>
      <div class="tac-side tac-side-b"><div class="tac-side-t">❓ Соперник</div><div class="tac-empty">Будет подобран по вашей силе (${myPower})</div></div>
    </div>
    <button class="tw-btn" data-tac="start">🔥 Вызвать соперника (⚡${TAC_ENERGY_COST})</button>`;
  }
  html += `</div>`;
  host.innerHTML = html;
  const tacBack = host.querySelector("[data-back]");
  if (tacBack) tacBack.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-tac]").forEach(btn => {
    btn.addEventListener("click", () => {
      const act = btn.getAttribute("data-tac");
      let r;
      if (act === "start") r = tacArenaStart(s);
      else if (act === "fight") r = tacArenaFight(s);
      else if (act === "claim") { r = tacArenaClaim(s); if (r.ok && typeof showFx === "function") showFx(`+${r.gold} 💰`); }
      else if (act === "again") { s.tactic = null; renderTacticsArena(host); return; }
      if (r && !r.ok && typeof toast === "function") toast(r.why);
      if (act === "fight" && r && r.ok) { showTacticsBattle(s, r.sim, () => renderTacticsArena(host)); return; }
      renderTacticsArena(host);
    });
  });
}

function tacSideHtml(slots, side) {
  return `<div class="tac-slots tac-slots-${side}">` + slots.map(sl =>
    `<div class="tac-slot" data-uid="${sl.uid}">
      <span class="tac-ico">${sl.icon}</span>
      <span class="tac-nm">${sl.name} ×${sl.n}</span>
      <span class="tac-hp"><i style="width:100%"></i></span>
    </div>`).join("") + `</div>`;
}

/* Анимированная сцена боя: два строя, залпы, падение. onDone по окончании. */
function showTacticsBattle(s, sim, onDone) {
  if (typeof document === "undefined") return;
  const ov = document.createElement("div");
  ov.className = "tac-overlay";
  const t = s.tactic;
  const enemyName = t && t.enemy ? t.enemy.factionName : "Враг";
  ov.innerHTML = `<div class="tac-field">
    <div class="tac-field-t">⚔️ ${enemyName}</div>
    <div class="tac-row tac-row-b" id="tacRowB"></div>
    <div class="tac-clash" id="tacClash">💥</div>
    <div class="tac-row tac-row-a" id="tacRowA"></div>
    <div class="tac-field-b">🛡️ Ваш строй</div>
    <div class="tac-log" id="tacLog"></div>
  </div>`;
  document.body.appendChild(ov);
  const mk = (slots, rowId) => {
    const row = ov.querySelector(rowId);
    row.innerHTML = slots.map(sl =>
      `<div class="tac-fighter" data-uid="${sl.uid}"><span class="tf-ico">${sl.icon}</span><span class="tf-bar"><i></i></span></div>`).join("");
  };
  mk(sim.a || tacSquadOf(s.army), "#tacRowA");
  mk((t && t.enemy ? t.enemy.slots : sim.b) || [], "#tacRowB");
  const setHp = (side, uid, frac) => {
    const el = ov.querySelector(`.tac-row-${side} .tac-fighter[data-uid="${uid}"] .tf-bar i`);
    if (el) el.style.width = Math.max(0, Math.round(frac * 100)) + "%";
  };
  const hpMap = { A: {}, B: {} };
  (sim.a || []).forEach(sl => hpMap.A[sl.uid] = sl.maxHp);
  ((t && t.enemy ? t.enemy.slots : sim.b) || []).forEach(sl => hpMap.B[sl.uid] = sl.maxHp);
  const log = ov.querySelector("#tacLog");
  const clash = ov.querySelector("#tacClash");
  const STEP = 260;
  let lastT = 0;
  const evs = (sim.events || []).slice(-60);
  evs.forEach(ev => {
    setTimeout(() => {
      if (ev.t > lastT) { lastT = ev.t; }
      if (ev.type === "hit" || ev.type === "magic") {
        const side = ev.side === "A" ? "a" : "b";
        const f = ov.querySelector(`.tac-row-${side} .tac-fighter[data-uid="${ev.uid}"]`);
        if (f) {
          f.classList.add(ev.type === "magic" ? "tac-magic-hit" : "tac-hit");
          setTimeout(() => f.classList.remove("tac-hit", "tac-magic-hit"), 240);
          const total = hpMap[ev.side][ev.uid] || 1;
          const cur = Math.max(0, (hpMap[ev.side][ev.uid] || 0) - ev.dmg);
          hpMap[ev.side][ev.uid] = cur;
          setHp(ev.side, ev.uid, cur / total);
        }
        if (clash) { clash.classList.add("tac-clash-on"); setTimeout(() => clash.classList.remove("tac-clash-on"), 160); }
        if (log) {
          const line = document.createElement("div");
          line.textContent = (ev.type === "magic" ? "🔮" : "⚔️") + ` ${ev.dmg} урона`;
          line.className = "tac-log-" + (ev.side === "A" ? "b" : "a");
          log.appendChild(line);
          if (log.children.length > 5) log.removeChild(log.firstChild);
        }
      } else if (ev.type === "die") {
        const side = ev.side === "A" ? "a" : "b";
        const f = ov.querySelector(`.tac-row-${side} .tac-fighter[data-uid="${ev.uid}"]`);
        if (f) { f.classList.add("tac-dead"); }
      }
    }, ev.t * STEP);
  });
  const total = (evs.length ? evs[evs.length - 1].t : 1) * STEP + 900;
  setTimeout(() => {
    ov.classList.add("tac-overlay-out");
    setTimeout(() => { ov.remove(); if (onDone) onDone(); }, 400);
  }, total);
}