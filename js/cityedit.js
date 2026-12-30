/* js/cityedit.js — v7.0 «Эпическое обновление» #1: Градостроитель.
 * Свободная планировка города: мостовые (дороги) между постройками,
 * перенос зданий между участками (без потерь), снос с возвратом.
 * Ратуша — неподвижна. Чистая логика (ce*) тестируема headless.
 */

const CITY_ROAD = { id: "road", name: "Мостовая", icon: "🛤️", cost: { stone: 15 }, bonus: {}, desc: "Дорога между постройками. Копейки, а вид — на порядок." };

/* Дорога — псевдо-постройка: живёт в той же сетке, бонусов не даёт */
function cityIsRoad(cellId) { return cellId === "road"; }
function cityRoadCount(s) {
  const g = (typeof cityGrid === "function") ? cityGrid(s) : (s.cityGrid || []);
  return g.filter(c => c === "road").length;
}

/* Перенос постройки из клетки from в клетку to (обмен, если to занята).
   Ратуша неподвижна; пустая клетка-источник — ошибка. */
function cityMove(s, from, to) {
  const g = (typeof cityGrid === "function") ? cityGrid(s) : s.cityGrid;
  if (!Array.isArray(g)) return { ok: false, why: "Сетка не готова" };
  if (!Number.isInteger(from) || !Number.isInteger(to)) return { ok: false, why: "Плохой выбор" };
  if (from === to) return { ok: false, why: "Это же тот же участок" };
  if (from < 0 || to < 0 || from >= g.length || to >= g.length) return { ok: false, why: "За пределами города" };
  if ((typeof isTownHallCell === "function") && (isTownHallCell(from) || isTownHallCell(to)))
    return { ok: false, why: "Ратуша неподвижна — это сердце города" };
  const a = g[from];
  if (!a) return { ok: false, why: "Там пусто — переносить нечего" };
  const b = g[to];
  g[to] = a;
  g[from] = b || null;
  return { ok: true, swapped: !!b };
}

/* Карта дорог для рендера: какие клетки заняты мостовой */
function cityRoads(s) {
  const g = (typeof cityGrid === "function") ? cityGrid(s) : (s.cityGrid || []);
  return g.map(c => c === "road");
}

/* Флаги соединения дороги (n/e/s/w) для CSS-текстуры */
function ceRoadNeighbors(s, i) {
  const g = (typeof cityGrid === "function") ? cityGrid(s) : (s.cityGrid || []);
  const cls = [];
  const row = Math.floor(i / 8), col = i % 8;
  if (row > 0 && g[i - 8] === "road") cls.push("n");
  if (col < 7 && g[i + 1] === "road") cls.push("e");
  if (row < 7 && g[i + 8] === "road") cls.push("s");
  if (col > 0 && g[i - 1] === "road") cls.push("w");
  return cls.join(" ");
}

/* Проложить мостовую: 15 камня, пустая клетка вне ратуши */
function ceCityPlaceRoad(s, idx) {
  const g = (typeof cityGrid === "function") ? cityGrid(s) : (s.cityGrid || []);
  if (!Number.isInteger(idx) || idx < 0 || idx >= g.length) return { ok: false, why: "За пределами города" };
  if ((typeof isTownHallCell === "function") && isTownHallCell(idx)) return { ok: false, why: "Ратуша занята" };
  if (g[idx]) return { ok: false, why: g[idx] === "road" ? "Дорога уже здесь" : "Участок занят постройкой" };
  if (typeof canAfford === "function" ? !canAfford(s, CITY_ROAD.cost) : false)
    return { ok: false, why: "Не хватает камня" };
  payCost(s, CITY_ROAD.cost);
  g[idx] = "road";
  return { ok: true };
}

/* Снос дороги — бесплатно, без возврата (камень уже в земле) */
function cityRemoveRoad(s, idx) {
  const g = (typeof cityGrid === "function") ? cityGrid(s) : s.cityGrid;
  if (!g || g[idx] !== "road") return { ok: false, why: "Это не дорога" };
  g[idx] = null;
  return { ok: true };
}