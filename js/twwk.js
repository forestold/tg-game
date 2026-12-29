/* js/twwk.js — локация «Замок» в стиле браузерной MMO «Третий Мир: Война Королей» (TWWK):
   небо → зелёный ландшафт → Ратуша в центре, постройки кольцами вокруг,
   статус-лампы зелёный/оранжевый/красный (как в TWWK: готово/строится/заблокировано),
   пергаментные окна улучшений, палитра из APK TWWK: дерево #7a502a, пергамент #e5ceaf,
   нижняя панель #3d1904, бирюза #1abab6, шрифт Georgia.
   Механика — существующая (canBuild/startBuild), visuals — только подача. */

/* Порядок и позиции построек в сцене (проценты от края сцены).
   Ратуша — в центре; кольцо 1 — хозяйственные и казармы; кольцо 2 — прочее. */
const TWWK_RING1 = ["farm", "lumber", "quarry", "ironmine", "barracks", "smithy"];
const TWWK_RING2 = ["stable", "archery", "academy", "university", "hospital", "wall", "quarters", "warehouse", "market"];
const TWWK_POS1 = [[31, 33], [50, 24], [69, 33], [29, 54], [71, 54], [50, 62]];
const TWWK_POS2 = [[16, 20], [38, 14], [62, 14], [84, 20], [12, 46], [88, 46], [21, 66], [50, 74], [79, 66]];
/* Декор сцены: облака и деревья (детерминировано, без рандома на рендере) */
const TWWK_DECOR = [
  { e: "☁️", x: 12, y: 8, s: 22 }, { e: "☁️", x: 78, y: 6, s: 26 }, { e: "☁️", x: 48, y: 4, s: 18 },
  { e: "🌲", x: 5, y: 58, s: 24 }, { e: "🌳", x: 94, y: 60, s: 24 }, { e: "🌲", x: 90, y: 30, s: 18 },
  { e: "🌳", x: 8, y: 28, s: 18 }, { e: "🪨", x: 88, y: 78, s: 16 }, { e: "🌾", x: 10, y: 80, s: 16 },
];

/* Статус постройки для статус-лампы: up — строится (оранжевая),
   ok — можно строить/улучшать (зелёная), blocked — заблокировано (красная), max — максимум (бирюза). */
function twwkStatus(s, b) {
  if (s.build && s.build.id === b.id) return "up";
  const lvl = bLevel(s, b.id);
  if (lvl >= b.max) return "max";
  const c = canBuild(s, b.id);
  return c.ok ? "ok" : "blocked";
}

function twwkBHTML(b, x, y, big) {
  const lvl = bLevel(S, b.id);
  const st = twwkStatus(S, b);
  const built = lvl > 0;
  return `<button class="twwk-b ${built ? "built" : ""} ${big ? "big" : ""}" data-twwkb="${b.id}" style="left:${x}%;top:${y}%" title="${b.name}">
    <span class="tw-ico">${b.icon}</span>
    ${built ? `<span class="tw-lvl">${lvl}</span>` : `<span class="tw-plus">+</span>`}
    <span class="tw-light ${st}"></span>
  </button>`;
}

function renderTWWKCastle(host) {
  const f = factionOf(S);
  const r = rates(S);
  const resBar = RES.map(k => `<span class="tw-res">${RES_ICON[k] || ""}${Math.floor(S.res[k] || 0)}</span>`).join("") +
    `<span class="tw-res" title="Золото">💰${Math.floor(S.res.gold || 0)}</span>` +
    `<span class="tw-res" title="Население: армия/лимит">👥${armyPop(S)}/${r.popCap}</span>`;

  let scene = `<div class="twwk-scene">
    <div class="twwk-sky"></div><div class="twwk-ground"></div><div class="twwk-wall" aria-hidden="true"></div>`;
  for (const d of TWWK_DECOR) {
    scene += `<span class="twwk-decor" style="left:${d.x}%;top:${d.y}%;font-size:${d.s}px" aria-hidden="true">${d.e}</span>`;
  }
  const th = bDef("townhall", S.faction);
  if (th) scene += twwkBHTML(th, 50, 46, true);
  TWWK_RING1.forEach((id, i) => { const b = bDef(id, S.faction); if (b) scene += twwkBHTML(b, TWWK_POS1[i][0], TWWK_POS1[i][1], false); });
  TWWK_RING2.forEach((id, i) => { const b = bDef(id, S.faction); if (b) scene += twwkBHTML(b, TWWK_POS2[i][0], TWWK_POS2[i][1], false); });
  scene += `</div>`;

  /* Остальные постройки (включая уникальные фракционные) — чипы «посадка замка» */
  const placed = new Set(["townhall", ...TWWK_RING1, ...TWWK_RING2]);
  const rest = allBuildings(S.faction).filter(b => !placed.has(b.id));
  const chips = rest.length ? `<div class="tw-chips">${rest.map(b => {
    const lvl = bLevel(S, b.id);
    const st = twwkStatus(S, b);
    return `<button class="tw-chip ${lvl ? "built" : ""}" data-twwkb="${b.id}">
      <span class="tw-light ${st}"></span>${b.icon} ${b.name}${lvl ? ` · ${lvl}` : ""}
    </button>`;
  }).join("")}</div>` : "";

  /* Нижняя панель TWWK: прогресс стройки (бирюза) или подсказка */
  let bottom;
  if (S.build) {
    const b = bDef(S.build.id, S.faction);
    const total = Math.max(1, S.build.endTime - S.build.startTime);
    const done = Math.min(1, (Date.now() - S.build.startTime) / total);
    bottom = `<div class="tw-bottom">
      <span>🔨 ${b ? b.icon + " " + b.name : "Стройка"} — строится</span>
      <span class="tw-prog"><i style="width:${Math.round(done * 100)}%"></i></span>
      <span class="tw-time">${fmtTime(S.build.endTime - Date.now())}</span>
    </div>`;
  } else {
    bottom = `<div class="tw-bottom"><span>🏰 ${f.capital}: нажми на постройку, чтобы строить или улучшать. Ратуша — сердце замка, от её уровня зависит всё остальное.</span></div>`;
  }

  host.innerHTML = `
    <div class="tw-topbar">${resBar}</div>
    ${scene}
    ${chips}
    ${bottom}`;

  host.querySelectorAll("[data-twwkb]").forEach(el => {
    el.onclick = () => openTwwkWindow(el.dataset.twwkb);
  });
}

/* Пергаментное окно постройки в стиле TWWK (аналог Window.png из APK). */
function openTwwkWindow(bid) {
  const b = bDef(bid, S.faction);
  if (!b) return;
  const lvl = bLevel(S, bid);
  const st = twwkStatus(S, b);
  const c = canBuild(S, bid);
  const isUp = S.build && S.build.id === bid;

  let effLine = "";
  if (b.prod) {
    effLine = Object.entries(b.prod).map(([k, v]) =>
      `+${v * Math.max(lvl, 1)} ${RES_NAME[k] || k}/час`).join(", ");
  } else if (b.pop) {
    effLine = `+${b.pop * Math.max(lvl, 1)} населения`;
  }

  const inner = `
    <button class="tw-x" data-twx aria-label="Закрыть">✕</button>
    <div class="tw-head">
      <span class="tw-ico-big">${b.icon}</span>
      <div>
        <b class="tw-name">${b.name}</b>
        <div class="tw-sub">Уровень ${lvl}${lvl ? ` из ${b.max}` : ""}${st === "up" ? " · 🔨 строится" : st === "max" ? " · ★ максимум" : ""}</div>
      </div>
    </div>
    <div class="tw-body">
      <div class="tw-desc">${b.desc || ""}</div>
      ${effLine ? `<div class="tw-eff">⚙️ ${effLine}</div>` : ""}
      ${isUp ? progressHTML(S.build, Date.now()) : ""}
      ${lvl < b.max
        ? `<div class="tw-cost">Цена: ${c.ok ? resLine(c.cost) : `<span class="bad">${c.why || "недоступно"}</span>`}</div>
           <button class="tw-btn" data-twwb="${bid}" ${c.ok ? "" : "disabled"}>${lvl ? `⬆ Улучшить до ур. ${lvl + 1}` : "🔨 Построить"}</button>`
        : `<div class="tw-max">★ Максимальный уровень достигнут</div>`}
    </div>`;

  const w = modalWrap(inner, "tw-modal");
  document.body.appendChild(w);
  w.addEventListener("click", (e) => {
    if (e.target === w || e.target.closest("[data-twx]")) { w.remove(); return; }
    const btn = e.target.closest("[data-twwb]");
    if (!btn) return;
    const res = startBuild(S, btn.dataset.twwb);
    if (res.ok) { toast(`🔨 Строительство начато: ${b.name}`); w.remove(); render(); }
    else toast(res.why);
  });
}