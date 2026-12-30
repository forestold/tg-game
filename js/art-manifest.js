/* art-manifest.js — карта генеративного арта (91 id) → пути к файлам.
   Картинки кладутся в assets/art/<category>/<id>.webp (см. assets/art/README.md).
   Если файла нет — onerror возвращает векторный SVG-арт из assets.js, игра не ломается.
   Генератор: design/art_prompts.json (GigaChat-промпты). */

const ART_CATEGORIES = {"cap": "capitals", "port": "portraits", "gen": "generals", "ren": "hero", "mon": "creatures", "dg": "dungeons", "city": "cities", "map": "screens", "cover": "screens", "onb": "screens", "ev": "screens", "pet": "pets", "gd": "guilds", "gem": "gems", "cmp": "campaign", "seas": "screens", "age": "ages", "ship": "fleet", "cls": "classes", "exp": "expedition", "card": "cards", "townhall": "townhall", "dr": "features", "wb": "features", "dip": "features", "spy": "features", "af": "features", "cd": "features", "tac": "features", "rp": "features", "nb": "features"};

// Все 57 id арта — единый источник правды для слотов.
const ART_IDS = ["cap_kageri", "cap_eizen", "cap_arkvel", "cap_noktari", "cap_hikaris", "port_kageri_m", "port_kageri_f", "port_eizen_m", "port_eizen_f", "port_arkvel_m", "port_arkvel_f", "port_noktari_m", "port_noktari_f", "port_hikaris_m", "port_hikaris_f", "gen_kageri_1", "gen_kageri_2", "gen_kageri_3", "gen_eizen_1", "gen_eizen_2", "gen_eizen_3", "gen_arkvel_1", "gen_arkvel_2", "gen_arkvel_3", "gen_noktari_1", "gen_noktari_2", "gen_noktari_3", "gen_hikaris_1", "gen_hikaris_2", "gen_hikaris_3", "ren_neutral", "ren_kageri", "ren_eizen", "ren_arkvel", "ren_noktari", "ren_hikaris", "mon_wolf", "mon_spider", "mon_golem", "mon_drake", "mon_wraith", "mon_kraken", "dg_goblin", "dg_orc", "dg_wyvern", "dg_beacon", "city_kageri", "city_eizen", "city_arkvel", "city_noktari", "city_hikaris", "map_world", "cover_main", "onb_1", "onb_2", "ev_victory", "ev_defeat", "pet_wolf", "pet_falcon", "pet_boar", "pet_owl", "pet_cat", "pet_horse", "pet_lion", "pet_drake", "pet_unicorn", "pet_dragon", "gd_vanguard", "gd_harvest", "gd_arcane", "gd_merchants", "gd_wardens", "gem_ruby", "gem_sapphire", "gem_emerald", "gem_amethyst", "gem_topaz", "gem_diamond", "cmp01", "cmp02", "cmp03", "cmp04", "cmp05", "cmp06", "cmp07", "cmp08", "cmp09", "cmp10", "cmp11", "cmp12", "seas_banner",
  "age_tribal", "age_feudal", "age_magic", "age_arcane",
  "ship_sloop", "ship_galleon", "ship_mystic", "cont_map",
  "cls_necromancer", "cls_tamer", "cls_chrono", "cls_summoner", "cls_warlord", "cls_guardian", "cls_alchemist", "cls_shadow",
  "exp_gate", "exp_boss", "exp_relief",
  "card_back", "card_pack",
  "city_wall", "city_tower",
  "townhall_tribal", "townhall_feudal", "townhall_magic", "townhall_arcane",
  "plot_grass", "city_moat", "city_gate", "city_banner", "city_garden",
  // v7.x баннеры экранов фич (features/) + баннер кампании (campaign/)
  "dr_lair", "wb_boss", "dip_hall", "spy_net", "af_forge", "cd_defense",
  "tac_arena", "rp_raid", "nb_clan", "cmp2_banner"];

const ART_DIR_OVERRIDE = { city_wall: "city", city_tower: "city", cont_map: "fleet",
  plot_grass: "city", city_moat: "city", city_gate: "city", city_banner: "city", city_garden: "city" };
const ART = {};
for (const _id of ART_IDS) {
  const _cat = ART_DIR_OVERRIDE[_id] || ART_CATEGORIES[_id.split('_')[0]] || ART_CATEGORIES[_id.slice(0, 3)];
  ART[_id] = { id: _id, category: _cat, path: 'assets/art/' + _cat + '/' + _id + '.webp' };
}

function artUrl(id) { const a = ART[id]; return a ? a.path : null; }
function artCategory(id) { const a = ART[id]; return a ? a.category : null; }

/* featureBanner(id, title, emoji) — баннер экрана фичи (v7.3):
   генеративный арт с авто-фолбэком на градиентный блок с эмодзи.
   Используется экранами v7.x (драконы, босс, дипломатия, шпионы и т.д.). */
function featureBanner(id, title, emoji) {
  const fb = '<div class="fb-fallback">' + (emoji || "🎴") + "</div>";
  let img = fb;
  try {
    if (typeof artImg === "function" && typeof ART !== "undefined" && ART[id]) img = artImg(id, fb);
  } catch (e) { /* фолбэк */ }
  return '<div class="feature-banner">' + img + '<div class="fb-title">' + (title || "") + "</div></div>";
}

// Реестр SVG-фолбэков (ключ -> html), чтобы не экранировать SVG внутри onerror.
window.__ART_FALLBACK = window.__ART_FALLBACK || {};
/* artImg(id, fallbackSvg, cls, eager) — <img> с авто-фолбэком на SVG при 404.
   Если файл не найден, onerror подменяет img на переданный SVG.
   eager=true → loading="eager" + fetchpriority="high" (картинки над сгибом,
   которые должны грузиться сразу, а не по скроллу). */
function artImg(id, fallbackSvg, cls, eager) {
  const a = ART[id];
  const fb = fallbackSvg || '';
  if (!a) return fb;
  const key = 'artfb_' + id;
  window.__ART_FALLBACK[key] = fb;
  const loadAttr = eager ? ' loading="eager" fetchpriority="high"' : ' loading="lazy"';
  return '<img class="art-img' + (cls ? ' ' + cls : '') + '" src="' + a.path + '" alt="' + id + '"' + loadAttr +
         ' onerror="var e=this; e.outerHTML = window.__ART_FALLBACK[\'' + key + '\'] || \'\';">';
}
