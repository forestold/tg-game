/* js/castledefense.js — v7.1 #1: Оборона замка.
   Ночные набеги NPC на замок игрока: детерминированные волны по дню,
   бой гарнизона + генерал + стены против врага. Победа — трофеи, поражение — потери.
   Чистая логика (headless) + рендер (браузер). */

/* Ключ дня (локальная дата) */
function cdDayKey(now) {
  const d = new Date(now || Date.now());
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

/* Локальный детерминированный PRNG (mulberry32): rnd(seed) в state.js — разовое число */
function cdRand(seed) {
  let t = seed + 0x6D2B79F5;
  return function () {
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CD_ENEMIES = [
  { id: "orcs", name: "Орды голиафов", icon: "👹", hp: 55, atk: 12 },
  { id: "undead", name: "Мёртвая волна", icon: "💀", hp: 40, atk: 15 },
  { id: "beasts", name: "Звериные когти", icon: "🐺", hp: 48, atk: 10 },
  { id: "goblins", name: "Гоблинская рать", icon: "👺", hp: 30, atk: 8 },
  { id: "dark", name: "Тёмный легион", icon: "🕷️", hp: 65, atk: 14 },
];

function cdState(s) {
  if (!s.cd) s.cd = { day: "", wins: 0, losses: 0, lastLoot: null, log: [] };
  return s.cd;
}

/* Доступен ли набег сегодня (раз в день) */
function cdAvailable(s, now) {
  const cd = cdState(s);
  return cd.day !== cdDayKey(now);
}

/* Детерминированная волна из дня и силы игрока */
function cdWaveOf(s, now) {
  const key = cdDayKey(now);
  const seed = hashId("cd:" + key + ":" + (s.faction || "?") + ":" + playerLevel(s));
  const rand = cdRand(seed);
  const count = 1 + Math.floor(rand() * 3); // 1–3 волны
  const waves = [];
  for (let i = 0; i < count; i++) {
    const e = CD_ENEMIES[(seed >> (i * 3)) % CD_ENEMIES.length];
    const lvlMul = 1 + (playerLevel(s) - 1) * 0.15 + (s.captured || []).length * 0.05;
    waves.push({
      id: e.id + i,
      name: e.name, icon: e.icon,
      hp: Math.round(e.hp * lvlMul * (1 + i * 0.25)),
      atk: Math.round(e.atk * lvlMul * (1 + i * 0.15)),
      count: 3 + Math.floor(rand() * 5) + i,
    });
  }
  return { key, waves, power: waves.reduce((a, w) => a + w.hp * 0.5 + w.atk * w.count * 0.8, 0) };
}

/* Силы защиты: гарнизон + генерал + стены + драконы + наёмники (дипломатия) */
function cdDefenseStats(s) {
  let hp = 100, atk = 8, def = 4;
  // гарнизон (войска в армии)
  for (const [uid, n] of Object.entries(s.army || {})) {
    const u = unitDef(uid);
    if (!u || !n) continue;
    hp += (u.def * 10 + u.cap * 20) * n * 0.6;
    atk += u.atk * n * 0.7;
    def += u.def * n * 0.5;
  }
  // генерал
  const g = (typeof activeGeneral === "function") ? activeGeneral(s) : null;
  if (g && typeof generalCombatStats === "function") {
    const gs = generalCombatStats(s, g);
    hp += gs.maxHp * 0.8; atk += gs.atk * 1.2; def += gs.def;
  }
  // стены (замок)
  const wallLvl = bLevel(s, "castle") || 1;
  def += wallLvl * 6;
  hp += wallLvl * 40;
  // артыфакты генерала
  if (typeof afBonus === "function") {
    const ab = afBonus(s, (s.generals || []).indexOf(g));
    atk += ab.atk; def += ab.def; hp += ab.hp;
  }
  // драконы (воздушная поддержка)
  if (typeof drAirBonus === "function") {
    const db = drAirBonus(s);
    atk = Math.round(atk * (1 + db.atkPct));
  }
  // наёмники из дипломатии
  if (typeof dipMercenaries === "function") {
    const m = dipMercenaries(s);
    atk += m.atk; def += m.def;
  }
  return { hp: Math.round(hp), atk: Math.round(atk), def: Math.round(def) };
}

/* Симуляция обороны: поштучные раунды */
function cdSimulate(s, wave, defStats, seed) {
  const r = cdRand(seed);
  let eHp = wave.hp * wave.count;
  let eAtk = wave.atk * wave.count * 0.55;
  let myHp = defStats.hp;
  let myAtk = defStats.atk * (100 / (100 + defStats.def * 0.4));
  const log = [];
  let round = 0;
  while (eHp > 0 && myHp > 0 && round < 40) {
    round++;
    const dmgToEnemy = Math.round(myAtk * (0.85 + r() * 0.3));
    eHp -= dmgToEnemy;
    if (eHp <= 0) break;
    const dmgToMe = Math.round(eAtk * (0.85 + r() * 0.3) * (100 / (100 + defStats.def * 0.6)));
    myHp -= dmgToMe;
    if (round % 3 === 0) log.push(`Раунд ${round}: ты −${dmgToEnemy} урона, враг −${dmgToMe}`);
  }
  return { won: eHp <= 0 && myHp > 0, rounds: round, myHpLeft: Math.max(0, Math.round(myHp)), log };
}

/* Полный набег: все волны подряд */
function cdBattle(s, now) {
  if (!cdAvailable(s, now)) return { ok: false, why: "Набег уже отражён сегодня — жди новой ночи" };
  const cd = cdState(s);
  const wave = cdWaveOf(s, now);
  const def = cdDefenseStats(s);
  let allWon = true;
  const results = [];
  for (const w of wave.waves) {
    const res = cdSimulate(s, w, def, hashId("cdsim:" + wave.key + ":" + w.id));
    results.push({ wave: w.name, icon: w.icon, won: res.won, rounds: res.rounds, myHpLeft: res.myHpLeft });
    if (!res.won) { allWon = false; break; }
  }
  cd.day = wave.key;
  cd.lastLoot = null;
  if (allWon) {
    cd.wins++;
    const lvl = playerLevel(s);
    const loot = {
      gold: 60 + lvl * 25 + Math.floor(rnd(hashId("cdloot:" + wave.key)) * 80),
      res: {
        wood: 80 + lvl * 30, stone: 60 + lvl * 25,
        iron: 40 + lvl * 20, food: 90 + lvl * 30,
      },
    };
    addRes(s, "gold", loot.gold);
    for (const [r, n] of Object.entries(loot.res)) addRes(s, r, n);
    // шанс яйца дракона
    let egg = null;
    if (typeof drGrantEgg === "function" && rnd(hashId("cdegg:" + wave.key)) < 0.18) {
      egg = drGrantEgg(s, "castle-defense");
    }
    cd.lastLoot = { ...loot, egg };
    cd.log.unshift({ day: wave.key, won: true, loot: cd.lastLoot });
    return { ok: true, won: true, waves: results, loot: cd.lastLoot, egg };
  }
  // поражение: часть гарнизона гибнет
  cd.losses++;
  const dead = {};
  for (const [uid, n] of Object.entries(s.army || {})) {
    if (n <= 0) continue;
    const lost = Math.ceil(n * 0.2);
    dead[uid] = lost;
    s.army[uid] = Math.max(0, n - lost);
  }
  cd.lastLoot = { defeated: true, dead };
  cd.log.unshift({ day: wave.key, won: false, dead });
  return { ok: true, won: false, waves: results, dead };
}

/* Рендер (браузер) */
function renderCastleDefense(host) {
  if (!host || typeof document === "undefined") return;
  const s = (typeof S !== "undefined") ? S : null;
  if (!s) return;
  const now = Date.now();
  const cd = cdState(s);
  const avail = cdAvailable(s, now);
  const wave = cdWaveOf(s, now);
  const def = cdDefenseStats(s);

  let html = `<div class="cd-wrap">
    <div class="subhead"><button class="btn ghost sm" data-back="1">← Назад</button><b>🛡️ Оборона замка</b><span class="head-note">побед: ${cd.wins} · поражений: ${cd.losses}</span></div>
    ${featureBanner("cd_defense", "🛡️ Оборона замка", "🛡️")}

    <section class="panel">
      <div class="panel-head">🌙 Ночной набег</div>
      ${avail ? `
        <p class="muted">Разведка донесла: сегодня атакуют <b>${wave.waves.length}</b> волн(ы) общей мощью ~${Math.round(wave.power)}.</p>
        <div class="cd-waves">${wave.waves.map(w => `<div class="cd-wave"><span class="cd-wico">${w.icon}</span><div><b>${w.name}</b><div class="muted">❤️${w.hp} ×${w.count} · ⚔️${w.atk}</div></div></div>`).join("")}</div>
        <div class="cd-def">🛡️ Защита: ❤️${def.hp} ⚔️${def.atk} 🛡️${def.def}</div>
        <button class="btn primary" data-cdbattle="1">⚔️ Встретить набег</button>
      ` : `
        <p class="muted">Набег уже отражён этой ночью. Следующая волна — после рассвета.</p>
        ${cd.lastLoot && cd.lastLoot.won !== undefined ? `<p>Последняя ночь: ${cd.lastLoot.defeated ? "💀 гарнизон потерял войска" : `🏆 трофеи: 💰${cd.lastLoot.gold}${cd.lastLoot.egg ? " · 🥚 яйцо дракона!" : ""}`}</p>` : ""}
      `}
    </section>

    ${cd.log.length ? `<section class="panel"><div class="panel-head">📜 Хроника оборон</div>
      ${cd.log.slice(0, 7).map(e => `<div class="cd-logrow">${e.won ? "🏆" : "💀"} ${e.day}: ${e.won ? `+${e.loot.gold}💰` : `потери: ${Object.values(e.dead || {}).reduce((a, b) => a + b, 0)} юнитов`}</div>`).join("")}
    </section>` : ""}
  </div>`;
  host.innerHTML = html;
  const backBtn = host.querySelector("[data-back]");
  if (backBtn) backBtn.onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  const btn = host.querySelector("[data-cdbattle]");
  if (btn) btn.onclick = () => {
    const r = cdBattle(s, Date.now());
    if (!r.ok) { toast(r.why); return; }
    if (r.won) toast(`🏆 Набег отражён! +${r.loot.gold}💰${r.egg ? " · 🥚 яйцо дракона!" : ""}`);
    else toast("💀 Замок устоял с трудом: часть гарнизона погибла");
    render();
  };
}