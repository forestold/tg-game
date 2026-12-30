/* js/worldlife.js — v7.0 «Эпическое обновление» #3: Живой мир.
 * Карта королевств «дышит»: NPC-патрули и торговые караваны движутся между
 * столицами детерминированно по времени, погода накладывается оверлеем,
 * день/ночь синхронизированы с фазой суток замка.
 * Чистая логика (wl*) тестируема headless; SVG-рендер — для карты.
 */

const WL_ROUTES = [
  // [от, до] — детерминированный список маршрутов между столицами
  ["kageri", "eizen"], ["eizen", "hikaris"], ["hikaris", "arkvel"],
  ["arkvel", "noktari"], ["noktari", "eizen"], ["kageri", "hikaris"],
  ["hikaris", "noktari"], ["arkvel", "eizen"],
];
const WL_ARMY_COUNT = 5;        // патрулей + караванов
const WL_PERIOD_BASE = 100000;  // мс на полный рейс туда-обратно (базовый)

/* Детерминированный маршрут армии i */
function wlArmyRoute(i) {
  const r = WL_ROUTES[i % WL_ROUTES.length];
  const caravan = (i % 3 === 2);           // каждый 3-й — караван
  const period = WL_PERIOD_BASE * (caravan ? 1.7 : 1) * (0.8 + ((i * 37) % 10) / 25);
  const phase = ((i * 100003) % 1000) / 1000;
  return { id: "wl" + i, from: r[0], to: r[1], period, phase, caravan };
}

/* Позиция армии на момент now (0..1 по маршруту, пинг-понг) */
function wlArmyProg(route, now) {
  const t = ((now / route.period) + route.phase) % 1;
  // пинг-понг: 0..0.5 туда, 0.5..1 обратно
  return t <= 0.5 ? t * 2 : (1 - t) * 2;
}
function wlArmyPos(route, now) {
  const a = CAPITAL_POS[route.from], b = CAPITAL_POS[route.to];
  if (!a || !b) return null;
  const p = wlArmyProg(route, now);
  return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p, prog: p };
}

/* Все живые армии на момент now */
function wlNpcArmies(now) {
  const out = [];
  for (let i = 0; i < WL_ARMY_COUNT; i++) {
    const route = wlArmyRoute(i);
    const pos = wlArmyPos(route, now);
    if (!pos) continue;
    const f = factionById ? factionById(route.from) : null;
    out.push({
      id: route.id, x: pos.x, y: pos.y, prog: pos.prog,
      icon: route.caravan ? "🚚" : "⚔️",
      type: route.caravan ? "caravan" : "patrol",
      color: f ? f.color : "#888",
      from: route.from, to: route.to,
      name: route.caravan ? "Караван" : "Патруль",
    });
  }
  return out;
}

/* Погода: текущая (если активна) или детерминированная по дню */
function wlWeather(s, now) {
  if (s && s.weather && (s.weatherUntil || 0) > now) return weatherById ? weatherById(s.weather) : null;
  if (typeof WEATHER === "undefined" || !WEATHER.length) return null;
  const day = Math.floor((now || Date.now()) / 86400000);
  let total = 0; for (const w of WEATHER) total += w.weight;
  let r = (hashId("wx:" + day) % 1000) / 1000 * total;
  for (const w of WEATHER) { r -= w.weight; if (r <= 0) return w; }
  return WEATHER[0];
}

/* Оверлей погоды (HTML-класс для map-wrap) */
function wlWeatherClass(w) {
  if (!w) return "";
  return "wx-" + w.id;
}

/* SVG-слой жизни карты: патрули, караваны, следы маршрутов */
function worldLifeSVG(now) {
  if (typeof document === "undefined" && typeof CAPITAL_POS === "undefined") return "";
  const armies = wlNpcArmies(now || Date.now());
  const trails = armies.map(a => {
    const p1 = CAPITAL_POS[a.from], p2 = CAPITAL_POS[a.to];
    if (!p1 || !p2) return "";
    return `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${a.color}" stroke-width="1" stroke-dasharray="2 10" opacity=".18"/>`;
  }).join("");
  const markers = armies.map(a => `
    <g class="wl-army wl-army-${a.type}" data-wl="${a.id}">
      <circle cx="${a.x}" cy="${a.y}" r="${a.type === "caravan" ? 9 : 8}" fill="#0b0f1a" stroke="${a.color}" stroke-width="2" opacity=".9"/>
      <text x="${a.x}" y="${a.y + 4}" text-anchor="middle" font-size="${a.type === "caravan" ? 11 : 10}">${a.icon}</text>
      <title>${a.name} ${factionById ? factionById(a.from).name : ""} → ${factionById ? factionById(a.to).name : ""}</title>
    </g>`).join("");
  return `<g class="wl-layer">${trails}${markers}</g>`;
}

/* Оверлей дня/ночи для карты (CSS-класс по фазе суток) */
function wlDayClass(d) {
  const ph = (typeof twwkDayPhase === "function") ? twwkDayPhase(d || new Date()) : "day";
  return "wd-" + ph;
}