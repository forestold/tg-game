/* v6ui.js — экраны V6: Флот, Бездна, Застройка города (эпоха + сетка), Колода карт.
   Грузится после ui.js. Использует S (глобальное состояние), toast(), render(). */

/* ================= ОБЩЕЕ ================= */

function v6Art(id, fallbackHtml, cls) {
  if (typeof artImg === "function" && typeof ART !== "undefined" && ART[id]) return artImg(id, fallbackHtml, cls);
  return fallbackHtml;
}

function v6CostLine(cost) {
  if (!cost) return "";
  return Object.entries(cost).map(([r, v]) => `${RES_ICON[r] || ""}${v}`).join(" ");
}

function v6ResBar(cur, max) {
  const p = Math.max(0, Math.min(100, Math.round((cur / max) * 100)));
  return `<div class="v6-bar"><i style="width:${p}%"></i><span>${cur}/${max} HP</span></div>`;
}

/* ================= ФЛОТ ================= */

function renderFleet(host) {
  const ships = shipsOf(S);
  const vs = voyagesOf(S);
  const yard = shipyardLevel(S);
  const now = Date.now();

  let html = `
    <section class="panel">
      <h2>⚓ Флот и морские рейсы</h2>
      <p class="muted">Верфь ур. ${yard}${yard < 2 ? " — постройте Верфь в городе (эпоха Фьев), чтобы строить корабли" : ""}. Корапли плавают автоматически и приносят добычу, осколки карт и шанс на артефакты.</p>
      <div class="v6-banner">${v6Art("cont_map", "🗺️")}</div>
    </section>`;

  // верфи и корабли
  html += `<section class="panel"><h3>🛠️ Корпуса</h3><div class="v6-list">`;
  for (const sh of FLEET_SHIPS) {
    const owned = ships[sh.id] || 0;
    const locked = yard < sh.req;
    html += `
      <div class="v6-card ${locked ? "locked" : ""}">
        <div class="v6-card-head">
          <span class="v6-icon v6-ship-art">${v6Art("ship_" + sh.id, sh.icon)}</span>
          <div>
            <b>${sh.name}</b> ${owned ? `<span class="chip act">×${owned}</span>` : ""}
            <div class="muted">Атака флота ${sh.combat} · груз ${sh.cargo}</div>
          </div>
        </div>
        ${locked
          ? `<div class="bc-cost">🔒 Нужна верфь ур. ${sh.req}</div>`
          : `<div class="bc-cost">${v6CostLine(sh.cost)}</div>
             <button class="btn small" data-fb="${sh.id}" ${canAfford(S, sh.cost) ? "" : "disabled"}>Построить</button>`}
      </div>`;
  }
  html += `</div></section>`;

  // рейсы
  html += `<section class="panel"><h3>🗺️ Маршруты</h3><div class="v6-list">`;
  for (const v of SEA_VOYAGES) {
    const busy = vs.some(x => x.voyageId === v.id);
    const lootTxt = Object.keys(v.loot).map(r => RES_ICON[r]).join("");
    html += `
      <div class="v6-card ${busy ? "locked" : ""}">
        <div class="v6-card-head">
          <span class="v6-icon">${v.icon}</span>
          <div>
            <b>${v.name}</b>
            <div class="muted">⏱ ${Math.round(v.time / 60000)} мин · ⚠️ опасность ${Math.round(v.danger * 100)}% · 🛡 защита ${v.defense}</div>
            <div class="muted">Добыча: ${lootTxt} · 🎴 ${v.shards} оск.${v.art ? ` · 🎁 артефакт ${Math.round(v.art * 100)}%` : ""}</div>
          </div>
        </div>
        ${busy ? `<div class="bc-cost">Корабль уже в плавании</div>` : ""}
        <div class="v6-row">
          ${FLEET_SHIPS.filter(sh => (ships[sh.id] || 0) > 0 && !vs.some(x => x.shipId === sh.id)).map(sh =>
            `<button class="btn small primary" data-fv="${v.id}|${sh.id}">⛵ ${sh.name}</button>`).join("") || `<span class="muted">Нет свободных кораблей</span>`}
        </div>
      </div>`;
  }
  html += `</div></section>`;

  // активные рейсы
  if (vs.length) {
    html += `<section class="panel"><h3>🧭 В плавании</h3><div class="v6-list">`;
    for (const v of vs) {
      const sh = shipDef(v.shipId), vo = voyageDef(v.voyageId);
      const p = Math.max(0, Math.min(100, Math.round(((now - v.start) / (v.end - v.start)) * 100)));
      html += `
        <div class="v6-card">
          <div class="v6-card-head"><span class="v6-icon">${vo ? vo.icon : "⛵"}</span><div><b>${sh ? sh.name : "?"} → ${vo ? vo.name : "?"}</b></div></div>
          <div class="v6-bar"><i style="width:${p}%"></i><span>${p}%</span></div>
        </div>`;
    }
    html += `</div></section>`;
  }

  host.innerHTML = html;
  host.querySelectorAll("[data-fb]").forEach(b => b.onclick = () => {
    const res = buildShip(S, b.dataset.fb);
    toast(res.ok ? "⚓ Корабль построен!" : res.why);
    render();
  });
  host.querySelectorAll("[data-fv]").forEach(b => b.onclick = () => {
    const [vid, sid] = b.dataset.fv.split("|");
    const res = startVoyage(S, sid, vid);
    toast(res.ok ? "🧭 Корабль вышел в море!" : res.why);
    render();
  });
}

/* ================= БЕЗДНА ================= */

function renderAbyss(host) {
  const ab = abyssOf(S);
  const run = ab.run;

  let html = `<section class="panel"><h2>🌀 Бездна — 20 этажей</h2>
    <p class="muted">Герой спускается один: сила зависит от постоянных улучшений. Чётные этажи дарят выбор бонусов. Смерть забирает половину добычи, отступление сохраняет всё.</p>
    <div class="v6-row">
      <span class="chip">🏆 Рекорд: этаж ${ab.best}</span>
      <span class="chip">✅ Пройдено: ${ab.wins}</span>
      <span class="chip">🎴 Осколки: ${ab.shards}</span>
    </div></section>`;

  if (run) {
    const st = abyssHeroStats(S);
    const e = run.enemy;
    html += `<section class="panel abyss-run">
      <h3>⬇️ Этаж ${run.floor} / ${ABYSS_MAX_FLOOR}</h3>
      <div class="v6-banner">${v6Art(run.enemy && run.enemy.boss ? "exp_boss" : (run.pendingDraft ? "exp_relief" : "exp_gate"), "")}</div>
      ${v6ResBar(run.hp, run.maxHp)}
      <div class="v6-enemy">
        <span class="v6-icon big">${e.icon}</span>
        <div>
          <b>${e.name}</b>${e.boss ? " 👑" : ""}
          <div class="v6-bar enemy"><i style="width:${Math.max(0, Math.round((e.hp / e.maxHp) * 100))}%"></i><span>${e.hp}/${e.maxHp}</span></div>
          <div class="muted">⚔️ ${e.atk} · 🛡 ${e.def}</div>
        </div>
      </div>
      ${run.relics.length ? `<div class="muted">Дары: ${run.relics.map(id => (ABYSS_DRAFTS.find(x => x.id === id) || {}).icon || "?").join(" ")}</div>` : ""}
      <div class="v6-log">${(run.log || []).slice(-5).map(l => `<div>${l.text || l}</div>`).join("")}</div>
      ${run.pendingDraft ? `
        <div class="v6-draft">
          <b>🎁 Дар Бездны — выбери один:</b>
          <div class="v6-list">
            ${run.pendingDraft.map((d, i) => `
              <div class="v6-card draft-card ${d.type}">
                <div class="v6-card-head"><span class="v6-icon">${d.icon}</span><div><b>${d.name}</b><div class="muted">${d.desc}</div></div></div>
                <button class="btn small primary" data-adraft="${i}">Выбрать</button>
              </div>`).join("")}
          </div>
        </div>` : `
        <div class="v6-row">
          <button class="btn primary" data-astrike="1">⚔️ Штурм этажа</button>
          <button class="btn ghost" data-aretreat="1">🏳️ Отступить (${run.earned} 🎴)</button>
        </div>`}
    </section>`;
  } else {
    // мета-улучшения
    html += `<section class="panel"><h3>🔮 Сила Бездны (постоянные улучшения)</h3>
      <div class="v6-banner">${v6Art("exp_gate", "🕳️")}</div><div class="v6-list">`;
    for (const m of ABYSS_META) {
      const lvl = ab.meta[m.id] || 0;
      const cost = abyssUpgradeCost(S, m.id);
      html += `
        <div class="v6-card">
          <div class="v6-card-head"><span class="v6-icon">${m.icon}</span><div><b>${m.name} ур. ${lvl}</b><div class="muted">${m.desc} за уровень</div></div></div>
          <button class="btn small" data-aup="${m.id}" ${ab.shards >= cost ? "" : "disabled"}>Улучшить · ${cost} 🎴</button>
        </div>`;
    }
    html += `</div>
      <div class="v6-row"><button class="btn primary big" data-astart="1">🕳️ Начать спуск</button></div>
      <p class="muted">Стартовые статы: ❤️ ${abyssHeroStats(S).maxHp} · ⚔️ ${abyssHeroStats(S).atk} · 🛡 ${abyssHeroStats(S).def}</p>
    </section>`;
  }

  host.innerHTML = html;
  const a = host.querySelector("[data-astart]");
  if (a) a.onclick = () => { const r = startAbyssRun(S); if (!r.ok) toast(r.why); render(); };
  host.querySelectorAll("[data-astrike]").forEach(b => b.onclick = () => {
    const r = abyssStrike(S);
    if (!r.ok) { toast(r.why); return; }
    if (r.result === "dead") toast(`💀 Погас во тьме… Этажей пройдено: ${r.cleared}. Уцелело ${r.kept} 🎴`);
    else if (r.result === "victory") toast(`🏆 БЕЗДНА ПРОЙДЕНА! +${r.earned} 🎴`);
    else if (r.result === "draft") toast(`⚔️ Этаж ${r.floor} зачищен! +${r.gained} 🎴. Дар Бездны ждёт…`);
    else toast(`⚔️ Этаж ${r.floor - 1} зачищен! +${r.gained} 🎴`);
    render();
  });
  host.querySelectorAll("[data-adraft]").forEach(b => b.onclick = () => {
    const r = abyssPickDraft(S, parseInt(b.dataset.adraft, 10));
    if (!r.ok) toast(r.why); else toast(`${r.draft.icon} ${r.draft.name}`);
    render();
  });
  const ret = host.querySelector("[data-aretreat]");
  if (ret) ret.onclick = () => {
    const r = abyssRetreat(S);
    if (!r.ok) toast(r.why); else toast(`🏳️ Отступление: сохранено ${r.kept} 🎴`);
    render();
  };
  host.querySelectorAll("[data-aup]").forEach(b => b.onclick = () => {
    const r = abyssBuyUpgrade(S, b.dataset.aup);
    toast(r.ok ? "🔮 Улучшено!" : r.why);
    render();
  });
}

/* ================= ЗАСТРОЙКА ГОРОДА + ЭПОХИ ================= */

let v6GridSel = -1; // выбранная ячейка сетки (-1 = нет)
let v6LastBuild = { i: -1, t: 0 }; // последний построенный участок (для всплеска ✨🎉)
let cityZoom = 1;        // v6.8: масштаб карты города
let cityRoadMode = false; // v6.8: режим прокладки дорог
let cityMoveSel = -1;     // v6.8: перенос постройки (исходный участок)

/* ================= ГОРОД: ВИЗУАЛЬНАЯ КАРТА =================
   Ратуша в центре (2×2), вокруг — 60 участков застройки.
   Клик по участку -> меню постройки; клик по построенной -> снос. */

const CITY_STRUCT_ART = { wall_seg: "city_wall", tower: "city_tower", moat: "city_moat", gate: "city_gate", banner: "city_banner", garden: "city_garden" };

/* Живой город: фаза дня/ночи + погода поверх карты города. */
function cityDayPhase() {
  const h = new Date().getHours();
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 18) return "day";
  if (h >= 18 && h < 21) return "dusk";
  return "night";
}
function cityWeatherId() {
  return (typeof S !== "undefined" && S && S.weather) || "clear";
}
function cityFxClass() { return cityDayPhase() + " w-" + cityWeatherId(); }
if (typeof window !== "undefined" && !window.__cityFxTimer) {
  window.__cityFxTimer = setInterval(() => {
    const w = document.querySelector(".town-wrap");
    if (w) w.className = "town-wrap " + cityFxClass();
  }, 60000);
}

/* === v6.2: Деревня — детерминированный ландшафт, дороги, декор ===
   Площадь вокруг ратуши, четыре avenues-просеки к краям карты, лоскутные
   поля (трава/цветы/земля) и деревенские декорации. Всё стабильно
   между рендерами (hash от индекса клетки), логика застройки не меняется. */
function villageHash(i) {
  let h = Math.imul(i + 1, 2654435761) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 16;
  return h >>> 0;
}
const VILLAGE_PLAZA = new Set([19, 20, 26, 29, 34, 37, 43, 44]); // кольцо вокруг ратуши
function villageTerrain(i) {
  const row = Math.floor(i / 8), col = i % 8;
  if (VILLAGE_PLAZA.has(i)) return "plaza";
  if (col === 3 || col === 4 || row === 3 || row === 4) return "path"; // просеки-дороги
  const m = villageHash(i) % 10;
  if (m < 5) return "grass-a";
  if (m < 8) return "grass-b";
  if (m === 8) return "flowers";
  return "dirt";
}
const VILLAGE_DECOR = ["🌲", "🌳", "🪨", "🌾", "🍄", "🌼"];
function villageDecor(i, terr) {
  if (terr === "plaza") {
    if (i === 19 || i === 44) return { e: "🏮", cls: "lamp" };   // фонари у площади
    if (i === 26 || i === 37) return { e: "🌸", cls: "" };       // цветочные клумбы
    return "";
  }
  if (terr === "path") return "";
  const h = villageHash(i ^ 0x9e3779b9);
  if (h % 100 >= 34) return "";                                   // ~1/3 участков с декором
  const e = VILLAGE_DECOR[h % VILLAGE_DECOR.length];
  return { e, cls: (e === "🌲" || e === "🌳") ? "tall" : "" };
}

function renderTownMap(host) {
  const grid = cityGrid(S);
  const builtCount = grid.filter((c, i) => c && !isTownHallCell(i) && c !== "road").length;
  const plotCount = CITY_GRID_SIZE - TOWNHALL_CELLS.length;
  const era = ageProgress(S).cur;
  const thUrl = artUrl(townHallArtId(S));
  const roads = (typeof cityRoads === "function") ? cityRoads(S) : [];

  let html = `<div class="town-wrap ${typeof cityFxClass === "function" ? cityFxClass() : ""}">
    <div class="town-toolbar">
      <button class="btn small ghost ${cityRoadMode ? "act" : ""}" data-ctool="road">🛣️ ${cityRoadMode ? "Кликай по клетке — мостовая (15🪨)" : "Дороги"}</button>
      <span class="town-zoomctl">
        <button class="btn small ghost" data-ctool="zout">−</button>
        <button class="btn small ghost" data-ctool="zreset">⟲</button>
        <button class="btn small ghost" data-ctool="zin">＋</button>
      </span>
    </div>
    <div class="town-zoomwrap" style="transform:scale(${cityZoom})">
    <div class="town-map">
      <div class="town-hall" title="Ратуша — сердце города">
        ${thUrl ? `<img src="${thUrl}" alt="ратуша" loading="lazy" onerror="this.remove()">` : ""}
        <span class="town-hall-ico">🏯</span>
        <span class="town-hall-name">${era.icon} Ратуша</span>
      </div>`;
  for (let i = 0; i < CITY_GRID_SIZE; i++) {
    if (isTownHallCell(i)) continue;
    const isRoadCell = typeof cityIsRoad === "function" && cityIsRoad(grid[i]);
    const st = isRoadCell ? null : cityStructById(grid[i]);
    const artId = st ? CITY_STRUCT_ART[st.id] : null;
    const aUrl = artId ? artUrl(artId) : null;
    const terr = villageTerrain(i);
    const decor = st ? null : villageDecor(i, terr);
    const dh = villageHash(i ^ 0x51ed270b);
    // Жизнь города: дым, искры, бабочки, фонари — детерминированно по участку
    const life = townLifeHTML(st, dh, v6LastBuild.i === i && Date.now() - v6LastBuild.t < 2500);
    html += `<button class="plot v-${terr} ${st ? "built" : ""} ${v6GridSel === i ? "sel" : ""}" data-agrid="${i}" data-bs="${st ? st.id : ""}" title="${st ? st.name + " — " + st.desc : "Свободный участок"}">
      <span class="plot-ico">${st ? st.icon : ""}</span>
      ${aUrl ? `<img class="plot-art" src="${aUrl}" alt="" loading="lazy" onerror="this.remove()">` : ""}
      ${decor ? `<span class="plot-decor ${decor.cls}" style="left:${8 + (dh % 3) * 30}%;bottom:${4 + (dh % 2) * 8}%">${decor.e}</span>` : ""}
      ${isRoadCell ? `<span class="road-tex ${typeof ceRoadNeighbors === "function" ? ceRoadNeighbors(S, i) : ""}"></span>` : ""}
      ${life}
      ${st ? "" : `<span class="plot-plus">+</span>`}
    </button>`;
  }
  html += `</div>
    </div>
    <p class="muted town-caption">🏰 Застроено ${builtCount}/${plotCount} участков · ратуша ${era.name}${cityMoveSel >= 0 ? " · 🚚 выбери новый участок" : ""}${roads.length ? ` · 🛣️ дорог: ${roads.filter(Boolean).length}` : ""}</p>`;

  if (v6GridSel >= 0 && !isTownHallCell(v6GridSel)) {
    const cur = grid[v6GridSel];
    if (cur && !cityIsRoad(cur)) {
      const st = cityStructById(cur);
      html += `<div class="v6-buildmenu">
        <b>${st.icon} ${st.name}</b> <span class="muted">${st.desc}</span>
        <div class="v6-row">
          <button class="btn small" data-cemove="${v6GridSel}">🚚 Перенести</button>
          <button class="btn small danger" data-aremove="${v6GridSel}">Снести (½ возврата)</button>
          <button class="btn small ghost" data-agrid="-1">Закрыть</button>
        </div>
      </div>`;
    } else if (cityIsRoad(cur)) {
      html += `<div class="v6-buildmenu"><b>🛤️ Мостовая</b>
        <div class="v6-row">
          <button class="btn small" data-ceroad="${v6GridSel}">Убрать</button>
          <button class="btn small ghost" data-agrid="-1">Закрыть</button>
        </div>
      </div>`;
    } else {
      html += `<div class="v6-buildmenu"><b>Что построить на участке?</b><div class="v6-list">
        ${CITY_STRUCTS.map(st => `
          <div class="v6-card">
            <div class="v6-card-head"><span class="v6-icon">${st.icon}</span><div><b>${st.name}</b><div class="muted">${st.desc}</div></div></div>
            <button class="btn small" data-abuild="${st.id}" ${canAfford(S, st.cost) ? "" : "disabled"}>${v6CostLine(st.cost)}</button>
          </div>`).join("")}
        <button class="btn small ghost" data-agrid="-1">Отмена</button>
      </div></div>`;
    }
  }
  html += `<div class="town-fx" aria-hidden="true"></div></div>`;

  host.innerHTML = html;
  host.querySelectorAll("[data-agrid]").forEach(b => b.onclick = () => {
    const i = parseInt(b.dataset.agrid, 10);
    if (i < 0) { v6GridSel = -1; cityMoveSel = -1; render(); return; }
    if (cityMoveSel >= 0) {
      const r = cityMove(S, cityMoveSel, i);
      toast(r.ok ? (r.swapped ? "🚚 Постройки поменялись местами" : "🚚 Постройка перенесена") : r.why);
      cityMoveSel = -1; v6GridSel = -1; render(); return;
    }
    if (cityRoadMode) {
      const r = ceCityPlaceRoad(S, i);
      toast(r.ok ? "🛤️ Мостовая проложена" : r.why);
      render(); return;
    }
    v6GridSel = i;
    render();
  });
  host.querySelectorAll("[data-cemove]").forEach(b => b.onclick = () => {
    cityMoveSel = parseInt(b.dataset.cemove, 10);
    toast("🚚 Кликни по другому участку — постройка переедет");
    render();
  });
  host.querySelectorAll("[data-ceroad]").forEach(b => b.onclick = () => {
    const r = cityRemoveRoad(S, parseInt(b.dataset.ceroad, 10));
    toast(r.ok ? "🧹 Мостовая убрана" : r.why);
    v6GridSel = -1;
    render();
  });
  host.querySelectorAll("[data-ctool]").forEach(b => b.onclick = () => {
    const tool = b.dataset.ctool;
    if (tool === "road") { cityRoadMode = !cityRoadMode; toast(cityRoadMode ? "🛣️ Режим дорог: кликай по свободным клеткам" : "Режим дорог выключен"); }
    else if (tool === "zin") cityZoom = Math.min(1.8, cityZoom + 0.2);
    else if (tool === "zout") cityZoom = Math.max(0.6, cityZoom - 0.2);
    else if (tool === "zreset") cityZoom = 1;
    render();
  });
  host.querySelectorAll("[data-abuild]").forEach(b => b.onclick = () => {
    const r = buildCityStruct(S, v6GridSel, b.dataset.abuild);
    if (r.ok) v6LastBuild = { i: v6GridSel, t: Date.now() };
    toast(r.ok ? "🏗️ Построено!" : (r.why || "Не хватает ресурсов"));
    v6GridSel = -1;
    render();
  });
  host.querySelectorAll("[data-aremove]").forEach(b => b.onclick = () => {
    const r = removeCityStruct(S, parseInt(b.dataset.aremove, 10));
    toast(r.ok ? "🧨 Снесено, половина ресурсов возвращена" : r.why);
    v6GridSel = -1;
    render();
  });
}

function renderCityGrid(host) {
  const p = ageProgress(S);
  const bonus = cityGridBonus(S);
  const bonusTxt = Object.entries(bonus).map(([k, v]) => {
    const names = { atk: "атака", def: "защита", gold: "золото", loot: "добыча", prod: "произв." };
    return `+${Math.round(v * 100)}% ${names[k] || k}`;
  }).join(" · ");

  let html = `<section class="panel">
    <h2>${p.cur.icon} ${p.cur.name}</h2>
    ${bonusTxt ? `<p class="muted">Бонус застройки: ${bonusTxt}</p>` : `<p class="muted">Застройте город в вкладке «Город» — бонусы застройки работают всегда.</p>`}
    ${p.cur.art ? `<div class="v6-banner">${v6Art(p.cur.art, p.cur.icon)}</div>` : ""}
  </section>`;

  // эпоха
  if (p.max) {
    html += `<section class="panel"><h3>🌌 Высшая эпоха достигнута!</h3></section>`;
  } else {
    html += `<section class="panel">
      <h3>⏫ Следующая эпоха: ${p.next.icon} ${p.next.name}</h3>
      ${p.next.art ? `<div class="v6-banner">${v6Art(p.next.art, p.next.icon)}</div>` : ""}
      <p class="muted">${p.next.desc}</p>
      <div class="v6-row">
        <span class="chip ${p.lvlOk ? "ok" : ""}">👑 Уровень ${p.lvl}/${p.next.req.lvl}</span>
        <span class="chip ${p.bsumOk ? "ok" : ""}">🏗️ Здания ${p.bsum}/${p.next.req.bsum}</span>
      </div>
      <div class="bc-cost">${v6CostLine(p.cost)}</div>
      <button class="btn primary" data-aadvance="1" ${p.can ? "" : "disabled"}>⏫ Сменить эпоху</button>
    </section>`;
  }

  // здания эпох
  const ageB = BUILDINGS.filter(b => b.age);
  html += `<section class="panel"><h3>🏛️ Здания эпох</h3><div class="bgrid">`;
  for (const b of ageB) {
    const lvl = bLevel(S, b.id);
    const locked = (S.age || 1) < b.age;
    html += `
      <div class="bcard ${locked ? "locked" : ""}">
        <div class="bc-icon">${b.icon}</div>
        <b>${b.name}</b>
        <div class="muted">${b.age ? ageNameById(b.age) : ""} · ур. ${lvl}/${b.max}</div>
        ${locked ? `<div class="bc-cost">🔒 Эпоха ${b.age}</div>` : `<button class="btn small" data-bb="${b.id}">Прокачать</button>`}
      </div>`;
  }
  html += `</div></section>`;

  host.innerHTML = html;
  const adv = host.querySelector("[data-aadvance]");
  if (adv) adv.onclick = () => {
    const r = advanceAge(S);
    toast(r.ok ? `⏫ Новая эпоха: ${ageNameById(r.age)}!` : r.why);
    render();
  };
}

/* ================= КОЛОДА КАРТ ================= */

function renderCards(host) {
  const cards = cardsOf(S);
  const sh = shardsOf(S);
  const deck = deckOf(S);
  const owned = UNITS.filter(u => (cards[u.id] || 0) > 0);
  const totalShards = Object.values(sh).reduce((a, b) => a + b, 0);

  let html = `<section class="panel">
    <h2>🎴 Боевая колода</h2>
    <p class="muted">Соберите 7 карт войск из осколков. Карты в колоде усиливают соответствующие юниты в походах (+2% за уровень карты). Осколки падают в подземельях, морских рейсах и Бездне.</p>
    <div class="v6-row"><span class="chip">🎴 Осколков: ${totalShards}</span><span class="chip">📚 Карт: ${owned.length}</span></div>
  </section>`;

  // слоты колоды
  html += `<section class="panel"><h3>🃏 Слоты колоды</h3><div class="v6-deck">`;
  for (let i = 0; i < 7; i++) {
    const uid = deck[i];
    const u = uid ? unitDef(uid) : null;
    html += `<button class="v6-slot ${u ? "filled r-" + unitRarity(u) : ""}" data-aslot="${i}">
      ${u ? `<span class="vs-icon">${u.icon || "⚔️"}</span><span class="vs-lvl">ур.${cards[uid]}</span>` : `<span class="vs-plus">${v6Art("card_back", "+")}</span>`}
    </button>`;
  }
  html += `</div><p class="muted">Нажмите на слот, чтобы выбрать карту. Повторная карта в двух слотах невозможна.</p></section>`;

  // коллекция
  html += `<section class="panel"><h3>📚 Коллекция</h3>`;
  if (!owned.length) {
    html += `<p class="muted">Карт пока нет. Проходите подземелья и морские рейсы — осколки выпадают сами.</p>`;
  } else {
    html += `<div class="v6-banner">${v6Art("card_pack", "🎴")}</div><div class="v6-list">`;
    for (const u of owned) {
      const lvl = cards[u.id] || 0;
      const have = sh[u.id] || 0;
      const need = cardShardNeed(u.id, lvl);
      const maxed = lvl >= CARD_MAX_LVL;
      html += `
        <div class="v6-card r-${unitRarity(u)}">
          <div class="v6-card-head">
            <span class="v6-icon">${u.icon || "⚔️"}</span>
            <div><b>${u.name}</b> <span class="chip rar-${unitRarity(u)}">${CARD_RARITY_NAME[unitRarity(u)]}</span>
              <div class="muted">Уровень ${lvl}/${CARD_MAX_LVL}${maxed ? " · максимум" : ` · ${have}/${need} 🎴`}</div>
              ${deck.includes(u.id) ? `<div class="muted">✅ В колоде</div>` : ""}
            </div>
          </div>
          ${maxed ? "" : `<button class="btn small" data-avlvl="${u.id}" ${have >= need ? "" : "disabled"}>⬆️ Улучшить</button>`}
        </div>`;
    }
    html += `</div>`;
  }
  html += `</section>`;

  host.innerHTML = html;
  host.querySelectorAll("[data-aslot]").forEach(b => b.onclick = () => {
    const slot = parseInt(b.dataset.aslot, 10);
    v6SlotPick = slot;
    render();
  });
  host.querySelectorAll("[data-avlvl]").forEach(b => b.onclick = () => {
    const uid = b.dataset.avlvl;
    const r = cardLevelUp(S, uid);
    toast(r.ok ? `⬆️ Карта ${unitDef(uid).name}: уровень ${r.lvl}!` : r.why);
    render();
    /* Искры при повышении уровня карты */
    if (r.ok && typeof fxBurst === "function") {
      const el = document.querySelector(`[data-avlvl="${uid}"]`);
      if (el) fxBurst(host, `[data-avlvl="${uid}"]`, ["⬆️", "✨", "⭐"], 6);
    }
  });

  // пикер слота
  if (v6SlotPick >= 0 && v6SlotPick <= 6) {
    const owned2 = UNITS.filter(u => (cards[u.id] || 0) > 0);
    const picker = document.createElement("div");
    picker.className = "v6-picker";
    picker.innerHTML = `
      <div class="v6-picker-box">
        <b>Слот ${v6SlotPick + 1}: выберите карту</b>
        <div class="v6-list">
          <button class="btn small ghost" data-apick="">✖ Очистить слот</button>
          ${owned2.map(u => `<button class="btn small ${deck[v6SlotPick] === u.id ? "primary" : ""}" data-apick="${u.id}">${u.icon || "⚔️"} ${u.name} · ур.${cards[u.id]}${deck.includes(u.id) && deck[v6SlotPick] !== u.id ? " (занята)" : ""}</button>`).join("")}
        </div>
        <button class="btn small ghost" data-apick="-1">Закрыть</button>
      </div>`;
    host.appendChild(picker);
    picker.querySelectorAll("[data-apick]").forEach(b => b.onclick = () => {
      const val = b.dataset.apick;
      if (val === "-1") { v6SlotPick = -1; render(); return; }
      const slotIdx = v6SlotPick;
      const r = deckSet(S, v6SlotPick, val || null);
      toast(r.ok ? "🃏 Колода обновлена" : r.why);
      v6SlotPick = -1;
      render();
      /* Раскрытие: флип слота + искры при успешной установке карты */
      if (r.ok && val) {
        const el = document.querySelector(`[data-aslot="${slotIdx}"]`);
        if (el) {
          el.classList.add("fx-flip");
          setTimeout(() => el.classList.remove("fx-flip"), 750);
          if (typeof fxBurst === "function") fxBurst(host, `[data-aslot="${slotIdx}"]`, ["✦", "🃏", "✨", "⭐"], 7);
        }
      }
    });
  }
}

let v6SlotPick = -1;