/* art-wiring.js — подключает генеративный арт (art-manifest.js) к рендеру.
   Перехватывает 6 функций assets.js: если для слота есть webp в манифесте —
   возвращает <img class="art-img"> с авто-фолбэком на SVG через onerror;
   если слота нет или что-то упало — возвращает исходный SVG без изменений.
   Полностью обратимо: убрать этот файл + <script> из index.html + CSS-блок .art-img.
   Порядок загрузки в index.html: assets.js -> art-manifest.js -> art-wiring.js -> ui.js */
(function () {
  "use strict";

  // Обёртка: id -> <img>+фолбэк, иначе исходный svg. Никогда не бросает наружу.
  function _art(id, svg) {
    try {
      if (id && typeof artImg === "function" && typeof ART !== "undefined" && ART[id]) {
        return artImg(id, svg);
      }
    } catch (e) { /* любой сбой — откат на SVG */ }
    return svg;
  }

  // Перехват глобальной функции рендера: orig(...args)->svg, idFn(...args)->id|null.
  function _wrap(fnName, idFn) {
    var orig = window[fnName];
    if (typeof orig !== "function") return; // функции нет — пропускаем
    window[fnName] = function () {
      var svg = orig.apply(this, arguments);
      var id = null;
      try { id = idFn.apply(null, arguments); } catch (e) { id = null; }
      return _art(id, svg);
    };
  }

  // Маппинг имени генерала на gen_{faction}_{1..3} (порядок в массиве фракции).
  function _generalId(fid, stars, gkey) {
    try {
      if (gkey && typeof factionById === "function") {
        var f = factionById(fid);
        if (f && Array.isArray(f.generals)) {
          var i = f.generals.findIndex(function (g) { return g.name === gkey; });
          if (i >= 0) return "gen_" + fid + "_" + (i + 1);
        }
      }
    } catch (e) { /* игнор */ }
    return null;
  }

  _wrap("capitalArtSVG",      function (fid) { return "cap_" + fid; });
  _wrap("citySVG",            function (fid) { return "city_" + fid; });
  _wrap("portraitSVG",        function (fid, gender) { return "port_" + fid + "_" + (gender || "m"); });
  _wrap("protagonistSVG",     function (fid) { return "ren_" + fid; });
  _wrap("monsterSVG",         function (type) { return "mon_" + type; });
  // territoriesSVG НЕ оборачиваем: её вывод вставляется внутрь <svg> (worldG),
  // а <img> внутри SVG — breakout-тег, парсер ломает всю структуру карты.
  // Фон карты рендерится в ui.js как нативный SVG-<image>.
  _wrap("generalPortraitSVG", _generalId);
  // v9: сцены экранов фич — sc_{screenId} (рыбалка, алхимия, рынок, ...)
  _wrap("sceneArtSVG", function (screenId) { return screenId ? "sc_" + screenId : null; });
})();