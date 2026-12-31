/* ui.js v3 — полная визуальная переработка: Anime Fantasy Strategy MMO.
   Экраны: Дом, Замок, Армия, Мир, Социум + под-экраны (Генералы, Наука).
   Дизайн-система: css/style.css, фракционные темы через data-f на #app. */

let S = null;            // текущее состояние
let screen = "home";     // home | castle | army | world | social | generals | research
let prevScreen = null;   // для кнопки «назад» на под-экранах
let fxLastScreen = null; // v6.9: для плавного входа экрана при смене вкладки

/* ---- состояние карты ---- */
let worldView = { x: 0, y: 0, s: 1 };
let mapFilter = "all";
let selectedObj = null;
let mapInteracting = false;

/* ---- состояние экранов ---- */
let armyTab = "all";
let castleTab = "twwk";
let socialTab = "events";
let formation = null;    // { targetId, action, sel:{uid:n}, gi }
let selBuilding = null;  // id здания в модалке
let selGeneral = null;   // индекс генерала в модалке
let showResDetail = false;
let trainModal = null;   // { uid, n }
let dungeonPick = null;  // id подземелья, ждущего выбора генерала
let journeyPick = null;  // id локации дикой земли, ждущей выбора генерала
let spatialPick = null;     // выбор генерала для пространственной карты
let worldPick = null;       // выбор генерала для полноценной карты мира
let advOpen = false;        // открыта ли постоянная карта приключений
let advWalkTimer = null;    // интервал авто-прохождения пути
let advHireN = 1;           // выбранное количество найма в городе (1/5/10)
/* Камера и анимация канваса (advmap.js v3) */
let advCamX = 0, advCamY = 0;            // камера в тайлах (float)
let advHeroAnim = { moving: false, dir: 1 };
let advRafId = null;
let advFallbackId = null;   // fallback-риндер для скрытой вкладки (rAF троттлится)
let advCvEl = null;
let advViewOpts = null;

/* ---------- Утилиты ---------- */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

function fmtTime(ms) {
  if (ms <= 0) return "готово";
  const s = Math.ceil(ms / 1000);
  if (s < 60) return `${s}с`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}м ${s % 60}с`;
  return `${Math.floor(m / 60)}ч ${m % 60}м`;
}

function toast(msg, ms = 2600) {
  const t = document.createElement("div");
  t.className = "toast";
  /* v6.9: ведущий эмодзи — отдельной крупной иконкой */
  const chars = [...String(msg)];
  const m = chars.join("").match(/^(\p{Extended_Pictographic}{1,2})/u);
  if (m) {
    const s = document.createElement("span");
    s.className = "toast-ico";
    s.textContent = m[1];
    t.appendChild(s);
    t.appendChild(document.createTextNode(chars.slice(m[1].length).join("")));
  } else {
    t.textContent = msg;
  }
  document.body.appendChild(t);
  setTimeout(() => t.classList.add("show"), 10);
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, ms);
}

function confirmBox(text, onYes) {
  const wrap = document.createElement("div");
  wrap.className = "modal-wrap";
  wrap.innerHTML = `
    <div class="modal">
      <div class="modal-text">${text}</div>
      <div class="modal-btns">
        <button class="btn ghost" data-x="no">Отмена</button>
        <button class="btn danger" data-x="yes">Подтвердить</button>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  wrap.addEventListener("click", (e) => {
    const x = e.target.dataset.x;
    if (x === "yes") { wrap.remove(); onYes(); }
    if (x === "no" || e.target === wrap) wrap.remove();
  });
}

function resLine(cost) {
  return Object.entries(cost).map(([r, v]) =>
    `<span class="${(S.res[r] || 0) >= v ? "ok" : "bad"}">${RES_ICON[r] || ""}${Math.ceil(v)}</span>`).join(" ");
}

function progressHTML(item, now) {
  const total = item.endTime - item.startTime;
  const done = Math.min(1, (now - item.startTime) / total);
  const pct = Math.round(done * 100);
  const left = Math.max(0, item.endTime - now);
  return `<div class="prog"><div class="prog-fill" style="width:${pct}%"></div><span>${pct}% · ${fmtTime(left)}</span></div>`;
}

function closeModal() {
  formation = null; selBuilding = null; selGeneral = null;
  showResDetail = false; trainModal = null; dungeonPick = null; journeyPick = null; spatialPick = null; worldPick = null;
  render();
}

/* ---------- Онбординг ---------- */

function showOnboarding() {
  const app = $("#app");
  const saved = load();
  if (saved) {
    S = saved;
    const off = offlineProgress(S);
    if (off.done.length) setTimeout(() => toast(off.done.join(" · ")), 600);
    screen = "home";
    render();
    return;
  }

  let picked = null;
  function artOrEmpty(id) {
    try {
      if (typeof artImg === "function" && typeof ART !== "undefined" && ART[id]) return artImg(id, "");
    } catch (e) { /* без арта */ }
    return "";
  }
  function draw() {
    app.innerHTML = `
      <div class="onb-art-bg">${artOrEmpty("cover_main")}</div>
      ${parallaxSceneHTML(picked || "kagari")}
      <div class="onboard">
        <div class="ob-title">
          <div class="ob-logo">⚔️</div>
          <h1 class="game-title">КОРОЛЕВСТВА</h1>
          <p class="onboard-sub">Пять рас. Пять судеб. Выбери свой народ.</p>
          <div class="onb-story-thumbs">${artOrEmpty("onb_1")}${artOrEmpty("onb_2")}</div>
        </div>
        <div class="faction-grid">
          ${FACTIONS.map(f => `
            <div class="faction-card ${picked === f.id ? "picked" : ""}" data-f="${f.id}" style="--fc:${f.color};--fc2:${f.color2}">
              <div class="fc-emblem">${emblemSVG(f.id)}</div>
              <div class="fc-portraits">
                <div class="fc-portrait">${portraitSVG(f.id, "m")}</div>
                <div class="fc-portrait">${portraitSVG(f.id, "f")}</div>
              </div>
              <h2>${f.name}</h2>
              <div class="fc-title">${f.title}</div>
              <div class="fc-race">Столица: ${f.capital}</div>
              <p class="fc-lore">${f.lore}</p>
              <div class="fc-energy">${f.energyIcon} ${f.energyName}</div>
              <div class="fc-bonus">✔ ${f.bonusText}</div>
              <div class="fc-penalty">✘ ${f.penaltyText}</div>
            </div>`).join("")}
        </div>
        <div class="ob-start">
          <input id="nick" maxlength="16" placeholder="Твоё имя">
          <button class="btn primary big" id="ob-go" ${picked ? "" : "disabled"}>Начать путь</button>
          <button class="btn ghost" id="ob-imp" style="margin-top:8px">📥 У меня есть код сейва</button>
        </div>
      </div>`;
    app.addEventListener("click", (e) => {
      const card = e.target.closest(".faction-card");
      if (card) {
        picked = card.dataset.f;
        $$(".faction-card").forEach(c => c.classList.toggle("picked", c === card));
        $("#ob-go").disabled = false;
        if (typeof fxSetSceneTheme === "function") fxSetSceneTheme(picked);
      }
    });
    if (typeof fxBindParallax === "function") fxBindParallax();
    $("#ob-imp").onclick = () => openImportModal();
    $("#ob-go").onclick = () => {
      const nick = ($("#nick").value.trim() || "Владыка").slice(0, 16);
      S = newState(nick, picked);
      save(S);
      toast(`Добро пожаловать, ${nick}! Ваш народ — ${factionById(picked).name}.`);
      screen = "home";
      render();
    };
  }
  draw();
}

/* ---------- Каркас ---------- */

const TABS = [
  { id: "home", icon: "🏰", name: "Дом" },
  { id: "castle", icon: "🏯", name: "Замок" },
  { id: "army", icon: "⚔️", name: "Армия" },
  { id: "world", icon: "🗺️", name: "Мир" },
  { id: "social", icon: "👥", name: "Социум" },
  { id: "bestiary", icon: "📖", name: "Бестиарий" },
  { id: "dungeons", icon: "🕳️", name: "Подземелья" },
  { id: "raid", icon: "🔥", name: "Рейды" },
  { id: "fleet", icon: "⚓", name: "Флот" },
  { id: "abyss", icon: "🌀", name: "Бездна" },
];

function render() {
  const app = $("#app");
  const f = factionOf(S);
  const now = Date.now();
  const r = rates(S);
  const lvl = playerLevel(S);

  const buffActive = S.buff && S.buff.until > now;
  const buffLeft = buffActive ? Math.max(0, S.buff.until - now) : 0;

  app.dataset.f = S.faction;
  document.body.dataset.faction = S.faction;
  app.innerHTML = `
    <header class="topbar" style="--fc:${f.color}">
      <div class="tb-left">
        <div class="tb-emblem">${emblemSVG(S.faction)}</div>
        <div class="tb-id">
          <div class="tb-game">КОРОЛЕВСТВА</div>
          <div class="tb-name">${S.nickname} <span class="tb-title">· ${playerTitle(lvl)}</span></div>
          <div class="tb-faction">${f.name} · ур. ${lvl}</div>
        </div>
      </div>
      <div class="tb-right">
        <button class="tb-sound" data-sndtoggle="1" title="Звук">${(typeof S !== "undefined" && S && S.sound === false) ? ICON("sound-off") : ICON("sound-on")}</button>
        <button class="tb-sound" data-hptoggle="1" title="Вибрация">${(typeof S !== "undefined" && S && S.haptics === false) ? ICON("haptics-off") : ICON("haptics-on")}</button>
        <button class="tb-gold" data-resdetail="1" data-rk="gold">${ICON("gold")} ${Math.floor(S.res.gold)}</button>
        <div class="tb-energy" title="${f.energyName}">
          <span>${f.energyIcon} ${S.energy || 0}</span>
          <div class="energy-bar"><div style="width:${(S.energy || 0)}%"></div></div>
        </div>
      </div>
    </header>
    ${buffActive ? `<div class="buff-bar" style="--fc:${f.color}">${S.buff.name} активна · ещё ${fmtTime(buffLeft)}</div>` : ""}
    <div class="resbar" data-resdetail="1">
      ${RES.map(res => `<div class="res-item" title="${RES_NAME[res]}: +${r[res]}/ч">
        <span class="ri-icon">${ICON(res)}</span>
        <span class="ri-val" data-rk="${res}">${Math.floor(S.res[res])}</span>
        <span class="ri-rate">+${r[res]}/ч</span>
      </div>`).join("")}
    </div>
    <main id="screen" class="screen"></main>
    <nav class="tabbar">
      ${TABS.map(t => `<button data-s="${t.id}" class="${screen === t.id ? "act" : ""}">${ICON(t.id)}<span>${t.name}</span>${t.id === "dungeons" && S.dungeon && !S.dungeon.over ? `<span class="tab-dot"></span>` : ""}</button>`).join("")}
    </nav>
    <div id="modal-root"></div>`;

  const host = $("#screen");
  if (screen === "home") renderHome(host);
  else if (screen === "castle") renderCastle(host);
  else if (screen === "army") renderArmy(host);
  else if (screen === "world") renderWorld(host);
  else if (screen === "social") renderSocial(host);
  else if (screen === "bestiary") renderBestiary(host);
  else if (screen === "dungeons") renderDungeons(host);
  else if (screen === "arena" && typeof renderTacticsArena === "function") renderTacticsArena(host);
  else if (screen === "party" && typeof renderRaidParty === "function") renderRaidParty(host);
  else if (screen === "raid") renderRaids(host);
  else if (screen === "generals") renderGenerals(host);
  else if (screen === "research") renderResearch(host);
  else if (screen === "hall") renderHall(host);
  else if (screen === "campaign") renderCampaign(host);
  else if (screen === "fleet" && typeof renderFleet === "function") renderFleet(host);
  else if (screen === "abyss" && typeof renderAbyss === "function") renderAbyss(host);
  else if (screen === "defense" && typeof renderCastleDefense === "function") renderCastleDefense(host);
  else if (screen === "forge" && typeof renderForge === "function") renderForge(host);
  else if (screen === "dragons" && typeof renderDragons === "function") renderDragons(host);
  else if (screen === "spies" && typeof renderSpies === "function") renderSpies(host);
  else if (screen === "worldboss" && typeof renderWorldBoss === "function") renderWorldBoss(host);
  else if (screen === "diplomacy" && typeof renderDiplomacy === "function") renderDiplomacy(host);
  else if (screen === "fishing" && typeof renderFishing === "function") renderFishing(host);
  else if (screen === "alchemy" && typeof renderAlchemy === "function") renderAlchemy(host);
  else if (screen === "market" && typeof renderMarket === "function") renderMarket(host);
  else if (screen === "mounts" && typeof renderMounts === "function") renderMounts(host);
  else if (screen === "duels" && typeof renderDuels === "function") renderDuels(host);
  else if (screen === "council" && typeof renderCouncil === "function") renderCouncil(host);

  /* v6.9: плавный вход экрана при смене вкладки + «набегание» чисел ресурсов */
  if (fxLastScreen !== null && fxLastScreen !== screen) {
    host.classList.remove("screen-in");
    void host.offsetWidth; // перезапуск анимации
    host.classList.add("screen-in");
  }
  fxLastScreen = screen;
  if (typeof fxCountups === "function") fxCountups();

  $$(".tabbar button").forEach(b => b.onclick = () => {
    const target = b.dataset.s;
    /* v6.4: домой — мягкое затемнение-портал */
    if (target === "home" && screen !== "home" && typeof fxPortal === "function") {
      fxPortal("fade", () => { screen = target; prevScreen = null; render(); });
    } else { screen = target; prevScreen = null; render(); }
  });
  $$("[data-resdetail]").forEach(el => el.onclick = () => { showResDetail = true; render(); });
  $$("[data-sndtoggle]").forEach(el => el.onclick = () => {
    if (typeof Snd !== "undefined") Snd.toggle();
    render();
  });
  /* v6.5: переключатель вибрации */
  $$("[data-hptoggle]").forEach(el => el.onclick = () => {
    S.haptics = S.haptics === false;
    save(S);
    if (S.haptics && typeof fxHaptic === "function") fxHaptic("medium");
    toast(S.haptics ? "📳 Вибрация включена" : "📴 Вибрация выключена");
    render();
  });

  renderModals();
}

/* ---------- Бестиарий ---------- */

function renderBestiary(host) {
  const kills = S.kills || {};
  const total = S.monsterKills || 0;
  const done = MONSTERS.filter(m => (kills[m.id] || 0) > 0).length;
  const complete = done === MONSTERS.length;
  host.innerHTML = `
    <div class="bestiary-head">
      <div class="bh-title">📖 Бестиарий</div>
      <div class="bh-sub">Повержено чудовищ: <b>${total}</b> · Изучено: <b>${done}/${MONSTERS.length}</b></div>
      ${complete
        ? `<div class="bh-banner">🏆 Бестиарий заполнен — постоянный бонус к добыче +5%</div>`
        : `<div class="bh-progress"><div style="width:${Math.round((done / MONSTERS.length) * 100)}%"></div></div>`}
    </div>
    <div class="bestiary-grid">
      ${MONSTERS.map(m => {
        const k = kills[m.id] || 0;
        const hunted = k > 0;
        return `
        <div class="bst-cell ${hunted ? "hunted" : "locked"}" style="--mc:${m.color}">
          <div class="bst-badge">${hunted ? "⚔️ ×" + k : "🔒"}</div>
          <div class="bst-art">${monsterSVG(m.id)}</div>
          <div class="bst-name">${m.icon} ${m.name}</div>
          <div class="bst-tier">${"★".repeat(m.tier)}${"☆".repeat(Math.max(0, 6 - m.tier))}</div>
          <div class="bst-stats"><span>⚔ Сила ${m.guard}</span><span>🎁 ${Math.round((m.artChance || 0) * 100)}%</span></div>
          <div class="bst-desc">${m.desc}</div>
        </div>`;
      }).join("")}
    </div>

    <div class="bestiary-head" style="margin-top:20px">
      <div class="bh-title">🌑 Дикие чудовища</div>
      <div class="bh-sub">Встречено в дикой земле: <b>${WILD_MONSTERS.filter(m => (kills[m.id] || 0) > 0).length}/${WILD_MONSTERS.length}</b></div>
    </div>
    <div class="bestiary-grid">
      ${WILD_MONSTERS.map(m => {
        const k = kills[m.id] || 0;
        const seen = k > 0;
        return `
        <div class="bst-cell ${seen ? "hunted" : "locked"}" style="--mc:${m.color}">
          <div class="bst-badge">${seen ? "⚔️ ×" + k : "🔒"}</div>
          <div class="bst-art wild-emoji">${seen ? artImg("wild_" + m.id, m.icon) : "❓"}</div>
          <div class="bst-name">${seen ? m.name : "???"}</div>
          <div class="bst-tier">${"★".repeat(m.tier)}${"☆".repeat(Math.max(0, 7 - m.tier))}</div>
          ${seen ? `
          <div class="bst-stats"><span>❤️ ${m.hp}</span><span>⚔ ${m.atk}</span><span>🛡 ${m.def}</span></div>
          <div class="bst-desc">${m.desc}</div>` : `<div class="bst-desc">Победи его, чтобы узнать.</div>`}
        </div>`;
      }).join("")}
    </div>`;
}

/* ---------- Подземелья генералов ---------- */

function renderDungeons(host) {
  if (advOpen && S.adventure) { renderAdventure(host); return; }
  if (S.dungeonMap) { renderSpatialMap(host); return; }
  if (S.worldMap) { renderWorldMap(host); return; }
  if (S.dungeon) { renderCombat(host); return; }
  const dgStats = S.dungeonStats || { runs: 0, wins: 0 };
  const f = factionOf(S);
  const potions = S.potions || { hp: 0, mp: 0 };

  host.innerHTML = `
    <div class="dng-head" style="--fc:${f.color}">
      <div class="dng-title">🕳️ Подземелья генералов</div>
      <div class="dng-sub">Спускай генералов под землю: трать энергию, сражайся с врагами, кастуй умения и получай снаряжение с артефактами.</div>
      <div class="dng-stats">Спусков: <b>${dgStats.runs || 0}</b> · Побед: <b>${dgStats.wins || 0}</b> · 🧪${potions.hp || 0} 🔷${potions.mp || 0}</div>
      ${S.journey ? (() => {
        const g = S.generals[S.journey.gi];
        const o = objById(S, S.journey.toId);
        return `<div class="dng-journey">🐎 ${g ? g.name : "Генерал"} странствует к «${o ? o.name : "?"}» — прибытие через ${fmtTime(S.journey.endTime - Date.now())}</div>`;
      })() : ""}
      <div class="dng-hint">🌑 Дикие земли на карте — подземелья, пещеры и святилища: отправляй туда генералов через вкладку «Карта». Первая зачистка даёт уникальную реликвию, стражи возрождаются через 90 минут.</div>
      <button class="dng-worldmap-btn" onclick="openWorldPicker()">🌍 Полноценная карта мира — чудовища, локации и сокровища</button>
      <button class="dng-worldmap-btn" onclick="openAdventure()" style="margin-top:6px">${S.adventure ? "🗺️ Продолжить приключение — постоянный мир городов и шахт" : "🗺️ Карта приключений — постоянный мир: города, шахты, дороги"}</button>
      <button class="dng-worldmap-btn" onclick="openPartyRaid()" style="margin-top:6px">🎒 Рейд-отряд генералов — подземелье на ${typeof RP_FLOORS !== "undefined" ? RP_FLOORS : 10} этажей</button>
    </div>

    ${S.generals.length === 0 ? `<div class="dng-empty">⚠️ Нет генералов. Найми их в Зале генералов (вкладка «Армия»).</div>` : ""}

    <div class="dng-list">
      ${DUNGEONS.map(dg => {
        const canEnter = S.generals.some(g => g.alive && g.lvl >= dg.reqLvl);
        const hasEnergy = (S.energy || 0) >= dg.energy;
        const resStr = Object.entries(dg.reward.res).map(([k, v]) => `${RES_ICON[k] || ""}${v}`).join(" ");
        return `
        <div class="dng-card t${dg.tier}">
          <div class="dng-card-head">
            <span class="dng-icon">${dg.icon}</span>
            <div class="dng-head-txt">
              <div class="dng-name">${dg.name}${S.cleared && S.cleared[dg.id] ? " ⭐" : ""}</div>
              <div class="dng-tier">Тир ${dg.tier} · ${dg.rooms} комн. · ${dg.floors || 1} эт. · ${"👑".repeat(1)}</div>
            </div>
          </div>
          <div class="dng-desc">${dg.desc}</div>
          <div class="dng-rewards">
            <span>💰${dg.reward.gold[0]}–${dg.reward.gold[1]}</span>
            <span>${resStr}</span>
            <span>✨${dg.reward.xp} XP</span>
            <span>🎁 ${Math.round(dg.reward.artChance * 100)}%</span>
            ${(S.dungeonStats && S.dungeonStats.per && S.dungeonStats.per[dg.id] && S.dungeonStats.per[dg.id].runs) ? `<span title="Побег / всего">🏆 ${S.dungeonStats.per[dg.id].wins}/${S.dungeonStats.per[dg.id].runs}</span>` : ""}
            ${S.cleared && S.cleared[dg.id] ? "" : `<span class="dng-fc" title="Первое прохождение — двойное золото">⭐×2</span>`}
          </div>
          <div class="dng-card-foot">
            <span class="dng-req ${canEnter ? "ok" : "no"}">Генерал ур. ${dg.reqLvl}+</span>
            <span class="dng-cost ${hasEnergy ? "" : "no"}">⚡${dg.energy}</span>
            <button class="btn ghost sm" data-sdungeon="${dg.id}" title="Пространственная карта в стиле Heroes">🗺️</button>
            <button class="btn primary sm" data-dungeon="${dg.id}" ${canEnter && hasEnergy ? "" : "disabled"}>Войти</button>
          </div>
        </div>`;
      }).join("")}
    </div>

    <div class="dng-shop">
      <div class="dng-section-title">🧪 Лавка зелий <span class="dng-shop-hint">(зелья тратятся в бою)</span></div>
      <div class="dng-shop-list">
        ${POTION_DEFS.map(pd => `
          <div class="dng-potion">
            <span class="dp-icon">${pd.icon}</span>
            <div class="dp-info"><b>${pd.name}</b><span>${pd.desc}</span></div>
            <span class="dp-have">×${potions[pd.id] || 0}</span>
            <button class="btn ghost sm" data-buypotion="${pd.id}" ${canAfford(S, { gold: pd.buy }) ? "" : "disabled"}>💰${pd.buy}</button>
          </div>`).join("")}
      </div>
    </div>`;

  host.querySelectorAll("[data-dungeon]").forEach(b => b.onclick = () => { dungeonPick = b.dataset.dungeon; render(); });
  host.querySelectorAll("[data-sdungeon]").forEach(b => b.onclick = () => { spatialPick = b.dataset.sdungeon; render(); });
  host.querySelectorAll("[data-buypotion]").forEach(b => b.onclick = () => {
    const res = buyPotion(S, b.dataset.buypotion);
    if (res.ok) { toast("Зелье куплено"); render(); } else toast(res.why);
  });
}

function dungeonPickerModal() {
  const dg = dungeonById(dungeonPick);
  if (!dg) return modalWrap(`<p class="empty">Подземелье не найдено</p>`);
  const stars = { common: 1, rare: 2, epic: 3 };
  const alive = S.generals.map((g, gi) => ({ g, gi })).filter(x => x.g.alive);
  const inner = `
    <div class="dgp-head" style="--fc:${factionOf(S).color}">
      <button class="bm-close" data-close="1">✕</button>
      <div class="dgp-title">${dg.icon} ${dg.name}</div>
      <div class="dgp-sub">Выбери генерала · вход ⚡${dg.energy} · нужен ур. ${dg.reqLvl}</div>
    </div>
    <div class="dgp-list">
      ${alive.length ? alive.map(({ g, gi }) => {
        const ok = g.lvl >= dg.reqLvl;
        return `
        <div class="dgp-card ${ok ? "" : "locked"}">
          <div class="dgp-portrait">${generalPortraitSVG(g.faction || S.faction, stars[g.rarity] || 1, g.name)}</div>
          <div class="dgp-info">
            <b>${g.name}</b>
            <span>${g.title}</span>
            <span class="dgp-lvl ${ok ? "ok" : "no"}">Ур. ${g.lvl}${lvlMax(g)}${ok ? "" : ` · нужен ${dg.reqLvl}`}</span>
          </div>
          <button class="btn primary sm" data-dgostart="${gi}" ${ok ? "" : "disabled"}>Спуск</button>
        </div>`;
      }).join("") : `<p class="empty">Нет живых генералов.</p>`}
    </div>`;
  const w = modalWrap(inner, "dgp-modal");
  setTimeout(() => {
    w.querySelectorAll("[data-dgostart]").forEach(b => b.onclick = () => {
      const gi = +b.dataset.dgostart;
      /* v6.4: вихревой портал при спуске */
      const go = () => {
        const res = startDungeon(S, dungeonPick, gi);
        if (res.ok) { toast("Спуск в подземелье!"); dungeonPick = null; closeModal(); }
        else toast(res.why);
      };
      if (typeof fxPortal === "function") fxPortal("portal", go); else go();
    });
  }, 0);
  return w;
}

/* Модалка странствия: выбор генерала для отправки в дикую землю. */
function journeyPickerModal() {
  const target = journeyPick ? objById(S, journeyPick) : null;
  if (!target) return modalWrap(`<p class="empty">Локация не найдена</p>`);
  const home = objById(S, "cap_" + S.faction) || { x: 500, y: 350 };
  const alive = S.generals.map((g, gi) => ({ g, gi })).filter(x => x.g.alive);
  const busy = !!(S.journey || (S.dungeon && !S.dungeon.over));
  const inner = `
    <div class="dgp-head" style="--fc:${factionOf(S).color}">
      <button class="bm-close" data-close="1">✕</button>
      <div class="dgp-title">🐎 Странствие: ${target.icon || "❓"} ${target.name}</div>
      <div class="dgp-sub">Выбери генерала · путь занимает реальное время</div>
    </div>
    <div class="dgp-list">
      ${alive.length ? alive.map(({ g, gi }) => {
        const ms = journeyTimeMs(S, gi, home, target);
        return `
        <div class="dgp-card ${busy ? "locked" : ""}">
          <div class="dgp-portrait">${generalPortraitSVG(g.faction || S.faction, { common: 1, rare: 2, epic: 3 }[g.rarity] || 1, g.name)}</div>
          <div class="dgp-info">
            <b>${g.name}</b>
            <span>${g.title}</span>
            <span class="dgp-lvl ok">Ур. ${g.lvl}${lvlMax(g)} · путь ${fmtTime(ms)}</span>
          </div>
          <button class="btn primary sm" data-jostart="${gi}" ${busy ? "disabled" : ""}>В путь</button>
        </div>`;
      }).join("") : `<p class="empty">Нет живых генералов.</p>`}
    </div>`;
  const w = modalWrap(inner, "dgp-modal");
  setTimeout(() => {
    w.querySelectorAll("[data-jostart]").forEach(b => b.onclick = () => {
      const gi = +b.dataset.jostart;
      const res = startJourney(S, gi, journeyPick);
      if (res.ok) { toast("🐎 Генерал отправлен в странствие!"); journeyPick = null; closeModal(); }
      else toast(res.why);
    });
  }, 0);
  return w;
}

function classArtHtml(cls) {
  if (!cls) return "";
  const id = cls.id === "necro" ? "cls_necromancer" : "cls_" + cls.id;
  if (typeof ART !== "undefined" && typeof artImg === "function" && ART[id]) return artImg(id, cls.icon, "class-portrait");
  return cls.icon;
}

function renderCombat(host) {
  const d = S.dungeon;
  if (d.over) { renderDungeonResult(host); return; }
  const dg = dungeonById(d.dungeonId);
  const g = S.generals[d.gi];
  const f = factionOf(S);
  const stats = d.gen;
  const enemy = d.enemy;
  const stars = { common: 1, rare: 2, epic: 3 };
  const skills = generalSkillList(g);
  const potions = S.potions || { hp: 0, mp: 0 };
  const learnedSpells = (typeof SPELLS !== "undefined") ? SPELLS.filter(sp => (S.spells || {})[sp.id]) : [];
  const usedArts = d.usedArts || {};
  const activeArts = (typeof heroActiveArtifacts === "function")
    ? heroActiveArtifacts(g).filter(a => (usedArts[a.id] || 0) < (a.active.uses || 1))
    : [];


  const hpPct = Math.max(0, Math.round(stats.hp / stats.maxHp * 100));
  const mpPct = Math.max(0, Math.round(stats.mp / stats.maxMp * 100));
  const ehpPct = Math.max(0, Math.round(enemy.hp / enemy.maxHp * 100));

  host.innerHTML = `
    <div class="cb-top" style="--fc:${f.color}">
      <button class="cb-flee" data-flee="1">🏃 Отступить</button>
      <div class="cb-room">${dg.icon} ${dg.name} · Этаж ${d.floor || 1}/${d.maxFloors || 1} · Комната ${d.room}/${d.totalRooms}</div>
    </div>

    <div class="cb-arena cb-arena-bg">
      ${battleBgHTML(d.dungeonId, S.weather)}
      <div class="cb-side cb-gen">
        <div class="cb-portrait">${generalPortraitSVG(g.faction || S.faction, stars[g.rarity] || 1, g.name)}</div>
        <div class="cb-name">${g.name} · ур.${g.lvl}</div>
        <div class="cb-bar"><div class="cb-hp" style="width:${hpPct}%"></div><span>❤️ ${stats.hp}/${stats.maxHp}</span></div>
        ${(stats.luck || 0) > 0 || (stats.morale || 0) > 0 ? `<div class="cb-lm" title="Удача / Боевой дух">🍀 ${Math.round((stats.luck||0)*100)}% · 💪 ${Math.round((stats.morale||0)*100)}%</div>` : ""}
        <div class="cb-bar"><div class="cb-mp" style="width:${mpPct}%"></div><span>🔷 ${stats.mp}/${stats.maxMp}</span></div>
        <div class="cb-buffs">${(stats.buffs || []).map(b => `<span class="cb-buff" title="ещё ${b.turns} х.">${b.icon}</span>`).join("")}${stats.defending ? `<span class="cb-buff">🛡️</span>` : ""}</div>
      </div>

      <div class="cb-vs">⚔️</div>

      <div class="cb-side cb-enemy ${enemy.boss ? "boss" : ""}">
        <div class="cb-portrait big">${enemy.icon}</div>
        <div class="cb-name">${enemy.name}${enemy.boss ? " 👑" : ""}</div>
        <div class="cb-bar"><div class="cb-ehp" style="width:${ehpPct}%"></div><span>❤️ ${enemy.hp}/${enemy.maxHp}</span></div>
        <div class="cb-estats">⚔️ ${enemy.atk} · 🛡️ ${enemy.def}</div>
      </div>
    </div>

    <div class="cb-actions">
      <button class="btn primary" data-cba="attack">⚔️ Атака</button>
      <button class="btn ghost" data-cba="defend">🛡️ Защита <small>+10🔷</small></button>
      <button class="btn ghost" data-cbpot="hp" ${(potions.hp || 0) > 0 ? "" : "disabled"}>🧪 HP ×${potions.hp || 0}</button>
      <button class="btn ghost" data-cbpot="mp" ${(potions.mp || 0) > 0 ? "" : "disabled"}>🔷 MP ×${potions.mp || 0}</button>
    </div>

    ${(() => { const cls = (typeof activeClass === "function") ? activeClass(S) : null; return cls ? `
    <div class="cb-skills">
      <button class="cb-skill t-class" data-cbclass="1" ${d.classUsed ? "disabled" : ""} title="${cls.ability.desc}">
        <span class="csk-icon">${classArtHtml(cls)}</span>
        <span class="csk-name">${cls.ability.name}</span>
        <span class="csk-mp">${d.classUsed ? "✗" : "✨"}</span>
      </button>
    </div>` : ""; })()}

    <div class="cb-skills">
      ${skills.map(sk => `
        <button class="cb-skill t-${sk.type}" data-cbskill="${sk.id}" ${stats.mp >= sk.mp ? "" : "disabled"} title="${sk.desc}">
          <span class="csk-icon">${sk.icon}</span>
          <span class="csk-name">${sk.name}</span>
          <span class="csk-mp">🔷${sk.mp}</span>
        </button>`).join("")}
    </div>

    ${learnedSpells.length ? `
    <div class="cb-skills">
      ${learnedSpells.map(sp => `
        <button class="cb-skill t-damage" data-cbspell="${sp.id}" ${stats.mp >= sp.mp ? "" : "disabled"} title="${sp.desc}">
          <span class="csk-icon">${sp.icon}</span>
          <span class="csk-name">${sp.name}</span>
          <span class="csk-mp">🔷${sp.mp}</span>
        </button>`).join("")}
    </div>` : ""}

    ${activeArts.length ? `
    <div class="cb-skills">
      ${activeArts.map(a => `
        <button class="cb-skill t-heal" data-cbart="${a.id}" title="${a.desc}">
          <span class="csk-icon">${a.icon}</span>
          <span class="csk-name">${a.name}</span>
          <span class="csk-mp">✨</span>
        </button>`).join("")}
    </div>` : ""}

    <div class="cb-log">
      ${(d.log || []).slice(-9).map(l => `<div class="cb-log-line ${l.who}">${l.text}</div>`).join("")}
    </div>`;

  const fleeBtn = host.querySelector("[data-flee]");
  if (fleeBtn) fleeBtn.onclick = () => { dungeonAction(S, "flee"); render(); };
  /* Катсцена босса: показывается один раз на бой с боссом. */
  if (typeof maybeBossIntro === "function") maybeBossIntro(S.dungeon);
  /* Обёртка действий с визуальными эффектами (fx.js): числа урона, вспышки, тряска, частицы. */
  const fxRun = (fn, opts) => {
    const d = S.dungeon;
    const before = d ? { ehp: d.enemy ? d.enemy.hp : 0, ghp: d.gen ? d.gen.hp : 0 } : null;
    const enemy0 = d && d.enemy ? d.enemy : null;
    const res = fn();
    if (!res.ok) { toast(res.why); return; }
    const o = Object.assign({}, opts || {});
    const logs = d.log || [];
    const last = logs[logs.length - 1];
    if (last) {
      if (/крит/i.test(last.text)) o.crit = true;
      if (!o.magic && /урона/i.test(last.text)) { o.magic = true; o.magicChars = ["✦", "✧", "⋆"]; o.magicN = 6; }
      if (!o.magic && /HP|маны/i.test(last.text)) { o.magic = true; o.magicChars = ["💚", "🔷"]; o.magicN = 5; o.magicTarget = "gen"; }
    }
    render();
    if (typeof fxCombat === "function") fxCombat(host, before, o);
    /* v6.4: килл-детект — враг умер, даже если сразу появился следующий */
    const killed = !!(enemy0 && (!d.enemy || d.enemy !== enemy0 || enemy0.hp <= 0));
    /* v6.4: звук и тактильная отдача боя */
    const dealt = before ? Math.max(0, before.ehp - (d.enemy ? d.enemy.hp : 0)) : 0;
    const dealtKill = killed ? Math.max(dealt, enemy0.hp) : dealt;
    const taken = (before && d.gen) ? Math.max(0, before.ghp - d.gen.hp) : 0;
    const healed = (before && d.gen) ? Math.max(0, d.gen.hp - before.ghp) : 0;
    if (typeof Snd !== "undefined") {
      if (dealtKill > 0) { if (o.crit || killed) Snd.crit(); else Snd.hit(); }
      else if (taken > 0) Snd.hurt();
      else if (healed > 0) Snd.heal();
    }
    if (typeof fxHaptic === "function") fxHaptic(o.crit || killed ? "heavy" : dealtKill > 0 ? "light" : taken > 0 ? "medium" : "soft");
    /* Добивающий удар: слоу-мо + стаг + число урона по мёртвому врагу */
    if (killed && typeof fxFinisher === "function") {
      fxFinisher(host);
      let dmgTxt = null;
      for (let i = logs.length - 1; i >= 0; i--) {
        const t = logs[i].text || "";
        if (/урона/.test(t)) { const mm = t.match(/(\d[\d\s]*)\s*урона/); if (mm) { dmgTxt = mm[1].replace(/\s/g, ""); break; } }
      }
      const liveHost = (typeof fxLive === "function") ? fxLive(host) : host;
      if (dmgTxt && typeof fxFloat === "function" && liveHost) fxFloat(liveHost, ".cb-enemy .cb-portrait", "-" + dmgTxt, "crit");
    }
  };
  host.querySelectorAll("[data-cba]").forEach(b => b.onclick = () => fxRun(() => dungeonAction(S, b.dataset.cba)));
  host.querySelectorAll("[data-cbclass]").forEach(b => b.onclick = () => fxRun(() => dungeonAction(S, "classAbility"), { magic: true, magicChars: ["✨", "⭐", "💫"], magicN: 8 }));
  host.querySelectorAll("[data-cbskill]").forEach(b => b.onclick = () => fxRun(() => dungeonAction(S, "skill", { skillId: b.dataset.cbskill })));
  host.querySelectorAll("[data-cbpot]").forEach(b => b.onclick = () => fxRun(() => dungeonAction(S, "potion", { potionId: b.dataset.cbpot })));
  host.querySelectorAll("[data-cbspell]").forEach(b => b.onclick = () => fxRun(() => dungeonAction(S, "castSpell", { spellId: b.dataset.cbspell }), { magic: true, magicChars: ["🔮", "✨", "⚡", "❄"], magicN: 9 }));
  host.querySelectorAll("[data-cbart]").forEach(b => b.onclick = () => fxRun(() => dungeonAction(S, "useArtifact", { artifactId: b.dataset.cbart })));
}

/* v7.3: арт экрана результата (ev_victory/ev_defeat, авто-фолбэк на эмодзи). */
function resultArtHTML(win, fallback) {
  const id = win ? "ev_victory" : "ev_defeat";
  if (typeof artImg === "function" && typeof ART !== "undefined" && ART[id]) return artImg(id, fallback);
  return fallback;
}
function renderDungeonResult(host) {
  const d = S.dungeon;
  const dg = dungeonById(d.dungeonId);
  const g = S.generals[d.gi];
  const f = factionOf(S);
  const r = d.rewards;
  const win = d.result === "win" || d.result === "escape";
  const escaped = d.result === "escape";

  let rewardHtml = "";
  if (win && r) {
    const art = r.artifact ? ARTIFACTS.find(x => x.id === r.artifact) : null;
    const eq = r.equip ? EQUIP_ITEMS.find(x => x.id === r.equip) : null;
    rewardHtml = `
      <div class="dr-rewards">
        ${r.firstClear ? `<div class="dr-row" style="color:#fbbf24">⭐ ПЕРВОЕ ПРОХОЖДЕНИЕ! Золото ×2</div>` : ""}
        <div class="dr-row">💰 Золото: <b>+${r.gold}</b></div>
        ${Object.entries(r.res).map(([k, v]) => `<div class="dr-row">${RES_ICON[k] || ""} ${RES_NAME[k] || k}: <b>+${v}</b></div>`).join("")}
        ${r.xp ? `<div class="dr-row">✨ Опыт: <b>+${r.xp}</b> · теперь ур. ${g.lvl}</div>` : ""}
        ${Object.entries(r.potions).map(([k, v]) => `<div class="dr-row">${k === "hp" ? "🧪" : "🔷"} Зелья: <b>+${v}</b></div>`).join("")}
        ${art ? `<div class="dr-row dr-rare" style="color:${RARITY_COLOR[art.rarity]}">🎁 Артефакт: <b>${art.name}</b></div>` : ""}
        ${r.firstArtifact ? (() => { const fa = ARTIFACTS.find(x => x.id === r.firstArtifact); return fa ? `<div class="dr-row dr-rare" style="color:${RARITY_COLOR[fa.rarity]}">🏆 Тайна стража: <b>${fa.name}</b></div>` : ""; })() : ""}
        ${eq ? `<div class="dr-row dr-equip">⚔️ Снаряжение: <b>${eq.icon} ${eq.name}</b> — лежит в сумке генерала</div>` : ""}
      </div>`;
  } else if (d.result === "lose") {
    rewardHtml = `<div class="dr-msg fail">💀 ${g.name} пал в подземелье. Награды потеряны. Воскресить его можно в Зале генералов за золото.</div>`;
  } else if (escaped) {
    rewardHtml = `<div class="dr-msg flee">👼 Ангельские крылья унесли ${g.name} из подземелья. Половина добычи ваша.</div>`;
  } else {
    rewardHtml = `<div class="dr-msg flee">🏃 Вы отступили из подземелья. Награды потеряны, энергия не возвращается.</div>`;
  }

  host.innerHTML = `
    <div class="dr-screen ${win ? "win" : "fail"}" style="--fc:${f.color}">
      <div class="dr-art art-result">${win && !escaped ? resultArtHTML(true, "🏆") : escaped ? "👼" : d.result === "lose" ? resultArtHTML(false, "💀") : "🏃"}</div>
      <div class="dr-title">${win && !escaped ? "Победа!" : escaped ? "Побег!" : d.result === "lose" ? "Поражение" : "Отступление"}</div>
      <div class="dr-sub">${dg.icon} ${dg.name}</div>
      ${rewardHtml}
      <div class="dr-actions">
        ${d.canDescend && d.result === "win" ? `<button class="btn ghost" data-dndescend="1">⬇️ Глубже — этаж ${(d.floor || 1) + 1}/${d.maxFloors}</button>` : ""}
        <button class="btn primary" data-dnclose="1">Завершить</button>
      </div>
    </div>`;

  host.querySelector("[data-dnclose]").onclick = () => { dungeonClose(S); screen = "dungeons"; render(); };
  /* Момент триумфа: фейерверк при победе (один раз на экран). */
  if (win && !escaped && !d._fxShown) {
    d._fxShown = true;
    if (typeof fxFireworks === "function") fxFireworks();
    /* v6.4: фанфары + вибро + реакция героя */
    if (typeof Snd !== "undefined") Snd.win();
    if (typeof fxHaptic === "function") fxHaptic("success");
    if (typeof fxHeroReact === "function") fxHeroReact("win");
  }
  /* v6.4: звук поражения (один раз на экран) */
  if (d.result === "lose" && !d._fxLoseSnd) {
    d._fxLoseSnd = true;
    if (typeof Snd !== "undefined") Snd.lose();
    if (typeof fxHaptic === "function") fxHaptic("error");
    if (typeof fxHeroReact === "function") fxHeroReact("lose");
  }
  const descBtn = host.querySelector("[data-dndescend]");
  if (descBtn) descBtn.onclick = () => {
    const res = dungeonDescend(S);
    if (res.ok) { screen = "dungeons"; render(); }
    else toast(res.why);
  };
}

/* ---------- Пространственная карта (Heroes-стиль) ---------- */

// Модалка выбора генерала для входа на пространственную карту.
function spatialPickerModal() {
  const dg = dungeonById(spatialPick);
  if (!dg) return modalWrap(`<p class="empty">Подземелье не найдено</p>`);
  const alive = S.generals.map((g, gi) => ({ g, gi })).filter(x => x.g.alive);
  const inner = `
    <div class="dgp-head" style="--fc:${factionOf(S).color}">
      <button class="bm-close" data-close="1">✕</button>
      <div class="dgp-title">🗺️ ${dg.name} · Карта</div>
      <div class="dgp-sub">Пространственная карта · вход ⚡${MAP_ENTRY_COST}, шаг ⚡${MAP_STEP_COST} · нужен ур. ${dg.reqLvl}</div>
    </div>
    <div class="dgp-list">
      ${alive.length ? alive.map(({ g, gi }) => {
        const ok = g.lvl >= dg.reqLvl;
        return `
        <div class="dgp-card ${ok ? "" : "locked"}">
          <div class="dgp-portrait">${generalPortraitSVG(g.faction || S.faction, { common: 1, rare: 2, epic: 3 }[g.rarity] || 1, g.name)}</div>
          <div class="dgp-info">
            <b>${g.name}</b>
            <span>${g.title}</span>
            <span class="dgp-lvl ${ok ? "ok" : "no"}">Ур. ${g.lvl}${lvlMax(g)}${ok ? "" : ` · нужен ${dg.reqLvl}`}</span>
          </div>
          <button class="btn primary sm" data-sgostart="${gi}" ${ok ? "" : "disabled"}>На карту</button>
        </div>`;
      }).join("") : `<p class="empty">Нет живых генералов.</p>`}
    </div>`;
  const w = modalWrap(inner, "dgp-modal");
  setTimeout(() => {
    w.querySelectorAll("[data-sgostart]").forEach(b => b.onclick = () => {
      const gi = +b.dataset.sgostart;
      const res = startSpatialDungeon(S, spatialPick, gi);
      if (res.ok) { toast("🗺️ Карта создана! Вперёд к выходу."); spatialPick = null; closeModal(); }
      else toast(res.why);
    });
  }, 0);
  return w;
}

// Одна клетка карты.
function spatialCellHtml(map, x, y) {
  const c = mapCellAt(map, x, y);
  if (!c) return "";
  if (!c.revealed) return `<div class="sm-cell fog" data-smcell="1" data-smx="${x}" data-smy="${y}"></div>`;
  const isHero = (x === map.heroX && y === map.heroY);
  let cls = "sm-cell", icon = "";
  if (isHero) { icon = "🧝"; cls += " hero"; }
  else if (c.type === "wall") { icon = "🪨"; cls += " wall"; }
  else if (c.type === "start") { icon = "🚩"; cls += " start"; }
  else if (c.type === "exit") { icon = "🚪"; cls += " exit"; }
  else if (c.type === "monster") { icon = (c.content && c.content.guardian) ? "👿" : "👹"; cls += " monster"; }
  else if (c.type === "energy") { icon = "⚡"; cls += " energy"; }
  else if (c.type === "equip") { icon = "🎁"; cls += " equip"; }
  else { cls += " floor"; }
  const adj = Math.abs(x - map.heroX) + Math.abs(y - map.heroY) === 1;
  if (adj && c.type !== "wall" && !isHero) cls += " reachable";
  return `<div class="${cls}" data-smcell="1" data-smx="${x}" data-smy="${y}">${icon}</div>`;
}

// Экран пространственной карты: сетка + HUD + лог.
function renderSpatialMap(host) {
  const map = S.dungeonMap;
  if (map.over) { renderSpatialResult(host); return; }
  if (map.combat) { renderSpatialCombat(host); return; }
  const dg = dungeonById(map.dungeonId);
  const f = factionOf(S);
  const sum = mapSummary(S, map);

  let cells = "";
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) cells += spatialCellHtml(map, x, y);

  host.innerHTML = `
    <div class="sm-head" style="--fc:${f.color}">
      <div class="sm-title">${dg.icon} ${dg.name} · 🗺️ Карта</div>
      <div class="sm-hud">
        <span class="sm-hud-item" title="Энергия">⚡ ${sum.energy}</span>
        <span class="sm-hud-item" title="HP генерала">❤️ ${sum.hp}/${sum.maxHp}</span>
        <span class="sm-hud-item" title="Осталось встреч">👹 ${sum.monstersLeft}/${map.monstersTotal}</span>
        <button class="btn ghost sm" data-smexit="1">🏳️ Выйти</button>
      </div>
      <div class="sm-sub">Найди выход 🚪. Шаг стоит ⚡${MAP_STEP_COST}. Собирай ⚡-банки (энергия+HP) и 🎁-тайники (лут, навыки, зелья).</div>
    </div>
    <div class="sm-grid" style="--gw:${map.w}">${cells}</div>
    <div class="sm-log">${(map.log || []).slice(-6).map(l => `<div class="sm-log-line ${l.who}">${l.text}</div>`).join("")}</div>`;

  host.querySelectorAll("[data-smcell]").forEach(el => {
    el.onclick = () => {
      const x = +el.dataset.smx, y = +el.dataset.smy;
      const res = mapMove(S, x, y);
      if (!res.ok) { toast(res.why); return; }
      if (res.event === "energy") toast(`⚡ Банк энергии: +${res.amount}`);
      else if (res.event === "equip") toast(res.loot.text);
      else if (res.event === "combat") toast(`⚔️ Встреча: ${res.enemy.name}!`);
      render();
    };
  });
  const exitBtn = host.querySelector("[data-smexit]");
  if (exitBtn) exitBtn.onclick = () => confirmBox("Выйти с карты? Прогресс исследования будет потерян.", () => { spatialClose(S); render(); });
}

// Бой-встреча на карте (использует map.combat).
function renderSpatialCombat(host) {
  const map = S.dungeonMap;
  const combat = map.combat;
  const dg = dungeonById(map.dungeonId);
  const g = S.generals[map.gi];
  const f = factionOf(S);
  const stats = combat.gen, enemy = combat.enemy;
  const skills = generalSkillList(g);
  const potions = S.potions || { hp: 0, mp: 0 };
  const hpPct = Math.max(0, Math.round(stats.hp / stats.maxHp * 100));
  const mpPct = Math.max(0, Math.round(stats.mp / stats.maxMp * 100));
  const ehpPct = Math.max(0, Math.round(enemy.hp / enemy.maxHp * 100));

  host.innerHTML = `
    <div class="cb-top" style="--fc:${f.color}">
      <button class="cb-flee" data-smflee="1">🏃 Отступить</button>
      <div class="cb-room">${dg.icon} ${dg.name} · Встреча на карте</div>
    </div>
    <div class="cb-arena cb-arena-bg">
      ${battleBgHTML(map.dungeonId, S.weather)}
      <div class="cb-side cb-gen">
        <div class="cb-portrait">${generalPortraitSVG(g.faction || S.faction, { common: 1, rare: 2, epic: 3 }[g.rarity] || 1, g.name)}</div>
        <div class="cb-name">${g.name} · ур.${g.lvl}</div>
        <div class="cb-bar"><div class="cb-hp" style="width:${hpPct}%"></div><span>❤️ ${stats.hp}/${stats.maxHp}</span></div>
        ${(stats.luck || 0) > 0 || (stats.morale || 0) > 0 ? `<div class="cb-lm" title="Удача / Боевой дух">🍀 ${Math.round((stats.luck||0)*100)}% · 💪 ${Math.round((stats.morale||0)*100)}%</div>` : ""}
        <div class="cb-bar"><div class="cb-mp" style="width:${mpPct}%"></div><span>🔷 ${stats.mp}/${stats.maxMp}</span></div>
        <div class="cb-buffs">${(stats.buffs || []).map(b => `<span class="cb-buff" title="ещё ${b.turns} х.">${b.icon}</span>`).join("")}${stats.defending ? `<span class="cb-buff">🛡️</span>` : ""}</div>
      </div>
      <div class="cb-vs">⚔️</div>
      <div class="cb-side cb-enemy ${enemy.boss ? "boss" : ""}">
        <div class="cb-portrait big">${enemy.icon}</div>
        <div class="cb-name">${enemy.name}${enemy.boss ? " 👑" : ""}</div>
        <div class="cb-bar"><div class="cb-ehp" style="width:${ehpPct}%"></div><span>❤️ ${enemy.hp}/${enemy.maxHp}</span></div>
        <div class="cb-estats">⚔️ ${enemy.atk} · 🛡️ ${enemy.def}</div>
      </div>
    </div>
    <div class="cb-actions">
      <button class="btn primary" data-smca="attack">⚔️ Атака</button>
      <button class="btn ghost" data-smca="defend">🛡️ Защита <small>+10🔷</small></button>
      <button class="btn ghost" data-smpot="hp" ${(potions.hp || 0) > 0 ? "" : "disabled"}>🧪 HP ×${potions.hp || 0}</button>
      <button class="btn ghost" data-smpot="mp" ${(potions.mp || 0) > 0 ? "" : "disabled"}>🔷 MP ×${potions.mp || 0}</button>
    </div>
    <div class="cb-skills">
      ${skills.map(sk => `
        <button class="cb-skill t-${sk.type}" data-smskill="${sk.id}" ${stats.mp >= sk.mp ? "" : "disabled"} title="${sk.desc}">
          <span class="csk-icon">${sk.icon}</span>
          <span class="csk-name">${sk.name}</span>
          <span class="csk-mp">🔷${sk.mp}</span>
        </button>`).join("")}
    </div>
    <div class="cb-log">
      ${(combat.log || []).slice(-9).map(l => `<div class="cb-log-line ${l.who}">${l.text}</div>`).join("")}
    </div>`;

  host.querySelector("[data-smflee]").onclick = () => { mapCombatAction(S, "flee"); render(); };
  if (typeof maybeBossIntro === "function") maybeBossIntro(combat);
  host.querySelectorAll("[data-smca]").forEach(b => b.onclick = () => {
    const res = mapCombatAction(S, b.dataset.smca);
    if (!res.ok) toast(res.why); else render();
  });
  host.querySelectorAll("[data-smskill]").forEach(b => b.onclick = () => {
    const res = mapCombatAction(S, "skill", { skillId: b.dataset.smskill });
    if (!res.ok) toast(res.why); else render();
  });
  host.querySelectorAll("[data-smpot]").forEach(b => b.onclick = () => {
    const res = mapCombatAction(S, "potion", { potionId: b.dataset.smpot });
    if (!res.ok) toast(res.why); else render();
  });
}

// Итог пространственной карты (выход найден / генерал пал).
function renderSpatialResult(host) {
  const map = S.dungeonMap;
  const dg = dungeonById(map.dungeonId);
  const g = S.generals[map.gi];
  const f = factionOf(S);
  const win = map.result === "win";
  const r = map.rewards;

  let rewardHtml = "";
  if (win && r) {
    const art = r.artifact ? ARTIFACTS.find(x => x.id === r.artifact) : null;
    const eq = r.equip ? EQUIP_ITEMS.find(x => x.id === r.equip) : null;
    rewardHtml = `
      <div class="dr-rewards">
        <div class="dr-row">💰 Золото: <b>+${r.gold}</b></div>
        ${Object.entries(r.res).map(([k, v]) => `<div class="dr-row">${RES_ICON[k] || ""} ${RES_NAME[k] || k}: <b>+${v}</b></div>`).join("")}
        <div class="dr-row">✨ Опыт: <b>+${r.xp}</b> · теперь ур. ${g.lvl}</div>
        ${Object.entries(r.potions).map(([k, v]) => `<div class="dr-row">${k === "hp" ? "🧪" : "🔷"} Зелья: <b>+${v}</b></div>`).join("")}
        ${art ? `<div class="dr-row dr-rare" style="color:${RARITY_COLOR[art.rarity]}">🏺 Артефакт: <b>${art.name}</b></div>` : ""}
        ${eq ? `<div class="dr-row dr-equip">⚔️ Снаряжение: <b>${eq.icon} ${eq.name}</b> — в сумке</div>` : ""}
      </div>`;
  } else if (map.result === "lose") {
    rewardHtml = `<div class="dr-msg fail">💀 ${g.name} пал на карте. Награды потеряны. Воскресить можно в Зале генералов за золото.</div>`;
  }

  host.innerHTML = `
    <div class="dr-screen ${win ? "win" : "fail"}" style="--fc:${f.color}">
      <div class="dr-art art-result">${win ? resultArtHTML(true, "🏆") : resultArtHTML(false, "💀")}</div>
      <div class="dr-title">${win ? "Выход найден!" : "Поражение"}</div>
      <div class="dr-sub">${dg.icon} ${dg.name} · Карта</div>
      ${rewardHtml}
      <div class="dr-actions">
        <button class="btn primary" data-smclose="1">Завершить</button>
      </div>
    </div>`;

  host.querySelector("[data-smclose]").onclick = () => { spatialClose(S); render(); };
}

/* ---------- Полноценная карта мира (worldmap.js) ---------- */

// Модалка выбора генерала для входа на полноценную карту мира.
function openWorldPicker() {
  worldPick = true;
  render();
}

function worldPickerModal() {
  const alive = S.generals.map((g, gi) => ({ g, gi })).filter(x => x.g.alive);
  const inner = `
    <div class="dgp-head" style="--fc:${factionOf(S).color}">
      <button class="bm-close" data-close="1">✕</button>
      <div class="dgp-title">🌍 Полноценная карта мира</div>
      <div class="dgp-sub">Большая карта: чудовища, именованные локации, ⚡-банки и тайники с лутом. Вход ⚡${WORLD_ENTRY_COST}, шаг ⚡${MAP_STEP_COST}. Найди выход 🚪.</div>
    </div>
    <div class="dgp-list">
      ${alive.length ? alive.map(({ g, gi }) => `
      <div class="dgp-card">
        <div class="dgp-portrait">${generalPortraitSVG(g.faction || S.faction, { common: 1, rare: 2, epic: 3 }[g.rarity] || 1, g.name)}</div>
        <div class="dgp-info">
          <b>${g.name}</b>
          <span>${g.title}</span>
          <span class="dgp-lvl ok">Ур. ${g.lvl}${lvlMax(g)}</span>
        </div>
        <button class="btn primary sm" data-wgomap="${gi}">На карту</button>
      </div>`).join("") : `<p class="empty">Нет живых генералов.</p>`}
    </div>`;
  const w = modalWrap(inner, "dgp-modal");
  setTimeout(() => {
    w.querySelectorAll("[data-wgomap]").forEach(b => b.onclick = () => {
      const gi = +b.dataset.wgomap;
      /* v6.4: распахивающиеся врата при выходе на карту мира */
      const go = () => {
        const res = startWorldMap(S, gi);
        if (res.ok) { toast("🌍 Карта мира создана! Найдите выход."); worldPick = null; closeModal(); }
        else toast(res.why);
      };
      if (typeof fxPortal === "function") fxPortal("gate", go); else go();
    });
  }, 0);
  return w;
}

// Одна клетка полной карты мира.
function worldCellHtml(map, x, y) {
  const c = wCellAt(map, x, y);
  if (!c) return "";
  const isHero = (x === map.heroX && y === map.heroY);
  const moved = map.prevX !== undefined && (map.prevX !== map.heroX || map.prevY !== map.heroY);
  const isFootprint = !isHero && moved && x === map.prevX && y === map.prevY;
  if (!c.revealed) return `<div class="wm-cell fog" data-wmcell="1" data-wx="${x}" data-wy="${y}"></div>`;
  let cls = "wm-cell " + (c.terrain || "plains");
  let icon = "";
  if (isHero) {
    icon = "🧝"; cls += " hero";
    if (map._stepAnim) {
      // шаг из прошлой клетки: CSS-анимация скольжения
      const sx = (map.prevX - x) * 100, sy = (map.prevY - y) * 100;
      cls += " step";
      icon = `<span class="hero-body">${icon}</span>`;
      return `<div class="${cls}" data-wmcell="1" data-wx="${x}" data-wy="${y}" style="--sx:${sx}%;--sy:${sy}%">${icon}</div>`;
    }
  }
  else if (isFootprint) { icon = "👣"; cls += " hero-foot"; }
  else if (c.type === "exit") { icon = "🚪"; cls += " exit"; }
  else if (c.type === "start") { icon = "🚩"; cls += " start"; }
  else if (c.type === "monster") {
    icon = "👹";
    if (c.content && c.content.guardian) icon = "👿";
    else if (c.content && c.content.monsterId && typeof wildMonsterById === "function") {
      const m = wildMonsterById(c.content.monsterId);
      if (m) icon = m.icon;
    }
    cls += " monster";
  }
  else if (c.type === "energy") { icon = "⚡"; cls += " energy"; }
  else if (c.type === "equip") { icon = "🎁"; cls += " equip"; }
  else if (c.type === "loc") {
    const loc = (typeof worldLocById === "function") ? worldLocById(c.locId) : null;
    icon = loc ? loc.icon : "❓";
    cls += " loc";
  }
  else if (c.type === "block") { icon = "🪨"; }
  const adj = Math.abs(x - map.heroX) + Math.abs(y - map.heroY) === 1;
  if (adj && !isHero && c.type !== "block") cls += " reachable";
  return `<div class="${cls}" data-wmcell="1" data-wx="${x}" data-wy="${y}">${icon}</div>`;
}

// Экран полной карты мира: сетка + HUD + лог.
function renderWorldMap(host) {
  const map = S.worldMap;
  if (map.over) { renderWorldResult(host); return; }
  if (map.combat) { renderWorldCombat(host); return; }
  const g = S.generals[map.gi];
  const f = factionOf(S);

  let cells = "";
  // Анимация шага — только один раз на реальное перемещение (сетка перерисовывается по тикру).
  const stepKey = `${map.heroX},${map.heroY}`;
  map._stepAnim = map._lastStepKey !== stepKey;
  map._lastStepKey = stepKey;
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) cells += worldCellHtml(map, x, y);

  host.innerHTML = `
    <div class="wm-head" style="--fc:${f.color}">
      <div class="wm-title">🌍 Карта мира · ${g.name}</div>
      <div class="wm-hud">
        <span class="wm-hud-item" title="Энергия">⚡ ${S.energy || 0}</span>
        <span class="wm-hud-item" title="HP героя">❤️ ${map.hp}/${map.maxHp}</span>
        <span class="wm-hud-item" title="Осталось встреч">👹 ${map.monstersLeft}/${map.monstersTotal}</span>
        <span class="wm-hud-item" title="Зачищено локаций">🏆 ${map.locsCleared || 0}</span>
        <button class="btn ghost sm" data-wmexit="1">🏳️ Выйти</button>
      </div>
      <div class="wm-sub">Найди выход 🚪. Шаг ⚡${MAP_STEP_COST}. На клетках — чудовища (иконка видна заранее), локации, ⚡-банки и 🎁-тайники. Туман войны раскрывается по мере хода.</div>
    </div>
    <div class="wm-stage ${typeof cityDayPhase === "function" ? cityDayPhase() : "day"}">
      <div class="wm-grid" style="--gw:${map.w}">${cells}</div>
      <div class="wm-fx" aria-hidden="true"><span class="wm-cloud c1"></span><span class="wm-cloud c2"></span><span class="wm-cloud c3"></span></div>
    </div>
    <div class="wm-log">${(map.log || []).slice(-6).map(l => `<div class="wm-log-line ${l.who}">${l.text}</div>`).join("")}</div>`;

  host.querySelectorAll("[data-wmcell]").forEach(el => {
    el.onclick = () => {
      const x = +el.dataset.wx, y = +el.dataset.wy;
      const res = worldMove(S, x, y);
      if (!res.ok) { toast(res.why); return; }
      if (res.event === "energy") { toast(`⚡ Банк энергии: +${res.amount}`); if (typeof Snd !== "undefined") Snd.heal(); }
      else if (res.event === "equip") { toast(res.loot.text); if (typeof Snd !== "undefined") Snd.chest(); }
      else if (res.event === "loc") toast(res.text);
      else if (res.event === "combat") toast(`⚔️ Встреча: ${res.enemy.name}!`);
      render();
      /* v6.4: частицы раскрытия тумана + плашка находки */
      const map = S.worldMap;
      if (map && !map.combat && !map.over) {
        if (map.lastRevealed && map.lastRevealed.length && typeof fxRevealBurst === "function") fxRevealBurst(host, map.lastRevealed);
        if (map.lastDiscoveries && map.lastDiscoveries.length && typeof fxDiscoverPlate === "function") fxDiscoverPlate(map.lastDiscoveries[0]);
        if (res.event === "loc" && typeof fxHeroReact === "function") fxHeroReact("discover");
      }
      if (typeof fxHaptic === "function" && res.event !== "combat") fxHaptic("light");
    };
  });
  const exitBtn = host.querySelector("[data-wmexit]");
  if (exitBtn) exitBtn.onclick = () => confirmBox("Выйти с карты мира? Прогресс исследования будет потерян.", () => { worldClose(S); render(); });
}

// Бой-встреча на полной карте мира.
function renderWorldCombat(host) {
  const map = S.worldMap;
  const combat = map.combat;
  const g = S.generals[map.gi];
  const f = factionOf(S);
  const stats = combat.gen, enemy = combat.enemy;
  const skills = generalSkillList(g);
  const potions = S.potions || { hp: 0, mp: 0 };
  const hpPct = Math.max(0, Math.round(stats.hp / stats.maxHp * 100));
  const mpPct = Math.max(0, Math.round(stats.mp / stats.maxMp * 100));
  const ehpPct = Math.max(0, Math.round(enemy.hp / enemy.maxHp * 100));

  host.innerHTML = `
    <div class="cb-top" style="--fc:${f.color}">
      <button class="cb-flee" data-wmflee="1">🏃 Отступить</button>
      <div class="cb-room">🌍 Карта мира · Встреча</div>
    </div>
    <div class="cb-arena cb-arena-bg">
      ${battleBgHTML("wild", S.weather)}
      <div class="cb-side cb-gen">
        <div class="cb-portrait">${generalPortraitSVG(g.faction || S.faction, { common: 1, rare: 2, epic: 3 }[g.rarity] || 1, g.name)}</div>
        <div class="cb-name">${g.name} · ур.${g.lvl}</div>
        <div class="cb-bar"><div class="cb-hp" style="width:${hpPct}%"></div><span>❤️ ${stats.hp}/${stats.maxHp}</span></div>
        ${(stats.luck || 0) > 0 || (stats.morale || 0) > 0 ? `<div class="cb-lm" title="Удача / Боевой дух">🍀 ${Math.round((stats.luck||0)*100)}% · 💪 ${Math.round((stats.morale||0)*100)}%</div>` : ""}
        <div class="cb-bar"><div class="cb-mp" style="width:${mpPct}%"></div><span>🔷 ${stats.mp}/${stats.maxMp}</span></div>
        <div class="cb-buffs">${(stats.buffs || []).map(b => `<span class="cb-buff" title="ещё ${b.turns} х.">${b.icon}</span>`).join("")}${stats.defending ? `<span class="cb-buff">🛡️</span>` : ""}</div>
      </div>
      <div class="cb-vs">⚔️</div>
      <div class="cb-side cb-enemy ${enemy.boss ? "boss" : ""}">
        <div class="cb-portrait big">${enemy.icon}</div>
        <div class="cb-name">${enemy.name}${enemy.boss ? " 👑" : ""}</div>
        <div class="cb-bar"><div class="cb-ehp" style="width:${ehpPct}%"></div><span>❤️ ${enemy.hp}/${enemy.maxHp}</span></div>
        <div class="cb-estats">⚔️ ${enemy.atk} · 🛡️ ${enemy.def}</div>
      </div>
    </div>
    <div class="cb-actions">
      <button class="btn primary" data-wmca="attack">⚔️ Атака</button>
      <button class="btn ghost" data-wmca="defend">🛡️ Защита <small>+10🔷</small></button>
      <button class="btn ghost" data-wmpot="hp" ${(potions.hp || 0) > 0 ? "" : "disabled"}>🧪 HP ×${potions.hp || 0}</button>
      <button class="btn ghost" data-wmpot="mp" ${(potions.mp || 0) > 0 ? "" : "disabled"}>🔷 MP ×${potions.mp || 0}</button>
    </div>
    <div class="cb-skills">
      ${skills.map(sk => `
        <button class="cb-skill t-${sk.type}" data-wmskill="${sk.id}" ${stats.mp >= sk.mp ? "" : "disabled"} title="${sk.desc}">
          <span class="csk-icon">${sk.icon}</span>
          <span class="csk-name">${sk.name}</span>
          <span class="csk-mp">🔷${sk.mp}</span>
        </button>`).join("")}
    </div>
    <div class="cb-log">
      ${(combat.log || []).slice(-9).map(l => `<div class="cb-log-line ${l.who}">${l.text}</div>`).join("")}
    </div>`;

  host.querySelector("[data-wmflee]").onclick = () => { worldCombatAction(S, "flee"); render(); };
  if (typeof maybeBossIntro === "function") maybeBossIntro(combat);
  /* v6.4: обёртка боя карты мира — звук/хаптик/добивание */
  const wmRun = (fn) => {
    const m0 = S.worldMap;
    const cb0 = m0 ? m0.combat : null;
    const ehp0 = cb0 && cb0.enemy ? cb0.enemy.hp : 0;
    const ghp0 = cb0 && cb0.gen ? cb0.gen.hp : 0;
    const res = fn();
    if (!res.ok) { toast(res.why); return; }
    render();
    const m1 = S.worldMap;
    const cb1 = m1 ? m1.combat : null;
    const dealt = Math.max(0, ehp0 - (cb1 && cb1.enemy ? cb1.enemy.hp : 0));
    const taken = Math.max(0, ghp0 - (cb1 && cb1.gen ? cb1.gen.hp : 0));
    const critHit = !!(cb1 && cb1.log && cb1.log.length && /крит/i.test(cb1.log[cb1.log.length - 1].text || ""));
    if (typeof Snd !== "undefined") {
      if (dealt > 0) { if (critHit) Snd.crit(); else Snd.hit(); }
      else if (taken > 0) Snd.hurt();
      if (dealt > 0 && cb1 && cb1.enemy && cb1.enemy.hp <= 0 && typeof fxFinisher === "function") fxFinisher(host);
    }
    if (typeof fxHaptic === "function") fxHaptic(dealt > 0 ? (critHit ? "heavy" : "light") : taken > 0 ? "medium" : "soft");
  };
  host.querySelectorAll("[data-wmca]").forEach(b => b.onclick = () => wmRun(() => worldCombatAction(S, b.dataset.wmca)));
  host.querySelectorAll("[data-wmskill]").forEach(b => b.onclick = () => wmRun(() => worldCombatAction(S, "skill", { skillId: b.dataset.wmskill })));
  host.querySelectorAll("[data-wmpot]").forEach(b => b.onclick = () => wmRun(() => worldCombatAction(S, "potion", { potionId: b.dataset.wmpot })));
}

// Итог полной карты мира (выход найден / генерал пал).
function renderWorldResult(host) {
  const map = S.worldMap;
  const g = S.generals[map.gi];
  const f = factionOf(S);
  const win = map.result === "win";
  const r = map.rewards;

  let rewardHtml = "";
  if (win && r) {
    const art = r.artifact ? ARTIFACTS.find(x => x.id === r.artifact) : null;
    const eq = r.equip ? EQUIP_ITEMS.find(x => x.id === r.equip) : null;
    rewardHtml = `
      <div class="dr-rewards">
        <div class="dr-row">💰 Золото: <b>+${r.gold}</b></div>
        <div class="dr-row">✨ Опыт: <b>+${r.xp}</b> · теперь ур. ${g.lvl}</div>
        <div class="dr-row">👹 Убито врагов: <b>${map.kills || 0}</b> · 🏆 Локаций: <b>${map.locsCleared || 0}</b> · 🧭 Шагов: <b>${map.explored || 0}</b></div>
        ${Object.entries(r.potions || {}).map(([k, v]) => `<div class="dr-row">${k === "hp" ? "🧪" : "🔷"} Зелья: <b>+${v}</b></div>`).join("")}
        ${art ? `<div class="dr-row dr-rare" style="color:${RARITY_COLOR[art.rarity]}">🏺 Артефакт: <b>${art.name}</b></div>` : ""}
        ${eq ? `<div class="dr-row dr-equip">⚔️ Снаряжение: <b>${eq.icon} ${eq.name}</b> — в сумке</div>` : ""}
      </div>`;
  } else if (map.result === "lose") {
    rewardHtml = `<div class="dr-msg fail">💀 ${g.name} пал на карте мира. Награды потеряны. Воскресить можно в Зале генералов за золото.</div>`;
  }

  host.innerHTML = `
    <div class="dr-screen ${win ? "win" : "fail"}" style="--fc:${f.color}">
      <div class="dr-art art-result">${win ? resultArtHTML(true, "🏆") : resultArtHTML(false, "💀")}</div>
      <div class="dr-title">${win ? "Выход найден!" : "Поражение"}</div>
      <div class="dr-sub">🌍 Полноценная карта мира</div>
      ${rewardHtml}
      <div class="dr-actions">
        <button class="btn primary" data-wmclose="1">Завершить</button>
      </div>
    </div>`;

  host.querySelector("[data-wmclose]").onclick = () => { worldClose(S); render(); };
}

/* ---------- Карта приключений (adventure.js) ---------- */

// Открыть постоянную карту приключений (генерируется один раз, живёт в Save).
function openAdventure() {
  if (S.dungeon && !S.dungeon.over) return toast("Генерал в подземелье");
  if (S.worldMap) return toast("Сначала завершите карту мира");
  if (S.dungeonMap) return toast("Сначала завершите пространственную карту");
  if (!S.adventure) {
    const res = genAdventure(S);
    if (!res.ok) return toast(res.why);
    toast("🗺️ Карта приключений создана! Столица ждёт героя.");
  }
  advOpen = true;
  render();
}

function advStopWalk() {
  if (advWalkTimer) { clearInterval(advWalkTimer); advWalkTimer = null; }
  advHeroAnim.moving = false;
}

/* Подгонка канваса под ширину обёртки: ~12 тайлов по горизонтали, 10 по вертикали. */
function advFitCanvas(cv, a, heroColor) {
  const wrap = cv.parentElement;
  const wpx = Math.max(240, Math.floor(wrap.clientWidth || 360));
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const cssTs = Math.min(wpx / 12, 52);
  const viewW = Math.max(8, Math.floor(wpx / cssTs));
  const viewH = 10;
  const cssW = viewW * cssTs, cssH = viewH * cssTs;
  cv.width = Math.round(cssW * dpr);
  cv.height = Math.round(cssH * dpr);
  cv.style.width = cssW + "px";
  cv.style.height = cssH + "px";
  advViewOpts = { ts: cv.width / viewW, viewW, viewH, heroColor, _wpx: wpx };
}

/* Цель камеры: герой в центре, с зажимом по краям карты. */
function advCamTarget(a) {
  const o = advViewOpts;
  if (!o || !a) return null;
  return {
    tx: Math.max(0, Math.min(a.w - o.viewW, a.heroX + 0.5 - o.viewW / 2)),
    ty: Math.max(0, Math.min(a.h - o.viewH, a.heroY + 0.5 - o.viewH / 2)),
  };
}
function advCamSnap(a) {
  const t = advCamTarget(a);
  if (t) { advCamX = t.tx; advCamY = t.ty; }
}

/* Кадр: ресайз при необходимости, камера за героем, отрисовка. */
function advDrawFrame(cv, a) {
  const wrap = cv.parentElement;
  if (wrap && advViewOpts && Math.floor(wrap.clientWidth || 360) !== advViewOpts._wpx) {
    advFitCanvas(cv, a, advViewOpts.heroColor); // поворот/ресайз окна
  }
  const o = advViewOpts;
  if (!o) return;
  const t = advCamTarget(a);
  if (t) {
    if (Math.abs(t.tx - advCamX) > 6 || Math.abs(t.ty - advCamY) > 6) { advCamX = t.tx; advCamY = t.ty; } // телепорт — мгновенно
    else if (document.hidden) { advCamX = t.tx; advCamY = t.ty; } // в скрытой вкладке без плавности
    else { advCamX += (t.tx - advCamX) * 0.16; advCamY += (t.ty - advCamY) * 0.16; }
  }
  advMapDraw(cv, a, {
    ts: o.ts, camX: advCamX, camY: advCamY, viewW: o.viewW, viewH: o.viewH,
    time: performance.now(),
    hero: { x: a.heroX, y: a.heroY, moving: advHeroAnim.moving, dir: advHeroAnim.dir, color: o.heroColor },
  });
}

/* Цикл requestAnimationFrame + fallback: в скрытой вкладке rAF троттлится,
   поэтому раз в секунду дорисовываем через setInterval (Telegram-мини-апп может уйти в фон). */
function advStartLoop() {
  if (advRafId == null) {
    const step = () => {
      advRafId = null;
      const cv = advCvEl, a = S.adventure;
      if (!advOpen || !a || a.combat || !cv || !cv.isConnected) return; // экран ушёл — стоп
      advDrawFrame(cv, a);
      advRafId = requestAnimationFrame(step);
    };
    advRafId = requestAnimationFrame(step);
  }
  if (advFallbackId == null) {
    advFallbackId = setInterval(() => {
      const cv = advCvEl, a = S.adventure;
      const alive = advOpen && a && !a.combat && cv && cv.isConnected;
      if (!alive) return;
      if (document.hidden) advDrawFrame(cv, a);       // фон: рисуем раз в секунду
      else if (advRafId == null) advStartLoop();      // вкладку вернули — перезапустить rAF
    }, 1000);
  }
}

// Авто-прохождение: герой идёт по пути шаг за шагом; стоп на бою, городе и нехватке энергии.
function advWalkTo(x, y) {
  const res = advPath(S, x, y);
  if (!res.ok) return toast(res.why);
  advStopWalk();
  let i = 0;
  advHeroAnim.moving = true;
  advWalkTimer = setInterval(() => {
    if (!S.adventure || !advOpen || i >= res.path.length) { advStopWalk(); render(); return; }
    const p = res.path[i++];
    const cur = S.adventure;
    if (p.x > cur.heroX) advHeroAnim.dir = 1;
    else if (p.x < cur.heroX) advHeroAnim.dir = -1;
    const r = advStep(S, p.x, p.y);
    if (!r.ok) { advStopWalk(); if (r.why) toast(r.why); render(); return; }
    if (r.event === "combat") { advStopWalk(); toast(`⚔️ ${r.enemy.name}!`); render(); return; }
    if (r.event === "town") { advStopWalk(); render(); return; }
    if (r.text) toast(r.text);
    render();
  }, 240);
}

// Одна клетка карты приключений.
// Панель города (пока герой стоит в городе): отдых, смена героя, найм войск.
function advTownPanel(a) {
  const town = advTownAt(a, a.heroX, a.heroY);
  if (!town) return "";
  const wi = advWeekInfo(a);
  const fac = town.faction === "free" ? null : factionById(town.faction);
  const units = advTownUnits(a, town).map(uid => unitDef(uid)).filter(Boolean);
  const mult = town.faction === "free" ? 1.25 : 1;
  const r = rates(S);
  const pop = armyPop(S);
  const others = S.generals.map((g2, gi2) => ({ g: g2, gi: gi2 })).filter(x => x.g.alive && x.gi !== a.heroGi);
  return `
    <div class="adv-town" style="--fc:${fac ? fac.color : "#38bdf8"}">
      <div class="adv-town-head">🏰 <b>${town.name}</b>${fac ? ` · ${fac.name}` : " · вольный город"} · 💰${town.income}/нед · 📅 неделя ${wi.week} (ещё ${wi.daysLeft} дн.)</div>
      <div class="adv-town-row">
        <button class="btn ghost sm" data-advrest="1">💚 Отдохнуть (полное HP)</button>
        ${others.map(({ g, gi: gi2 }) => `<button class="btn ghost sm" data-advswitch="${gi2}">🎖️ ${g.name}</button>`).join("")}
      </div>
      <div class="adv-hire-title">⚔️ Найм войск${town.faction === "free" ? " (наёмники +25% к цене)" : ""} · 👥 Население ${pop}/${r.popCap}</div>
      <div class="adv-hire-n">
        ${[1, 5, 10].map(n => `<button class="adv-nbtn ${advHireN === n ? "on" : ""}" data-advn="${n}">×${n}</button>`).join("")}
      </div>
      <div class="adv-hire-list">
        ${units.map(u => {
          const cost = Object.entries(u.cost).map(([k, v]) => `${RES_ICON[k] || ""}${Math.ceil(v * mult) * advHireN}`).join(" ");
          const can = canAfford(S, Object.fromEntries(Object.entries(u.cost).map(([k, v]) => [k, Math.ceil(v * mult) * advHireN]))) && pop + u.cap * advHireN <= r.popCap;
          return `
          <div class="adv-unit">
            <span class="adv-unit-icon">${u.cls === "inf" ? "🪖" : u.cls === "cav" ? "🐎" : "🐉"}</span>
            <div class="adv-unit-info"><b>${u.name}</b><span>⚔️${u.atk} 🛡️${u.def} · в армии: ${S.army[u.id] || 0}</span></div>
            <span class="adv-unit-cost">${cost}</span>
            <button class="btn primary sm" data-advhire="${u.id}" ${can ? "" : "disabled"}>Нанять</button>
          </div>`;
        }).join("")}
      </div>
    </div>`;
}

// Экран постоянной карты приключений.
function renderAdventure(host) {
  const a = S.adventure;
  if (!a) { advOpen = false; return; }
  if (a.combat) { renderAdventureCombat(host); return; }
  let g = S.generals[a.heroGi];
  if (!g || !g.alive) {
    const next = (S.generals || []).findIndex(x => x.alive);
    if (next < 0) { advOpen = false; advStopWalk(); toast("Нет живых генералов"); return; }
    a.heroGi = next;
    a.heroHp = generalCombatStats(S, S.generals[next]).maxHp;
    g = S.generals[next];
  }
  const f = factionOf(S);
  const cs = generalCombatStats(S, g);
  const wi = advWeekInfo(a);

  let cells = "";

  host.innerHTML = `
    <div class="wm-head" style="--fc:${f.color}">
      <div class="wm-title">🗺️ Карта приключений · ${g.name}</div>
      <div class="wm-hud">
        <span class="wm-hud-item" title="Энергия на шаги">⚡ ${S.energy || 0}</span>
        <span class="wm-hud-item" title="HP героя">❤️ ${a.heroHp || 0}/${cs.maxHp}</span>
        <span class="wm-hud-item" title="Золото">💰 ${S.res.gold || 0}</span>
        <span class="wm-hud-item" title="Недельный цикл">📅 нед. ${wi.week} · ${wi.daysLeft} дн.</span>
        <span class="wm-hud-item" title="Города">🏰 ${a.towns.filter(t => t.discovered).length}/${a.towns.length}</span>
        <span class="wm-hud-item" title="Шахты игрока">⛏️ ${a.captured || 0}</span>
        <span class="wm-hud-item" title="Убито монстров">👹 ${a.kills || 0}</span>
        <button class="btn ghost sm" data-advexit="1">🏳️ Выйти</button>
      </div>
      <div class="wm-sub">Постоянный мир: тапайте по карте — герой идёт сам. Шахты копят добычу еженедельно, города дают доход и нанимают войска, бродячие чудовища растут каждую неделю. Туман войны раскрывается по мере исследования.</div>
    </div>
    <div class="adv-map-wrap"><canvas class="adv-map-canvas" id="advCanvas"></canvas></div>
    ${advTownPanel(a)}
    <div class="wm-log">${(a.log || []).slice(-8).map(l => `<div class="wm-log-line ${l.who}">${l.text}</div>`).join("")}</div>`;

  const cv = host.querySelector(".adv-map-canvas");
  if (cv) {
    advCvEl = cv;
    advFitCanvas(cv, a, f.color);
    advCamSnap(a);
    cv.addEventListener("click", (ev) => {
      // advViewOpts не несёт камеру — передаём текущие advCamX/advCamY явно
      const p = advMapTileXY(cv, a, ev, Object.assign({}, advViewOpts, { camX: advCamX, camY: advCamY }));
      if (!p) return;
      const x = p.x, y = p.y;
      if (x === a.heroX && y === a.heroY) return;
      if (Math.abs(x - a.heroX) + Math.abs(y - a.heroY) === 1) {
        advStopWalk();
        advHeroAnim.dir = x > a.heroX ? 1 : x < a.heroX ? -1 : advHeroAnim.dir;
        const r = advStep(S, x, y);
        if (!r.ok) return toast(r.why);
        if (r.event === "combat") toast(`⚔️ ${r.enemy.name}!`);
        else if (r.text) toast(r.text);
        else if (r.event === "town") toast(`🏰 ${r.town.name} — отдых и найм`);
        render();
      } else {
        advWalkTo(x, y);
      }
    });
    advStartLoop();
  }
  const restBtn = host.querySelector("[data-advrest]");
  if (restBtn) restBtn.onclick = () => { const r = advTownAction(S, "rest"); if (r.ok) { toast("💚 Герой отдохнул"); render(); } else toast(r.why); };
  host.querySelectorAll("[data-advswitch]").forEach(b => b.onclick = () => { const r = advTownAction(S, "switch", { gi: +b.dataset.advswitch }); if (r.ok) { toast("🎖️ Герой сменился"); render(); } else toast(r.why); });
  host.querySelectorAll("[data-advn]").forEach(b => b.onclick = () => { advHireN = +b.dataset.advn; render(); });
  host.querySelectorAll("[data-advhire]").forEach(b => b.onclick = () => {
    const r = advTownAction(S, "hire", { uid: b.dataset.advhire, n: advHireN });
    if (r.ok) { toast(`⚔️ Нанято ×${r.n}`); render(); } else toast(r.why);
  });
  host.querySelector("[data-advexit]").onclick = () => { advStopWalk(); advOpen = false; render(); };
}

// Бой на карте приключений.
function renderAdventureCombat(host) {
  const a = S.adventure;
  const combat = a.combat;
  const g = S.generals[a.heroGi];
  const f = factionOf(S);
  const stats = combat.gen, enemy = combat.enemy;
  const skills = (typeof generalSkillList === "function") ? generalSkillList(g) : [];
  const potions = S.potions || { hp: 0, mp: 0 };
  const hpPct = Math.max(0, Math.round(stats.hp / stats.maxHp * 100));
  const mpPct = Math.max(0, Math.round(stats.mp / stats.maxMp * 100));
  const ehpPct = Math.max(0, Math.round(enemy.hp / enemy.maxHp * 100));

  host.innerHTML = `
    <div class="cb-top" style="--fc:${f.color}">
      <button class="cb-flee" data-advflee="1">🏃 Отступить</button>
      <div class="cb-room">🗺️ Карта приключений · Бой</div>
    </div>
    <div class="cb-arena cb-arena-bg">
      ${battleBgHTML("wild", S.weather)}
      <div class="cb-side cb-gen">
        <div class="cb-portrait">${generalPortraitSVG(g.faction || S.faction, { common: 1, rare: 2, epic: 3 }[g.rarity] || 1, g.name)}</div>
        <div class="cb-name">${g.name} · ур.${g.lvl}</div>
        <div class="cb-bar"><div class="cb-hp" style="width:${hpPct}%"></div><span>❤️ ${stats.hp}/${stats.maxHp}</span></div>
        ${(stats.luck || 0) > 0 || (stats.morale || 0) > 0 ? `<div class="cb-lm" title="Удача / Боевой дух">🍀 ${Math.round((stats.luck||0)*100)}% · 💪 ${Math.round((stats.morale||0)*100)}%</div>` : ""}
        <div class="cb-bar"><div class="cb-mp" style="width:${mpPct}%"></div><span>🔷 ${stats.mp}/${stats.maxMp}</span></div>
        <div class="cb-buffs">${(stats.buffs || []).map(b => `<span class="cb-buff" title="ещё ${b.turns} х.">${b.icon}</span>`).join("")}${stats.defending ? `<span class="cb-buff">🛡️</span>` : ""}</div>
      </div>
      <div class="cb-vs">⚔️</div>
      <div class="cb-side cb-enemy ${enemy.boss ? "boss" : ""}">
        <div class="cb-portrait big">${enemy.icon}</div>
        <div class="cb-name">${enemy.name}${enemy.boss ? " 👑" : ""}${enemy.count > 1 ? ` ×${enemy.count}` : ""}</div>
        <div class="cb-bar"><div class="cb-ehp" style="width:${ehpPct}%"></div><span>❤️ ${enemy.hp}/${enemy.maxHp}</span></div>
        <div class="cb-estats">⚔️ ${enemy.atk} · 🛡️ ${enemy.def}</div>
      </div>
    </div>
    <div class="cb-actions">
      <button class="btn primary" data-advca="attack">⚔️ Атака</button>
      <button class="btn ghost" data-advca="defend">🛡️ Защита <small>+10🔷</small></button>
      <button class="btn ghost" data-advpot="hp" ${(potions.hp || 0) > 0 ? "" : "disabled"}>🧪 HP ×${potions.hp || 0}</button>
      <button class="btn ghost" data-advpot="mp" ${(potions.mp || 0) > 0 ? "" : "disabled"}>🔷 MP ×${potions.mp || 0}</button>
    </div>
    <div class="cb-skills">
      ${skills.map(sk => `
        <button class="cb-skill t-${sk.type}" data-advskill="${sk.id}" ${stats.mp >= sk.mp ? "" : "disabled"} title="${sk.desc}">
          <span class="csk-icon">${sk.icon}</span>
          <span class="csk-name">${sk.name}</span>
          <span class="csk-mp">🔷${sk.mp}</span>
        </button>`).join("")}
    </div>
    <div class="cb-log">
      ${(combat.log || []).slice(-9).map(l => `<div class="cb-log-line ${l.who}">${l.text}</div>`).join("")}
    </div>`;

  host.querySelector("[data-advflee]").onclick = () => { const r = advCombatAction(S, "flee"); if (!r.ok) toast(r.why); advStopWalk(); render(); };
  if (typeof maybeBossIntro === "function") maybeBossIntro(combat);
  host.querySelectorAll("[data-advca]").forEach(b => b.onclick = () => {
    const r = advCombatAction(S, b.dataset.advca);
    if (!r.ok) toast(r.why);
    else { if (r.event === "combatWin") toast("🏆 Победа!"); else if (r.event === "combatLose") toast("💀 Отступление в город…"); render(); }
  });
  host.querySelectorAll("[data-advskill]").forEach(b => b.onclick = () => { const r = advCombatAction(S, "skill", { skillId: b.dataset.advskill }); if (!r.ok) toast(r.why); else render(); });
  host.querySelectorAll("[data-advpot]").forEach(b => b.onclick = () => { const r = advCombatAction(S, "potion", { potionId: b.dataset.advpot }); if (!r.ok) toast(r.why); else render(); });
}

/* ---------- Модалки ---------- */

function renderModals() {
  const root = $("#modal-root");
  if (!root) return;
  root.innerHTML = "";
  if (formation) root.appendChild(formationModal());
  else if (selBuilding) root.appendChild(buildingModal(selBuilding));
  else if (selGeneral != null) root.appendChild(generalModal(selGeneral));
  else if (showResDetail) root.appendChild(resDetailModal());
  else if (trainModal) root.appendChild(trainModalEl());
  else if (dungeonPick) root.appendChild(dungeonPickerModal());
  else if (journeyPick) root.appendChild(journeyPickerModal());
  else if (spatialPick) root.appendChild(spatialPickerModal());
  else if (worldPick) root.appendChild(worldPickerModal());

  // клик по фону — закрыть
  $$("#modal-root .modal-wrap").forEach(w => {
    w.addEventListener("click", (e) => { if (e.target === w) closeModal(); });
  });
  root.querySelectorAll("[data-close]").forEach(b => b.onclick = closeModal);
}

function modalWrap(inner, cls = "") {
  const w = document.createElement("div");
  w.className = "modal-wrap";
  w.innerHTML = `<div class="modal ${cls}">${inner}</div>`;
  return w;
}

/* ---------- Дом ---------- */

/* Контекстная реплика советника Рэна — реагирует на состояние мира. */
function advisorLine(S) {
  const f = factionOf(S);
  if (S.starving) return "Злаки пусты — без продовольствия армия слабеет. Построй ферму и обеспечишь питание войска!";
  const builtCount = Object.values(S.buildings).filter(l => l > 0).length;
  if (builtCount === 0) return "Столица пуста. Начни с главной резиденции — от неё растёт всё остальное.";
  if (S.generals.length === 0) return "Царство без командира — меч без рукояти. Построй Зал генералов и найми первого воина славы.";
  if (S.build) {
    const b = bDef(S.build.id, S.faction);
    return `Строительство «${b.name}» не закончено. Пока идут работы — усиль войска или изучи новые технологии.`;
  }
  const quests = QUESTS.filter(q => !S.quests[q.id]);
  if (quests.length) return `В свитке есть незавершённые дела: ${quests[0].text}. Награды ждут!`;
  const p = armyPower(S);
  if (p.atk < 500) return "Войска крепнут. Отправь отряд на карту мира — захвати ресурсный пункт и получишь дань.";
  return `Знамя ${f.name} реет над ${f.capital}. Пять следят за тобой, ${S.nickname}.`;
}

function renderHome(host) {
  const f = factionOf(S);
  const now = Date.now();
  const r = rates(S);
  const lvl = playerLevel(S);
  const p = armyPower(S);
  const g = activeGeneral(S);
  const upkeep = totalUpkeep(S);
  const quests = QUESTS.filter(q => !S.quests[q.id]).slice(0, 3);
  const marches = S.marches || [];

  const cityIndicators = [
    { icon: ICON("atk"), label: "Сила армии", val: p.atk },
    { icon: ICON("def"), label: "Защита", val: p.def },
    { icon: ICON("pop"), label: "Население", val: `${armyPop(S)}/${r.popCap}` },
    { icon: ICON("upkeep"), label: "Содержание", val: `−${upkeep}/ч` },
  ];

  host.innerHTML = `
    <section class="home-hero" style="--fc:${f.color}">
      <div class="capital-art">${typeof artImg === "function" ? artImg("cap_" + S.faction, capitalArtSVG(S.faction), "", true) : capitalArtSVG(S.faction)}</div>
      <div class="hero-glow"></div>
      <div class="hero-scrim"></div>
      <div class="home-hero-info">
        <div class="hh-faction">${f.name}</div>
        <h2 class="hh-capital">${f.capital}</h2>
        <div class="hh-sub">Столица · уровень города ${lvl} · ${playerTitle(lvl)}</div>
        <div class="hh-chips">
          ${cityIndicators.map(c => `<span class="chip">${c.icon} ${c.label}: <b>${c.val}</b></span>`).join("")}
        </div>
        <div class="hh-general">
          ${g ? `${ICON("general")} Генерал столицы: <b>${g.name}</b> «${g.title}»` : `${ICON("general")} <button class="link-btn" data-go="generals">Генерал не назначен — выбрать</button>`}
        </div>
        ${S.starving ? `<div class="hh-warn">⚠️ Голод! Армия без продовольствия слабеет.</div>` : ""}
      </div>
    </section>

    ${weatherEventStrip()}
    ${streakStrip()}
    <section class="panel advisor-strip" style="--fc:${f.color}">
      ${(() => {
        const hm = (typeof heroMood === "function") ? heroMood(S) : "idle";
        const face = (typeof heroFaceSVG === "function") ? heroFaceSVG(S.faction, hm) : protagonistSVG(S.faction);
        return `<div class="advisor-portrait" data-mood="${hm}">${typeof artImg === "function" ? artImg("ren_" + S.faction, face) : face}</div>`;
      })()}
      <div class="advisor-body">
        <div class="advisor-name">Рэн <span>· Связующий Пяти · советник</span></div>
        <div class="advisor-line">${advisorLine(S)}</div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-head">📜 Квесты советника</div>
      ${quests.length ? quests.map(q => `
        <div class="qrow">
          <span>⬜ ${q.text}</span>
          <span class="q-reward">${Object.entries(q.reward).map(([rr, v]) => `${RES_ICON[rr] || ""}${v}`).join(" ")}</span>
        </div>`).join("") : `<p class="empty">Все квесты выполнены! Советник доволен.</p>`}
    </section>

    ${(S.build || S.train || (S.research || []).length || (S.expeditions || []).length || marches.length || S.journey) ? `
    <section class="panel">
      <div class="panel-head">⏳ Очереди и события</div>
      ${S.build ? (() => {
        const b = bDef(S.build.id, S.faction);
        return `<div class="queue-card"><b>🔨 ${b.name}</b> → ур. ${bLevel(S, S.build.id) + 1} ${progressHTML(S.build, now)}</div>`;
      })() : ""}
      ${S.train ? (() => {
        const u = unitDef(S.train.uid);
        return `<div class="queue-card"><b>⚔️ ${u.name} ×${S.train.count}</b> ${progressHTML(S.train, now)}</div>`;
      })() : ""}
      ${(S.research || []).map(a => {
        const t = techDef(a.id);
        return `<div class="queue-card"><b>📚 ${t.name}</b> ${progressHTML(a, now)}</div>`;
      }).join("")}
      ${(S.expeditions || []).map(e => `<div class="queue-card"><b>🏕️ Экспедиция (${e.minutes} мин)</b> ${progressHTML(e, now)}</div>`).join("")}
      ${marches.map(m => {
        const o = objById(S, m.targetId);
        const a = ACTIONS[m.action] || { icon: "⚔️", name: m.action };
        return `<div class="queue-card march-card"><b>${a.icon} Марш: ${a.name}</b> → ${o ? o.name : "?"} ${progressHTML(m, now)}</div>`;
      }).join("")}
      ${S.journey ? (() => {
        const g = S.generals[S.journey.gi];
        const o = objById(S, S.journey.toId);
        return `<div class="queue-card journey-card"><b>🐎 Странствие: ${g ? g.name : "Генерал"}</b> → ${o ? o.name : "?"} ${progressHTML(S.journey, now)}</div>`;
      })() : ""}
    </section>` : ""}

    <section class="panel">
      <div class="panel-head">${f.energyIcon} Расовые способности</div>
      <div class="ability-row">
        ${f.abilities.map(a => {
          const can = canUseAbility(S, a.id).ok;
          const active = S.buff && S.buff.id === a.id;
          return `<button class="ability-btn ${active ? "active" : ""} ${can ? "" : "dis"}" data-ab="${a.id}" style="--fc:${f.color}">
            <span class="ab-icon">${a.icon === "🌫️" ? ICON("fog") : a.icon}</span>
            <span class="ab-name">${a.name}</span>
            <span class="ab-cost">⚡${a.energy}</span>
          </button>`;
        }).join("")}
      </div>
    </section>

    <section class="panel season-panel" data-season="1">
      <div class="panel-head">🌗 ${(() => { const si = ensureSeason(S); return `${si.name} · осталось ${si.daysLeft} дн.`; })()}</div>
      ${artImg("seas_banner", "", "art-season")}
      <p class="empty">Сезонный титул: <b>«${(() => { const si = ensureSeason(S); return si.title; })()}»</b>. По итогам сезона вы получите награду по силе${S.season && S.season.claimed ? " — <b>уже получена</b> ✅" : "."}</p>
      ${S.season && !S.season.claimed ? `<button class="btn primary sm" data-seasonclaim="1">🎁 Забрать награду сезона</button>` : ""}
      ${S.seasonTitles && S.seasonTitles.length ? `<p class="empty">🏅 Титулы сезонов: ${S.seasonTitles.join(", ")}</p>` : ""}
    </section>

    <section class="panel">
      <div class="panel-head">⚡ Быстрые действия</div>
      <div class="qgroup"><div class="qgroup-head">Замок и армия</div>
      <div class="quick-grid">
        <button class="quick-btn" data-go="castle">🔨<span>Строить</span></button>
        <button class="quick-btn" data-go="army">🎯<span>Тренировать</span></button>
        <button class="quick-btn" data-go="army">⚔️<span>Армия</span></button>
        <button class="quick-btn" data-go="generals">🎖️<span>Генералы</span></button>
        <button class="quick-btn" data-go="defense">🛡️<span>Оборона</span></button>
        <button class="quick-btn" data-go="forge">⚒️<span>Кузница</span></button>
      </div></div>
      <div class="qgroup"><div class="qgroup-head">Мир и разведка</div>
      <div class="quick-grid">
        <button class="quick-btn" data-go="world">🗺️<span>Карта мира</span></button>
        <button class="quick-btn" data-go="social">📜<span>События</span></button>
        <button class="quick-btn" data-go="spies">🕵️<span>Шпионы</span></button>
        <button class="quick-btn" data-go="diplomacy">⚖️<span>Дипломатия</span></button>
        <button class="quick-btn" data-go="worldboss">🌋<span>Мир. босс</span></button>
        <button class="quick-btn" data-go="market">🏦<span>Рынок</span></button>
      </div></div>
      <div class="qgroup"><div class="qgroup-head">Сражения и слава</div>
      <div class="quick-grid">
        <button class="quick-btn" data-go="arena">🏟️<span>Арена</span></button>
        <button class="quick-btn" data-go="party">🎒<span>Рейд-отряд</span></button>
        <button class="quick-btn" data-go="duels">⚔️<span>Дуэли</span></button>
        <button class="quick-btn" data-go="hall">🏆<span>Зал славы</span></button>
        <button class="quick-btn" data-go="campaign">📜<span>Кампания${(typeof campaignState === "function" && campaignState(S).done.length) ? ` (${campaignState(S).done.length}/${(typeof CAMPAIGN !== "undefined" ? CAMPAIGN.length : 0)})` : ""}</span></button>
        <button class="quick-btn" data-go="dragons">🐲<span>Логово</span></button>
      </div></div>
      <div class="qgroup"><div class="qgroup-head">Хозяйство и досуг</div>
      <div class="quick-grid">
        <button class="quick-btn" data-go="fishing">🎣<span>Рыбалка</span></button>
        <button class="quick-btn" data-go="alchemy">⚗️<span>Алхимия</span></button>
        <button class="quick-btn" data-go="mounts">🐎<span>Снаряды</span></button>
        <button class="quick-btn" data-go="council">📯<span>Совет</span></button>
        <button class="quick-btn" data-chronicle="1">📖<span>Летопись${(S.chronicle || []).length ? ` (${Math.min(S.chronicle.length, 99)})` : ""}</span></button>
      </div></div>
    </section>

    <section class="panel">
      <div class="panel-head">📰 Военные события</div>
      ${marches.length ? marches.map(m => {
        const o = objById(S, m.targetId);
        return `<div class="event-row">🚩 Армия в пути к «${o ? o.name : "?"}» — прибытие через ${fmtTime(m.endTime - now)}</div>`;
      }).join("") : ""}
      ${S.captured.length ? `<div class="event-row">🚩 Захвачено объектов: ${S.captured.length}</div>` : ""}
      ${!marches.length && !S.captured.length ? `<p class="empty">Пока тихо. Отправь армию на карту мира — события появятся здесь.</p>` : ""}
    </section>`;

  host.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { screen = b.dataset.go; prevScreen = screen === "campaign" ? null : prevScreen; render(); });
  const chrBtn = host.querySelector("[data-chronicle]");
  if (chrBtn) chrBtn.onclick = () => { if (typeof openChronicle === "function") openChronicle(); };
  const scBtn = host.querySelector("[data-seasonclaim]");
  if (scBtn) scBtn.onclick = () => {
    const res = claimSeasonReward(S);
    toast(res.ok ? `🎁 Сезонная награда: 💰${[500,1500,4000,10000][res.tier]} + титул «${res.title}»!` : res.why);
    render();
  };
  host.querySelectorAll("[data-ab]").forEach(btn => {
    btn.onclick = () => {
      const res = activateAbility(S, btn.dataset.ab);
      if (res.ok) { toast(`${res.a.icon} ${res.a.name} активирована!`); render(); }
      else toast(res.why);
    };
  });
}

/* ---------- Замок ---------- */

function renderCastle(host) {
  const f = factionOf(S);
  host.innerHTML = `
    <div class="subtabs">
      <button class="subtab ${castleTab === "twwk" ? "act" : ""}" data-ct="twwk">🏰 Замок</button>
      <button class="subtab ${castleTab === "city" ? "act" : ""}" data-ct="city">🏙️ Город</button>
      <button class="subtab ${castleTab === "grid" ? "act" : ""}" data-ct="grid">🏛️ Эпоха</button>
      <button class="subtab ${castleTab === "research" ? "act" : ""}" data-ct="research">📚 Наука</button>
    </div>
    <div id="castle-body"></div>`;

  host.querySelectorAll("[data-ct]").forEach(b => b.onclick = () => { castleTab = b.dataset.ct; render(); });

  const body = $("#castle-body");
  if (castleTab === "twwk" && typeof renderTWWKCastle === "function") renderTWWKCastle(body);
  else if (castleTab === "city") renderCastleCity(body);
  else if (castleTab === "grid" && typeof renderCityGrid === "function") renderCityGrid(body);
  else renderResearch(body);
}

function renderCastleCity(body) {
  const f = factionOf(S);
  const built = Object.values(S.buildings).filter(l => l > 0).length;
  const total = allBuildings(S.faction).length;
  const guildLvl = bLevel(S, "mage_guild");

  body.innerHTML = `
    <section class="panel city-panel">
      <div class="panel-head">🏯 ${f.capital} <span class="head-note">построек: ${built}/${total}</span></div>
      <div id="town-map-host"></div>
      <p class="city-hint">Ратуша — в центре города. Нажми на зелёный участок, чтобы построить, на постройку — чтобы снести. Ниже — хозяйственные постройки и гильдия магии.</p>
    </section>

    <section class="panel">
      <div class="panel-head">🏗️ Все постройки</div>
      <div class="bgrid">
        ${allBuildings(S.faction).map(b => {
          const lvl = bLevel(S, b.id);
          const c = canBuild(S, b.id);
          const cost = c.ok ? c.cost : costFor(b, Math.min(lvl + 1, b.max));
          return `<div class="bcard ${lvl ? "built" : ""}" data-bcard="${b.id}">
            <div class="bc-top"><span class="bc-icon">${artImg("build_" + b.id, b.icon)}</span><b>${b.name}</b><span class="bc-lvl">${lvl ? "ур. " + lvl : "не построено"}</span></div>
            <div class="bc-desc">${b.desc || ""}</div>
            ${lvl < b.max ? `<div class="bc-cost">${resLine(cost)}</div>
            <button class="btn sm ${c.ok ? "primary" : "ghost dis"}" data-build="${b.id}" ${c.ok ? "" : "disabled"}>
              ${c.ok ? "Строить" : c.why || "Максимум"}
            </button>` : `<div class="bc-cost ok">Максимальный уровень</div>`}
          </div>`;
        }).join("")}
      </div>
    </section>

    <section class="panel">
      <div class="panel-head">🔮 Гильдия магии${guildLvl ? ` <span class="head-note">ур. ${guildLvl}</span>` : ""}</div>
      ${guildLvl > 0 ? `
      <div class="bgrid">
        ${SPELLS.map(sp => {
          const learned = (S.spells || {})[sp.id];
          const lvlOk = guildLvl >= sp.lvl && (!sp.age || (S.age || 1) >= sp.age);
          const cost = spellLearnCost(sp);
          const afford = canAfford(S, cost);
          return `<div class="bcard ${learned ? "built" : ""}">
            <div class="bc-top"><span class="bc-icon">${sp.icon}</span><b>${sp.name}</b><span class="bc-lvl">🔷${sp.mp}</span></div>
            <div class="bc-desc">${sp.desc}</div>
            ${learned ? `<div class="bc-cost ok">✨ Изучено</div>`
              : lvlOk ? `<div class="bc-cost">${resLine(cost)}</div>
                <button class="btn sm ${afford ? "primary" : "ghost dis"}" data-learnspell="${sp.id}" ${afford ? "" : "disabled"}>Изучить</button>`
              : `<div class="bc-cost">🔒 ${sp.age && (S.age || 1) < sp.age ? "Нужна эпоха " + sp.age : "Нужна гильдия ур. " + sp.lvl}</div>`}
          </div>`;
        }).join("")}
      </div>` : `<p class="empty">🔮 Построй Гильдию магии — герои выучат заклинания, и они появятся в боях подземелий (кнопки 🔷 в бою).</p>`}
    </section>`;

  // клик по участку города
  body.querySelectorAll(".city-plot").forEach(g => {
    g.style.cursor = "pointer";
    g.addEventListener("click", () => {
      const bid = g.dataset.b;
      if (bid) { selBuilding = bid; render(); }
    });
  });

  body.querySelectorAll("[data-build]").forEach(btn => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const res = startBuild(S, btn.dataset.build);
      if (res.ok) { toast(`Строительство начато: ${bDef(btn.dataset.build, S.faction).name}`); render(); }
      else toast(res.why);
    };
  });
  body.querySelectorAll("[data-bcard]").forEach(card => {
    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-build]")) return;
      selBuilding = card.dataset.bcard; render();
    });
  });
  body.querySelectorAll("[data-learnspell]").forEach(b => b.onclick = () => {
    const res = learnSpell(S, b.dataset.learnspell);
    if (res.ok) { toast(`✨ ${res.spell.name} изучено!`); render(); }
    else toast(res.why);
  });

  /* Визуальная карта города: ратуша в центре + участки застройки. */
  const tmHost = body.querySelector("#town-map-host");
  if (tmHost && typeof renderTownMap === "function") renderTownMap(tmHost);
}

function buildingModal(bid) {
  const f = factionOf(S);
  const b = bDef(bid, S.faction);
  const lvl = bLevel(S, bid);
  const now = Date.now();
  const c = canBuild(S, bid);
  const nextCost = costFor(b, Math.min(lvl + 1, b.max));
  const isBuilding = S.build && S.build.id === bid;
  const maxed = lvl >= b.max;

  // текущий эффект
  let effectText = b.desc || "—";
  if (b.prod) {
    effectText = Object.entries(b.prod).map(([r, v]) => `+${v * Math.max(lvl, 1)} ${RES_NAME[r]}/час`).join(", ");
    if (lvl === 0) effectText = `При постройке: +${b.prod[Object.keys(b.prod)[0]]}/час`;
  }
  if (b.pop && lvl > 0) effectText = `+${b.pop * lvl} населения`;
  if (b.cap && lvl > 0) effectText = `+${b.cap * lvl} к лимиту ресурсов`;

  const inner = `
    <div class="bm-head" style="--fc:${f.color}">
      <div class="bm-icon">${b.icon}</div>
      <div>
        <div class="bm-name">${b.name}</div>
        <div class="bm-sub">${maxed ? `Максимальный уровень (${lvl})` : `Уровень ${lvl} → ${lvl + 1}`}</div>
      </div>
      <button class="bm-close" data-close="1">✕</button>
    </div>
    <div class="bm-body">
      <div class="bm-effect">${effectText}</div>
      ${isBuilding ? `
        <div class="bm-progress">${progressHTML(S.build, now)}</div>
        <p class="bm-note">🔨 Стройка уже идёт. Дождитесь завершения.</p>` : ""}
      ${!maxed && !isBuilding ? `
        <div class="bm-next">
          <div class="bm-next-title">Следующий уровень</div>
          <div class="bm-cost">${resLine(nextCost)}</div>
          <div class="bm-time">⏱️ ${fmtTime(buildTimeMs(lvl + 1, S))}</div>
          ${c.ok ? `<button class="btn primary big" data-dobuild="${bid}">${lvl === 0 ? "Построить" : "Улучшить"}</button>`
                 : `<div class="bm-why">🔒 ${c.why}</div>`}
        </div>` : ""}
    </div>`;
  const w = modalWrap(inner, "bm-modal");
  setTimeout(() => {
    w.querySelectorAll("[data-dobuild]").forEach(btn => {
      btn.onclick = () => {
        const res = startBuild(S, btn.dataset.dobuild);
        if (res.ok) { toast(`Строительство начато: ${bDef(btn.dataset.dobuild, S.faction).name}`); closeModal(); }
        else { toast(res.why); }
      };
    });
  }, 0);
  return w;
}

/* ---------- Исследования ---------- */

function renderResearch(host) {
  const now = Date.now();
  const slots = researchSlots(S);
  const active = S.research || [];
  const done = S.researchDone || [];

  host.innerHTML = `
    ${featureBanner("ban_research", "Исследования", "🔬")}
    <section class="panel">
      <div class="panel-head">📚 Ячейки исследований: ${active.length}/${slots}</div>
      ${slots === 0 ? `<p class="empty">Построй Академию, чтобы начать исследования.</p>` : ""}
      ${active.map(a => {
        const t = techDef(a.id);
        return `<div class="queue-card"><b>${t.icon} ${t.name}</b> ${progressHTML(a, now)}</div>`;
      }).join("")}
    </section>
    <section class="panel">
      <div class="panel-head">Открытые технологии</div>
      <div class="ulist">
        ${TECHS.filter(t => !done.includes(t.id)).map(t => {
          const c = canResearch(S, t.id);
          return `<div class="urow">
            <div class="ur-icon">${t.icon}</div>
            <div class="ur-info">
              <b>${t.name}</b>
              <div class="ur-sub">${t.desc} · ${Math.round(t.time / 60)} мин</div>
              <div class="ur-cost">${resLine(t.cost)}</div>
            </div>
            <div class="ur-right">
              <button class="btn sm ${c.ok ? "primary" : "ghost dis"}" data-res="${t.id}" ${c.ok ? "" : "disabled"}>
                ${c.ok ? "Изучить" : c.why}
              </button>
            </div>
          </div>`;
        }).join("") || `<p class="empty">Все технологии изучены!</p>`}
      </div>
    </section>`;

  host.querySelectorAll("[data-res]").forEach(btn => {
    btn.onclick = () => {
      const res = startResearch(S, btn.dataset.res);
      if (res.ok) { toast(`Исследование начато: ${techDef(btn.dataset.res).name}`); render(); }
      else toast(res.why);
    };
  });
}

/* ---------- Армия ---------- */

const ARMY_TABS = [
  { id: "all", name: "Все войска" },
  { id: "inf", name: "Пехота" },
  { id: "arch", name: "Стрелки" },
  { id: "cav", name: "Кавалерия" },
  { id: "mag", name: "Магия" },
  { id: "spec", name: "Спец." },
  { id: "garrison", name: "Гарнизон" },
  { id: "marches", name: "В походе" },
  { id: "cards", name: "🎴 Колода" },
];
const SPEC_CLS = ["beast", "scout", "elite", "cart"];

function renderArmy(host) {
  const now = Date.now();
  const p = armyPower(S);
  const r = rates(S);
  const pop = armyPop(S);
  const upkeep = totalUpkeep(S);
  const marches = S.marches || [];
  const myUnits = UNITS.filter(u => u.faction === S.faction || !u.faction);
  const tabCount = (id) => {
    if (id === "all") return myUnits.length;
    if (id === "garrison") return Object.keys(S.garrison || {}).length;
    if (id === "marches") return marches.length;
    if (id === "cards") return Object.keys(S.cards || {}).length;
    if (id === "spec") return myUnits.filter(u => SPEC_CLS.includes(u.cls)).length;
    return myUnits.filter(u => u.cls === id).length;
  };

  host.innerHTML = `
    <section class="army-head">
      <div class="ah-card"><span>⚔️ Атака</span><b>${p.atk}</b></div>
      <div class="ah-card"><span>🛡️ Защита</span><b>${p.def}</b></div>
      <div class="ah-card"><span>👥 Население</span><b>${pop}/${r.popCap}</b></div>
      <div class="ah-card"><span>🍖 Содержание</span><b>−${upkeep}/ч</b></div>
    </section>

    <div class="army-tabs">
      ${ARMY_TABS.map(t => `<button class="chip ${armyTab === t.id ? "act" : ""}" data-at="${t.id}">${t.name} · ${tabCount(t.id)}</button>`).join("")}
    </div>

    <div id="army-body"></div>

    <section class="panel">
      <div class="panel-head">🎖️ Улучшения и экспедиции</div>
      <div class="bgrid">
        ${["atk", "def"].map(stat => {
          const lvl = S.upgrades[stat];
          const c = canUpgrade(S, stat);
          const cost = upgradeCost(stat, lvl);
          return `<div class="bcard built">
            <div class="bc-top"><span class="bc-icon">${stat === "atk" ? "⚔️" : "🛡️"}</span>
            <b>${stat === "atk" ? "Атака войск" : "Защита войск"}</b><span class="bc-lvl">ур. ${lvl}</span></div>
            <div class="bc-desc">+5% к силе за уровень</div>
            <div class="bc-cost">${resLine(cost)}</div>
            <button class="btn sm ${c.ok ? "primary" : "ghost dis"}" data-up="${stat}" ${c.ok ? "" : "disabled"}>
              ${c.ok ? "Улучшить" : c.why}
            </button>
          </div>`;
        }).join("")}
      </div>
      <div class="exp-row">
        ${EXPEDITIONS.map(e => `<button class="btn ghost sm" data-exp="${e.id}">🏕️ ${e.name}</button>`).join("")}
      </div>
      ${(S.expeditions || []).length ? S.expeditions.map(e => `
        <div class="queue-card"><b>🏕️ Экспедиция (${e.minutes} мин)</b> ${progressHTML(e, now)}</div>`).join("") : ""}
    </section>`;

  host.querySelectorAll("[data-at]").forEach(b => b.onclick = () => { armyTab = b.dataset.at; render(); });

  const body = $("#army-body");
  if (armyTab === "garrison") renderGarrison(body);
  else if (armyTab === "marches") renderMarches(body);
  else if (armyTab === "cards" && typeof renderCards === "function") renderCards(body);
  else renderUnitList(body);

  host.querySelectorAll("[data-up]").forEach(btn => {
    btn.onclick = () => {
      const res = upgradeUnit(S, btn.dataset.up);
      if (res.ok) { toast("Улучшение применено"); render(); }
      else toast(res.why);
    };
  });
  host.querySelectorAll("[data-exp]").forEach(btn => {
    btn.onclick = () => {
      const e = EXPEDITIONS.find(x => x.id === btn.dataset.exp);
      confirmBox(`Отправить армию в экспедицию «${e.name}»?`, () => {
        const res = startExpedition(S, btn.dataset.exp);
        if (res.ok) { toast("Экспедиция отправлена"); render(); }
        else toast(res.why);
      });
    };
  });
}

function renderUnitList(body) {
  const myUnits = UNITS.filter(u => u.faction === S.faction || !u.faction)
    .filter(u => armyTab === "all" ? true : armyTab === "spec" ? SPEC_CLS.includes(u.cls) : u.cls === armyTab);

  body.innerHTML = `
    <section class="panel">
      <div class="panel-head">⚔️ Подразделения</div>
      <div class="ucards">
        ${myUnits.map(u => {
          const have = S.army[u.id] || 0;
          const avail = unitAvailable(S, u);
          const c = canTrain(S, u.id, 1);
          const cls = UNIT_CLASSES[u.cls];
          const holo = /_u8$/.test(u.id) ? " holo-card holo-legend" : /_u7$/.test(u.id) ? " holo-card holo-epic" : "";
          return `<div class="ucard ${avail ? "" : "locked"}${holo}" data-ucard="${u.id}">
            <div class="uart">${artImg("unit_" + u.id, unitArtSVG(S.faction, u.cls, u.id))}</div>
            <div class="uc-info">
              <div class="uc-top"><b>${u.name}</b><span class="uc-cls">${cls.icon} ${cls.name}</span></div>
              <div class="uc-stats">
                <span>⚔️ ${u.atk}</span><span>🛡️ ${u.def}</span><span>❤️ ${u.hp}</span>
                <span>👟 ${u.speed}</span><span>🍖 ${u.upkeep}/ч</span><span>⏱️ ${u.time}с</span>
              </div>
              <div class="uc-special">✨ ${u.special}</div>
              <div class="uc-cost">${resLine(u.cost)}</div>
              ${!avail ? `<div class="ur-req">🔒 ${Object.entries(u.req || {}).map(([bid, lvl]) =>
                `${bDef(bid, S.faction)?.name || bid} ур. ${lvl}`).join(" · ")}</div>` : ""}
            </div>
            <div class="uc-right">
              <div class="uc-have">${have ? "×" + have : "—"}</div>
              <button class="btn sm primary" data-train="${u.id}" data-n="1" ${c.ok ? "" : "disabled"}>+1</button>
              <button class="btn sm ghost" data-train="${u.id}" data-n="5" ${canTrain(S, u.id, 5).ok ? "" : "disabled"}>+5</button>
            </div>
          </div>`;
        }).join("") || `<p class="empty">Нет подразделений этого типа.</p>`}
      </div>
      <button class="btn primary big full" data-form="1" ${totalArmy(S) > 0 ? "" : "disabled"}>🚩 Сформировать армию и отправить на карту</button>
    </section>`;

  body.querySelectorAll("[data-train]").forEach(btn => {
    btn.onclick = () => {
      const n = +btn.dataset.n;
      const res = startTrain(S, btn.dataset.train, n);
      if (res.ok) { toast(`Тренировка: ${unitDef(btn.dataset.train).name} ×${n}`); render(); }
      else toast(res.why);
    };
  });
  body.querySelectorAll("[data-ucard]").forEach(card => {
    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-train]")) return;
      trainModal = { uid: card.dataset.ucard, n: 1 };
      render();
    });
  });
  const formBtn = body.querySelector("[data-form]");
  if (formBtn) formBtn.onclick = () => { formation = { targetId: null, action: "attack", sel: {}, gi: S.activeGeneral }; render(); };
}

function trainModalEl() {
  const u = unitDef(trainModal.uid);
  const n = trainModal.n;
  const totalCost = {};
  for (const [r, v] of Object.entries(u.cost)) totalCost[r] = v * n;
  const time = trainTimeMs(u, n, S);
  const c = canTrain(S, u.id, n);
  const inner = `
    <div class="tm-head" style="--fc:${factionOf(S).color}">
      <div class="tm-art">${artImg("unit_" + u.id, unitArtSVG(S.faction, u.cls, u.id))}</div>
      <div>
        <div class="bm-name">${u.name}</div>
        <div class="bm-sub">${UNIT_CLASSES[u.cls].name} · тренировка ×${n}</div>
      </div>
      <button class="bm-close" data-close="1">✕</button>
    </div>
    <div class="bm-body">
      <div class="tm-stepper">
        <button class="btn ghost" data-tn="-1">−</button>
        <b>${n}</b>
        <button class="btn ghost" data-tn="1">+</button>
        <button class="btn ghost sm" data-tn="max">Макс</button>
      </div>
      <div class="tm-stats">
        <span>⚔️ ${u.atk}</span><span>🛡️ ${u.def}</span><span>❤️ ${u.hp}</span>
        <span>👟 ${u.speed}</span><span>🍖 ${u.upkeep * n}/ч</span>
      </div>
      <div class="bm-cost">${resLine(totalCost)}</div>
      <div class="bm-time">⏱️ ${fmtTime(time)}</div>
      <button class="btn primary big" data-dotrain="${u.id}" ${c.ok ? "" : "disabled"}>${c.ok ? "Тренировать" : c.why}</button>
    </div>`;
  const w = modalWrap(inner, "bm-modal");
  setTimeout(() => {
    w.querySelectorAll("[data-tn]").forEach(b => b.onclick = () => {
      const v = b.dataset.tn;
      if (v === "max") {
        let max = 1;
        while (canTrain(S, u.id, max + 1).ok && max < 999) max++;
        trainModal.n = max;
      } else {
        trainModal.n = Math.max(1, Math.min(999, trainModal.n + +v));
      }
      render();
    });
    w.querySelectorAll("[data-dotrain]").forEach(b => b.onclick = () => {
      const res = startTrain(S, b.dataset.dotrain, trainModal.n);
      if (res.ok) { toast(`Тренировка: ${u.name} ×${trainModal.n}`); closeModal(); }
      else toast(res.why);
    });
  }, 0);
  return w;
}

function renderGarrison(body) {
  const entries = Object.entries(S.garrison || {});
  body.innerHTML = `
    <section class="panel">
      <div class="panel-head">🛡️ Гарнизоны на захваченных объектах</div>
      ${entries.length ? entries.map(([oid, units]) => {
        const o = objById(S, oid);
        const list = Object.entries(units).map(([uid, n]) => {
          const u = unitDef(uid);
          return `<div class="gar-row"><span>${u ? u.name : uid} ×${n}</span></div>`;
        }).join("");
        return `<div class="gar-card">
          <div class="gar-head">🚩 ${o ? o.name : oid}</div>
          ${list}
        </div>`;
      }).join("") : `<p class="empty">Гарнизоны пусты. Захвати объект и отправь подкрепление.</p>`}
    </section>`;
}

function renderMarches(body) {
  const marches = S.marches || [];
  const now = Date.now();
  body.innerHTML = `
    <section class="panel">
      <div class="panel-head">🚩 Армии в походе (${marches.length}/3)</div>
      ${marches.length ? marches.map(m => {
        const o = objById(S, m.targetId);
        const a = ACTIONS[m.action] || { icon: "⚔️", name: m.action };
        const comp = Object.entries(m.army).map(([uid, n]) => {
          const u = unitDef(uid);
          return `${u ? u.name : uid} ×${n}`;
        }).join(", ");
        const g = m.general != null ? S.generals[m.general] : null;
        return `<div class="march-card full">
          <div class="mc-head"><b>${a.icon} ${a.name}</b> → ${o ? o.name : "?"}</div>
          <div class="mc-comp">${comp}</div>
          <div class="mc-gen">${g ? `🎖️ ${g.name}` : "🎖️ без генерала"}</div>
          ${progressHTML(m, now)}
        </div>`;
      }).join("") : `<p class="empty">Все армии дома. Сформируй армию и отправься на карту мира.</p>`}
      <button class="btn primary big full" data-form="1" ${totalArmy(S) > 0 ? "" : "disabled"}>🚩 Сформировать новую армию</button>
    </section>`;
  body.querySelector("[data-form]").onclick = () => { formation = { targetId: null, action: "attack", sel: {}, gi: S.activeGeneral }; render(); };
}

/* ---------- Формирование армии ---------- */

function formationModal() {
  const f = factionOf(S);
  const myUnits = UNITS.filter(u => (S.army[u.id] || 0) > 0);
  const captured = S.captured || [];

  // доступные цели
  const targets = (S.world || []).filter(o => {
    if (formation.action === "reinforce") return captured.includes(o.id);
    if (o.type === "lair") return formation.action === "attack"; // Логова — только охота (Lairs — hunt only)
    return o.type !== "capital" && !captured.includes(o.id) && CAPTURABLE_TYPES.includes(o.type);
  });
  const o = formation.targetId ? objById(S, formation.targetId) : null;

  const targetList = targets.map(t => {
    const cap = captured.includes(t.id);
    return `<div class="tgt-row ${formation.targetId === t.id ? "act" : ""}" data-tgt="${t.id}">
      <span>${MAP_TYPES[t.type].icon} ${t.name}</span>
      <span class="tgt-sub">${MAP_TYPES[t.type].name} · ур. ${t.level}${cap ? " · ✅ мой" : ""}</span>
    </div>`;
  }).join("") || `<p class="empty">Нет доступных целей для этого действия.</p>`;

  const unitRows = myUnits.map(u => {
    const n = formation.sel[u.id] || 0;
    const have = S.army[u.id] || 0;
    return `<div class="frm-row">
      <span class="frm-name">${UNIT_CLASSES[u.cls].icon} ${u.name}</span>
      <span class="frm-have">есть ${have}</span>
      <div class="frm-stepper">
        <button class="btn ghost sm" data-fs="${u.id}" data-fd="-1">−</button>
        <b>${n}</b>
        <button class="btn ghost sm" data-fs="${u.id}" data-fd="1">+</button>
        <button class="btn ghost sm" data-fs="${u.id}" data-fd="max">Макс</button>
      </div>
    </div>`;
  }).join("") || `<p class="empty">Войска отсутствуют. Тренируй войска в разделе «Армия».</p>`;

  const generalOptions = S.generals.map((g, i) =>
    `<option value="${i}" ${formation.gi === i ? "selected" : ""} ${g.alive ? "" : "disabled"}>${g.name} «${g.title}» (ур. ${g.lvl})${g.alive ? "" : " — ПАЛ"}</option>`).join("");

  let preview = "";
  if (o) {
    const total = Object.values(formation.sel).reduce((a, b) => a + b, 0);
    if (total > 0) {
      const mp = marchArmyPower(S, formation.sel, formation.gi);
      const t = marchTimeMs(S, CAPITAL_POS[S.faction], o, formation.sel, formation.gi);
      preview = `<div class="frm-preview">
        <span>⚔️ ${mp.atk}</span><span>🛡️ ${mp.def}</span><span>👥 ${total}</span><span>⏱️ ${fmtTime(t)}</span>
      </div>`;
    }
  }

  const targetIsLair = !!(o && o.type === "lair");
  const actionBtns = (targetIsLair ? ["attack"] : ["attack", "raid", "siege", "reinforce"]).map(act => {
    const a = ACTIONS[act];
    const disabled = act === "reinforce" && !captured.length;
    const label = (targetIsLair && act === "attack") ? "🩸 Охота" : `${a.icon} ${a.name}`;
    return `<button class="chip ${formation.action === act ? "act" : ""} ${disabled ? "dis" : ""}" data-fa="${act}" ${disabled ? "disabled" : ""}>${label}</button>`;
  }).join("");

  const inner = `
    <div class="frm-head" style="--fc:${f.color}">
      <b>🚩 Формирование армии</b>
      <button class="bm-close" data-close="1">✕</button>
    </div>
    <div class="frm-body">
      <div class="frm-section">Действие</div>
      <div class="chip-row">${actionBtns}</div>
      <div class="frm-section">Цель ${o ? `: <b>${o.name}</b>` : ""}</div>
      ${o ? "" : `<div class="tgt-list">${targetList}</div>`}
      <div class="frm-section">Войска</div>
      <div class="frm-units">${unitRows}</div>
      <div class="frm-section">Генерал</div>
      <select class="frm-select" data-fgen>
        <option value="">Без генерала</option>
        ${generalOptions}
      </select>
      ${preview}
      <button class="btn primary big full" data-fsend="1" ${o && Object.values(formation.sel).some(v => v > 0) ? "" : "disabled"}>
        ${o ? `Отправить: ${targetIsLair ? "🩸 Охота" : ACTIONS[formation.action].name}` : "Выберите цель"}
      </button>
    </div>`;

  const w = modalWrap(inner, "frm-modal");
  setTimeout(() => {
    w.querySelectorAll("[data-fa]").forEach(b => b.onclick = () => {
      formation.action = b.dataset.fa;
      formation.targetId = null;
      render();
    });
    w.querySelectorAll("[data-tgt]").forEach(b => b.onclick = () => {
      formation.targetId = b.dataset.tgt;
      render();
    });
    w.querySelectorAll("[data-fs]").forEach(b => b.onclick = () => {
      const uid = b.dataset.fs;
      const have = S.army[uid] || 0;
      if (b.dataset.fd === "max") formation.sel[uid] = have;
      else {
        const n = (formation.sel[uid] || 0) + +b.dataset.fd;
        formation.sel[uid] = Math.max(0, Math.min(have, n));
        if (formation.sel[uid] === 0) delete formation.sel[uid];
      }
      render();
    });
    const genSel = w.querySelector("[data-fgen]");
    if (genSel) genSel.onchange = () => { formation.gi = genSel.value === "" ? null : +genSel.value; render(); };
    const sendBtn = w.querySelector("[data-fsend]");
    if (sendBtn) sendBtn.onclick = () => {
      const res = sendMarch(S, formation.targetId, formation.action, formation.sel, formation.gi);
      if (res.ok) {
        toast(`🚩 Армия выступает! Прибытие через ${fmtTime(res.time)}`, 3600);
        closeModal();
        screen = "world";
      } else toast(res.why);
    };
  }, 0);
  return w;
}

/* ---------- Мир ---------- */
/* v6.8: класс погода+время суток для карты мира (worldlife.js) */
function wlWrapCls(now) {
  const w = typeof wlWeather === "function" ? wlWeather(S, now) : "clear";
  const ph = typeof wlDayClass === "function" ? wlDayClass(new Date(now)) : "day-day";
  return ph + " w-" + (w && w.id ? w.id : "clear");
}

function renderWorld(host) {
  const now = Date.now();
  const captured = S.captured || [];
  const filter = MAP_FILTERS.find(x => x.id === mapFilter) || MAP_FILTERS[0];

  const objs = (S.world || []).filter(o => {
    if (filter.types === "captured") return captured.includes(o.id);
    if (!filter.types) return true;
    return filter.types.includes(o.type);
  });

  const marches = S.marches || [];
  const home = CAPITAL_POS[S.faction];

  const marchLines = marches.map(m => {
    const o = objById(S, m.targetId);
    if (!o) return "";
    const prog = Math.min(1, Math.max(0, (now - m.startTime) / (m.endTime - m.startTime)));
    const x = home.x + (o.x - home.x) * prog;
    const y = home.y + (o.y - home.y) * prog;
    const a = ACTIONS[m.action] || { icon: "⚔️" };
    const color = m.action === "reinforce" ? "#22c55e" : m.action === "raid" ? "#fbbf24" : "#ef4444";
    return `
      <line class="march-route" x1="${home.x}" y1="${home.y}" x2="${o.x}" y2="${o.y}" stroke="${color}" stroke-width="2" stroke-dasharray="6 6" opacity=".5"/>
      ${typeof marchTroopsSVG === "function" ? marchTroopsSVG(x, y, color, m.action) : ""}
      <g class="march-marker" data-mid="${m.id}">
        <circle cx="${x}" cy="${y}" r="11" fill="${color}" stroke="#fff" stroke-width="2"/>
        <text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11">${a.icon}</text>
      </g>`;
  }).join("");

  // линия странствия генерала
  let journeyLine = "";
  if (S.journey) {
    const jo = objById(S, S.journey.toId);
    if (jo) {
      const prog = Math.min(1, Math.max(0, (now - S.journey.startTime) / (S.journey.endTime - S.journey.startTime)));
      const jx = S.journey.fromX + (jo.x - S.journey.fromX) * prog;
      const jy = S.journey.fromY + (jo.y - S.journey.fromY) * prog;
      journeyLine = `
      <line x1="${S.journey.fromX}" y1="${S.journey.fromY}" x2="${jo.x}" y2="${jo.y}" stroke="#f59e0b" stroke-width="2.5" stroke-dasharray="2 9" opacity=".75"/>
      <g class="journey-marker">
        <circle cx="${jx}" cy="${jy}" r="12" fill="#f59e0b" stroke="#fff" stroke-width="2"/>
        <text x="${jx}" y="${jy + 4}" text-anchor="middle" font-size="12">🎖️</text>
      </g>`;
    }
  }

  const selObj = selectedObj ? objById(S, selectedObj) : null;

  host.innerHTML = `
    <section class="panel map-panel">
      <div class="panel-head">🗺️ Карта королевств
        <span class="map-zoom">
          <button class="btn ghost sm" data-zoom="in">＋</button>
          <button class="btn ghost sm" data-zoom="out">－</button>
          <button class="btn ghost sm" data-zoom="reset">⌂</button>
        </span>
      </div>
      <div class="map-filters">
        ${MAP_FILTERS.map(fl => `<button class="chip ${mapFilter === fl.id ? "act" : ""}" data-mf="${fl.id}">${fl.name}</button>`).join("")}
      </div>
      <div class="map-wrap ${typeof wlWrapCls === "function" ? wlWrapCls(now) : ""}" style="--fc:${factionOf(S).color}">
        <svg viewBox="0 0 1000 700" class="worldmap">
          <defs>
            <radialGradient id="mapbg" cx="50%" cy="50%"><stop offset="0%" stop-color="#1a2233"/><stop offset="100%" stop-color="#0b0f1a"/></radialGradient>
          </defs>
          <rect width="1000" height="700" fill="url(#mapbg)"/>
          <g id="worldG" transform="translate(${worldView.x},${worldView.y}) scale(${worldView.s})">
            <image class="map-world-art" href="assets/art/screens/map_world.webp" x="0" y="0" width="1000" height="700" preserveAspectRatio="xMidYMid slice" onerror="this.remove()"/>
            ${waterLifeSVG()}
            ${territoriesSVG()}
            ${TERRITORIES.map(t => {
              const fc = factionById(t.id);
              const p = CAPITAL_POS[t.id];
              return `<text x="${p.x}" y="${p.y - 42}" text-anchor="middle" font-size="20" fill="${fc.color}" opacity=".9" font-weight="bold">${fc.name}</text>`;
            }).join("")}
            ${objs.map(o => mapObjectSVG(o, captured.includes(o.id), { hidden: !!o.kind && !(S.discovered || []).includes(o.id), selected: o.id === selectedObj })).join("")}
            ${marchLines}
            ${journeyLine}
            ${typeof worldLifeSVG === "function" ? worldLifeSVG(now) : ""}
          </g>
        </svg>
        <div class="map-legend">
          ${Object.entries(MAP_TYPES).map(([k, v]) => `<span>${v.icon} ${v.name}</span>`).join("")}
        </div>
      </div>
      ${selObj ? objectInfoPanel(selObj) : `<p class="map-hint">Нажми на объект на карте, чтобы открыть панель управления. Перетаскивай карту, масштабируй щипком.</p>`}
    </section>

    ${S.journey ? (() => {
      const g = S.generals[S.journey.gi];
      const o = objById(S, S.journey.toId);
      return `
    <section class="panel journey-panel">
      <div class="panel-head">🐎 Странствие генерала</div>
      <div class="queue-card journey-card">
        <b>🎖️ ${g ? g.name : "Генерал"}</b> → ${o ? `${o.icon || ""} ${o.name}` : "?"}
        ${progressHTML(S.journey, now)}
      </div>
      <div class="ip-actions"><button class="act-btn" data-jcancel="1">🏳️ Отозвать</button></div>
    </section>`;
    })() : ""}

    ${marches.length ? `
    <section class="panel">
      <div class="panel-head">🚩 Армии в пути</div>
      ${marches.map(m => {
        const o = objById(S, m.targetId);
        const a = ACTIONS[m.action] || { icon: "⚔️", name: m.action };
        return `<div class="event-row">${a.icon} ${a.name} → ${o ? o.name : "?"} · ${fmtTime(m.endTime - now)}</div>`;
      }).join("")}
    </section>` : ""}`;

  // фильтры
  host.querySelectorAll("[data-mf]").forEach(b => b.onclick = () => { mapFilter = b.dataset.mf; selectedObj = null; render(); });
  // зум-кнопки
  host.querySelectorAll("[data-zoom]").forEach(b => b.onclick = () => {
    const z = b.dataset.zoom;
    if (z === "in") worldView.s = Math.min(4, worldView.s * 1.3);
    else if (z === "out") worldView.s = Math.max(0.5, worldView.s / 1.3);
    else { worldView = { x: 0, y: 0, s: 1 }; }
    render();
  });

  host.querySelectorAll("[data-jcancel]").forEach(b => b.onclick = () => {
    const res = cancelJourney(S);
    toast(res.ok ? "🏳️ Генерал отозван." : res.why);
    render();
  });
  bindMapInteractions(host);
  bindObjectPanel(host);
}

/* Панель локации дикой земли: разведка, странствие генерала, статус зачистки. */
function renderLocPanel(o, loc) {
  const discovered = (S.discovered || []).includes(o.id);
  const scouted = (S.scouted || []).includes(o.id);
  const last = (S.cleared || {})[o.id] || 0;
  const cdBase = loc.kind === "combat" ? WILD_COOLDOWN : (loc.cd || 0);
  const cdLeft = cdBase && last ? Math.max(0, cdBase - (Date.now() - last)) : 0;
  const mt = MAP_TYPES[loc.type] || {};
  const color = mt.color || "#7c3aed";

  let rows = "";
  if (!discovered) {
    rows = `
      <div class="ip-row"><span>Земли</span><b>Не исследованы</b></div>
      <div style="margin:8px 2px;font-size:12px;color:#9ca3af;font-style:italic">Отправь генерала или разведать, чтобы узнать, что скрыто в этих землях.</div>`;
  } else if (loc.kind === "combat") {
    const enemies = (loc.enemies || []).map(wildMonsterById).filter(Boolean);
    const known = scouted || !!last;
    rows = `
      <div class="ip-row"><span>Уровень угрозы</span><b>${"★".repeat(loc.tier)}${"☆".repeat(Math.max(0, 7 - loc.tier))}</b></div>
      <div class="ip-row"><span>Стражи</span><b>${known ? enemies.map(e => `${e.icon} ${e.name}`).join(", ") : "???"}</b></div>
      <div class="ip-row"><span>Босс локации</span><b>${known ? `${loc.boss.icon} ${loc.boss.name}` : "???"}</b></div>
      <div class="ip-row"><span>Комнат</span><b>${known ? dgRooms(loc) : "???"}</b></div>
      <div class="ip-row"><span>Добыча</span><b>${known ? `💰${loc.reward.gold[0]}–${loc.reward.gold[1]} + ресурсы` : "???"}</b></div>
      <div style="margin:8px 2px;font-size:12px;color:#9ca3af;font-style:italic">${loc.desc}</div>
      ${last ? `<div class="ip-row"><span>Статус</span><b>✅ Зачищена</b></div>` : ""}
      ${cdLeft > 0 ? `<div class="ip-row"><span>Стражи вернутся</span><b>⏳ ${fmtTime(cdLeft)}</b></div>` : ""}`;
  } else {
    const e = loc.effect || {};
    const parts = [];
    if (e.res) parts.push(...Object.entries(e.res).map(([k, v]) => `${RES_ICON[k] || ""}+${v}`));
    if (e.gold) parts.push(`💰${e.gold[0]}–${e.gold[1]}`);
    if (e.energy) parts.push(`⚡+${e.energy}`);
    if (e.buff) parts.push(`⚔️+${e.buff.atkPct}% 🛡️+${e.buff.defPct}% (2ч)`);
    if (e.reveal) parts.push(`🗺️ открыть ${e.reveal} ${e.reveal === 1 ? "землю" : "земли"}`);
    rows = `
      <div class="ip-row"><span>Дар локации</span><b>${scouted || last ? parts.join(" · ") : "???"}</b></div>
      ${cdLeft > 0 ? `<div class="ip-row"><span>Повторно</span><b>⏳ ${fmtTime(cdLeft)}</b></div>` : ""}
      <div style="margin:8px 2px;font-size:12px;color:#9ca3af;font-style:italic">${loc.desc}</div>`;
  }

  const actions = [];
  if (!scouted) actions.push(`<button class="act-btn" data-act="scout" data-obj="${o.id}">🔭 Разведка<span>⚡${ACTIONS.scout.energy}</span></button>`);
  if (!S.journey) {
    actions.push(`<button class="act-btn primary" data-act="journey" data-obj="${o.id}">🐎 Отправить генерала</button>`);
  } else {
    actions.push(`<button class="act-btn" disabled style="opacity:.55;cursor:not-allowed">🐎 Генерал в странствии</button>`);
  }

  return `
    <div class="info-panel" style="--fc:${color}">
      <div class="ip-head">
        <span class="ip-icon">${discovered ? loc.icon : "❓"}</span>
        <div>
          <div class="ip-name">${discovered ? loc.name : "Неизведанные земли"}</div>
          <div class="ip-sub">${mt.name} · ⚔${loc.tier}${discovered && last ? " · ✅" : ""}</div>
        </div>
        <button class="bm-close" data-ipsel="">✕</button>
      </div>
      ${rows}
      ${actions.length ? `<div class="ip-actions">${actions.join("")}</div>` : ""}
    </div>`;
}

function objectInfoPanel(o) {
  const loc = worldLocById(o.id);
  if (loc) return renderLocPanel(o, loc);
  const captured = (S.captured || []).includes(o.id);
  const scouted = (S.scouted || []).includes(o.id);
  const f = o.faction ? factionById(o.faction) : null;
  const mt = MAP_TYPES[o.type];
  const isCapital = o.type === "capital";
  const capturable = CAPTURABLE_TYPES.includes(o.type) && !captured && !isCapital;

  let rows = "";
  if (o.type === "lair") {
    const mon = monsterDef(o.monster) || {};
    const last = (S.hunted || {})[o.id] || 0;
    const cdLeft = Math.max(0, MONSTER_COOLDOWN - (Date.now() - last));
    rows = `
      <div class="ip-row"><span>Чудовище</span><b style="color:${mon.color || "#dc2626"}">${mon.name || o.name}</b></div>
      <div class="ip-row"><span>Уровень угрозы</span><b>${"★".repeat(o.level)}${"☆".repeat(Math.max(0, 6 - o.level))}</b></div>
      <div class="ip-row"><span>Сила</span><b>${scouted ? o.guard : "???"}</b></div>
      <div class="ip-row"><span>Добыча</span><b>${scouted ? costStr(o.loot) : "???"}</b></div>
      <div class="ip-row"><span>Шанс артефакта</span><b>${scouted ? Math.round((mon.artChance || 0) * 100) + "%" : "???"}</b></div>
      ${mon.desc ? `<div style="margin:8px 2px;font-size:12px;color:#9ca3af;font-style:italic">${mon.desc}</div>` : ""}
      ${cdLeft > 0 ? `<div class="ip-row"><span>Возрождение</span><b>⏳ ${fmtTime(cdLeft)}</b></div>` : ""}`;
  } else if (o.type === "castle" || o.type === "fortress" || o.type === "citadel") {
    rows = `
      ${(o.type === "fortress" || o.type === "citadel") && o.owner ? `<div class="ip-row"><span>Владелец</span><b>${scouted || captured ? o.owner : "???"}</b></div>` : ""}
      <div class="ip-row"><span>Первоначальная фракция</span><b style="color:${f ? f.color : "#9ca3af"}">${f ? f.name : "Нейтралы"}</b></div>
      <div class="ip-row"><span>Уровень</span><b>${o.level}</b></div>
      <div class="ip-row"><span>Гарнизон</span><b>${scouted || captured ? (o.garrison ?? o.guard ?? "—") : "???"}</b></div>
      <div class="ip-row"><span>Генерал</span><b>${scouted || captured ? (o.general || "—") : "???"}</b></div>
      <div class="ip-row"><span>Защита</span><b>${scouted || captured ? (o.defense ?? o.guard ?? "—") : "???"}</b></div>`;
  } else {
    rows = `
      <div class="ip-row"><span>Тип</span><b>${mt.name}</b></div>
      <div class="ip-row"><span>Уровень</span><b>${o.level}</b></div>
      ${o.res ? `<div class="ip-row"><span>Ресурс</span><b>${RES_NAME[o.res] || o.res}</b></div>` : ""}
      ${o.bonus ? `<div class="ip-row"><span>Бонус</span><b>+${Math.round(o.bonus * 100)}% добычи</b></div>` : ""}
      ${o.tribute ? `<div class="ip-row"><span>Дань</span><b>💰${o.tribute}/час</b></div>` : ""}`;
  }

  const actions = [];
  actions.push(`<button class="act-btn" data-act="scout" data-obj="${o.id}">🔭 Разведка<span>⚡${ACTIONS.scout.energy}</span></button>`);
  if (o.type === "lair") {
    const last = (S.hunted || {})[o.id] || 0;
    const cdLeft = Math.max(0, MONSTER_COOLDOWN - (Date.now() - last));
    if (cdLeft > 0) {
      actions.push(`<button class="act-btn danger" disabled style="opacity:.55;cursor:not-allowed">🩸 Охотиться<span>⏳ ${fmtTime(cdLeft)}</span></button>`);
    } else {
      actions.push(`<button class="act-btn danger" data-act="attack" data-obj="${o.id}">🩸 Охотиться</button>`);
    }
  } else if (!isCapital) {
    if (!captured) {
      actions.push(`<button class="act-btn danger" data-act="attack" data-obj="${o.id}">⚔️ Нападение</button>`);
      actions.push(`<button class="act-btn" data-act="raid" data-obj="${o.id}">💰 Грабёж</button>`);
      actions.push(`<button class="act-btn" data-act="siege" data-obj="${o.id}">🪨 Осада</button>`);
      if (capturable) actions.push(`<button class="act-btn primary" data-act="capture" data-obj="${o.id}">🚩 Захват</button>`);
    } else {
      actions.push(`<button class="act-btn" data-act="reinforce" data-obj="${o.id}">🛡️ Подкрепление</button>`);
    }
  }

  return `
    <div class="info-panel" style="--fc:${f ? f.color : "#9ca3af"}">
      <div class="ip-head">
        <span class="ip-icon">${(o.type === "oasis" || o.type === "lair") ? o.icon : mt.icon}</span>
        <div>
          <div class="ip-name">${o.name} ${captured ? "✅" : ""}</div>
          <div class="ip-sub">${mt.name}${isCapital ? " · столицу захватить нельзя" : ""}</div>
        </div>
        <button class="bm-close" data-ipsel="">✕</button>
      </div>
      ${o.type === "lair" ? `<div class="ip-monster-art">${monsterSVG(o.monster)}</div>` : ""}
      ${rows}
      ${actions.length ? `<div class="ip-actions">${actions.join("")}</div>` : ""}
    </div>`;
}

function bindObjectPanel(host) {
  host.querySelectorAll("[data-act]").forEach(b => b.onclick = () => {
    const act = b.dataset.act;
    const oid = b.dataset.obj;
    if (act === "scout") {
      const res = scoutObject(S, oid);
      if (!res.ok) { toast(res.why); return; }
      const o = res.o;
      if (typeof worldLocById === "function" && worldLocById(oid)) {
        toast(`🔭 ${o.name}: земли открыты!`, 3200);
      } else {
        toast(`🔭 ${o.name}: стража ~${o.guard}${o.garrison ? `, гарнизон ${o.garrison}` : ""}${o.tribute ? `, дань 💰${o.tribute}/ч` : ""}`, 4200);
      }
      render();
      return;
    }
    if (act === "journey") {
      journeyPick = oid;
      render();
      return;
    }
    // боевые действия → модалка формирования
    const action = act === "capture" ? "attack" : act;
    formation = { targetId: oid, action, sel: {}, gi: S.activeGeneral };
    render();
  });
  const closeBtn = host.querySelector("[data-ipsel]");
  if (closeBtn) closeBtn.onclick = () => { selectedObj = null; render(); };
}

function bindMapInteractions(host) {
  const wrap = host.querySelector(".map-wrap");
  if (!wrap) return;
  const svg = wrap.querySelector("svg");
  const g = wrap.querySelector("#worldG");
  if (!svg || !g) return;

  const pointers = new Map();
  let dragStart = null;
  let moved = 0;
  let pinchStart = null;

  const apply = () => g.setAttribute("transform", `translate(${worldView.x},${worldView.y}) scale(${worldView.s})`);

  const toSvgScale = () => 1000 / (wrap.clientWidth || 1);

  wrap.addEventListener("pointerdown", (e) => {
    wrap.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY, vx: worldView.x, vy: worldView.y };
      moved = 0;
    } else if (pointers.size === 2) {
      const [p1, p2] = [...pointers.values()];
      pinchStart = { d: Math.hypot(p2.x - p1.x, p2.y - p1.y), s: worldView.s };
    }
    mapInteracting = true;
  });

  wrap.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.size === 2 && pinchStart) {
      const [p1, p2] = [...pointers.values()];
      const d = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      worldView.s = clamp(pinchStart.s * (d / pinchStart.d), 0.5, 4);
      apply();
      moved = 99;
      return;
    }
    if (dragStart && pointers.size === 1) {
      const k = toSvgScale();
      const dx = (e.clientX - dragStart.x) * k;
      const dy = (e.clientY - dragStart.y) * k;
      moved = Math.max(moved, Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y));
      worldView.x = dragStart.vx + dx;
      worldView.y = dragStart.vy + dy;
      apply();
    }
  });

  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinchStart = null;
    if (pointers.size === 0) {
      dragStart = null;
      setTimeout(() => { mapInteracting = false; }, 50);
    }
  };
  wrap.addEventListener("pointerup", endPointer);
  wrap.addEventListener("pointercancel", endPointer);

  wrap.addEventListener("wheel", (e) => {
    e.preventDefault();
    const k = e.deltaY > 0 ? 1 / 1.15 : 1.15;
    worldView.s = clamp(worldView.s * k, 0.5, 4);
    apply();
  }, { passive: false });

  // выбор объекта (если не было перетаскивания)
  svg.addEventListener("click", (e) => {
    if (moved > 8) return;
    const el = e.target.closest("[data-id]");
    if (el) {
      selectedObj = el.dataset.id;
      render();
    }
  });
}

/* ---------- Генералы ---------- */

function renderGenerals(host) {
  const f = factionOf(S);
  const stars = { common: 1, rare: 2, epic: 3 };
  const canHire = bLevel(S, "hq") >= 1 && S.generals.length < 3 && canAfford(S, { food: 200, gold: 50 });

  host.innerHTML = `
    <div class="subhead">
      <button class="btn ghost sm" data-back="1">← Назад</button>
      <b>🎖️ Генералы · ${f.name}</b>
      <button class="btn ghost sm" data-album="1">📖 Альбом (${Object.keys(S.album || {}).length})</button>
    </div>
    <section class="panel">
      <div class="gcard-grid">
        ${S.generals.length ? S.generals.map((g, i) => {
          const ab = (GENERAL_ABILITIES[g.faction || S.faction] || [])[0];
          return `<div class="gcard r-${g.rarity} ${i === S.activeGeneral ? "active" : ""} ${g.alive ? "" : "dead"}" data-gen="${i}">
            <div class="gc-portrait">${generalPortraitSVG(g.faction || S.faction, stars[g.rarity] || 1, g.name)}</div>
            <div class="gc-rarity">${g.rarity === "epic" ? "ЭПИК" : g.rarity === "rare" ? "РЕДКИЙ" : "ОБЫЧНЫЙ"}</div>
            <div class="gc-info">
              <b>${g.name}</b>
              <div class="gc-title">${g.title}</div>
              <div class="gc-lvl">Уровень ${g.lvl} · ${g.xp} оп${g.alive ? "" : " · 💀 ПАЛ"}</div>
              <div class="prog sm"><div class="prog-fill" style="width:${g.xp % 100}%"></div></div>
              ${(() => { const c = (typeof classOf === "function") ? classOf(S, g) : null; return c ? `<div class="gc-ability">${c.icon} ${c.name} · ${c.ability.name}</div>` : ""; })()}
              ${ab ? `<div class="gc-ability">${ab.icon} ${ab.name}</div>` : ""}
              ${(() => { const st = (typeof styleDef === "function") ? styleDef(g.style) : null; return st ? `<div class="gc-ability" style="color:${st.color}">${st.icon} ${st.name}</div>` : ""; })()}
              <div class="gc-equip">${EQUIP_SLOTS.map(sl => g.equip[sl.slot] ? (EQUIP_ITEMS.find(x => x.id === g.equip[sl.slot]) || {}).icon || "•" : "▫").join(" ")}</div>
            </div>
            ${i === S.activeGeneral ? `<div class="gc-active-badge">АКТИВНЫЙ</div>` : ""}
          </div>`;
        }).join("") : `<p class="empty">У вас нет генералов. Построй Зал генералов и найми воинов славы.</p>`}
      </div>
      <button class="btn primary big full" data-hire="1" ${canHire ? "" : "disabled"}>
        ${bLevel(S, "hq") < 1 ? "🔒 Нужен Зал генералов" : S.generals.length >= 3 ? "Максимум 3 генерала" : "Нанять генерала · 🍖200 💰50"}
      </button>
    </section>`;

  host.querySelectorAll("[data-gen]").forEach(card => {
    card.onclick = () => { selGeneral = +card.dataset.gen; render(); };
  });
  host.querySelector("[data-back]").onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelector("[data-album]").onclick = () => albumModal();
  host.querySelector("[data-hire]").onclick = () => {
    const res = trainGeneral(S);
    if (res.ok) {
      const g = S.generals[S.generals.length - 1];
      toast(`Нанят генерал: ${g.name} «${g.title}»`);
      render();
    } else toast(res.why);
  };
}


/* Кнопки вставки самоцветов в слот генерала (модалка генерала). */
function gemInventoryHtml(gi, slot) {
  const inv = gemInInventory(S);
  if (!inv.length) return [];
  return inv.map(([gemId, n]) => {
    const gem = gemDef(gemId);
    if (!gem) return "";
    const sock = (S.sockets || {})[gi + ":" + slot];
    const canUp = sock && sock.gemId === gemId && sock.lvl < GEM_MAX_LVL;
    return `<button class="btn ghost sm" data-socket="${gi}" data-slot="${slot}" data-gem="${gemId}">
      ${artImg(gem.id, `<span class="gem-emoji-fb">${gem.icon}</span>`, "art-gem-sm")} ${gem.name} ×${n} · ${GEM_STAT_NAME[gem.stat]} +${gem.val}${canUp ? ` (↑ ур.${sock.lvl + 1})` : ""}
    </button>`;
  });
}

function generalModal(gi) {
  const g = S.generals[gi];
  if (!g) return modalWrap(`<p class="empty">Генерал не найден</p>`);
  const f = factionById(g.faction || S.faction);
  const stars = { common: 1, rare: 2, epic: 3 };
  const abilities = GENERAL_ABILITIES[g.faction || S.faction] || [];
  const passives = GENERAL_PASSIVES.map(p => ({ ...p, val: g.params[p.param] || 0 }));
  const artifacts = Object.entries(S.artifacts || {});

  const inner = `
    <div class="gm-hero r-${g.rarity}" style="--fc:${f.color}">
      <div class="gm-portrait">${generalPortraitSVG(g.faction || S.faction, stars[g.rarity] || 1, g.name)}</div>
      <button class="bm-close" data-close="1">✕</button>
      <div class="gm-hero-info">
        <div class="gm-name">${g.name}</div>
        <div class="gm-title">${g.title}</div>
        <div class="gm-tags">
          <span class="badge r-${g.rarity}">${g.rarity === "epic" ? "ЭПИК" : g.rarity === "rare" ? "РЕДКИЙ" : "ОБЫЧНЫЙ"}</span>
          <span class="badge">${f.name}</span>
          <span class="badge">Уровень ${g.lvl}</span>
          ${g.alive ? "" : `<span class="badge dead">💀 ПАЛ</span>`}
        </div>
      </div>
    </div>
    <div class="gm-body">
      <div class="gm-xp">
        <span>Опыт: ${g.xp}</span>
        <div class="prog sm"><div class="prog-fill" style="width:${g.xp % 100}%"></div></div>
      </div>

      <div class="gm-section">Характеристики</div>
      <div class="gm-params">
        ${GENERAL_PARAMS.map(p => `
          <div class="gm-param">
            <span>${p.name}</span><b>${g.params[p.id]}</b>
            ${g.alive ? `<button class="btn ghost sm" data-xp="${gi}" data-p="${p.id}" ${g.xp >= 1 ? "" : "disabled"}>+1</button>` : ""}
          </div>`).join("")}
      </div>

      <div class="gm-section">Способности</div>
      ${abilities.map(a => `<div class="gm-ability">${a.icon} <b>${a.name}</b> — ${a.desc}</div>`).join("") || `<p class="empty">Нет активных способностей.</p>`}

      <div class="gm-section">Стиль дыхания</div>
      <div class="gm-breathing">
        ${(() => {
          const st = (typeof styleDef === "function") ? styleDef(g.style) : null;
          const all = (typeof BREATHING_STYLES !== "undefined") ? BREATHING_STYLES : [];
          return `
            <div class="gm-style-cur">${st ? `<b style="color:${st.color}">${st.icon} ${st.name}</b> — ${stylePassiveText(st)}` : "Стиль не освоен"}</div>
            ${st ? st.skills.map(sk => `<div class="gm-ability">${sk.icon} <b>${sk.name}</b> — ${sk.desc}</div>`).join("") : ""}
            ${g.alive ? all.filter(x => x.id !== (g.style || "")).map(x => `
              <button class="btn ghost sm" data-style="${gi}" data-st="${x.id}" ${(typeof canAfford === "function" && canAfford(S, BREATHING_STYLE_COST)) ? "" : "disabled"}>
                ${x.icon} ${x.name} · ${stylePassiveText(x)} · 💰${BREATHING_STYLE_COST.gold}
              </button>`).join("") : ""}`;
        })()}
      </div>

      <div class="gm-section">Пассивные навыки</div>
      ${passives.map(p => `<div class="gm-passive">${p.name}: <b>${p.val}</b> — ${p.desc}</div>`).join("")}

      <div class="gm-section">Специализация героя</div>
      <div class="gm-spec">
        ${g.spec ? `
          <div class="gm-spec-row"><b>⭐ ${SPEC_NAME[g.spec]}</b></div>
          <div class="gm-spec-eff">${formatHeroEffect(SPEC_BONUSES[g.spec])}</div>` : `
          <div class="gm-spec-row"><b>Без специализации</b></div>
          ${canSpecialize(g) ? `
            <div class="gm-spec-eff">Выбор необратим — выбери путь (как в HoMM3):</div>
            <div class="gm-spec-btns">
              <button class="btn ghost sm" data-spec="might" data-gi="${gi}">⚔️ Путь Силы<br><small>+10% атака · +5% защита · −5% потери</small></button>
              <button class="btn ghost sm" data-spec="magic" data-gi="${gi}">🔮 Путь Магии<br><small>+20% сила умений · +10% восст. энергии</small></button>
            </div>` : `<p class="empty">С 10-го уровня герой выберет Путь Силы или Путь Магии. Выбор необратим.</p>`}`}
      </div>

      <div class="gm-section">Экипировка</div>
      ${EQUIP_SLOTS.map(sl => {
        const equipped = g.equip[sl.slot] ? EQUIP_ITEMS.find(x => x.id === g.equip[sl.slot]) : null;
        const options = EQUIP_ITEMS.filter(x => x.slot === sl.slot && (!equipped || x.id !== equipped.id));
        return `<div class="gm-slot">
          <div class="gm-slot-head">${sl.icon} ${sl.name}: ${equipped ? `<b>${equipped.name}</b> (${equipped.desc})` : "пусто"}</div>
          ${g.alive && options.length ? options.map(it => `
            <button class="btn ghost sm" data-equip="${gi}" data-item="${it.id}" ${canAfford(S, it.cost) ? "" : "disabled"}>
              ${it.icon} ${it.name} · ${Object.entries(it.cost).map(([r, v]) => `${RES_ICON[r] || ""}${v}`).join(" ")}
            </button>`).join("") : ""}
        </div>`;
      }).join("")}

      <div class="gm-section">💎 Самоцветы в экипировке</div>
      <div class="gm-gems">
        ${EQUIP_SLOTS.map(sl => {
          const equipped = g.equip[sl.slot];
          const sock = (S.sockets || {})[gi + ":" + sl.slot];
          const gem = sock ? gemDef(sock.gemId) : null;
          if (!equipped) return "";
          return `<div class="gm-slot">
            <div class="gm-slot-head">${sl.icon} ${sl.name}: ${gem ? `<b style="color:${RARITY_COLOR[gem.rarity]}">${artImg(gem.id, `<span class="gem-emoji-fb">${gem.icon}</span>`, "art-gem-sm")} ${gem.name} ур.${sock.lvl}</b>` : "без вставки"}</div>
            ${g.alive ? gemInventoryHtml(gi, sl.slot).map(btn => btn).join("") : ""}
          </div>`;
        }).join("") || `<p class="empty">Сначала экипируйте снаряжение — в него вковываются самоцветы.</p>`}
      </div>

      <div class="gm-section">Сумка подземелий (${(S.equipBag || []).length})</div>
      ${(S.equipBag || []).length ? (S.equipBag || []).map(itemId => {
        const it = EQUIP_ITEMS.find(x => x.id === itemId);
        if (!it) return "";
        const cur = g.equip[it.slot];
        return `<div class="gm-slot">
          <div class="gm-slot-head">${it.icon} ${it.name} · ${it.desc}</div>
          ${g.alive ? `<button class="btn ghost sm" data-equipbag="${gi}" data-item="${itemId}">Экипировать${cur && cur !== itemId ? " (замена)" : ""}</button>` : ""}
        </div>`;
      }).join("") : `<p class="empty">Пусто. Снаряжение выпадает в подземельях.</p>`}

      <div class="gm-section">Артефакты героя (${artifacts.length})</div>
      <div class="gm-artdoll">
        ${ARTIFACT_SLOTS.map(sl => {
          const eqId = (g.artSlots || {})[sl.id];
          const a = eqId ? ARTIFACTS.find(x => x.id === eqId) : null;
          return `<div class="gm-aslot ${a ? "filled r-" + a.rarity : ""}">
            <div class="gm-aslot-ic">${a ? a.icon : sl.icon}</div>
            <div class="gm-aslot-nm">${sl.name}</div>
            ${a ? `<div class="gm-aslot-art" style="color:${RARITY_COLOR[a.rarity]}">${a.name}</div>
              <button class="btn ghost sm" data-unequipart="${gi}" data-slot="${sl.id}">Снять</button>`
              : `<div class="gm-aslot-empty">пусто</div>`}
          </div>`;
        }).join("")}
      </div>
      ${artifacts.length ? `<div class="gm-artlist">${artifacts.map(([aid, n]) => {
        const a = ARTIFACTS.find(x => x.id === aid);
        const isEquipped = equippedArtifactIds(g).includes(aid);
        return `<div class="gm-artifact">
          <b style="color:${RARITY_COLOR[a.rarity]}">${a.icon} ${a.name}</b> ×${n} <span style="color:${RARITY_COLOR[a.rarity]}">· ${RARITY_NAME[a.rarity]}</span> — ${a.desc}
          ${g.alive && !isEquipped ? `<button class="btn ghost sm" data-equipart="${gi}" data-art="${aid}">Надеть</button>` : ""}
        </div>`;
      }).join("")}</div>` : `<p class="empty">Артефакты добываются в экспедициях, руинах и на охоте.</p>`}

      <div class="gm-section">Навыки (${Object.keys(g.skills || {}).length}/${SKILL_MAX_COUNT}) · свободно очков: <b>${unspentSkillPoints(g)}</b></div>
      <div class="gm-skilltree">
        ${SKILLS.map(sk => {
          const lvl = skillLevel(g, sk.id);
          const eff = lvl > 0 ? sk.effects[lvl - 1] : null;
          const canLearn = canLearnSkill(S, gi, sk.id).ok;
          return `<div class="gm-skill ${lvl ? "learned" : ""}">
            <div class="gm-skill-head">${sk.icon} <b>${sk.name}</b> <span class="gm-skill-lvl">${lvl}/${sk.maxLevel}</span></div>
            <div class="gm-skill-desc">${sk.desc}</div>
            ${eff ? `<div class="gm-skill-eff">${formatHeroEffect(eff)}</div>` : ""}
            ${g.alive && canLearn ? `<button class="btn ghost sm" data-learn="${gi}" data-skill="${sk.id}">Изучить${lvl ? " (+1 ур.)" : ""} · 1 очко</button>` : ""}
          </div>`;
        }).join("")}
      </div>

      <div class="gm-section">История развития</div>
      ${(g.history || []).slice(-6).reverse().map(h => `
        <div class="gm-history">${new Date(h.ts).toLocaleDateString()} — ${h.text}</div>`).join("") || `<p class="empty">История пуста.</p>`}

      <div class="gm-actions">
        ${g.alive && gi !== S.activeGeneral ? `<button class="btn primary" data-gact="1" data-gi="${gi}">Сделать активным</button>` : ""}
        ${!g.alive ? `<button class="btn primary" data-revive="${gi}" ${canAfford(S, { gold: 30 * g.lvl }) ? "" : "disabled"}>Воскресить 💰${30 * g.lvl}</button>` : ""}
      </div>
    </div>`;

  const w = modalWrap(inner, "gm-modal");
  setTimeout(() => {
    w.querySelectorAll("[data-xp]").forEach(b => b.onclick = () => {
      const res = spendXp(S, +b.dataset.xp, b.dataset.p);
      if (res.ok) render(); else toast(res.why);
    });
    w.querySelectorAll("[data-equip]").forEach(b => b.onclick = () => {
      const res = equipItem(S, +b.dataset.equip, b.dataset.item);
      if (res.ok) { toast(`Экипировано: ${res.item.name}`); render(); } else toast(res.why);
    });
    w.querySelectorAll("[data-socket]").forEach(b => b.onclick = () => {
      const res = socketGem(S, +b.dataset.socket, b.dataset.slot, b.dataset.gem);
      if (res.ok) { toast(`💎 Самоцвет вставлен (ур. ${res.lvl})`); render(); } else toast(res.why);
    });
    w.querySelectorAll("[data-equipbag]").forEach(b => b.onclick = () => {
      const res = equipFromBag(S, +b.dataset.equipbag, b.dataset.item);
      if (res.ok) { toast(`Экипировано: ${res.item.name}`); render(); } else toast(res.why);
    });
    w.querySelectorAll("[data-unequipart]").forEach(b => b.onclick = () => {
      const res = unequipArtifact(S, +b.dataset.unequipart, b.dataset.slot);
      if (res.ok) { toast("Артефакт снят"); render(); } else toast(res.why);
    });
    w.querySelectorAll("[data-equipart]").forEach(b => b.onclick = () => {
      const res = equipArtifact(S, +b.dataset.equipart, null, b.dataset.art);
      if (res.ok) { toast("Артефакт надет"); render(); } else toast(res.why);
    });
    w.querySelectorAll("[data-learn]").forEach(b => b.onclick = () => {
      const res = learnSkill(S, +b.dataset.learn, b.dataset.skill);
      if (res.ok) { toast("Навык изучен"); render(); } else toast(res.why);
    });
    w.querySelectorAll("[data-revive]").forEach(b => b.onclick = () => {
      const res = reviveGeneral(S, +b.dataset.revive);
      if (res.ok) { toast("Генерал восстал!"); render(); } else toast(res.why);
    });
    w.querySelectorAll("[data-spec]").forEach(b => b.onclick = () => {
      const res = specializeHero(S, +b.dataset.gi, b.dataset.spec);
      if (res.ok) { toast(`⭐ ${SPEC_NAME[res.spec]} — путь выбран!`); render(); } else toast(res.why);
    });
    w.querySelectorAll("[data-style]").forEach(b => b.onclick = () => {
      const res = setGeneralStyle(S, +b.dataset.style, b.dataset.st);
      if (res.ok) { toast(`${res.style.icon} Освоен стиль: ${res.style.name}`); render(); } else toast(res.why);
    });
    const actBtn = w.querySelector("[data-gact]");
    if (actBtn) actBtn.onclick = () => { S.activeGeneral = +actBtn.dataset.gi; toast("Генерал активен"); closeModal(); };
  }, 0);
  return w;
}

/* ---------- Альбом артефактов: коллекция + сборные сеты ---------- */

function albumModal() {
  const album = S.album || {};
  const owned = S.artifacts || {};
  const found = Object.keys(album).length;
  const comp = (typeof albumCompletion === "function") ? albumCompletion(S) : {};
  const inner = `
    <div class="rd-head">
      <b>📖 Альбом артефактов · найдено ${found}/${ARTIFACTS.length}</b>
      <button class="bm-close" data-close="1">✕</button>
    </div>
    <div class="rd-body">
      <div class="gm-section">Прогресс по редкостям</div>
      <div class="alb-combos">
        ${RARITY_ORDER.map(rar => {
          const st = comp[rar];
          if (!st) return "";
          return `<div class="alb-combo ${st.complete ? "done" : ""}">
            <b style="color:${RARITY_COLOR[rar]}">${RARITY_NAME[rar]}</b> — ${st.have}/${st.total}
            <div class="alb-combo-parts">Полная коллекция: ${ALBUM_BONUS_TEXT[rar] || "без награды"}</div>
            ${st.complete ? `<span class="alb-combo-on">✨ АКТИВНО</span>` : ""}
          </div>`;
        }).join("")}
      </div>
      <div class="gm-section">Сборные сеты (компоненты расходуются)</div>
      <div class="alb-combos">
        ${(typeof ARTIFACT_SETS !== "undefined" ? ARTIFACT_SETS : []).map(set => {
          const can = canComposeSet(S, set.id);
          const reward = ARTIFACTS.find(x => x.id === set.reward);
          const have = set.components.filter(c => (owned[c] || 0) >= 1).length;
          return `<div class="alb-combo ${can ? "done" : ""}">
            <b>${set.icon} ${set.name}</b> — ${have}/${set.components.length}
            <div class="alb-combo-parts">${set.components.map(c => { const a = ARTIFACTS.find(x => x.id === c); return a ? a.icon : "?"; }).join(" + ")} → ${reward ? reward.icon + " <b>" + reward.name + "</b>" : "?"}</div>
            <div class="alb-combo-parts">${set.desc}</div>
            ${can ? `<button class="btn sm primary" data-compose="${set.id}">🔨 Собрать</button>` : ""}
          </div>`;
        }).join("")}
      </div>
      <div class="gm-section">Коллекция</div>
      <div class="alb-grid">
        ${ARTIFACTS.map(a => {
          const seen = !!album[a.id];
          const cnt = owned[a.id] || 0;
          const holo = seen && (a.rarity === "legendary" || a.rarity === "epic") ? " holo-card" : "";
          return `<div class="alb-card ${seen ? "own r-" + a.rarity : "lock"}${holo}" title="${a.desc}">
            <div class="alb-ic">${seen ? a.icon : "❓"}</div>
            <div class="alb-nm">${seen ? a.name : "???"}</div>
            <div class="alb-rar" style="color:${RARITY_COLOR[a.rarity]}">${RARITY_NAME[a.rarity]}</div>
            ${cnt ? `<div class="alb-n">×${cnt}</div>` : `<div class="alb-n">${seen ? "надет/использ." : "не найден"}</div>`}
          </div>`;
        }).join("")}
      </div>
    </div>`;
  const w = modalWrap(inner, "alb-modal");
  // Самовставка: кнопка «Альбом» зовёт albumModal() и не получает DOM-узел
  const closeBtn = w.querySelector("[data-close]");
  if (closeBtn) closeBtn.onclick = () => w.remove();
  w.addEventListener("click", (e) => { if (e.target === w) w.remove(); });
  document.body.appendChild(w);
  setTimeout(() => {
    w.querySelectorAll("[data-compose]").forEach(b => b.onclick = () => {
      const res = composeSet(S, b.dataset.compose);
      if (res.ok) {
        const rw = ARTIFACTS.find(x => x.id === res.reward);
        toast(`🔨 Собрано: ${rw ? rw.icon + " " + rw.name : res.reward}!`);
        render();
      } else toast(res.why);
    });
  }, 0);
  return w;
}

/* ---------- Зал славы ---------- */
function renderHall(host) {
  const ach = S.ach || {};
  const achDone = ACHIEVEMENTS.filter(a => ach[a.id]);
  const album = S.album || {};
  const owned = S.artifacts || {};
  const legendaries = ARTIFACTS.filter(a => a.rarity === "legendary" && (owned[a.id] || album[a.id]));
  const f = factionOf(S);
  const castleLvl = (S.buildings || {}).castle || 1;
  const records = [
    { icon: "🏰", name: "Цитадель", val: `ур. ${castleLvl}` },
    { icon: "🗺️", name: "Захваты", val: (S.captured || []).length },
    { icon: "⚔️", name: "Убито чудовищ", val: S.monsterKills || 0 },
    { icon: "📖", name: "Альбом", val: `${Object.keys(album).length}/${ARTIFACTS.length}` },
    { icon: "🏆", name: "Достижения", val: `${achDone.length}/${ACHIEVEMENTS.length}` },
    { icon: "🎖️", name: "Титул сезона", val: S.seasonTitle || "—" },
  ];
  host.innerHTML = `
    ${featureBanner("ban_hall", "Зал славы", "🏆")}
    <section class="panel hall-panel">
      <div class="hall-crest">
        <div class="hall-laurel">🏆</div>
        <div class="hall-crest-info">
          <b>${f.name}</b>
          <span>${f.title || ""} · цитадель ур. ${castleLvl}</span>
        </div>
      </div>
      <div class="hall-records">
        ${records.map(r => `<div class="hall-rec"><span class="hr-ic">${r.icon}</span><b>${r.val}</b><span class="hr-nm">${r.name}</span></div>`).join("")}
      </div>
    </section>
    <section class="panel">
      <div class="panel-head">✨ Легендарные реликвии <span class="head-note">${legendaries.length} в коллекции</span></div>
      <div class="hall-legs">
        ${legendaries.length ? legendaries.slice(0, 6).map(a => `
          <div class="holo-card hall-pedestal" title="${a.desc}">
            <div class="hp-ic">${a.icon}</div><div class="hp-nm">${a.name}</div>
          </div>`).join("") : `<p class="empty">Легендарные реликвии ещё не найдены. Альбом ждёт.</p>`}
      </div>
      <div class="ip-actions"><button class="btn ghost" data-hallalbum="1">📖 Открыть альбом артефактов</button></div>
    </section>
    <section class="panel">
      <div class="panel-head">🏅 Достижения <span class="head-note">${achDone.length}/${ACHIEVEMENTS.length}</span></div>
      <div class="hall-ach">
        ${ACHIEVEMENTS.map(a => {
          const done = !!ach[a.id];
          const pr = !done && a.prog ? a.prog(S) : null;
          const pct = pr ? Math.max(0, Math.min(100, Math.round(pr[0] / pr[1] * 100))) : 0;
          return `<div class="hall-ach-card ${done ? "on" : ""}" title="${a.desc}">
            <span class="ha-ic">${done ? a.icon : "🔒"}</span>
            <b>${a.name}</b>
            <span class="ha-desc">${a.desc}</span>
            ${pr ? `<span class="ha-prog"><i style="width:${pct}%"></i><em>${pr[0].toLocaleString("ru-RU")}/${pr[1].toLocaleString("ru-RU")}</em></span>` : ""}
            ${a.title ? `<span class="ha-title">«${a.title}»</span>` : ""}
          </div>`;
        }).join("")}
      </div>
    </section>`;
  const albBtn = host.querySelector("[data-hallalbum]");
  if (albBtn) albBtn.onclick = () => albumModal();
}

/* ---------- Социум ---------- */

function renderSocial(host) {
  const gi = ensureSeason(S);
  host.innerHTML = `
    <div class="subtabs">
      <button class="subtab ${socialTab === "events" ? "act" : ""}" data-st="events">📜 События</button>
      <button class="subtab ${socialTab === "guild" ? "act" : ""}" data-st="guild">🏰 Гильдия</button>
      <button class="subtab ${socialTab === "nb" ? "act" : ""}" data-st="nb">👥 Соседи</button>
      <button class="subtab ${socialTab === "quests" ? "act" : ""}" data-st="quests">📅 Задания</button>
      <button class="subtab ${socialTab === "pets" ? "act" : ""}" data-st="pets">🐲 Питомцы</button>
      <button class="subtab ${socialTab === "set" ? "act" : ""}" data-st="set">⚙️ Ещё</button>
    </div>
    <div id="social-body"></div>`;

  host.querySelectorAll("[data-st]").forEach(b => b.onclick = () => { socialTab = b.dataset.st; render(); });

  const body = $("#social-body");
  if (socialTab === "events") renderEvents(body);
  else if (socialTab === "guild") renderGuild(body);
  else if (socialTab === "nb" && typeof renderNeighbors === "function") renderNeighbors(body);
  else if (socialTab === "quests") renderQuests(body);
  else if (socialTab === "pets") renderPets(body);
  else renderSettings(body);
}

/* ---------- Гильдия ---------- */
function renderGuild(body) {
  const g = S.guild;
  const gd = g ? guildDef(g.id) : null;
  if (!g) {
    body.innerHTML = `
      <section class="panel">
        <div class="panel-head">🏰 Вступить в гильдию</div>
        <p class="empty">Гильдии дают постоянные бонусы и еженедельного босса с наградами.</p>
        <div class="guild-grid">
          ${GUILDS.map(x => `<button class="guild-card" data-join="${x.id}">
            <div class="guild-icon">${artImg(x.id, `<span class="guild-emoji-fb">${x.icon}</span>`, "art-guild")}</div>
            <b>${x.name}</b>
            <span class="guild-desc">${x.desc}</span>
            <span class="guild-bonus">${Object.entries(x.bonus).map(([k, v]) => `${EFFECT_NAME[k] || k} +${Math.round(v * 100)}%`).join(" · ")}</span>
          </button>`).join("")}
        </div>
      </section>`;
    body.querySelectorAll("[data-join]").forEach(b => b.onclick = () => {
      const res = joinGuild(S, b.dataset.join);
      toast(res.ok ? "Вы вступили в гильдию!" : res.why);
      render();
    });
    return;
  }
  const boss = guildBossState(S);
  const bonus = guildBonus(S);
  const xpNeed = guildXpNeeded(g.level);
  body.innerHTML = `
    <section class="panel" style="--fc:${gd.color}">
      <div class="panel-head">${gd.icon} ${gd.name} · ур. ${g.level}</div>
      ${artImg(gd.id, "", "art-guild-banner")}
      <div class="gm-xp"><span>Опыт гильдии: ${g.xp}/${xpNeed}</span>
        <div class="prog sm"><div class="prog-fill" style="width:${Math.min(100, Math.round(g.xp / xpNeed * 100))}%"></div></div></div>
      <p class="empty">Бонус гильдии (растёт с уровнем): ${Object.entries(bonus || {}).map(([k, v]) => `${EFFECT_NAME[k] || k} +${(v * 100).toFixed(1)}%`).join(" · ")}</p>
      <div class="guild-contrib">
        ${["wood", "stone", "iron", "food"].map(r => `<button class="btn ghost sm" data-contrib="${r}">Вложить ${RES_ICON[r]}1000</button>`).join("")}
      </div>
      <button class="btn ghost sm full" data-leave="1" style="margin-top:8px">Покинуть гильдию</button>
    </section>

    <section class="panel">
      <div class="panel-head">👹 Босс гильдии <span class="head-note">неделя ${boss.week}</span></div>
      <div class="gm-xp"><span>HP: ${boss.hp.toLocaleString()} / ${boss.max.toLocaleString()}</span>
        <div class="prog sm"><div class="prog-fill" style="width:${Math.round(boss.hp / boss.max * 100)}%;background:#e74c3c"></div></div></div>
      <p class="empty">Урон = ваша сила × ${GUILD_BOSS_CFG.dmgPowerMul}. Один удар в ${GUILD_BOSS_CFG.hitCooldownH}ч. Побеждайте — получайте золото, ресурсы и артефакты.</p>
      <button class="btn primary big full" data-bosshit="1" ${boss.canHit ? "" : "disabled"}>${boss.canHit ? "⚔️ Атаковать босса" : "Босс отдыхает"}</button>
    </section>`;

  body.querySelectorAll("[data-contrib]").forEach(b => b.onclick = () => {
    const res = contributeToGuild(S, b.dataset.contrib, 1000);
    toast(res.ok ? `+${res.xp} XP гильдии${res.ups ? ` · УРОВЕНЬ ${g.level + res.ups}!` : ""}` : res.why);
    render();
  });
  body.querySelector("[data-bosshit]").onclick = () => {
    const res = guildBossHit(S);
    if (res.ok) {
      toast(res.killed ? `👹 БОСС ПОВЕРЖЕН! +${GUILD_BOSS_CFG.rewardGold}💰 и ресурсы!` : `⚔️ ${res.dmg.toLocaleString()} урона боссу!`);
      if (res.killed && typeof fxTriumph === "function") fxTriumph("bosskill");
      /* v6.4: фанфары и вибро на килл гилд-босса */
      if (res.killed && typeof Snd !== "undefined") Snd.win();
      if (res.ok && typeof fxHaptic === "function") fxHaptic(res.killed ? "heavy" : "light");
    } else toast(res.why);
    render();
  };
  body.querySelector("[data-leave]").onclick = () => { leaveGuild(S); toast("Вы покинули гильдию"); render(); };
}

/* ---------- Ежедневные/еженедельные задания ---------- */
function renderQuests(body) {
  const daily = questListFor("day");
  const weekly = questListFor("week");
  const dDone = questIdsDone(S, "day");
  const wDone = questIdsDone(S, "week");
  const qRow = (q, period, doneIds) => {
    const prog = questProgress(S, q, period);
    const claimed = doneIds.includes(q.id);
    const complete = prog >= q.target;
    return `<div class="qrow ${complete ? "done" : ""}">
      <span>${claimed ? "✅" : complete ? "🎁" : "⬜"} ${q.icon || ""} ${q.text} <b>${prog}/${q.target}</b></span>
      <span class="q-reward">${claimed ? "получено" : complete ? `<button class="btn ghost sm" data-claim="${q.id}" data-period="${period}">Забрать</button>` : rewardHTML(q.reward)}</span>
    </div>`;
  };
  body.innerHTML = `
    ${featureBanner("ban_quests", "Задания", "📜")}
    <section class="panel">
      <div class="panel-head">☀️ Ежедневные задания <span class="head-note">${dDone.length}/3</span></div>
      <div class="qlist">${daily.map(q => qRow(q, "day", dDone)).join("")}</div>
      <button class="btn ${dDone.length === 3 ? "primary" : "ghost"} full" data-chest="day" ${S.chestDay === todayKey() ? "disabled" : ""}>
        ${S.chestDay === todayKey() ? "✅ Дневной сундук открыт" : "🎁 Дневной сундук"}
      </button>
    </section>
    <section class="panel">
      <div class="panel-head">🗓️ Еженедельные задания <span class="head-note">${wDone.length}/3</span></div>
      <div class="qlist">${weekly.map(q => qRow(q, "week", wDone)).join("")}</div>
      <button class="btn ${wDone.length === 3 ? "primary" : "ghost"} full" data-chest="week" ${S.chestWeek === weekKey() ? "disabled" : ""}>
        ${S.chestWeek === weekKey() ? "✅ Недельный сундук открыт" : "🎁 Недельный сундук"}
      </button>
    </section>`;

  body.querySelectorAll("[data-claim]").forEach(b => b.onclick = () => {
    const res = claimQuest(S, b.dataset.claim, b.dataset.period);
    toast(res.ok ? "Награда получена!" : res.why);
    render();
  });
  body.querySelectorAll("[data-chest]").forEach(b => b.onclick = () => {
    const res = claimQuestChest(S, b.dataset.chest);
    toast(res.ok ? "🎁 Сундук открыт!" : res.why);
    if (res.ok && typeof fxTriumph === "function") fxTriumph("chest");
    if (res.ok && typeof fxHeroReact === "function") fxHeroReact("chest");
    render();
  });
}

/* ---------- Питомцы ---------- */
function renderPets(body) {
  const owned = petOwned(S);
  body.innerHTML = `
    <section class="panel">
      <div class="panel-head">🐲 Питомцы ${owned.length ? `· активный: ${petDef(S.activePet)?.name || "—"}` : ""}</div>
      ${owned.length ? `<div class="pet-grid">
        ${owned.map(id => {
          const p = petDef(id);
          if (!p) return "";
          const active = S.activePet === id;
          return `<div class="pet-card r-${p.rarity} ${active ? "active" : ""}" data-pet="${p.id}">
            <div class="pet-icon">${artImg(p.id, `<span class="pet-emoji-fb">${p.icon}</span>`, "art-pet")}</div>
            <b>${p.name}</b>
            <span class="pet-rarity">${RARITY_NAME[p.rarity]}</span>
            <span class="pet-bonus">${Object.entries(p.bonus).map(([k, v]) => `${EFFECT_NAME[k] || k} +${v >= 1 ? v : Math.round(v * 100) + "%"}`).join(" · ")}</span>
            <span class="pet-count">×${S.pets[p.id]}</span>
            ${active ? `<span class="gc-active-badge">АКТИВНЫЙ</span>` : `<button class="btn ghost sm" data-activate="${p.id}">Сделать активным</button>`}
          </div>`;
        }).join("")}
      </div>` : `<p class="empty">Питомцы выпадают из подземелий (шанс зависит от тира). Заходите вглубь — там шансы выше!</p>`}
    </section>`;

  body.querySelectorAll("[data-activate]").forEach(b => b.onclick = () => {
    const res = setActivePet(S, b.dataset.activate);
    toast(res.ok ? "Питомец активирован!" : res.why);
    render();
  });
}

/* ---------- Кампания ---------- */
function renderCampaign(host) {
  const st = campaignState(S);
  const f = campaignFightVisible();
  if (f) {
    renderCampaignFight(host, f);
    return;
  }
  host.innerHTML = `
    <div class="subhead">
      <button class="btn ghost sm" data-back="1">← Назад</button>
      <b>📜 Кампания · ${st.done.length}/${CAMPAIGN.length}${typeof cmpFame === "function" ? ` · 🏅 ${cmpFame(S).title}` : ""}</b>
    </div>
    ${featureBanner("cmp2_banner", "📜 Кампания", "📜")}
    ${typeof activeGeneral === "function" && !activeGeneral(S) ? `<p class="empty">⚔️ Для миссий нужен генерал — постройте «Зал генералов» и наймите воина.</p>` : ""}
    <section class="panel">
      <div class="panel-head">📖 Сюжетные миссии</div>
      <div class="qlist">
        ${CAMPAIGN.map((m, i) => {
          const done = st.done.includes(m.id);
          const locked = i > st.next;
          const lvlOk = playerLevel(S) >= m.reqLvl;
          return `<div class="qrow ${done ? "done" : locked ? "locked" : ""}">
            <span class="qrow-art">${artImg(m.id, `<span class="qrow-emoji">${done ? "✅" : locked ? "🔒" : "⚔️"}</span>`, "art-cmp-sm")}</span>
            <span class="qrow-txt"><b>${m.name}</b> <small>${m.lore}</small></span>
            <span class="q-reward"><button class="btn ghost sm" data-cmpcomic="${i}">🎬</button> ${done ? "пройдено" : locked ? `ур. ${m.reqLvl}` : `<button class="btn ghost sm" data-cmp="${i}" ${lvlOk ? "" : "disabled"}>Начать</button>`}</span>
          </div>`;
        }).join("")}
      </div>
      ${st.allDone ? `<p class="empty">🏆 Все миссии пройдены! Вы — легенда этих земель.</p>` : ""}
    </section>`;
  host.querySelector("[data-back]").onclick = () => { screen = prevScreen || "home"; prevScreen = null; render(); };
  host.querySelectorAll("[data-cmp]").forEach(b => b.onclick = () => {
    const res = campaignStart(S, +b.dataset.cmp);
    if (!res.ok) { toast(res.why); return; }
    render();
  });
  host.querySelectorAll("[data-cmpcomic]").forEach(b => b.onclick = () => {
    if (typeof cmpComicOverlay === "function") cmpComicOverlay(+b.dataset.cmpcomic);
  });
}

function campaignFightVisible() {
  const f = S.campaignFight;
  if (!f || f.over) return null;
  return f;
}

function renderCampaignFight(host, f) {
  const m = CAMPAIGN[f.mi];
  const g = S.generals[f.gi];
  host.innerHTML = `
    <div class="subhead"><b>${m.icon} ${m.name}</b><span class="head-note">бой ${f.turn || 1}</span></div>
    <section class="panel">
      ${artImg(m.id, `<div class="camp-banner-fb">${m.boss.icon} ${m.boss.name}</div>`, "art-camp-banner")}
      <div class="camp-fight">
        <div class="camp-side">
          <div class="camp-name">${g ? g.name : "—"}</div>
          <div class="prog"><div class="prog-fill" style="width:${Math.round(f.ghp / f.gmax * 100)}%"></div></div>
          <span>❤️ ${f.ghp}/${f.gmax} · ⚔️ ${f.gat} · 🛡️ ${f.gdef}</span>
        </div>
        <div class="camp-vs">VS</div>
        <div class="camp-side boss">
          <div class="camp-name">${m.boss.icon} ${m.boss.name}</div>
          <div class="prog"><div class="prog-fill" style="width:${Math.round(f.bhp / f.bmax * 100)}%;background:#e74c3c"></div></div>
          <span>❤️ ${f.bhp}/${f.bmax} · ⚔️ ${f.batk} · 🛡️ ${f.bdef}</span>
        </div>
      </div>
      <div class="combat-log sm">
        ${(f.log || []).slice(-6).map(l => `<div class="cl-${l.who}">${l.text}</div>`).join("")}
      </div>
      <div class="combat-btns">
        <button class="btn primary" data-ca="attack">⚔️ Атака</button>
        <button class="btn ghost" data-ca="defend">🛡️ Защита</button>
        <button class="btn ghost" data-ca="potion" ${(S.potions?.hp || 0) > 0 ? "" : "disabled"}>🧪 Зелье (${S.potions?.hp || 0})</button>
        <button class="btn ghost" data-ca="flee">🏳️ Отступ</button>
      </div>
    </section>`;
  host.querySelectorAll("[data-ca]").forEach(b => b.onclick = () => {
    const res = campaignAction(S, b.dataset.ca);
    if (!res.ok) { toast(res.why); return; }
    if (res.over) {
      if (res.won) toast(`🏆 ${m.name} пройдена!`);
      else toast("Миссия провалена… Генерал ранен.");
    }
    render();
  });
}

function renderEvents(body) {
  const quests = QUESTS.map(q => ({ ...q, done: !!S.quests[q.id] }));
  const artEntries = Object.entries(S.artifacts || {});

  body.innerHTML = `
    ${featureBanner("ban_events", "События", "🎪")}
    <section class="panel">
      <div class="panel-head">📜 Квесты советника</div>
      <div class="qlist">
        ${quests.map(q => `<div class="qrow ${q.done ? "done" : ""}">
          <span>${q.done ? "✅" : "⬜"} ${q.text}</span>
          <span class="q-reward">${Object.entries(q.reward).map(([r, v]) => `${RES_ICON[r] || ""}${v}`).join(" ")}</span>
        </div>`).join("")}
      </div>
    </section>

    <section class="panel">
      <div class="panel-head">🏆 Артефакты (${artEntries.length})</div>
      ${artEntries.length ? `<div class="art-list">${artEntries.map(([aid, n]) => {
        const a = ARTIFACTS.find(x => x.id === aid);
        return `<div class="art-item"><b style="color:${RARITY_COLOR[a.rarity]}">${a.name}</b> ×${n}<span style="color:${RARITY_COLOR[a.rarity]}">${RARITY_NAME[a.rarity]} · ${a.desc}</span></div>`;
      }).join("")}</div>` : `<p class="empty">Артефакты добываются в экспедициях, руинах и на охоте.</p>`}
    </section>

    <section class="panel">
      <div class="panel-head">📊 Статистика lordа</div>
      <div class="ip-row"><span>Захвачено объектов</span><b>${(S.captured || []).length}</b></div>
      <div class="ip-row"><span>Разведано объектов</span><b>${(S.scouted || []).length}</b></div>
      <div class="ip-row"><span>Тренировано войск</span><b>${Object.values(S.trainedTotal || {}).reduce((a, b) => a + b, 0)}</b></div>
      <div class="ip-row"><span>Способностей активировано</span><b>${S.abilitiesUsed || 0}</b></div>
    </section>

    <section class="panel">
      <div class="panel-head">🏆 Достижения <span class="head-note">${Object.keys(S.ach || {}).length}/${ACHIEVEMENTS.length}</span></div>
      <div class="qlist">
        ${ACHIEVEMENTS.map(a => {
          const done = !!(S.ach || {})[a.id];
          const pr = !done && a.prog ? a.prog(S) : null;
          const pct = pr ? Math.max(0, Math.min(100, Math.round(pr[0] / pr[1] * 100))) : 0;
          return `<div class="qrow ${done ? "done" : ""}">
            <span>${done ? "✅" : "⬜"} ${a.icon} <b>${a.name}</b> — ${a.desc}${pr ? ` <b class="q-prog">${pr[0].toLocaleString("ru-RU")}/${pr[1].toLocaleString("ru-RU")}</b>` : ""}</span>
            <span class="q-reward">${done ? `«${a.title}»` : (pr ? `<span class="ha-prog sm"><i style="width:${pct}%"></i></span>` : "—")}</span>
          </div>`;
        }).join("")}
      </div>
      <p class="empty">Выполненные достижения дают титулы и постоянные бонусы (атака, добыча, скорость…).</p>
    </section>`;
}

/* v6.5: модалка импорта сейва — общая для экрана настроек и онбординга
   (на свежем устройстве до настроек не дойти, поэтому импорт и там). */
function openImportModal() {
  const w = modalWrap(`
    <p class="empty">Вставьте код сейва и нажмите «Загрузить». Текущий прогресс будет заменён.</p>
    <textarea id="imp-code" placeholder="Вставьте код…" style="width:100%;height:160px;font-size:10px;word-break:break-all;"></textarea>
    <div class="set-row">
      <button class="btn primary" data-impgo="1">📥 Загрузить</button>
      <button class="btn ghost" data-close="1">Отмена</button>
    </div>`, "imp-modal");
  document.body.appendChild(w);
  w.querySelector("[data-close]").onclick = () => w.remove();
  w.querySelector("[data-impgo]").onclick = () => {
    const raw = (w.querySelector("#imp-code").value || "").trim();
    const res = importSave(raw);
    if (!res.ok) { toast("❌ " + res.why); return; }
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(res.s)); } catch (e) {}
    const s2 = load();
    if (!s2) { toast("❌ Сейв не загрузился"); return; }
    S = s2;
    w.remove();
    screen = "home";
    render();
    toast(`📥 Мир восстановлен: ${S.nickname} · ${factionOf(S).name}`);
  };
}

function renderSettings(body) {
  body.innerHTML = `
    <section class="panel">
      <div class="panel-head">⚙️ Настройки</div>
      <div class="set-row">
        <button class="btn" data-exp="1">💾 Экспорт сейва</button>
        <button class="btn" data-imp="1">📥 Импорт сейва</button>
      </div>
      <p class="empty">Экспорт сохраняет ваш мир в текст — вставьте его на другом устройстве, чтобы продолжить. Защита от очистки кэша Telegram.</p>
      <div class="set-row">
        <button class="btn danger" data-reset="1">🗑️ Начать заново (удалить мир)</button>
      </div>
      <p class="empty">v3 · Королевства — Anime Fantasy Strategy MMO.<br>Пять рас: Кагэри, Эйдзэн, Арквель, Ноктари, Хикарис.</p>
    </section>`;

  /* v6.5: экспорт — код сейва в модалке + копирование */
  body.querySelector("[data-exp]").onclick = () => {
    const code = exportSave(S) || "";
    const w = modalWrap(`
      <p class="empty">Скопируйте весь код и сохраните его (в заметки, в чат «Избранное»):</p>
      <textarea id="exp-code" readonly style="width:100%;height:160px;font-size:10px;word-break:break-all;"></textarea>
      <div class="set-row">
        <button class="btn primary" data-expcopy="1">📋 Копировать</button>
        <button class="btn ghost" data-close="1">Закрыть</button>
      </div>`, "exp-modal");
    document.body.appendChild(w);
    const ta = w.querySelector("#exp-code");
    ta.value = code;
    w.querySelector("[data-close]").onclick = () => w.remove();
    w.querySelector("[data-expcopy]").onclick = () => {
      ta.select();
      const done = () => { toast("💾 Сейв скопирован"); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(code).then(done).catch(() => { try { document.execCommand("copy"); } catch (e) {} done(); });
      } else { try { document.execCommand("copy"); } catch (e) {} done(); }
    };
  };

  /* v6.5: импорт — вставка кода + валидация (общая для настроек и онбординга) */
  body.querySelector("[data-imp]").onclick = () => openImportModal();

  body.querySelector("[data-reset]").onclick = () => {
    confirmBox("Удалить весь прогресс и начать заново?", () => {
      wipe(); S = null; screen = "home"; showOnboarding();
    });
  };
}

/* ---------- Модалка ресурсов ---------- */

function resDetailModal() {
  const r = rates(S);
  const upkeep = totalUpkeep(S);
  const inner = `
    <div class="rd-head">
      <b>📊 Ресурсы и производство</b>
      <button class="bm-close" data-close="1">✕</button>
    </div>
    <div class="rd-body">
      ${RES.map(res => `
        <div class="rd-row">
          <span>${RES_ICON[res]} ${RES_NAME[res]}</span>
          <b>${Math.floor(S.res[res])} / ${r.cap}</b>
          <span class="rd-rate">+${r[res]}/ч</span>
        </div>`).join("")}
      <div class="rd-row"><span>💰 Золото</span><b>${Math.floor(S.res.gold)}</b><span class="rd-rate">+${r.gold}/ч</span></div>
      <div class="rd-row"><span>🍖 Содержание армии</span><b>−${upkeep}/ч</b></div>
      <div class="rd-row"><span>👥 Население</span><b>${armyPop(S)} / ${r.popCap}</b></div>
      <div class="rd-row"><span>⚡ Энергия</span><b>${S.energy || 0} / ${ENERGY_MAX}</b></div>
      ${bLevel(S, "market") > 0 ? `
        <div class="rd-trade-title">⚖️ Рынок ур. ${bLevel(S, "market")} — продаёшь 200 по курсу рынка, покупаешь 100 за золото</div>
        <div class="rd-trade">
          ${RES.map(res => `<button class="btn ghost sm" data-trade="${res}" title="Продать 200 ${RES_NAME[res]}">${RES_ICON[res]} −200 → 💰${tradeSellPrice(bLevel(S, "market"))}</button>`).join("")}
        </div>
        <div class="rd-trade">
          ${RES.map(res => `<button class="btn ghost sm" data-buyres="${res}" title="Купить 100 ${RES_NAME[res]}">${RES_ICON[res]} +100 → 💰${tradeBuyPrice(bLevel(S, "market"))}</button>`).join("")}
        </div>` : `<p class="empty">Построй Рынок, чтобы торговать ресурсами.</p>`}
    </div>`;
  const w = modalWrap(inner, "rd-modal");
  setTimeout(() => {
    w.querySelectorAll("[data-trade]").forEach(b => b.onclick = () => {
      const res = trade(S, b.dataset.trade);
      if (res.ok) { toast(`Продано: ${RES_NAME[b.dataset.trade]}`); render(); }
      else toast(res.why);
    });
    w.querySelectorAll("[data-buyres]").forEach(b => b.onclick = () => {
      const res = buyRes(S, b.dataset.buyres);
      if (res.ok) { toast(`Куплено: ${RES_NAME[b.dataset.buyres]} ×100`); render(); }
      else toast(res.why);
    });
  }, 0);
  return w;
}

/* ---------- Игровой цикл ---------- */

let saveTimer = 0;

function tick() {
  if (!S) return;
  const now = Date.now();
  energyTick(S, now);
  const done = completeTimers(S, now);
  const newQuests = checkQuests(S);
  for (const d of done) toast(d);
  for (const q of newQuests) toast(`📜 Квест выполнен: ${q.text}`);
  // Погода и мировые события (дешёвые проверки, бросок внутри с анти-спамом)
  if (typeof rollWeather === "function") rollWeather(S);
  if (typeof rollWorldEvent === "function") rollWorldEvent(S);
  const newAch = (typeof checkAchievements === "function") ? checkAchievements(S) : [];
  for (const a of newAch) {
    toast(`🏆 Достижение: ${a.icon} ${a.name}!`);
    if (typeof fxTriumph === "function") fxTriumph("achievement");
    /* v6.4: звук и вибро достижения */
    if (typeof Snd !== "undefined") Snd.levelup();
    if (typeof fxHaptic === "function") fxHaptic("success");
  }

  // Левелап: сравниваем с прошлым значением (playerLevel — производная от зданий)
  const curLvl = (typeof playerLevel === "function") ? playerLevel(S) : 1;
  if (S._seenLvl && curLvl > S._seenLvl) {
    chronicleAdd(S, "⭐", `Достигнут уровень ${curLvl}!`, false);
    if (typeof fxTriumph === "function") fxTriumph("levelup");
    /* v6.4: фанфары левелапа + реакция героя */
    if (typeof Snd !== "undefined") Snd.levelup();
    if (typeof fxHaptic === "function") fxHaptic("success");
    if (typeof fxHeroReact === "function") fxHeroReact("levelup");
  }
  S._seenLvl = curLvl;

  // бой из странствия: автопереход на экран подземелий
  if (S.dungeon && !S.dungeon.over && S.dungeon.fromJourney && screen !== "dungeons" && !mapInteracting) {
    screen = "dungeons"; render();
  }

  // лёгкое обновление: ресурсы, энергия, бафф
  $$(".res-item").forEach((el, i) => {
    const res = RES[i];
    el.querySelector(".ri-val").textContent = Math.floor(S.res[res]);
  });
  const goldEl = $(".tb-gold");
  if (goldEl) goldEl.textContent = "💰 " + Math.floor(S.res.gold);
  const enEl = $(".tb-energy span");
  if (enEl) enEl.textContent = `${factionOf(S).energyIcon} ${S.energy || 0}`;
  const enBar = $(".energy-bar div");
  if (enBar) enBar.style.width = (S.energy || 0) + "%";

  // перерисовка при активных делах (но не во время взаимодействия с картой)
  const busy = S.build || S.train || (S.research || []).length || (S.expeditions || []).length || (S.marches || []).length || S.journey || (S.buff && S.buff.until > now);
  if (busy && !mapInteracting && now - saveTimer > 900) {
    saveTimer = now;
    render();
  }

  // автосейв
  S.lastTick = now;
  if (Math.floor(now / 5000) !== Math.floor((now - 1000) / 5000)) save(S);
}

function boot() {
  showOnboarding();
  setInterval(tick, 1000);
  window.addEventListener("beforeunload", () => { if (S) save(S); });
  if (typeof fxStartFlybys === "function") fxStartFlybys();
  if (typeof fxInitHolo === "function") fxInitHolo();
  /* v6.4: мягкий клик на все кнопки (у боевых действий свои звуки) */
  document.addEventListener("click", (e) => {
    try {
      const b = (e.target && e.target.closest) ? e.target.closest("button") : null;
      if (!b) return;
      if (b.closest("[data-cba],[data-cbclass],[data-cbskill],[data-cbpot],[data-cbspell],[data-cbart],[data-wmca],[data-wmskill],[data-wmpot]")) return;
      if (typeof Snd !== "undefined") Snd.click();
    } catch (err) {}
  });
}

document.addEventListener("DOMContentLoaded", boot);

/* ---------- Погода, события, серия входов, рейды ---------- */

/* Полоска погоды и активного мирового события на главной. */
function weatherEventStrip() {
  const now = Date.now();
  const w = (typeof WEATHER !== "undefined") && WEATHER.find(x => x.id === S.weather);
  const ev = (typeof activeWorldEvent === "function") ? activeWorldEvent(S) : null;
  if (!w && !ev) return "";
  const chips = [];
  if (w) chips.push(`<span class="chip">${w.icon} ${w.name}${w.dmgMul !== 1 ? ` · урон ×${w.dmgMul.toFixed(2)}` : ""}</span>`);
  if (ev) { const evLeft = Math.max(0, ((S.worldEvent || {}).until || 0) - now); chips.push(`<span class="chip" style="${ev.bad ? "color:#f87171" : "color:#4ade80"}">${ev.icon} ${ev.name}: ${ev.desc} · ещё ${fmtTime(evLeft)}</span>`); }
  return `<section class="panel" style="padding:8px 12px"><div class="hh-chips">${chips.join("")}</div></section>`;
}

/* Серия входов: кнопка ежедневной награды или счётчик серии. */
function streakStrip() {
  const st = (typeof streakInfo === "function") ? streakInfo(S) : { count: 0, canClaim: false };
  if (st.canClaim) return `<section class="panel" style="padding:10px 12px"><button class="btn primary sm" onclick="claimStreakAndRender()">🎁 Ежедневная награда — серия ${st.count + 1} дн.!</button></section>`;
  if (st.count > 0) return `<div class="hh-chips" style="margin-top:6px"><span class="chip">🔥 Серия входов: ${st.count} дн. — награда завтра</span></div>`;
  return "";
}

function claimStreakAndRender() {
  const res = claimStreak(S);
  if (res.ok) toast(`🎁 Серия ${res.count} дн.: ${res.text}`);
  else toast(res.why);
  render();
}

/* Экран рейдов: 6 владык недели + недельная таблица лидеров. */
function renderRaids(host) {
  const now = Date.now();
  const targets = raidTargets(S);
  const att = raidAttemptsLeft(S);
  const lb = leaderboard(S);
  const myP = playerPower(S);
  host.innerHTML = `
    ${featureBanner("ban_raids", "Рейды владык", "🔥")}
    <section class="panel" style="--fc:${factionOf(S).color}">
      <div class="panel-head">🔥 Рейды владык <span class="head-note">набегов сегодня: ${att.used}/${att.max}</span></div>
      <p class="city-hint">Ваша сила: <b>${myP}</b>. Атакуйте соперников — победа приносит часть их склада. Цели обновляются раз в неделю, на один владыку — набег раз в 12 часов.</p>
      <div class="bgrid">
        ${targets.map(t => {
          const cd = (S.raided || {})[t.id];
          const onCd = cd && now - cd < RAID_CFG.cooldown;
          const chance = Math.max(5, Math.min(95, Math.round(50 + (myP - t.power) / Math.max(1, t.power) * 90)));
          const wh = Object.entries(t.warehouse).map(([k, v]) => `${RES_ICON[k] || ""}${v}`).join(" ");
          return `<div class="bcard">
            <div class="bc-top"><span class="bc-icon">${t.icon}</span><b>${t.name}</b><span class="bc-lvl">сила ${t.power}</span></div>
            <div class="bc-desc">Склад: ${wh}</div>
            <div class="bc-cost">Гарнизон: ${t.garrison} · шанс ≈ ${chance}%${onCd ? ` · отбит, снова через ${fmtTime(cd + RAID_CFG.cooldown - now)}` : ""}</div>
            <button class="btn primary sm" data-raid="${t.id}" ${onCd || att.left <= 0 ? "disabled" : ""}>⚔️ Атаковать</button>
          </div>`;
        }).join("")}
      </div>
    </section>
    <section class="panel">
      <div class="panel-head">🏆 Сильнейшие владыки недели</div>
      ${lb.map((e, i) => `<div class="qrow ${e.me ? "done" : ""}"><span>${i + 1}. ${e.me ? "⭐ " : ""}${e.name}${e.me ? " (вы)" : ""}</span><span class="q-reward">сила ${e.power}</span></div>`).join("")}
    </section>`;
  host.querySelectorAll("[data-raid]").forEach(b => b.onclick = () => {
    const res = raidLord(S, b.dataset.raid);
    if (!res.ok) { toast(res.why); return; }
    toast(res.win ? `⚔️ Победа! Добыча: ${res.lootText}` : `💀 ${res.why}`);
    render();
  });
}

/* v6.8: быстрый вход в рейд-отряд генералов */
function openPartyRaid() { screen = "party"; prevScreen = "dungeons"; render(); }
