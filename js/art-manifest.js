/* art-manifest.js — карта генеративного арта (57 id) → пути к файлам.
   Картинки кладутся в assets/art/<category>/<id>.webp (см. assets/art/README.md).
   Если файла нет — onerror возвращает векторный SVG-арт из assets.js, игра не ломается.
   Генератор: design/art_prompts.json (GigaChat-промпты). */

const ART_CATEGORIES = {"cap": "capitals", "port": "portraits", "gen": "generals", "ren": "hero", "mon": "creatures", "dg": "dungeons", "city": "cities", "map": "screens", "cover": "screens", "onb": "screens", "ev": "screens"};

// Все 57 id арта — единый источник правды для слотов.
const ART_IDS = ["cap_kageri", "cap_eizen", "cap_arkvel", "cap_noktari", "cap_hikaris", "port_kageri_m", "port_kageri_f", "port_eizen_m", "port_eizen_f", "port_arkvel_m", "port_arkvel_f", "port_noktari_m", "port_noktari_f", "port_hikaris_m", "port_hikaris_f", "gen_kageri_1", "gen_kageri_2", "gen_kageri_3", "gen_eizen_1", "gen_eizen_2", "gen_eizen_3", "gen_arkvel_1", "gen_arkvel_2", "gen_arkvel_3", "gen_noktari_1", "gen_noktari_2", "gen_noktari_3", "gen_hikaris_1", "gen_hikaris_2", "gen_hikaris_3", "ren_neutral", "ren_kageri", "ren_eizen", "ren_arkvel", "ren_noktari", "ren_hikaris", "mon_wolf", "mon_spider", "mon_golem", "mon_drake", "mon_wraith", "mon_kraken", "dg_goblin", "dg_orc", "dg_wyvern", "dg_beacon", "city_kageri", "city_eizen", "city_arkvel", "city_noktari", "city_hikaris", "map_world", "cover_main", "onb_1", "onb_2", "ev_victory", "ev_defeat"];

const ART = {};
for (const _id of ART_IDS) {
  const _cat = ART_CATEGORIES[_id.split('_')[0]];
  ART[_id] = { id: _id, category: _cat, path: 'assets/art/' + _cat + '/' + _id + '.webp' };
}

function artUrl(id) { const a = ART[id]; return a ? a.path : null; }
function artCategory(id) { const a = ART[id]; return a ? a.category : null; }

// Реестр SVG-фолбэков (ключ -> html), чтобы не экранировать SVG внутри onerror.
window.__ART_FALLBACK = window.__ART_FALLBACK || {};
/* artImg(id, fallbackSvg, cls) — <img> с авто-фолбэком на SVG при 404.
   Если файл не найден, onerror подменяет img на переданный SVG. */
function artImg(id, fallbackSvg, cls) {
  const a = ART[id];
  const fb = fallbackSvg || '';
  if (!a) return fb;
  const key = 'artfb_' + id;
  window.__ART_FALLBACK[key] = fb;
  return '<img class="art-img' + (cls ? ' ' + cls : '') + '" src="' + a.path + '" alt="' + id + '" loading="lazy"' +
         ' onerror="var e=this; e.outerHTML = window.__ART_FALLBACK[\'' + key + '\'] || \'\';">';
}
