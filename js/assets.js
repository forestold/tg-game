/* assets.js — оригинальный векторный арт пяти рас.
   Гербальды, портреты (м/ж), генералы, архитектуры столиц.
   Всё рисуется кодом: силуэты, причёски, одежда, эффекты энергии — уникальны для каждой расы. */

function svgWrap(inner, vb = "0 0 200 200") {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${inner}</svg>`;
}

/* ================= ГЕРБАЛЬДЫ ================= */
/* Уникальная форма у каждой фракции — не просто смена цвета. */

const EMBLEMS = {
  kageri: (c1, c2) => svgWrap(`
    <defs><radialGradient id="ek" cx="50%" cy="40%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></radialGradient></defs>
    <circle cx="100" cy="100" r="92" fill="url(#ek)" opacity=".15"/>
    <path d="M100 8 L118 62 L172 40 L138 88 L192 100 L138 112 L172 160 L118 138 L100 192 L82 138 L28 160 L62 112 L8 100 L62 88 L28 40 L82 62 Z" fill="${c1}" opacity=".9"/>
    <circle cx="100" cy="100" r="42" fill="none" stroke="${c1}" stroke-width="6"/>
    <path d="M100 66 A34 34 0 0 1 134 100 A26 26 0 0 1 108 126 A18 18 0 0 1 90 108 A10 10 0 0 1 100 98" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
    <circle cx="100" cy="100" r="8" fill="#fff"/>`),
  eizen: (c1, c2) => svgWrap(`
    <defs><radialGradient id="ee" cx="50%" cy="35%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></radialGradient></defs>
    <circle cx="100" cy="100" r="92" fill="url(#ee)" opacity=".15"/>
    <path d="M100 10 C120 40 118 60 100 78 C82 60 80 40 100 10 Z" fill="${c1}"/>
    <path d="M60 40 C75 60 78 78 70 92 C55 80 50 58 60 40 Z" fill="${c1}" opacity=".8"/>
    <path d="M140 40 C150 58 145 80 130 92 C122 78 125 60 140 40 Z" fill="${c1}" opacity=".8"/>
    <path d="M46 96 L154 96 L138 118 L62 118 Z" fill="${c1}"/>
    <path d="M92 118 L108 118 L104 178 L100 190 L96 178 Z" fill="#fff"/>
    <path d="M84 150 L116 150 L112 162 L88 162 Z" fill="${c1}"/>
    <circle cx="100" cy="96" r="10" fill="#fff"/>`),
  arkvel: (c1, c2) => svgWrap(`
    <defs><radialGradient id="ea" cx="50%" cy="40%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></radialGradient></defs>
    <circle cx="100" cy="100" r="92" fill="url(#ea)" opacity=".15"/>
    <path d="M100 12 C60 40 40 90 46 140 C50 170 70 188 100 190 C130 188 150 170 154 140 C160 90 140 40 100 12 Z" fill="none" stroke="${c1}" stroke-width="8"/>
    <path d="M100 30 L100 170 M60 70 C80 90 80 120 66 150 M140 70 C120 90 120 120 134 150" stroke="${c1}" stroke-width="6" fill="none" stroke-linecap="round"/>
    <path d="M100 55 L128 100 L100 145 L72 100 Z" fill="${c1}"/>
    <circle cx="100" cy="100" r="14" fill="#fff"/>
    <path d="M30 100 L12 92 M30 108 L12 116 M170 100 L188 92 M170 108 L188 116" stroke="${c1}" stroke-width="5" stroke-linecap="round"/>`),
  noktari: (c1, c2) => svgWrap(`
    <defs><radialGradient id="en" cx="50%" cy="40%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></radialGradient>
    <linearGradient id="nc" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff"/><stop offset="100%" stop-color="${c1}"/></linearGradient></defs>
    <circle cx="100" cy="100" r="92" fill="url(#en)" opacity=".15"/>
    <path d="M100 14 L146 60 L146 140 L100 186 L54 140 L54 60 Z" fill="none" stroke="${c1}" stroke-width="7"/>
    <path d="M100 34 L130 68 L130 132 L100 166 L70 132 L70 68 Z" fill="url(#nc)" opacity=".85"/>
    <path d="M100 34 L100 166 M70 68 L130 132 M130 68 L70 132" stroke="${c2}" stroke-width="3" opacity=".7"/>
    <circle cx="100" cy="100" r="12" fill="#fff"/>
    <path d="M100 4 L106 18 L100 14 L94 18 Z M100 196 L94 182 L100 186 L106 182 Z" fill="${c1}"/>`),
  hikaris: (c1, c2) => svgWrap(`
    <defs><radialGradient id="eh" cx="50%" cy="60%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></radialGradient></defs>
    <circle cx="100" cy="100" r="92" fill="url(#eh)" opacity=".15"/>
    <path d="M20 130 A80 80 0 0 1 180 130 Z" fill="${c1}" opacity=".9"/>
    <path d="M100 20 L100 8 M130 28 L138 18 M70 28 L62 18 M152 50 L162 42 M48 50 L38 42" stroke="${c1}" stroke-width="7" stroke-linecap="round"/>
    <path d="M96 60 L104 60 L104 120 L118 134 L100 150 L82 134 L96 120 Z" fill="#fff"/>
    <path d="M60 130 L140 130" stroke="${c2}" stroke-width="8" stroke-linecap="round"/>
    <circle cx="100" cy="130" r="16" fill="none" stroke="${c1}" stroke-width="6"/>`),
};

function emblemSVG(fid) {
  const f = factionById(fid);
  return EMBLEMS[fid](f.color, f.color2);
}

/* ================= ПОРТРЕТЫ ПЕРСОНАЖЕЙ ================= */
/* Аниме-бюст: уникальные силуэты, причёски, одежда и эффекты энергии.
   view 0 0 200 220. m/f — мужской и женский варианты. */

function _aura(fid, c1) {
  // Уникальный фон-эффект энергии расы
  switch (fid) {
    case "kageri": // чакры: спиральные потоки
      return `
      <circle cx="100" cy="90" r="80" fill="${c1}" opacity=".12"/>
      <path d="M30 160 A70 70 0 0 1 60 40" stroke="${c1}" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/>
      <path d="M170 160 A70 70 0 0 0 140 40" stroke="${c1}" stroke-width="4" fill="none" opacity=".5" stroke-linecap="round"/>
      <circle cx="45" cy="60" r="4" fill="${c1}" opacity=".8"/><circle cx="160" cy="75" r="3" fill="${c1}" opacity=".8"/>
      <circle cx="35" cy="120" r="3" fill="${c1}" opacity=".6"/><circle cx="168" cy="130" r="4" fill="${c1}" opacity=".6"/>`;
    case "eizen": // духовное пламя
      return `
      <circle cx="100" cy="90" r="80" fill="${c1}" opacity=".12"/>
      <path d="M50 170 C40 130 60 110 55 80 C75 100 70 130 80 150 Z" fill="${c1}" opacity=".45"/>
      <path d="M150 170 C160 130 140 110 145 80 C125 100 130 130 120 150 Z" fill="${c1}" opacity=".45"/>
      <path d="M100 15 C92 35 96 50 100 60 C104 50 108 35 100 15 Z" fill="#fff" opacity=".5"/>`;
    case "arkvel": // аура дикой земли: листья и следы
      return `
      <circle cx="100" cy="90" r="80" fill="${c1}" opacity=".12"/>
      <path d="M35 55 C50 45 60 50 62 62 C50 70 38 66 35 55 Z" fill="${c1}" opacity=".7"/>
      <path d="M165 60 C150 50 140 55 138 67 C150 75 162 71 165 60 Z" fill="${c1}" opacity=".7"/>
      <path d="M28 130 C40 122 50 126 51 136 C41 143 30 140 28 130 Z" fill="${c1}" opacity=".5"/>
      <path d="M172 135 C160 127 150 131 149 141 C159 148 170 145 172 135 Z" fill="${c1}" opacity=".5"/>
      <path d="M60 25 L66 35 L60 45 L54 35 Z" fill="${c1}" opacity=".6"/>`;
    case "noktari": // эфир: парящие кристаллы и линии разлома
      return `
      <circle cx="100" cy="90" r="80" fill="${c1}" opacity=".12"/>
      <path d="M40 50 L52 62 L40 74 L28 62 Z" fill="${c1}" opacity=".75"/>
      <path d="M160 55 L170 65 L160 75 L150 65 Z" fill="${c1}" opacity=".75"/>
      <path d="M30 130 L38 138 L30 146 L22 138 Z" fill="#fff" opacity=".5"/>
      <path d="M170 135 L178 143 L170 151 L162 143 Z" fill="#fff" opacity=".5"/>
      <path d="M100 12 L104 24 L100 20 L96 24 Z" fill="#fff" opacity=".7"/>
      <path d="M55 95 L75 88 M145 95 L125 88" stroke="${c1}" stroke-width="2" opacity=".6"/>`;
    case "hikaris": // жизненное дыхание: лучи рассвета
      return `
      <circle cx="100" cy="90" r="80" fill="${c1}" opacity=".14"/>
      <path d="M100 10 L100 30 M55 22 L64 40 M145 22 L136 40 M25 55 L44 63 M175 55 L156 63" stroke="${c1}" stroke-width="5" stroke-linecap="round" opacity=".7"/>
      <circle cx="100" cy="95" r="62" fill="none" stroke="${c1}" stroke-width="3" opacity=".4"/>
      <path d="M30 165 A75 75 0 0 1 170 165" fill="none" stroke="${c1}" stroke-width="4" opacity=".5"/>`;
  }
  return "";
}

function _head(cx, cy, r, skin) {
  return `<ellipse cx="${cx}" cy="${cy}" rx="${r}" ry="${r * 1.08}" fill="${skin}"/>`;
}

function _eyes(cx, cy, color) {
  return `
    <ellipse cx="${cx - 13}" cy="${cy}" rx="6" ry="8" fill="#fff"/>
    <ellipse cx="${cx + 13}" cy="${cy}" rx="6" ry="8" fill="#fff"/>
    <ellipse cx="${cx - 12}" cy="${cy + 1}" rx="4" ry="6" fill="${color}"/>
    <ellipse cx="${cx + 14}" cy="${cy + 1}" rx="4" ry="6" fill="${color}"/>
    <circle cx="${cx - 11}" cy="${cy - 2}" r="1.6" fill="#fff"/>
    <circle cx="${cx + 15}" cy="${cy - 2}" r="1.6" fill="#fff"/>
    <path d="M${cx - 20} ${cy - 9} Q${cx - 13} ${cy - 13} ${cx - 6} ${cy - 9}" stroke="#222" stroke-width="2.4" fill="none"/>
    <path d="M${cx + 6} ${cy - 9} Q${cx + 13} ${cy - 13} ${cx + 20} ${cy - 9}" stroke="#222" stroke-width="2.4" fill="none"/>`;
}

/* Тела/одежда — уникальные силуэты по расам и полу. */
function _body(fid, gender, c1, c2) {
  const dark = "#1c1917", mid = "#292524";
  switch (fid) {
    case "kageri":
      if (gender === "m") return `
        <path d="M55 220 L60 165 Q100 140 140 165 L145 220 Z" fill="${dark}"/>
        <path d="M60 165 Q100 150 140 165 L136 180 Q100 165 64 180 Z" fill="${c2}"/>
        <path d="M92 160 L108 160 L106 220 L94 220 Z" fill="${mid}"/>
        <path d="M100 168 L104 176 L100 184 L96 176 Z" fill="${c1}"/>`; // клановая печать на поясе
      return `
        <path d="M58 220 L64 168 Q100 146 136 168 L142 220 Z" fill="${dark}"/>
        <path d="M64 168 Q100 152 136 168 L132 182 Q100 168 68 182 Z" fill="${c2}"/>
        <path d="M70 190 Q100 178 130 190 L128 200 Q100 188 72 200 Z" fill="${c1}" opacity=".85"/>`; // шарф-печать
    case "eizen":
      if (gender === "m") return `
        <path d="M52 220 L58 168 Q100 142 142 168 L148 220 Z" fill="${mid}"/>
        <path d="M58 168 L84 158 L92 176 L64 186 Z" fill="${c2}"/>
        <path d="M142 168 L116 158 L108 176 L136 186 Z" fill="${c2}"/>
        <path d="M96 158 L104 158 L104 220 L96 220 Z" fill="${dark}"/>
        <circle cx="100" cy="172" r="7" fill="none" stroke="${c1}" stroke-width="3"/>`; // духовный узел
      return `
        <path d="M60 220 L66 170 Q100 148 134 170 L140 220 Z" fill="${mid}"/>
        <path d="M66 170 Q100 154 134 170 L130 184 Q100 170 70 184 Z" fill="${c1}" opacity=".9"/>
        <path d="M88 176 L112 176 L108 220 L92 220 Z" fill="${dark}"/>
        <path d="M100 182 L106 192 L100 202 L94 192 Z" fill="${c1}"/>`;
    case "arkvel":
      if (gender === "m") return `
        <path d="M50 220 L58 170 Q100 146 142 170 L150 220 Z" fill="#3f2d20"/>
        <path d="M58 170 Q75 158 92 162 L86 184 Q68 180 58 188 Z" fill="#57402e"/>
        <path d="M142 170 Q125 158 108 162 L114 184 Q132 180 142 188 Z" fill="#57402e"/>
        <path d="M94 162 L106 162 L104 220 L96 220 Z" fill="#2d2118"/>
        <path d="M118 160 L134 150 L138 166 L124 172 Z" fill="${c1}"/>`; // наплечник-след зверя
      return `
        <path d="M58 220 L64 172 Q100 150 136 172 L142 220 Z" fill="#3f2d20"/>
        <path d="M64 172 Q100 156 136 172 L132 186 Q100 172 68 186 Z" fill="#57402e"/>
        <path d="M72 196 Q100 186 128 196 L126 206 Q100 196 74 206 Z" fill="${c1}" opacity=".8"/>
        <circle cx="100" cy="170" r="6" fill="${c1}"/>`;
    case "noktari":
      if (gender === "m") return `
        <path d="M54 220 L60 170 Q100 144 140 170 L146 220 Z" fill="#0c2438"/>
        <path d="M60 170 L80 156 L88 172 L66 182 Z" fill="${c2}"/>
        <path d="M140 170 L120 156 L112 172 L134 182 Z" fill="${c2}"/>
        <path d="M92 160 L108 160 L106 220 L94 220 Z" fill="#081a2a"/>
        <path d="M100 166 L107 176 L100 186 L93 176 Z" fill="${c1}"/>
        <path d="M76 150 L84 142 M124 150 L116 142" stroke="${c1}" stroke-width="3"/>`;
      return `
        <path d="M58 220 L64 172 Q100 150 136 172 L142 220 Z" fill="#0c2438"/>
        <path d="M64 172 Q100 156 136 172 L132 186 Q100 172 68 186 Z" fill="${c2}"/>
        <path d="M88 178 L112 178 L108 220 L92 220 Z" fill="#081a2a"/>
        <path d="M100 184 L106 194 L100 204 L94 194 Z" fill="${c1}"/>
        <circle cx="70" cy="180" r="4" fill="${c1}" opacity=".8"/><circle cx="130" cy="180" r="4" fill="${c1}" opacity=".8"/>`;
    case "hikaris":
      if (gender === "m") return `
        <path d="M52 220 L58 168 Q100 142 142 168 L148 220 Z" fill="${c2}"/>
        <path d="M58 168 Q100 152 142 168 L138 182 Q100 168 62 182 Z" fill="${c1}" opacity=".9"/>
        <path d="M94 156 L106 156 L104 220 L96 220 Z" fill="${dark}"/>
        <path d="M100 176 L108 188 L100 200 L92 188 Z" fill="${c1}"/>
        <path d="M64 190 L80 184 M136 190 L120 184" stroke="${c1}" stroke-width="3"/>`;
      return `
        <path d="M58 220 L64 172 Q100 150 136 172 L142 220 Z" fill="${c2}"/>
        <path d="M64 172 Q100 156 136 172 L132 186 Q100 172 68 186 Z" fill="${c1}" opacity=".85"/>
        <path d="M88 178 L112 178 L108 220 L92 220 Z" fill="${dark}"/>
        <path d="M100 186 L105 194 L100 202 L95 194 Z" fill="${c1}"/>`;
  }
  return "";
}

/* Причёски и головные уборы — уникальны для каждой расы. */
function _hair(fid, gender, c1, hairColor, c2) {
  const hc = hairColor || "#111";
  switch (fid) {
    case "kageri":
      if (gender === "m") return `
        <path d="M62 78 Q60 40 100 34 Q140 40 138 78 L132 66 Q120 48 100 46 Q80 48 68 66 Z" fill="${hc}"/>
        <path d="M66 60 L52 38 L74 50 Z M100 44 L96 20 L110 42 Z M134 58 L150 40 L128 50 Z" fill="${hc}"/>
        <rect x="64" y="62" width="72" height="12" rx="4" fill="${c2}"/>
        <circle cx="100" cy="68" r="5" fill="${c1}"/>`; // повязка с печатью
      return `
        <path d="M60 80 Q58 38 100 32 Q142 38 140 80 L134 64 Q122 46 100 44 Q78 46 66 64 Z" fill="${hc}"/>
        <path d="M62 70 Q40 90 46 130 Q56 118 62 96 Z" fill="${hc}"/>
        <path d="M138 70 Q160 90 154 130 Q144 118 138 96 Z" fill="${hc}"/>
        <circle cx="48" cy="128" r="7" fill="${c1}"/><circle cx="152" cy="128" r="7" fill="${c1}"/>
        <rect x="70" y="56" width="60" height="9" rx="4" fill="${c2}"/>`;
    case "eizen":
      if (gender === "m") return `
        <path d="M64 76 Q64 42 100 36 Q136 42 136 76 L130 62 Q118 48 100 46 Q82 48 70 62 Z" fill="${hc}"/>
        <ellipse cx="100" cy="30" rx="12" ry="10" fill="${hc}"/>
        <path d="M94 22 L100 8 L106 22 Z" fill="${hc}"/>
        <path d="M100 20 L112 26 L100 30 Z" fill="${c1}"/>`; // духовный узел-чуб
      return `
        <path d="M60 78 Q58 38 100 32 Q142 38 140 78 L134 62 Q122 46 100 44 Q78 46 66 62 Z" fill="${hc}"/>
        <path d="M62 70 Q48 110 56 160 Q66 140 68 100 Z" fill="${hc}"/>
        <path d="M138 70 Q152 110 144 160 Q134 140 132 100 Z" fill="${hc}"/>
        <path d="M100 32 L96 14 L104 14 Z" fill="${hc}"/>
        <circle cx="100" cy="40" r="5" fill="${c1}"/>`;
    case "arkvel":
      if (gender === "m") return `
        <path d="M62 76 Q64 44 100 38 Q136 44 138 76 L132 62 Q118 50 100 48 Q82 50 68 62 Z" fill="${hc}"/>
        <path d="M66 58 L58 34 L78 48 Z M134 58 L146 36 L124 48 Z" fill="${hc}"/>
        <path d="M120 44 L136 30 L140 44 L126 50 Z" fill="${c1}"/>`; // перо
      return `
        <path d="M60 78 Q58 40 100 34 Q142 40 140 78 L134 62 Q122 48 100 46 Q78 48 66 62 Z" fill="${hc}"/>
        <path d="M64 68 Q52 100 60 140 Q68 120 70 92 Z" fill="${hc}"/>
        <path d="M136 68 Q148 100 140 140 Q132 120 130 92 Z" fill="${hc}"/>
        <path d="M100 92 L96 130 L104 130 Z" fill="${hc}"/>
        <path d="M118 46 L134 34 L136 48 L122 52 Z" fill="${c1}"/>`;
    case "noktari":
      if (gender === "m") return `
        <path d="M64 74 Q66 44 100 38 Q134 44 136 74 L130 60 Q118 50 100 48 Q82 50 70 60 Z" fill="${hc}"/>
        <path d="M70 46 L78 28 L86 44 Z M114 44 L122 28 L130 46 Z" fill="${hc}"/>
        <path d="M100 30 L106 42 L100 54 L94 42 Z" fill="${c1}"/>`; // кристальный диадем
      return `
        <path d="M60 78 Q58 40 100 34 Q142 38 140 78 L134 62 Q122 48 100 46 Q78 48 66 62 Z" fill="${hc}"/>
        <path d="M62 70 Q46 105 54 155 Q64 135 66 95 Z" fill="${hc}"/>
        <path d="M138 70 Q154 105 146 155 Q136 135 134 95 Z" fill="${hc}"/>
        <path d="M78 34 L70 14 L88 28 Z M122 34 L130 14 L112 28 Z" fill="${c1}" opacity=".9"/>`; // кристальные рога
    case "hikaris":
      if (gender === "m") return `
        <path d="M64 74 Q66 42 100 36 Q134 42 136 74 L130 60 Q118 48 100 46 Q82 48 70 60 Z" fill="${hc}"/>
        <ellipse cx="100" cy="32" rx="11" ry="9" fill="${hc}"/>
        <path d="M92 26 L100 12 L108 26 Z" fill="${hc}"/>
        <rect x="66" y="56" width="68" height="10" rx="4" fill="${c1}"/>
        <circle cx="100" cy="61" r="4.5" fill="#fff"/>`; // повязка рассвета
      return `
        <path d="M60 78 Q58 40 100 34 Q142 38 140 78 L134 62 Q122 48 100 46 Q78 48 66 62 Z" fill="${hc}"/>
        <path d="M62 70 Q50 108 58 152 Q68 132 70 96 Z" fill="${hc}"/>
        <path d="M138 70 Q150 108 142 152 Q132 132 130 96 Z" fill="${hc}"/>
        <path d="M124 44 L138 36 L140 50 L126 54 Z" fill="${c1}"/>`; // шпилька-рассвет
  }
  return "";
}

/* Маска кагэри (мужской вариант — закрытый рот). */
function _kageriMask(c1) {
  return `<path d="M72 96 Q100 112 128 96 L126 116 Q100 130 74 116 Z" fill="#1c1917"/>
    <path d="M86 108 L114 108" stroke="${c1}" stroke-width="2.5"/>`;
}

function portraitSVG(fid, gender = "m") {
  const f = factionById(fid);
  const c1 = f.color, c2 = f.color2;
  const skin = "#f5d7b8";
  const hairByRace = { kageri: "#1e1b4b", eizen: "#450a0a", arkvel: "#365314", noktari: "#0c4a6e", hikaris: "#713f12" };
  const hair = hairByRace[fid];
  const eyeColor = { kageri: c1, eizen: "#dc2626", arkvel: "#16a34a", noktari: "#0ea5e9", hikaris: "#d97706" }[fid];

  const inner = `
    <defs>
      <radialGradient id="bg_${fid}_${gender}" cx="50%" cy="42%">
        <stop offset="0%" stop-color="${c2}"/><stop offset="100%" stop-color="#0f0d1a"/>
      </radialGradient>
    </defs>
    <rect width="200" height="220" fill="url(#bg_${fid}_${gender})"/>
    ${_aura(fid, c1)}
    ${_body(fid, gender, c1, c2)}
    ${_head(100, 88, 34, skin)}
    ${_eyes(100, 88, eyeColor)}
    <path d="M94 104 Q100 108 106 104" stroke="#b45309" stroke-width="2" fill="none"/>
    ${fid === "kageri" && gender === "m" ? _kageriMask(c1) : ""}
    ${_hair(fid, gender, c1, hair, c2)}`;
  return svgWrap(inner, "0 0 200 220");
}

/* ================= ГЕНЕРАЛЫ ================= */
/* Отличительная модель: портрет расы + шлем/накидка + звёзды ранга. */

function _hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/* Индивидуальные акценты портрета генерала: детерминированы от имени, поэтому
   15 генералов не повторяются. Каждый акцент закреплён в стабильной зоне
   портрета (фон-аура, щека, плечи, грудь) и не конфликтует с фракционным шлемом. */
function _generalAccents(gkey, c1, c2) {
  const h = _hashStr(String(gkey || ""));
  const medal = h % 5;
  const aura = Math.floor(h / 5) % 5;
  const trim = Math.floor(h / 25) % 5;
  const mark = Math.floor(h / 125) % 5;

  const auraAccents = [
    `<circle cx="42" cy="48" r="4" fill="${c1}" opacity=".7"/><circle cx="56" cy="34" r="3" fill="${c1}" opacity=".55"/><circle cx="32" cy="66" r="2.5" fill="${c1}" opacity=".5"/>`,
    `<circle cx="158" cy="48" r="4" fill="${c1}" opacity=".7"/><circle cx="144" cy="34" r="3" fill="${c1}" opacity=".55"/><circle cx="168" cy="66" r="2.5" fill="${c1}" opacity=".5"/>`,
    `<circle cx="36" cy="182" r="3" fill="${c1}" opacity=".6"/><circle cx="164" cy="186" r="3" fill="${c1}" opacity=".6"/><circle cx="100" cy="202" r="2" fill="#fff" opacity=".5"/>`,
    `<circle cx="100" cy="18" r="2.5" fill="${c1}" opacity=".7"/><circle cx="58" cy="30" r="2" fill="${c1}" opacity=".55"/><circle cx="142" cy="30" r="2" fill="${c1}" opacity=".55"/>`,
    `<path d="M44 196 L48 176 M156 196 L152 176 M100 30 L100 16" stroke="${c1}" stroke-width="3" stroke-linecap="round" opacity=".6"/>`,
  ][aura];

  const faceMarks = [
    ``,
    `<path d="M72 104 L78 117" stroke="#b45309" stroke-width="2" stroke-linecap="round" opacity=".8"/>`,
    `<path d="M67 108 L82 103" stroke="${c1}" stroke-width="3" stroke-linecap="round" opacity=".65"/>`,
    `<circle cx="73" cy="110" r="2.2" fill="${c1}" opacity=".8"/><circle cx="79" cy="114" r="1.6" fill="${c1}" opacity=".6"/>`,
    `<circle cx="80" cy="106" r="2" fill="${c1}" opacity=".85"/>`,
  ][mark];

  const shoulderTrims = [
    `<path d="M52 162 L44 148 L56 158 Z M148 162 L156 148 L144 158 Z" fill="${c1}" opacity=".85"/>`,
    `<circle cx="54" cy="160" r="3" fill="${c1}"/><circle cx="146" cy="160" r="3" fill="${c1}"/><circle cx="62" cy="168" r="2.4" fill="${c1}" opacity=".8"/><circle cx="138" cy="168" r="2.4" fill="${c1}" opacity=".8"/>`,
    `<path d="M46 168 Q56 158 66 164 L64 172 Q56 166 48 174 Z" fill="${c1}" opacity=".7"/><path d="M154 168 Q144 158 134 164 L136 172 Q144 166 152 174 Z" fill="${c1}" opacity=".7"/>`,
    `<circle cx="55" cy="162" r="5" fill="${c2}"/><circle cx="55" cy="162" r="2.4" fill="#fff" opacity=".8"/><circle cx="145" cy="162" r="5" fill="${c2}"/><circle cx="145" cy="162" r="2.4" fill="#fff" opacity=".8"/>`,
    `<path d="M48 166 Q58 160 66 166" stroke="${c1}" stroke-width="2.5" fill="none" opacity=".6"/><path d="M152 166 Q142 160 134 166" stroke="${c1}" stroke-width="2.5" fill="none" opacity=".6"/>`,
  ][trim];

  const chestMedals = [
    `<circle cx="100" cy="178" r="8" fill="${c1}"/><circle cx="100" cy="178" r="4" fill="#fff" opacity=".85"/>`,
    `<path d="M100 169 L109 178 L100 187 L91 178 Z" fill="${c1}"/><path d="M100 173 L105 178 L100 183 L95 178 Z" fill="#fff" opacity=".7"/>`,
    `<path d="M100 170 l2.4 4.8 5.3.8 -3.8 3.7.9 5.3 -4.8-2.5 -4.8 2.5.9-5.3 -3.8-3.7 5.3-.8 Z" fill="${c1}"/>`,
    `<path d="M92 170 L108 170 L108 179 Q100 189 92 179 Z" fill="${c1}"/><path d="M100 172 L100 184" stroke="#fff" stroke-width="2" opacity=".7"/>`,
    `<path d="M104 169 A9.5 9.5 0 1 0 104 187 A7.5 7.5 0 1 1 104 169 Z" fill="${c1}"/>`,
  ][medal];

  return { auraAccents, faceMarks, shoulderTrims, chestMedals };
}

function generalPortraitSVG(fid, stars = 1, gkey = "") {
  const f = factionById(fid);
  const c1 = f.color, c2 = f.color2;
  const skin = "#f5d7b8";
  const helmet = {
    kageri: `<path d="M60 70 Q100 30 140 70 L136 58 Q100 26 64 58 Z" fill="${c2}"/>
      <path d="M100 26 L104 40 L100 36 L96 40 Z" fill="${c1}"/>
      <path d="M64 62 L136 62 L132 72 L68 72 Z" fill="${c1}" opacity=".8"/>`,
    eizen: `<path d="M62 66 Q100 34 138 66 L134 56 Q100 30 66 56 Z" fill="#7f1d1d"/>
      <path d="M78 48 L70 24 L86 42 Z M122 48 L130 24 L114 42 Z" fill="${c1}"/>
      <path d="M100 30 L103 44 L100 40 L97 44 Z" fill="#fff"/>`,
    arkvel: `<path d="M64 64 Q100 38 136 64 L132 56 Q100 36 68 56 Z" fill="#3f2d20"/>
      <path d="M70 56 L56 34 L76 48 Z M130 56 L144 34 L124 48 Z" fill="${c1}"/>`,
    noktari: `<path d="M64 64 Q100 36 136 64 L132 54 Q100 32 68 54 Z" fill="#0c2438"/>
      <path d="M100 28 L108 44 L100 60 L92 44 Z" fill="${c1}"/>
      <path d="M76 50 L84 40 M124 50 L116 40" stroke="${c1}" stroke-width="3"/>`,
    hikaris: `<path d="M62 66 Q100 34 138 66 L134 56 Q100 30 66 56 Z" fill="${c2}"/>
      <path d="M100 22 L100 40 M84 30 L92 42 M116 30 L108 42" stroke="${c1}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="100" cy="52" r="6" fill="${c1}"/>`,
  }[fid];
  const acc = _generalAccents(gkey, c1, c2);

  const starsRow = Array.from({ length: stars }, (_, i) =>
    `<path d="M${72 + i * 14} 200 l3 6 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1 Z" fill="#fbbf24"/>`).join("");

  const inner = `
    <defs><radialGradient id="gp_${fid}" cx="50%" cy="42%">
      <stop offset="0%" stop-color="${c2}"/><stop offset="100%" stop-color="#0f0d1a"/>
    </radialGradient></defs>
    <rect width="200" height="220" fill="url(#gp_${fid})"/>
    ${_aura(fid, c1)}${acc.auraAccents}
    <path d="M40 220 L52 168 Q100 140 148 168 L160 220 Z" fill="${c2}"/>
    <path d="M52 168 Q100 148 148 168 L142 186 Q100 166 58 186 Z" fill="${c1}" opacity=".55"/>
    <path d="M46 178 L30 210 L52 200 Z M154 178 L170 210 L148 200 Z" fill="${c1}" opacity=".7"/>
    ${_head(100, 92, 33, skin)}
    ${_eyes(100, 92, c1)}${acc.faceMarks}
    <path d="M94 108 Q100 112 106 108" stroke="#b45309" stroke-width="2" fill="none"/>
    <path d="M60 150 Q100 138 140 150 L136 162 Q100 150 64 162 Z" fill="#fbbf24" opacity=".85"/>
    ${acc.shoulderTrims}${acc.chestMedals}
    ${helmet}
    ${starsRow}`;
  return svgWrap(inner, "0 0 200 220");
}

/* ================= АРХИТЕКТУРА СТОЛИЦ ================= */
/* Разные города: пагода печатей, город синто, бастион гильдий, парящие кристаллы, храм рассвета.
   view 0 0 400 200. */

const CAPITAL_ART = {
  kageri: (c1, c2) => svgWrap(`
    <rect width="400" height="200" fill="#141024"/>
    <circle cx="330" cy="40" r="18" fill="${c1}" opacity=".5"/>
    <path d="M0 170 L400 170 L400 200 L0 200 Z" fill="#0a0814"/>
    <!-- многоярусная крепость печатей -->
    <path d="M150 170 L150 110 L250 110 L250 170 Z" fill="#241d3d"/>
    <path d="M138 112 L200 84 L262 112 Z" fill="${c2}"/>
    <path d="M160 110 L160 76 L240 76 L240 110 Z" fill="#2c2450"/>
    <path d="M150 78 L200 54 L250 78 Z" fill="${c2}"/>
    <path d="M172 76 L172 50 L228 50 L228 76 Z" fill="#352b63"/>
    <path d="M164 52 L200 34 L236 52 Z" fill="${c2}"/>
    <rect x="196" y="18" width="8" height="20" fill="${c1}"/>
    <circle cx="200" cy="16" r="6" fill="${c1}"/>
    <!-- знамёна кланов -->
    <path d="M90 170 L90 90 L110 96 L110 170 Z" fill="#1c1917"/>
    <path d="M92 94 L108 98 L108 120 L92 116 Z" fill="${c1}"/>
    <path d="M310 170 L310 90 L290 96 L290 170 Z" fill="#1c1917"/>
    <path d="M308 94 L292 98 L292 120 L308 116 Z" fill="${c1}"/>
    <circle cx="200" cy="140" r="10" fill="none" stroke="${c1}" stroke-width="3"/>
    <path d="M200 133 A7 7 0 0 1 207 140 A5 5 0 0 1 202 145" fill="none" stroke="#fff" stroke-width="2.5"/>`, "0 0 400 200"),
  eizen: (c1, c2) => svgWrap(`
    <rect width="400" height="200" fill="#200a0a"/>
    <circle cx="70" cy="42" r="20" fill="${c1}" opacity=".45"/>
    <path d="M0 170 L400 170 L400 200 L0 200 Z" fill="#140505"/>
    <!-- тории -->
    <path d="M60 170 L64 100 L76 100 L80 170 Z M120 170 L124 100 L136 100 L140 170 Z" fill="#7f1d1d"/>
    <path d="M52 96 L148 96 L144 106 L56 106 Z" fill="#991b1b"/>
    <path d="M56 84 L144 84 L140 92 L60 92 Z" fill="#991b1b"/>
    <!-- храм духовного клинка -->
    <path d="M180 170 L180 110 L300 110 L300 170 Z" fill="#3b1212"/>
    <path d="M168 112 L240 78 L312 112 Z" fill="${c2}"/>
    <path d="M196 110 L196 84 L284 84 L284 110 Z" fill="#4a1717"/>
    <path d="M188 86 L240 62 L292 86 Z" fill="${c2}"/>
    <rect x="234" y="40" width="12" height="26" fill="${c1}"/>
    <path d="M240 30 L246 42 L240 38 L234 42 Z" fill="#fff"/>
    <!-- жаровни с духами -->
    <path d="M330 170 L334 140 L350 140 L354 170 Z" fill="#292524"/>
    <path d="M342 138 C336 126 342 118 342 110 C350 120 348 130 342 138 Z" fill="${c1}" opacity=".8"/>
    <path d="M156 170 L160 146 L172 146 L176 170 Z" fill="#292524"/>
    <path d="M166 144 C161 134 166 128 166 122 C173 130 171 138 166 144 Z" fill="${c1}" opacity=".8"/>`, "0 0 400 200"),
  arkvel: (c1, c2) => svgWrap(`
    <rect width="400" height="200" fill="#0d1a10"/>
    <circle cx="340" cy="46" r="18" fill="${c1}" opacity=".4"/>
    <path d="M0 170 L400 170 L400 200 L0 200 Z" fill="#07120a"/>
    <!-- деревянный бастион гильдий -->
    <path d="M120 170 L120 120 L280 120 L280 170 Z" fill="#3f2d20"/>
    <path d="M112 122 L200 92 L288 122 Z" fill="#57402e"/>
    <path d="M136 120 L136 96 L152 96 L152 120 Z M184 120 L184 96 L200 96 L200 120 Z M232 120 L232 96 L248 96 L248 120 Z" fill="#2d2118"/>
    <!-- башни-kesty -->
    <path d="M96 170 L96 100 L116 100 L116 170 Z" fill="#4a3628"/>
    <path d="M90 102 L106 78 L122 102 Z" fill="${c2}"/>
    <path d="M284 170 L284 100 L304 100 L304 170 Z" fill="#4a3628"/>
    <path d="M278 102 L294 78 L310 102 Z" fill="${c2}"/>
    <!-- дерево-сварка гильдий -->
    <path d="M340 170 L344 120 L336 120 Z" fill="#3f2d20"/>
    <circle cx="340" cy="108" r="22" fill="${c1}" opacity=".55"/>
    <circle cx="328" cy="118" r="14" fill="${c1}" opacity=".4"/>
    <!-- знамёна гильдий -->
    <path d="M60 170 L60 96 L78 102 L78 170 Z" fill="#2d2118"/>
    <path d="M62 100 L76 104 L76 124 L62 120 Z" fill="${c1}"/>
    <path d="M200 92 L200 66 L214 70 L214 92 Z" fill="#2d2118"/>
    <path d="M202 68 L212 71 L212 84 L202 81 Z" fill="${c1}"/>`, "0 0 400 200"),
  noktari: (c1, c2) => svgWrap(`
    <rect width="400" height="200" fill="#081524"/>
    <circle cx="60" cy="40" r="16" fill="${c1}" opacity=".4"/>
    <path d="M0 170 L400 170 L400 200 L0 200 Z" fill="#04101c"/>
    <!-- парящая цитадель над кристальными скалами -->
    <path d="M140 170 L160 120 L240 120 L260 170 Z" fill="#0c2438"/>
    <path d="M170 120 L170 70 L230 70 L230 120 Z" fill="#12324e"/>
    <path d="M182 70 L182 44 L218 44 L218 70 Z" fill="#164066"/>
    <path d="M200 44 L212 60 L200 76 L188 60 Z" fill="${c1}"/>
    <path d="M200 26 L206 38 L200 34 L194 38 Z" fill="#fff"/>
    <!-- кристаллы-опоры (парят) -->
    <path d="M120 170 L132 132 L144 170 Z" fill="${c1}" opacity=".65"/>
    <path d="M256 170 L268 132 L280 170 Z" fill="${c1}" opacity=".65"/>
    <path d="M150 186 L158 168 L166 186 Z" fill="${c1}" opacity=".4"/>
    <path d="M234 186 L242 168 L250 186 Z" fill="${c1}" opacity=".4"/>
    <!-- парящие обсидиановые платформы -->
    <path d="M60 120 L110 120 L100 132 L70 132 Z" fill="#12324e"/>
    <path d="M80 118 L88 104 L96 118 Z" fill="${c1}" opacity=".8"/>
    <path d="M300 100 L350 100 L340 112 L310 112 Z" fill="#12324e"/>
    <path d="M320 98 L328 84 L336 98 Z" fill="${c1}" opacity=".8"/>
    <!-- пространственные линии -->
    <path d="M120 60 L150 52 M280 56 L250 50 M200 90 L200 104" stroke="${c1}" stroke-width="2" opacity=".5"/>`, "0 0 400 200"),
  hikaris: (c1, c2) => svgWrap(`
    <rect width="400" height="200" fill="#241505"/>
    <circle cx="200" cy="150" r="70" fill="${c1}" opacity=".18"/>
    <path d="M0 170 L400 170 L400 200 L0 200 Z" fill="#170d02"/>
    <!-- золотой храм рассвета -->
    <path d="M140 170 L140 116 L260 116 L260 170 Z" fill="#3d2a10"/>
    <path d="M128 118 L200 86 L272 118 Z" fill="${c2}"/>
    <path d="M156 116 L156 90 L244 90 L244 116 Z" fill="#4d3614"/>
    <path d="M148 92 L200 68 L252 92 Z" fill="${c2}"/>
    <path d="M176 90 L176 64 L224 64 L224 90 Z" fill="#5d4218"/>
    <path d="M170 66 L200 50 L230 66 Z" fill="${c2}"/>
    <circle cx="200" cy="40" r="9" fill="${c1}"/>
    <path d="M200 24 L200 32 M186 30 L192 36 M214 30 L208 36" stroke="${c1}" stroke-width="4" stroke-linecap="round"/>
    <!-- пагоды по бокам -->
    <path d="M70 170 L70 130 L110 130 L110 170 Z" fill="#3d2a10"/>
    <path d="M62 132 L90 114 L118 132 Z" fill="${c2}"/>
    <path d="M290 170 L290 130 L330 130 L330 170 Z" fill="#3d2a10"/>
    <path d="M282 132 L310 114 L338 132 Z" fill="${c2}"/>
    <!-- cột рассвета -->
    <path d="M360 170 L364 110 L376 110 L380 170 Z" fill="#4d3614"/>
    <circle cx="370" cy="104" r="8" fill="${c1}"/>`, "0 0 400 200"),
};

function capitalArtSVG(fid) {
  const f = factionById(fid);
  return CAPITAL_ART[fid](f.color, f.color2);
}

/* ================= КАРТА МИРА ================= */
/* Объекты на карте: цветной круг + иконка типа; столицы — с гербом. */

function mapObjectSVG(obj, captured, opts) {
  opts = opts || {};
  const isLoc = !!obj.kind;            // дикая земля (локация странствий)
  const hidden = !!opts.hidden;        // не исследована: серый «?»
  const f = obj.faction ? factionById(obj.faction) : null;
  const isLair = obj.type === "lair";
  const mt = MAP_TYPES[obj.type] || {};
  const color = hidden ? "#4b5563" : isLair ? (obj.color || "#dc2626") : (isLoc ? (mt.color || "#7c3aed") : (f ? f.color : "#9ca3af"));
  const icon = hidden ? "❓" : (obj.icon && (isLair || isLoc || obj.type === "oasis")) ? obj.icon : mt.icon;
  const r = obj.type === "capital" ? 26 : obj.type === "citadel" ? 20 : obj.type === "fortress" ? 18 : isLair ? 17 : 15;
  return `
    <g class="map-obj${isLair ? " lair-obj" : ""}${isLoc ? " loc-obj" : ""}${hidden ? " hidden-obj" : ""}" data-id="${obj.id}">
      ${(isLair || hidden) ? `<circle cx="${obj.x}" cy="${obj.y}" r="${r + 4}" fill="none" stroke="${color}" stroke-width="1.5" opacity="0.45" stroke-dasharray="3 3"/>` : ""}
      <circle cx="${obj.x}" cy="${obj.y}" r="${r}" fill="${color}" opacity="${hidden ? 0.35 : captured ? 0.25 : 0.85}" stroke="${captured ? "#22c55e" : color}" stroke-width="3"/>
      <text x="${obj.x}" y="${obj.y + 6}" text-anchor="middle" font-size="${r}">${icon}</text>
      ${isLair ? `<text x="${obj.x}" y="${obj.y - r - 4}" text-anchor="middle" font-size="10" fill="${color}" font-weight="bold">★${obj.level}</text>` : ""}
      ${isLoc && !hidden ? `<text x="${obj.x}" y="${obj.y - r - 4}" text-anchor="middle" font-size="9" fill="${color}" font-weight="bold">⚔${obj.tier}</text>` : ""}
      ${captured ? `<text x="${obj.x}" y="${obj.y - r - 4}" text-anchor="middle" font-size="14">✅</text>
      <g class="map-flag"><line x1="${obj.x + r - 2}" y1="${obj.y - r + 2}" x2="${obj.x + r - 2}" y2="${obj.y - r - 16}" stroke="#8a6a42" stroke-width="2"/><path class="map-flag-cloth" d="M ${obj.x + r - 2} ${obj.y - r - 16} l 14 4 l -14 4 z" fill="#ef4444"/></g>` : ""}
    </g>`;
}

function territoriesSVG() {
  return TERRITORIES.map(t => {
    const f = factionById(t.id);
    return `<path d="${t.path}" fill="${f.color}" opacity="0.13" stroke="${f.color}" stroke-width="2" stroke-opacity="0.35"/>`;
  }).join("");
}

/* ================= АРТЫ ПОДРАЗДЕЛЕНИЙ ================= */
/* Силуэт бойца по классу + окраска расы. view 0 0 120 120. */

const UNIT_ART = {
  inf: (c1, c2) => `
    <circle cx="60" cy="102" r="26" fill="${c2}" opacity=".35"/>
    <path d="M42 96 L48 62 Q60 54 72 62 L78 96 Z" fill="${c2}"/>
    <path d="M50 62 L70 62 L68 76 L52 76 Z" fill="${c1}" opacity=".8"/>
    <circle cx="60" cy="46" r="13" fill="#e8c39e"/>
    <path d="M47 42 Q60 28 73 42 L71 36 Q60 30 49 36 Z" fill="#1c1917"/>
    <path d="M84 40 L96 88 L90 90 L80 46 Z" fill="#d4d4d8"/>
    <path d="M78 44 L92 40" stroke="${c1}" stroke-width="4"/>
    <path d="M34 60 L28 92 L36 94 L40 64 Z" fill="#3f3f46"/>
    <circle cx="32" cy="76" r="9" fill="${c1}" opacity=".9"/>
    <circle cx="88" cy="62" r="9" fill="${c1}" opacity=".26"/><circle cx="88" cy="62" r="3.5" fill="#fff" opacity=".6"/>`,
  arch: (c1, c2) => `
    <circle cx="60" cy="102" r="26" fill="${c2}" opacity=".35"/>
    <path d="M46 96 L50 64 Q60 56 70 64 L74 96 Z" fill="${c2}"/>
    <circle cx="60" cy="48" r="12" fill="#e8c39e"/>
    <path d="M48 44 Q60 32 72 44 L70 38 Q60 32 50 38 Z" fill="#1c1917"/>
    <path d="M88 34 Q100 60 88 86" stroke="#a16207" stroke-width="4" fill="none"/>
    <path d="M88 34 L88 86" stroke="${c1}" stroke-width="2"/>
    <path d="M36 60 L84 58" stroke="#78716c" stroke-width="3"/>
    <path d="M84 58 L74 53 L74 63 Z" fill="#d4d4d8"/>
    <circle cx="88" cy="60" r="8" fill="${c1}" opacity=".28"/><circle cx="88" cy="60" r="3" fill="#fff" opacity=".6"/>`,
  cav: (c1, c2) => `
    <circle cx="60" cy="102" r="26" fill="${c2}" opacity=".35"/>
    <path d="M28 88 Q34 70 54 68 L82 70 Q94 74 92 88 L86 96 L80 88 L44 88 L38 96 L32 96 Z" fill="${c2}"/>
    <path d="M82 70 L92 58 L98 62 L90 74 Z" fill="${c2}"/>
    <circle cx="94" cy="60" r="3" fill="#fff"/>
    <path d="M52 68 L56 44 Q60 38 66 44 L68 68 Z" fill="${c1}"/>
    <circle cx="61" cy="34" r="9" fill="#e8c39e"/>
    <path d="M52 30 Q61 20 70 30 L68 26 Q61 22 54 26 Z" fill="#1c1917"/>
    <path d="M72 40 L96 24" stroke="#d4d4d8" stroke-width="3"/>
    <path d="M36 96 L30 104 M52 96 L48 104 M72 96 L70 104 M86 96 L88 104" stroke="#27272a" stroke-width="4"/>
    <circle cx="92" cy="28" r="8" fill="${c1}" opacity=".28"/><circle cx="92" cy="28" r="3" fill="#fff" opacity=".7"/>`,
  mag: (c1, c2) => `
    <circle cx="60" cy="102" r="26" fill="${c2}" opacity=".35"/>
    <path d="M44 96 L50 60 Q60 52 70 60 L76 96 Z" fill="${c2}"/>
    <path d="M50 60 Q60 66 70 60 L68 72 L52 72 Z" fill="${c1}" opacity=".7"/>
    <circle cx="60" cy="46" r="12" fill="#e8c39e"/>
    <path d="M46 44 Q48 26 60 26 Q72 26 74 44 L70 36 Q60 30 50 36 Z" fill="#1c1917"/>
    <path d="M84 30 L84 92" stroke="#78716c" stroke-width="4"/>
    <circle cx="84" cy="26" r="9" fill="${c1}"/>
    <circle cx="84" cy="26" r="14" fill="none" stroke="${c1}" stroke-width="2" opacity=".6"/>
    <circle cx="36" cy="52" r="4" fill="${c1}" opacity=".8"/>
    <circle cx="30" cy="70" r="3" fill="${c1}" opacity=".5"/>
    <circle cx="70" cy="40" r="3" fill="${c1}" opacity=".7"/><circle cx="96" cy="44" r="2.5" fill="${c1}" opacity=".5"/><circle cx="62" cy="28" r="2" fill="${c1}" opacity=".6"/>`,
  beast: (c1, c2) => `
    <circle cx="60" cy="102" r="26" fill="${c2}" opacity=".35"/>
    <path d="M34 92 Q30 72 48 66 L76 68 Q90 74 88 92 L80 96 L74 88 L48 88 L42 96 Z" fill="${c2}"/>
    <path d="M76 68 L88 56 L96 60 L86 72 Z" fill="${c2}"/>
    <path d="M88 56 L92 48 M94 58 L100 52" stroke="${c1}" stroke-width="3"/>
    <circle cx="92" cy="60" r="2.5" fill="#fff"/>
    <path d="M54 66 L58 46 Q62 40 66 46 L68 66 Z" fill="#57402e"/>
    <circle cx="62" cy="38" r="8" fill="#e8c39e"/>
    <path d="M54 34 Q62 26 70 34 L68 30 Q62 26 56 30 Z" fill="#1c1917"/>
    <path d="M40 78 L30 70 L36 84 Z" fill="${c1}" opacity=".8"/>
    <circle cx="92" cy="60" r="6" fill="${c1}" opacity=".32"/><circle cx="92" cy="60" r="2.5" fill="#fff" opacity=".85"/>`,
  scout: (c1, c2) => `
    <circle cx="60" cy="102" r="26" fill="${c2}" opacity=".35"/>
    <path d="M46 96 L50 64 Q60 58 70 64 L74 96 Z" fill="${c2}" opacity=".9"/>
    <circle cx="60" cy="48" r="11" fill="#e8c39e"/>
    <path d="M48 46 Q60 34 72 46 L70 40 Q60 34 50 40 Z" fill="#1c1917"/>
    <path d="M46 42 L74 42 L72 36 L48 36 Z" fill="${c1}"/>
    <path d="M80 56 L94 48" stroke="#78716c" stroke-width="3"/>
    <circle cx="98" cy="46" r="7" fill="none" stroke="${c1}" stroke-width="3"/>
    <circle cx="98" cy="46" r="2" fill="${c1}"/>
    <path d="M36 64 L30 84" stroke="#78716c" stroke-width="3"/>
    <circle cx="98" cy="46" r="9" fill="${c1}" opacity=".24"/><circle cx="98" cy="46" r="3" fill="#fff" opacity=".7"/>`,
  elite: (c1, c2) => `
    <circle cx="60" cy="102" r="28" fill="${c1}" opacity=".25"/>
    <path d="M40 96 L46 60 Q60 50 74 60 L80 96 Z" fill="${c2}"/>
    <path d="M46 60 L74 60 L70 74 L50 74 Z" fill="#fbbf24" opacity=".85"/>
    <circle cx="60" cy="44" r="13" fill="#e8c39e"/>
    <path d="M46 42 Q60 26 74 42 L72 34 Q60 28 48 34 Z" fill="#1c1917"/>
    <path d="M44 30 L52 18 L60 28 L68 18 L76 30 Z" fill="#fbbf24"/>
    <path d="M88 34 L98 90 L92 92 L82 40 Z" fill="#e4e4e7"/>
    <path d="M80 38 L94 34" stroke="${c1}" stroke-width="4"/>
    <path d="M32 58 L26 92 L34 94 L38 62 Z" fill="#3f3f46"/>
    <circle cx="60" cy="22" r="11" fill="#fbbf24" opacity=".28"/><circle cx="90" cy="58" r="8" fill="${c1}" opacity=".26"/>`,
  cart: (c1, c2) => `
    <circle cx="60" cy="102" r="26" fill="${c2}" opacity=".35"/>
    <path d="M30 78 L86 78 L82 94 L34 94 Z" fill="#57402e"/>
    <path d="M34 78 L38 58 L78 58 L82 78 Z" fill="${c2}"/>
    <path d="M40 58 L44 66 M76 58 L72 66" stroke="${c1}" stroke-width="3"/>
    <circle cx="44" cy="98" r="10" fill="none" stroke="#27272a" stroke-width="4"/>
    <circle cx="76" cy="98" r="10" fill="none" stroke="#27272a" stroke-width="4"/>
    <circle cx="44" cy="98" r="3" fill="${c1}"/>
    <circle cx="76" cy="98" r="3" fill="${c1}"/>
    <path d="M86 82 L100 76" stroke="#78716c" stroke-width="3"/>
    <circle cx="44" cy="98" r="11" fill="${c1}" opacity=".2"/><circle cx="76" cy="98" r="11" fill="${c1}" opacity=".2"/>`,
};

/* ---- Индивидуализация юнитов ----
   Один класс = одна базовая фигура, но каждый юнит получает:
   • шлем/головной убор (8 вариантов, якорь — макушка головы класса),
   • угловой значок-нашивку (8 вариантов),
   • вариативную ауру (число лучей/искр),
   • уникальный id градиента (нет коллизий в DOM).
   variant = циклический сдвиг индекса юнита на сдвиг фракции, поэтому
   одноимённые юниты разных рас тоже различаются. */

function unitIndexFromKey(key) {
  if (key == null) return 0;
  const m = String(key).match(/(\d+)\s*$/);
  if (m) return Math.max(1, Math.min(8, +m[1]));
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return (h % 8) + 1;
}

/* Макушка головы каждого класса (куда крепить шлем). cart — без головы. */
const HEAD_ANCHOR = {
  inf:   { x: 60, y: 33 },
  arch:  { x: 60, y: 36 },
  cav:   { x: 61, y: 25 },
  mag:   { x: 60, y: 34 },
  scout: { x: 60, y: 37 },
  beast: { x: 62, y: 30 },
  elite: { x: 60, y: 15 },
};

/* Шлем/головной убор варианта v (1–8) вокруг точки макушки (ax, ay). */
function _headgear(v, ax, ay, c) {
  const L = ax - 9, R = ax + 9;
  switch (v) {
    case 1: // рога
      return `<path d="M${L + 2} ${ay + 3} C${L - 7} ${ay - 3} ${L - 9} ${ay - 12} ${L - 4} ${ay - 15} C${L - 2} ${ay - 8} ${L + 2} ${ay - 4} ${L + 6} ${ay - 2} Z" fill="${c}"/>
              <path d="M${R - 2} ${ay + 3} C${R + 7} ${ay - 3} ${R + 9} ${ay - 12} ${R + 4} ${ay - 15} C${R + 2} ${ay - 8} ${R - 2} ${ay - 4} ${R - 6} ${ay - 2} Z" fill="${c}"/>`;
    case 2: // гребень
      return `<path d="M${ax - 6} ${ay + 3} Q${ax} ${ay - 15} ${ax + 6} ${ay + 3} Q${ax} ${ay - 5} ${ax - 6} ${ay + 3} Z" fill="${c}"/>`;
    case 3: // капюшон
      return `<path d="M${L - 3} ${ay + 15} Q${L - 5} ${ay - 7} ${ax} ${ay - 10} Q${R + 5} ${ay - 7} ${R + 3} ${ay + 15} Q${R - 3} ${ay + 4} ${ax} ${ay + 4} Q${L + 3} ${ay + 4} ${L - 3} ${ay + 15} Z" fill="${c}" opacity=".95"/>`;
    case 4: // корона
      return `<path d="M${L} ${ay + 3} L${L + 2} ${ay - 7} L${ax - 4} ${ay} L${ax} ${ay - 9} L${ax + 4} ${ay} L${R - 2} ${ay - 7} L${R} ${ay + 3} Z" fill="${c}"/>`;
    case 5: // забрало
      return `<rect x="${L - 1}" y="${ay + 5}" width="20" height="6" rx="2.5" fill="${c}"/>
              <rect x="${L + 1}" y="${ay - 2}" width="16" height="5" rx="2" fill="${c}" opacity=".7"/>`;
    case 6: // крылья
      return `<path d="M${L} ${ay} L${L - 12} ${ay - 7} L${L - 5} ${ay} L${L - 12} ${ay + 4} Z" fill="${c}"/>
              <path d="M${R} ${ay} L${R + 12} ${ay - 7} L${R + 5} ${ay} L${R + 12} ${ay + 4} Z" fill="${c}"/>`;
    case 7: // нимб
      return `<ellipse cx="${ax}" cy="${ay - 8}" rx="12" ry="4" fill="none" stroke="${c}" stroke-width="2.5" opacity=".95"/>`;
    case 8: // сфера на шпиле
      return `<circle cx="${ax}" cy="${ay - 7}" r="4.5" fill="${c}"/>
              <path d="M${ax} ${ay - 2.5} L${ax} ${ay + 2}" stroke="${c}" stroke-width="2.5"/>`;
  }
  return "";
}

/* Значок-нашивка подразделения (8 вариантов) в левом верхнем углу. */
function _insignia(v, c) {
  const x = 17, y = 17;
  switch (v) {
    case 1: // звезда
      return `<path d="M${x} ${y - 7} L${x + 2} ${y - 2} L${x + 7} ${y - 2} L${x + 3} ${y + 2} L${x + 5} ${y + 7} L${x} ${y + 4} L${x - 5} ${y + 7} L${x - 3} ${y + 2} L${x - 7} ${y - 2} L${x - 2} ${y - 2} Z" fill="${c}" opacity=".9"/>`;
    case 2: // ромб
      return `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" transform="rotate(45 ${x} ${y})" fill="${c}" opacity=".9"/>`;
    case 3: // треугольник
      return `<path d="M${x} ${y - 6} L${x + 6} ${y + 5} L${x - 6} ${y + 5} Z" fill="${c}" opacity=".9"/>`;
    case 4: // кольцо
      return `<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="${c}" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="2" fill="${c}"/>`;
    case 5: // крест
      return `<path d="M${x} ${y - 6} L${x} ${y + 6} M${x - 6} ${y} L${x + 6} ${y}" stroke="${c}" stroke-width="3" stroke-linecap="round" opacity=".9"/>`;
    case 6: // полумесяц
      return `<path d="M${x + 4} ${y - 5} A6 6 0 1 0 ${x + 4} ${y + 5} A4.5 4.5 0 1 1 ${x + 4} ${y - 5} Z" fill="${c}" opacity=".9"/>`;
    case 7: // молния
      return `<path d="M${x + 2} ${y - 7} L${x - 4} ${y + 1} L${x} ${y + 1} L${x - 2} ${y + 7} L${x + 4} ${y - 1} L${x} ${y - 1} Z" fill="${c}" opacity=".9"/>`;
    case 8: // квадрат
      return `<rect x="${x - 5}" y="${y - 5}" width="10" height="10" rx="2" fill="${c}" opacity=".9"/>`;
  }
  return "";
}

function unitArtSVG(fid, cls, unitKey) {
  const f = factionById(fid);
  const art = UNIT_ART[cls] || UNIT_ART.inf;
  const idx = unitKey ? unitIndexFromKey(unitKey) : 0;
  const fOff = Math.max(0, FACTIONS.findIndex(x => x.id === fid)) % 5;
  const variant = idx ? ((idx - 1 + fOff) % 8) + 1 : 0;
  const uid = `${fid}_${cls}${idx ? "_" + idx : ""}`;

  /* Аниме-энергия: радиальные лучи (количество/длина — по индексу юнита) */
  let rays = "";
  if (idx) {
    const n = 10 + (idx % 4) * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + idx * 0.4;
      const r2 = 50 + (i % 3) * 6 + (idx % 2) * 5;
      const bold = i % 2 === 0;
      rays += `<line x1="${(60 + Math.cos(a) * 15).toFixed(1)}" y1="${(60 + Math.sin(a) * 15).toFixed(1)}" x2="${(60 + Math.cos(a) * r2).toFixed(1)}" y2="${(60 + Math.sin(a) * r2).toFixed(1)}" stroke="${f.color}" stroke-width="${bold ? 2 : 1}" opacity="${bold ? 0.26 : 0.10}"/>`;
    }
  } else {
    rays = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2 + 0.22;
      const x1 = 60 + Math.cos(a) * 15, y1 = 60 + Math.sin(a) * 15;
      const x2 = 60 + Math.cos(a) * 63, y2 = 60 + Math.sin(a) * 63;
      const bold = i % 2 === 0;
      return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${f.color}" stroke-width="${bold ? 2 : 1}" opacity="${bold ? 0.24 : 0.10}"/>`;
    }).join("");
  }
  /* Искры энергии (раскладка — по индексу юнита) */
  let sparks = "";
  if (idx) {
    const n = 4 + (idx % 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + idx * 1.15;
      const r = 30 + (i % 3) * 11 + (idx % 2) * 4;
      sparks += `<circle cx="${(60 + Math.cos(a) * r).toFixed(1)}" cy="${(60 + Math.sin(a) * r).toFixed(1)}" r="${(1.2 + (idx % 2) * 0.8).toFixed(1)}" fill="${f.color2}" opacity="0.6"/>`;
    }
  } else {
    sparks = Array.from({ length: 5 }, (_, i) => {
      const a = (i / 5) * Math.PI * 2 + 1.15;
      const r = 34 + (i % 3) * 10;
      const x = 60 + Math.cos(a) * r, y = 60 + Math.sin(a) * r;
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.2 + (i % 2) * 0.8).toFixed(1)}" fill="${f.color2}" opacity="0.55"/>`;
    }).join("");
  }

  const anchor = HEAD_ANCHOR[cls];
  const headgear = (variant && anchor) ? _headgear(variant, anchor.x, anchor.y, f.color2) : "";
  const insignia = idx ? _insignia(((idx - 1) % 8) + 1, f.color2) : "";

  return svgWrap(`
    <defs>
      <radialGradient id="uabg_${uid}" cx="50%" cy="40%" r="78%">
        <stop offset="0%" stop-color="${f.color2}"/>
        <stop offset="52%" stop-color="${f.color}"/>
        <stop offset="100%" stop-color="#0d0b16"/>
      </radialGradient>
      <radialGradient id="uaaura_${uid}" cx="50%" cy="56%" r="50%">
        <stop offset="0%" stop-color="${f.color}" stop-opacity="0.55"/>
        <stop offset="62%" stop-color="${f.color}" stop-opacity="0.14"/>
        <stop offset="100%" stop-color="${f.color}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="120" height="120" fill="url(#uabg_${uid})"/>
    <g>${rays}</g>
    <circle cx="60" cy="64" r="46" fill="url(#uaaura_${uid})"/>
    ${art(f.color, f.color)}
    ${headgear}
    <g>${sparks}</g>
    ${insignia}
  `, "0 0 120 120");
}

/* ================= ИНТЕРАКТИВНЫЙ ГОРОД (ЭКРАН ЗАМКА) ================= */
/* Кольца застройки вокруг резиденции. Каждый участок кликабелен.
   view 0 0 400 400. */

const CITY_PLOT_POS = {
  0: [[200, 200]],
  1: [[120, 120], [280, 120], [120, 280], [280, 280], [200, 96], [96, 200], [304, 200], [200, 304]],
  2: [[72, 72], [328, 72], [72, 328], [328, 328], [200, 44], [44, 200], [356, 200], [200, 356]],
  3: [[140, 40], [260, 40], [40, 140], [40, 260], [360, 140], [360, 260], [140, 360], [260, 360], [330, 330], [70, 330], [330, 70], [70, 70]],
};

function cityPlotSVG(fid, b, lvl, ring, idx, building, isBuild) {
  const f = factionById(fid);
  const pos = CITY_PLOT_POS[ring][idx % CITY_PLOT_POS[ring].length];
  const x = pos[0], y = pos[1];
  const size = ring === 0 ? 64 : ring === 1 ? 46 : 38;
  const built = lvl > 0;
  /* 6 визуальных стадий здания: по 5 уровней на стадию (1-5, 6-10, …, 26-30).
     Меняются материал рамки, число ярусов, свечение, заклёпки и пульс. */
  const stage = built ? Math.min(5, Math.floor((lvl - 1) / 5)) : -1;
  const TIER = [
    { frame: "#78350f", w: 2.5 },  // 0 дерево
    { frame: "#b45309", w: 3 },    // 1 бронза
    { frame: "#78716c", w: 3.5 },  // 2 камень
    { frame: "#94a3b8", w: 4 },    // 3 серебро
    { frame: "#f59e0b", w: 4.5 },  // 4 золото
    { frame: "#fde047", w: 5 },    // 5 лучезарное
  ];
  const t = built ? TIER[stage] : { frame: b ? "#3f3f46" : "#27272a", w: 2.5 };

  /* Ярусы: число горизонтальных линий растёт со стадией (тонкие, под иконкой) */
  let floors = "";
  if (built && stage > 0) {
    for (let i = 1; i <= stage; i++) {
      const ly = (size * i) / (stage + 1);
      floors += `<line x1="3" y1="${ly.toFixed(1)}" x2="${size - 3}" y2="${ly.toFixed(1)}" stroke="${f.color}" stroke-width="1" opacity="0.16"/>`;
    }
  }
  /* Энергетическое свечение за иконкой — интенсивность растёт со стадией */
  const glow = built && stage >= 2
    ? `<circle cx="${size / 2}" cy="${size / 2}" r="${(size * 0.34).toFixed(1)}" fill="${f.color}" opacity="${(0.10 + stage * 0.06).toFixed(2)}"/>`
    : "";
  /* Угольные заклёпки со стадии «камень» */
  let studs = "";
  if (built && stage >= 2) {
    const r = Math.max(1.4, size * 0.055);
    const o = size * 0.16;
    studs = [[o, o], [size - o, o], [o, size - o], [size - o, size - o]]
      .map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${r.toFixed(1)}" fill="${t.frame}"/>`).join("");
  }
  /* Лучезарная стадия: пульсирующая рамка */
  const pulse = built && stage === 5
    ? `<rect width="${size}" height="${size}" rx="8" fill="none" stroke="#fde047" stroke-width="2"><animate attributeName="opacity" values="1;.35;1" dur="1.6s" repeatCount="indefinite"/></rect>`
    : "";

  return `
    <g class="city-plot ${built ? "built" : ""} ${isBuild ? "building" : ""}" data-b="${b ? b.id : ""}" transform="translate(${x - size / 2},${y - size / 2})">
      <rect width="${size}" height="${size}" rx="8" fill="${built ? f.color2 : "#1c1917"}" stroke="${t.frame}" stroke-width="${t.w}" opacity="${built ? 1 : 0.75}"/>
      ${floors}
      ${glow}
      <text x="${size / 2}" y="${size / 2 + 8}" text-anchor="middle" font-size="${size * 0.5}">${b ? b.icon : "❓"}</text>
      ${built ? `<text x="${size / 2}" y="${size - 4}" text-anchor="middle" font-size="11" fill="#fff" font-weight="bold">${lvl}</text>` : ""}
      ${studs}
      ${pulse}
      ${isBuild ? `<rect width="${size}" height="${size}" rx="8" fill="none" stroke="#fbbf24" stroke-width="3"><animate attributeName="opacity" values="1;.3;1" dur="1.5s" repeatCount="indefinite"/></rect>` : ""}
    </g>`;
}

function citySVG(fid, s) {
  const f = factionById(fid);
  const plots = [];
  const ringCounters = {};
  for (const item of CITY_LAYOUT) {
    const ring = item.ring;
    ringCounters[ring] = ringCounters[ring] || 0;
    const idx = ringCounters[ring]++;
    const b = bDef(item.id, fid);
    if (!b) continue;
    const lvl = s.buildings[item.id] || 0;
    const isBuild = s.build && s.build.id === item.id;
    plots.push(cityPlotSVG(fid, b, lvl, ring, idx, b, isBuild));
  }
  return svgWrap(`
    <defs>
      <radialGradient id="citybg" cx="50%" cy="45%">
        <stop offset="0%" stop-color="${f.color2}" stop-opacity=".4"/>
        <stop offset="100%" stop-color="#0f0d1a"/>
      </radialGradient>
      <radialGradient id="cityglow" cx="50%" cy="50%">
        <stop offset="0%" stop-color="${f.color}" stop-opacity=".25"/>
        <stop offset="100%" stop-color="transparent"/>
      </radialGradient>
    </defs>
    <rect width="400" height="400" fill="url(#citybg)"/>
    <circle cx="200" cy="200" r="190" fill="url(#cityglow)"/>
    <!-- стены города -->
    <circle cx="200" cy="200" r="150" fill="none" stroke="${f.color}" stroke-width="3" opacity=".3" stroke-dasharray="8 6"/>
    <circle cx="200" cy="200" r="110" fill="none" stroke="${f.color}" stroke-width="2" opacity=".2" stroke-dasharray="5 5"/>
    <!-- дороги -->
    <path d="M200 200 L200 44 M200 200 L356 200 M200 200 L200 356 M200 200 L44 200" stroke="${f.color}" stroke-width="2" opacity=".15"/>
    <path d="M120 120 L280 280 M280 120 L120 280" stroke="${f.color}" stroke-width="2" opacity=".12"/>
    ${plots.join("")}
    <!-- эффекты расы -->
    ${_cityAura(fid, f.color)}`, "0 0 400 400");
}

function _cityAura(fid, c1) {
  switch (fid) {
    case "kageri":
      return `<circle cx="200" cy="200" r="60" fill="none" stroke="${c1}" stroke-width="1.5" opacity=".3" stroke-dasharray="3 5"/>
        <path d="M180 30 L186 40 L180 50 L174 40 Z M220 370 L226 360 L220 350 L214 360 Z" fill="${c1}" opacity=".5"/>`;
    case "eizen":
      return `<path d="M60 60 C70 50 80 55 78 65 C68 70 58 68 60 60 Z" fill="${c1}" opacity=".5"/>
        <path d="M340 340 C330 350 320 345 322 335 C332 330 342 332 340 340 Z" fill="${c1}" opacity=".5"/>`;
    case "arkvel":
      return `<path d="M200 20 L206 34 L200 30 L194 34 Z" fill="${c1}" opacity=".6"/>
        <circle cx="60" cy="340" r="4" fill="${c1}" opacity=".5"/><circle cx="340" cy="60" r="4" fill="${c1}" opacity=".5"/>`;
    case "noktari":
      return `<path d="M200 10 L208 26 L200 22 L192 26 Z" fill="#fff" opacity=".7"/>
        <path d="M100 100 L110 108 L100 116 L90 108 Z" fill="${c1}" opacity=".4"/>
        <path d="M300 300 L310 308 L300 316 L290 308 Z" fill="${c1}" opacity=".4"/>`;
    case "hikaris":
      return `<circle cx="200" cy="200" r="30" fill="${c1}" opacity=".12"/>
        <path d="M200 8 L200 20 M170 14 L176 24 M230 14 L224 24" stroke="${c1}" stroke-width="3" stroke-linecap="round" opacity=".6"/>`;
  }
  return "";
}

/* ================= ГЛАВНЫЙ ПЕРСОНАЖ — РЭН, СВЯЗУЮЩИЙ ПЯТИ ================= */
/* Единый центральный персонаж вселенной. Нейтральная основа (серебряные
   волосы, плащ, пятиконечная подвеска «Пять») + фракционный акцент.
   fid — выбранная раса (акцент глаз/отделки/подвески); null/undefined — нейтральный Рэн.
   view 0 0 200 220. */

const HERO_SKIN = "#f6d9bd";
const HERO_FIVE = ["#a78bfa", "#f87171", "#4ade80", "#38bdf8", "#fbbf24"]; // kageri, eizen, arkvel, noktari, hikaris

function protagonistSVG(fid) {
  const f = fid ? factionById(fid) : null;
  const accent = f ? f.color : "#cbd5e1";
  const accent2 = f ? f.color2 : "#64748b";
  const uid = "hero_" + (fid || "none");
  /* Пять энергий-искр вокруг фигуры (по одной на расу) */
  const motes = HERO_FIVE.map((c, i) => {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
    const x = 100 + Math.cos(a) * 88, y = 92 + Math.sin(a) * 78;
    const isActive = f && f.id === ["kageri", "eizen", "arkvel", "noktari", "hikaris"][i];
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${isActive ? 4.2 : 3.4}" fill="${c}" opacity="${isActive ? 0.95 : 0.4}"/>`;
  }).join("");
  return svgWrap(`
    <defs>
      <radialGradient id="heroAura_${uid}" cx="50%" cy="36%" r="62%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.32"/>
        <stop offset="58%" stop-color="${accent}" stop-opacity="0.10"/>
        <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="heroHair_${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#f8fafc"/>
        <stop offset="100%" stop-color="#94a3b8"/>
      </linearGradient>
      <linearGradient id="heroCloak_${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#3b4658"/>
        <stop offset="100%" stop-color="#1c2431"/>
      </linearGradient>
      <radialGradient id="heroPend_${uid}" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#fff"/>
        <stop offset="55%" stop-color="${accent}"/>
        <stop offset="100%" stop-color="${accent2}"/>
      </radialGradient>
    </defs>
    <!-- аура -->
    <circle cx="100" cy="88" r="88" fill="url(#heroAura_${uid})"/>
    ${motes}
    <!-- плащ / плечи -->
    <path d="M34 220 C36 172 58 150 100 147 C142 150 164 172 166 220 Z" fill="url(#heroCloak_${uid})"/>
    <!-- фракционная отделка плаща -->
    <path d="M100 147 C74 150 58 164 50 190 L64 196 C72 172 84 158 100 156 C116 158 128 172 136 196 L150 190 C142 164 126 150 100 147 Z" fill="${accent}" opacity="0.85"/>
    <!-- воротник -->
    <path d="M84 150 L100 168 L116 150 L108 146 L100 156 L92 146 Z" fill="${accent2}"/>
    <!-- шея -->
    <path d="M90 122 L90 150 C90 158 110 158 110 150 L110 122 Z" fill="${HERO_SKIN}"/>
    <!-- голова -->
    <ellipse cx="100" cy="90" rx="33" ry="36" fill="${HERO_SKIN}"/>
    <!-- волосы: серебристые, заданы наверх -->
    <path d="M67 92 C60 58 76 40 100 38 C124 40 140 58 133 92 C133 74 126 62 118 58 C122 66 122 74 120 80 C116 64 106 56 100 56 C94 56 84 64 80 80 C78 74 78 66 82 58 C74 62 67 74 67 92 Z" fill="url(#heroHair_${uid})"/>
    <!-- прядь на лбу -->
    <path d="M82 60 C88 52 96 50 100 52 C92 58 88 66 88 74 C84 70 82 64 82 60 Z" fill="#e2e8f0" opacity="0.9"/>
    <!-- глаза: серые, мерцают цветом фракции -->
    <g>
      <ellipse cx="86" cy="94" rx="6.5" ry="8" fill="#fff"/>
      <ellipse cx="114" cy="94" rx="6.5" ry="8" fill="#fff"/>
      <circle cx="86" cy="95" r="4.4" fill="${accent}"/>
      <circle cx="114" cy="95" r="4.4" fill="${accent}"/>
      <circle cx="86" cy="95" r="2" fill="#1e293b"/>
      <circle cx="114" cy="95" r="2" fill="#1e293b"/>
      <circle cx="84.6" cy="92.5" r="1.3" fill="#fff"/>
      <circle cx="112.6" cy="92.5" r="1.3" fill="#fff"/>
    </g>
    <!-- брови -->
    <path d="M78 84 C82 81 90 81 93 84" stroke="#94a3b8" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M107 84 C110 81 118 81 122 84" stroke="#94a3b8" stroke-width="2" fill="none" stroke-linecap="round"/>
    <!-- лёгкая улыбка -->
    <path d="M94 110 C98 113 102 113 106 110" stroke="#c9887a" stroke-width="2" fill="none" stroke-linecap="round"/>
    <!-- подвеска «Пять» на груди -->
    <g transform="translate(100,170)">
      <circle r="14" fill="${accent}" opacity="0.25"/>
      <path d="M0 -11 L3.2 -3.4 L11 -3.4 L4.9 1.3 L7.3 9 L0 4.4 L-7.3 9 L-4.9 1.3 L-11 -3.4 L-3.2 -3.4 Z" fill="url(#heroPend_${uid})" stroke="#fff" stroke-width="1"/>
      <circle r="2.6" fill="#fff"/>
    </g>
  `, "0 0 200 220");
}

/* ================= ЧУДОВИЩА (логова на карте) ================= */
/* Детальные портреты для охоты. view 0 0 120 120.
   Стиль общий с юнит-артом: radial-фон, энергия-лучи, аура, силуэт. */

const MONSTER_ART = {
  /* Лютый волк — клыкастая голова, светящиеся глаза */
  wolf: (c) => `
    <path d="M42 34 L33 11 L52 29 Z" fill="${c}"/>
    <path d="M78 34 L87 11 L68 29 Z" fill="${c}"/>
    <path d="M44 30 C34 42 34 58 42 70 C48 80 55 87 60 92 C65 87 72 80 78 70 C86 58 86 42 76 30 C68 23 52 23 44 30 Z" fill="${c}"/>
    <path d="M46 31 L40 17 L53 30 Z" fill="#0d0b16" opacity=".4"/>
    <path d="M74 31 L80 17 L67 30 Z" fill="#0d0b16" opacity=".4"/>
    <path d="M45 50 L57 46 L54 55 Z" fill="#fff"/>
    <path d="M75 50 L63 46 L66 55 Z" fill="#fff"/>
    <path d="M53 62 L67 62 L60 78 Z" fill="#0d0b16" opacity=".5"/>
    <ellipse cx="60" cy="66" rx="4.5" ry="3.2" fill="#fff" opacity=".85"/>
    <path d="M53 74 L55.5 84 L58 74 Z" fill="#fff"/>
    <path d="M67 74 L64.5 84 L62 74 Z" fill="#fff"/>
    <path d="M38 54 L25 58 L38 63 Z" fill="${c}" opacity=".6"/>
    <path d="M82 54 L95 58 L82 63 Z" fill="${c}" opacity=".6"/>`,
  /* Ядерный паук — 8 лап, брюхо с реактивным glow */
  spider: (c) => `
    <g stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round">
      <path d="M52 56 C38 48 30 40 23 27"/>
      <path d="M50 63 C34 61 25 57 15 49"/>
      <path d="M52 70 C38 74 29 80 21 90"/>
      <path d="M56 74 C48 84 44 92 40 102"/>
      <path d="M68 56 C82 48 90 40 97 27"/>
      <path d="M70 63 C86 61 95 57 105 49"/>
      <path d="M68 70 C82 74 91 80 99 90"/>
      <path d="M64 74 C72 84 76 92 80 102"/>
    </g>
    <ellipse cx="60" cy="70" rx="19" ry="21" fill="${c}"/>
    <circle cx="60" cy="46" r="13" fill="${c}"/>
    <circle cx="60" cy="70" r="9" fill="#0d0b16" opacity=".35"/>
    <circle cx="60" cy="70" r="5" fill="#fff" opacity=".5"/>
    <circle cx="54" cy="42" r="3.2" fill="#fff"/>
    <circle cx="66" cy="42" r="3.2" fill="#fff"/>
    <circle cx="57" cy="48" r="2" fill="#fff" opacity=".8"/>
    <circle cx="63" cy="48" r="2" fill="#fff" opacity=".8"/>
    <path d="M55 54 L53.5 61 L58 55 Z" fill="#0d0b16"/>
    <path d="M65 54 L66.5 61 L62 55 Z" fill="#0d0b16"/>`,
  /* Каменный голем — блоковый страж со светящимися рунами */
  golem: (c) => `
    <rect x="27" y="54" width="14" height="30" rx="5" fill="${c}" opacity=".9"/>
    <rect x="79" y="54" width="14" height="30" rx="5" fill="${c}" opacity=".9"/>
    <path d="M44 52 L76 52 L80 78 L72 97 L48 97 L40 78 Z" fill="${c}"/>
    <rect x="48" y="25" width="24" height="23" rx="4" fill="${c}"/>
    <rect x="52" y="32" width="6" height="4.5" rx="1" fill="#fff"/>
    <rect x="62" y="32" width="6" height="4.5" rx="1" fill="#fff"/>
    <path d="M60 58 L55 68 L62 74 L57 85" stroke="#fff" stroke-width="2" fill="none" opacity=".8" stroke-linecap="round"/>
    <path d="M49 60 L51 70" stroke="#fff" stroke-width="1.5" opacity=".5"/>
    <path d="M71 60 L69 70" stroke="#fff" stroke-width="1.5" opacity=".5"/>
    <circle cx="60" cy="69" r="6" fill="#fff" opacity=".45"/>
    <path d="M46 57 L74 57" stroke="#0d0b16" stroke-width="1" opacity=".3"/>`,
  /* Огненный драк — рогатая голова, пасть с пламенем */
  drake: (c) => `
    <path d="M42 30 L29 9 L48 26 Z" fill="${c}"/>
    <path d="M78 30 L91 9 L72 26 Z" fill="${c}"/>
    <path d="M40 34 C34 46 36 60 44 70 C50 78 55 84 60 88 C65 84 70 78 76 70 C84 60 86 46 80 34 C70 26 50 26 40 34 Z" fill="${c}"/>
    <path d="M50 60 L70 60 L66 77 C63 81 57 81 54 77 Z" fill="${c}"/>
    <circle cx="55" cy="64" r="2" fill="#0d0b16" opacity=".6"/>
    <circle cx="65" cy="64" r="2" fill="#0d0b16" opacity=".6"/>
    <path d="M45 46 L56 42 L53 51 Z" fill="#fff"/>
    <path d="M75 46 L64 42 L67 51 Z" fill="#fff"/>
    <path d="M52 72 L68 72 L64 83 C62 86 58 86 56 83 Z" fill="#0d0b16" opacity=".7"/>
    <path d="M56 78 C58 85 62 85 64 78 C62 89 58 89 56 78 Z" fill="#fff" opacity=".85"/>
    <path d="M54 72 L55.5 77 L57 72 Z" fill="#fff"/>
    <path d="M66 72 L64.5 77 L63 72 Z" fill="#fff"/>
    <circle cx="60" cy="80" r="11" fill="#fff" opacity=".12"/>
    <path d="M38 52 L27 54 L38 60 Z" fill="${c}" opacity=".7"/>
    <path d="M82 52 L93 54 L82 60 Z" fill="${c}" opacity=".7"/>`,
  /* Дух-мститель — капюшон, пустое лицо, дым */
  wraith: (c) => `
    <path d="M60 21 C44 21 35 35 35 52 C35 66 39 78 37 96 L45 88 L51 98 L58 88 L62 98 L68 88 L75 96 C73 78 85 66 85 52 C85 35 76 21 60 21 Z" fill="${c}" opacity=".85"/>
    <path d="M60 33 C50 33 45 43 45 54 C45 62 51 68 60 68 C69 68 75 62 75 54 C75 43 70 33 60 33 Z" fill="#0d0b16" opacity=".8"/>
    <ellipse cx="54" cy="50" rx="3.5" ry="5.5" fill="#fff"/>
    <ellipse cx="66" cy="50" rx="3.5" ry="5.5" fill="#fff"/>
    <path d="M44 92 C42 98 44 102 41 107 M56 96 C55 102 57 106 55 111 M66 96 C67 102 65 106 67 111 M76 92 C78 98 76 102 79 107" stroke="${c}" stroke-width="2" fill="none" opacity=".5" stroke-linecap="round"/>
    <path d="M40 60 C31 66 27 74 29 83" stroke="${c}" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>
    <path d="M80 60 C89 66 93 74 91 83" stroke="${c}" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>`,
  /* Левиафан бездны — мантия, глаза, щупальца с присосками */
  kraken: (c) => `
    <circle cx="60" cy="46" r="30" fill="${c}" opacity=".08"/>
    <g stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round">
      <path d="M48 66 C40 76 36 86 30 94 C28 98 24 100 20 100"/>
      <path d="M54 70 C50 82 48 92 44 102"/>
      <path d="M60 70 C60 84 60 94 60 104"/>
      <path d="M66 70 C70 82 72 92 76 102"/>
      <path d="M72 66 C80 76 84 86 90 94 C92 98 96 100 100 100"/>
    </g>
    <path d="M60 19 C46 19 38 31 38 45 C38 55 44 63 52 67 L68 67 C76 63 82 55 82 45 C82 31 74 19 60 19 Z" fill="${c}"/>
    <ellipse cx="52" cy="45" rx="6" ry="8" fill="#0d0b16"/>
    <ellipse cx="68" cy="45" rx="6" ry="8" fill="#0d0b16"/>
    <circle cx="53" cy="43" r="2.5" fill="#fff"/>
    <circle cx="69" cy="43" r="2.5" fill="#fff"/>
    <path d="M56 55 L64 55 L60 63 Z" fill="#0d0b16" opacity=".7"/>
    <g fill="#fff" opacity=".5">
      <circle cx="36" cy="84" r="2"/><circle cx="30" cy="92" r="2"/>
      <circle cx="48" cy="90" r="2"/><circle cx="45" cy="98" r="2"/>
      <circle cx="60" cy="92" r="2"/><circle cx="60" cy="100" r="2"/>
      <circle cx="72" cy="90" r="2"/><circle cx="75" cy="98" r="2"/>
      <circle cx="84" cy="84" r="2"/><circle cx="90" cy="92" r="2"/>
    </g>`,
};

function monsterSVG(type) {
  const mon = monsterDef(type) || {};
  const c = mon.color || "#dc2626";
  const art = MONSTER_ART[type] || MONSTER_ART.wolf;
  const uid = "mon_" + type;
  const rays = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 + 0.22;
    const x1 = 60 + Math.cos(a) * 16, y1 = 60 + Math.sin(a) * 16;
    const x2 = 60 + Math.cos(a) * 60, y2 = 60 + Math.sin(a) * 60;
    const bold = i % 2 === 0;
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="${bold ? 2 : 1}" opacity="${bold ? 0.22 : 0.09}"/>`;
  }).join("");
  return svgWrap(`
    <defs>
      <radialGradient id="mbg_${uid}" cx="50%" cy="40%" r="78%">
        <stop offset="0%" stop-color="${c}" stop-opacity="0.85"/>
        <stop offset="55%" stop-color="${c}" stop-opacity="0.35"/>
        <stop offset="100%" stop-color="#0d0b16"/>
      </radialGradient>
      <radialGradient id="maura_${uid}" cx="50%" cy="56%" r="50%">
        <stop offset="0%" stop-color="${c}" stop-opacity="0.5"/>
        <stop offset="100%" stop-color="${c}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="120" height="120" fill="url(#mbg_${uid})"/>
    <g>${rays}</g>
    <circle cx="60" cy="62" r="46" fill="url(#maura_${uid})"/>
    ${art(c)}
  `, "0 0 120 120");
}

/* ================= v6.4: ЛИЦО ГЕРОЯ (СОВЕТНИК) ================= */
/* Анимированный портрет: моргает (CSS .hf-lid), дышит, меняет настроение.
   mood: "idle" | "happy" | "tired" | "hurt". Палитра — от расы. */

const HF_STYLE = {
  kageri:  { accent: "#c084fc", hair: "#2a1f4a", aura1: "#4c1d95", aura2: "#17133a" },
  eizen:   { accent: "#f472b6", hair: "#4a1f33", aura1: "#831843", aura2: "#2c0f1f" },
  arkvel:  { accent: "#60a5fa", hair: "#1f3352", aura1: "#1e3a8a", aura2: "#101c3d" },
  noktari: { accent: "#34d399", hair: "#14322a", aura1: "#065f46", aura2: "#04211c" },
  hikaris: { accent: "#fbbf24", hair: "#4a3316", aura1: "#92400e", aura2: "#331503" },
};

let _hfUid = 0;
function heroFaceSVG(fid, mood) {
  const st = HF_STYLE[fid] || HF_STYLE.kageri;
  const m = (mood === "happy" || mood === "tired" || mood === "hurt") ? mood : "idle";
  const uid = "hf" + (_hfUid++);
  const skin = "#ffe3d3", skinSh = "#f0bda6", hair = st.hair, acc = st.accent;

  /* Глаза по настроению */
  let eyes = "";
  if (m === "happy") {
    eyes = `
      <path d="M60,103 Q72,90 84,103" fill="none" stroke="#26324a" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M116,103 Q128,90 140,103" fill="none" stroke="#26324a" stroke-width="4.5" stroke-linecap="round"/>`;
  } else if (m === "hurt") {
    eyes = `
      <path d="M63,95 L81,110 M81,95 L63,110" stroke="#26324a" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M119,95 L137,110 M137,95 L119,110" stroke="#26324a" stroke-width="3.6" stroke-linecap="round"/>`;
  } else {
    const ry = m === "tired" ? 8 : 14;
    eyes = `
      <ellipse cx="72" cy="${m === "tired" ? 105 : 102}" rx="10.5" ry="${ry}" fill="#26324a"/>
      <ellipse cx="128" cy="${m === "tired" ? 105 : 102}" rx="10.5" ry="${ry}" fill="#26324a"/>
      <circle cx="68" cy="${m === "tired" ? 101 : 96}" r="4" fill="#fff" opacity=".92"/>
      <circle cx="124" cy="${m === "tired" ? 101 : 96}" r="4" fill="#fff" opacity=".92"/>
      <circle cx="76" cy="${m === "tired" ? 108 : 108}" r="2" fill="#fff" opacity=".55"/>
      <circle cx="132" cy="${m === "tired" ? 108 : 108}" r="2" fill="#fff" opacity=".55"/>`;
  }

  /* Веки: моргание (idle/tired) или прищур усталости (tired, статичные) */
  let lids = "";
  if (m === "idle" || m === "tired") {
    const lidH = m === "tired" ? 17 : 34;
    lids = `
      <rect class="${m === "idle" ? "hf-lid" : ""}" x="59" y="86" width="26" height="${lidH}" rx="11" fill="${skin}"/>
      <rect class="${m === "idle" ? "hf-lid" : ""}" x="115" y="86" width="26" height="${lidH}" rx="11" fill="${skin}"/>`;
  }

  /* Брови */
  let brows = "";
  if (m === "tired" || m === "hurt") {
    brows = `<path d="M58,86 L84,80" stroke="${hair}" stroke-width="4" stroke-linecap="round"/>
      <path d="M116,80 L142,86" stroke="${hair}" stroke-width="4" stroke-linecap="round"/>`;
  } else if (m === "happy") {
    brows = `<path d="M60,82 Q72,76 84,81" fill="none" stroke="${hair}" stroke-width="4" stroke-linecap="round"/>
      <path d="M116,81 Q128,76 140,82" fill="none" stroke="${hair}" stroke-width="4" stroke-linecap="round"/>`;
  } else {
    brows = `<path d="M60,83 Q72,79 84,83" fill="none" stroke="${hair}" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M116,83 Q128,79 140,83" fill="none" stroke="${hair}" stroke-width="3.5" stroke-linecap="round"/>`;
  }

  /* Рот */
  let mouth = "";
  if (m === "happy") {
    mouth = `<path d="M84,136 Q100,156 116,136 Q100,144 84,136 Z" fill="#b56576"/>
      <path d="M92,146 Q100,151 108,146" fill="none" stroke="#e88" stroke-width="2" opacity=".6"/>`;
  } else if (m === "tired") {
    mouth = `<path d="M90,143 L110,143" stroke="#b56576" stroke-width="3" stroke-linecap="round"/>`;
  } else if (m === "hurt") {
    mouth = `<path d="M86,143 Q91,139 96,143 T106,143 T114,140" fill="none" stroke="#b56576" stroke-width="3" stroke-linecap="round"/>`;
  } else {
    mouth = `<path d="M88,140 Q100,149 112,140" fill="none" stroke="#b56576" stroke-width="3" stroke-linecap="round"/>`;
  }

  /* Румянец и искры для happy */
  let extras = "";
  if (m === "happy") {
    extras = `
      <ellipse cx="56" cy="124" rx="10" ry="5" fill="#fda4af" opacity=".5"/>
      <ellipse cx="144" cy="124" rx="10" ry="5" fill="#fda4af" opacity=".5"/>
      <text class="hf-spark s1" x="34" y="58" font-size="16" fill="${acc}">✦</text>
      <text class="hf-spark s2" x="160" y="50" font-size="13" fill="${acc}">✧</text>
      <text class="hf-spark s3" x="168" y="140" font-size="15" fill="${acc}">✦</text>`;
  } else if (m === "hurt") {
    extras = `<path d="M150,70 L158,84 M158,70 L150,84" stroke="#7dd3fc" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>
      <circle cx="46" cy="132" r="3" fill="#7dd3fc" opacity=".6"/>`;
  }

  /* Причёска-чёлка (аниме-острия) + акцент-прядь */
  const hairSVG = `
    <path d="M40,104 Q36,42 100,36 Q164,42 160,104 Q152,72 132,64 Q142,82 133,90 Q122,58 100,56 Q78,58 67,90 Q58,82 68,64 Q48,72 40,104 Z" fill="${hair}"/>
    <path d="M100,38 Q96,52 100,60" fill="none" stroke="${acc}" stroke-width="3" stroke-linecap="round" opacity=".85"/>
    <path d="M62,74 Q56,88 58,98" fill="none" stroke="${acc}" stroke-width="2.5" stroke-linecap="round" opacity=".55"/>
    <path d="M138,74 Q144,88 142,98" fill="none" stroke="${acc}" stroke-width="2.5" stroke-linecap="round" opacity=".55"/>`;

  return svgWrap(`
    <defs>
      <radialGradient id="hfbg_${uid}" cx="50%" cy="42%" r="72%">
        <stop offset="0%" stop-color="${st.aura1}"/>
        <stop offset="100%" stop-color="${st.aura2}"/>
      </radialGradient>
    </defs>
    <rect width="200" height="200" rx="18" fill="url(#hfbg_${uid})"/>
    <g class="hf-root">
      <path d="M52,200 Q58,168 100,166 Q142,168 148,200 Z" fill="${hair}"/>
      <path d="M84,168 Q100,176 116,168 L116,158 L84,158 Z" fill="${skinSh}"/>
      <circle cx="41" cy="110" r="8" fill="${skin}"/>
      <circle cx="159" cy="110" r="8" fill="${skin}"/>
      <circle cx="100" cy="106" r="59" fill="${skin}"/>
      <path d="M100,165 Q88,158 84,150 L116,150 Q112,158 100,165 Z" fill="${skinSh}" opacity=".5"/>
      ${hairSVG}
      ${brows}
      ${eyes}
      ${lids}
      <path d="M98,118 Q100,122 102,118" fill="none" stroke="${skinSh}" stroke-width="2" stroke-linecap="round"/>
      ${mouth}
      ${extras}
    </g>
  `);
}
/* ================= v7.3: АНИМЕ-СЦЕНЫ для экранов v7.2 =================
   Горизонтальные баннеры 400x132: небо-градиент, силуэты, свечение, частицы. */

function _sceneParticles(seed, n, color) {
  let out = "";
  let x = seed, y = seed * 7 % 100;
  for (let i = 0; i < n; i++) {
    x = (x * 73 + 37) % 400; y = (y * 41 + 23) % 110;
    const r = 0.8 + ((x + y) % 3) * 0.5;
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${0.35 + (y % 5) * 0.1}"/>`;
  }
  return out;
}

function sceneFishingSVG(c1 = "#f97316", c2 = "#7c3aed") {
  return svgWrap(`
    <defs>
      <linearGradient id="fshSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${c2}"/><stop offset=".55" stop-color="${c1}"/><stop offset="1" stop-color="#fbbf24"/>
      </linearGradient>
      <linearGradient id="fshWater" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1e3a5f"/><stop offset="1" stop-color="#0b1220"/>
      </linearGradient>
      <radialGradient id="fshMoon" cx=".5" cy=".5" r=".5">
        <stop offset="0" stop-color="#fef3c7"/><stop offset=".7" stop-color="#fde68a" stop-opacity=".85"/><stop offset="1" stop-color="#fde68a" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="400" height="86" fill="url(#fshSky)"/>
    <circle cx="330" cy="30" r="26" fill="url(#fshMoon)"/>
    <circle cx="330" cy="30" r="13" fill="#fef9c3"/>
    <ellipse cx="80" cy="34" rx="42" ry="9" fill="#ffffff" opacity=".14"/>
    <ellipse cx="200" cy="20" rx="55" ry="8" fill="#ffffff" opacity=".1"/>
    <rect y="86" width="400" height="46" fill="url(#fshWater)"/>
    <ellipse cx="330" cy="96" rx="16" ry="3" fill="#fde68a" opacity=".3"/>
    <path d="M60,86 Q64,80 70,82 Q74,78 80,82 Q86,80 88,86 Z" fill="#0f172a"/>
    <rect x="96" y="70" width="4" height="20" fill="#1e293b"/>
    <rect x="88" y="68" width="22" height="3" rx="1.5" fill="#334155"/>
    <line x1="108" y1="70" x2="150" y2="46" stroke="#94a3b8" stroke-width="1.6" stroke-linecap="round"/>
    <line x1="150" y1="46" x2="156" y2="88" stroke="#e2e8f0" stroke-width=".8" opacity=".8"/>
    <path d="M150,88 Q158,84 164,88 Q158,92 150,88 Z" fill="#38bdf8"/>
    <circle cx="152" cy="87" r="1" fill="#0b1220"/>
    <path d="M230,92 Q240,86 252,90 Q246,96 236,96 Z" fill="#7dd3fc" opacity=".9"/>
    <path d="M252,90 L260,86 L258,94 Z" fill="#7dd3fc" opacity=".9"/>
    ${_sceneParticles(11, 14, "#fde68a")}
  `, "0 0 400 132");
}

function sceneAlchemySVG(c1 = "#34d399", c2 = "#a78bfa") {
  return svgWrap(`
    <defs>
      <linearGradient id="alcBg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#171029"/><stop offset="1" stop-color="#0b0716"/>
      </linearGradient>
      <radialGradient id="alcGlow" cx=".5" cy=".62" r=".5">
        <stop offset="0" stop-color="${c1}" stop-opacity=".55"/><stop offset="1" stop-color="${c1}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="alcLiquid" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="#059669"/>
      </linearGradient>
    </defs>
    <rect width="400" height="132" fill="url(#alcBg)"/>
    <ellipse cx="200" cy="86" rx="120" ry="46" fill="url(#alcGlow)"/>
    <rect x="30" y="26" width="90" height="4" rx="2" fill="#3b2f5e"/>
    <rect x="40" y="12" width="10" height="14" rx="2" fill="#4c1d95" opacity=".9"/>
    <rect x="56" y="8" width="8" height="18" rx="2" fill="#7c3aed" opacity=".8"/>
    <rect x="70" y="14" width="12" height="12" rx="3" fill="#2e1065"/>
    <rect x="88" y="10" width="7" height="16" rx="2" fill="#a78bfa" opacity=".7"/>
    <rect x="290" y="26" width="80" height="4" rx="2" fill="#3b2f5e"/>
    <rect x="300" y="10" width="9" height="16" rx="2" fill="#0e7490" opacity=".9"/>
    <rect x="316" y="14" width="11" height="12" rx="3" fill="#164e63"/>
    <rect x="334" y="8" width="8" height="18" rx="2" fill="#22d3ee" opacity=".7"/>
    <path d="M186,30 L186,52 Q160,60 158,86 Q156,112 200,112 Q244,112 242,86 Q240,60 214,52 L214,30 Z" fill="#1e1b3a" stroke="#4c3f7a" stroke-width="1.5"/>
    <path d="M166,78 Q164,104 200,106 Q236,104 234,78 Q220,86 200,86 Q180,86 166,78 Z" fill="url(#alcLiquid)"/>
    <circle cx="188" cy="94" r="3" fill="#a7f3d0" opacity=".8"/>
    <circle cx="206" cy="98" r="2.2" fill="#a7f3d0" opacity=".7"/>
    <circle cx="216" cy="90" r="1.8" fill="#d1fae5" opacity=".8"/>
    <rect x="184" y="24" width="32" height="7" rx="3" fill="#4c3f7a"/>
    <circle cx="176" cy="60" r="2.5" fill="${c2}" opacity=".9"/>
    <circle cx="226" cy="66" r="2" fill="${c1}" opacity=".8"/>
    <rect x="60" y="96" width="6" height="18" rx="2" fill="#78350f"/>
    <ellipse cx="63" cy="92" rx="4" ry="6" fill="#fbbf24"/>
    <ellipse cx="63" cy="90" rx="2" ry="3.5" fill="#fef3c7"/>
    <rect x="330" y="96" width="6" height="18" rx="2" fill="#78350f"/>
    <ellipse cx="333" cy="92" rx="4" ry="6" fill="#fbbf24"/>
    <ellipse cx="333" cy="90" rx="2" ry="3.5" fill="#fef3c7"/>
    ${_sceneParticles(29, 16, c2)}
  `, "0 0 400 132");
}

function sceneMarketSVG(c1 = "#fbbf24", c2 = "#f97316") {
  return svgWrap(`
    <defs>
      <linearGradient id="mktSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1e293b"/><stop offset="1" stop-color="#0f172a"/>
      </linearGradient>
      <linearGradient id="mktAwning" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>
      </linearGradient>
    </defs>
    <rect width="400" height="132" fill="url(#mktSky)"/>
    <path d="M40,44 L360,44 L340,20 L60,20 Z" fill="url(#mktAwning)"/>
    <path d="M40,44 Q55,54 70,44 Q85,54 100,44 Q115,54 130,44 Q145,54 160,44 Q175,54 190,44 Q205,54 220,44 Q235,54 250,44 Q265,54 280,44 Q295,54 310,44 Q325,54 340,44 Q355,54 360,44 L360,48 L40,48 Z" fill="${c2}"/>
    <rect x="52" y="48" width="5" height="60" fill="#78350f"/>
    <rect x="343" y="48" width="5" height="60" fill="#78350f"/>
    <rect x="70" y="82" width="260" height="8" rx="2" fill="#92400e"/>
    <rect x="86" y="62" width="26" height="20" rx="2" fill="#a16207"/>
    <rect x="90" y="66" width="18" height="12" rx="1" fill="#fbbf24" opacity=".5"/>
    <rect x="122" y="58" width="22" height="24" rx="2" fill="#854d0e"/>
    <circle cx="168" cy="72" r="10" fill="#b45309"/>
    <circle cx="168" cy="72" r="6" fill="#fbbf24"/>
    <rect x="196" y="60" width="30" height="22" rx="3" fill="#713f12"/>
    <path d="M196,66 L226,66 M196,72 L226,72 M196,78 L226,78" stroke="#a16207" stroke-width="1.5"/>
    <circle cx="252" cy="74" r="7" fill="#fbbf24"/>
    <circle cx="262" cy="70" r="7" fill="#f59e0b"/>
    <circle cx="258" cy="78" r="7" fill="#fbbf24"/>
    <path d="M296,60 L316,60 L312,82 L300,82 Z" fill="#92400e"/>
    <line x1="306" y1="52" x2="306" y2="60" stroke="#78350f" stroke-width="2"/>
    <circle cx="306" cy="50" r="3" fill="#fde68a"/>
    <circle cx="110" cy="112" r="4" fill="#fbbf24" opacity=".8"/>
    <circle cx="200" cy="116" r="3.4" fill="#f59e0b" opacity=".8"/>
    <circle cx="290" cy="112" r="4" fill="#fbbf24" opacity=".8"/>
    ${_sceneParticles(7, 12, "#fde68a")}
  `, "0 0 400 132");
}

function sceneMountsSVG(c1 = "#60a5fa", c2 = "#a78bfa") {
  return svgWrap(`
    <defs>
      <linearGradient id="mntSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1e1b4b"/><stop offset=".6" stop-color="#312e81"/><stop offset="1" stop-color="#1e293b"/>
      </linearGradient>
    </defs>
    <rect width="400" height="132" fill="url(#mntSky)"/>
    <circle cx="60" cy="26" r="14" fill="#e0e7ff" opacity=".9"/>
    <circle cx="66" cy="22" r="12" fill="url(#mntSky)"/>
    <path d="M250,96 L250,52 L310,32 L370,52 L370,96 Z" fill="#1e293b"/>
    <path d="M244,54 L310,28 L376,54 L370,58 L310,36 L250,58 Z" fill="#334155"/>
    <rect x="292" y="66" width="36" height="30" rx="2" fill="#0f172a"/>
    <rect x="298" y="72" width="10" height="10" rx="1" fill="#fbbf24" opacity=".7"/>
    <rect x="312" y="72" width="10" height="10" rx="1" fill="#fbbf24" opacity=".5"/>
    <rect x="30" y="70" width="4" height="46" fill="#475569"/>
    <rect x="120" y="70" width="4" height="46" fill="#475569"/>
    <rect x="24" y="76" width="106" height="4" rx="2" fill="#64748b"/>
    <rect x="24" y="90" width="106" height="4" rx="2" fill="#64748b"/>
    <path d="M64,64 L70,52 L76,64 Z" fill="${c1}"/>
    <rect x="66" y="62" width="8" height="10" rx="2" fill="${c2}"/>
    <path d="M150,96 Q150,78 168,76 Q186,78 186,96 Z" fill="#334155"/>
    <path d="M156,80 Q168,72 180,80 L178,88 Q168,82 158,88 Z" fill="#7c3aed"/>
    <path d="M212,100 Q216,88 228,88 Q238,88 240,98 Q244,92 250,94 L248,102 Z" fill="#475569"/>
    <circle cx="222" cy="94" r="1.6" fill="#fbbf24"/>
    <path d="M96,116 Q104,108 112,116 Q108,120 100,120 Z" fill="#94a3b8"/>
    ${_sceneParticles(41, 13, "#c7d2fe")}
  `, "0 0 400 132");
}

function sceneDuelsSVG(c1 = "#ef4444", c2 = "#fbbf24") {
  return svgWrap(`
    <defs>
      <radialGradient id="dlSpot" cx=".5" cy="0" r="1">
        <stop offset="0" stop-color="${c2}" stop-opacity=".3"/><stop offset="1" stop-color="${c2}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="dlBg" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#1c1017"/><stop offset="1" stop-color="#0d0709"/>
      </linearGradient>
    </defs>
    <rect width="400" height="132" fill="url(#dlBg)"/>
    <path d="M200,0 L120,132 L280,132 Z" fill="url(#dlSpot)"/>
    <ellipse cx="200" cy="112" rx="130" ry="16" fill="#2a1215"/>
    <ellipse cx="200" cy="110" rx="118" ry="13" fill="#3b1a1e"/>
    <path d="M168,34 L176,26 L214,86 L206,94 Z" fill="#cbd5e1"/>
    <path d="M232,34 L224,26 L186,86 L194,94 Z" fill="#94a3b8"/>
    <rect x="162" y="22" width="20" height="7" rx="2" transform="rotate(-45 172 26)" fill="${c2}"/>
    <rect x="218" y="22" width="20" height="7" rx="2" transform="rotate(45 228 26)" fill="${c2}"/>
    <circle cx="200" cy="60" r="5" fill="#fbbf24"/>
    <circle cx="200" cy="60" r="9" fill="none" stroke="#fbbf24" stroke-width="1" opacity=".5"/>
    <rect x="40" y="52" width="6" height="52" fill="#3f2a1a"/>
    <ellipse cx="43" cy="48" rx="6" ry="9" fill="#f97316"/>
    <ellipse cx="43" cy="45" rx="3.4" ry="5.4" fill="#fbbf24"/>
    <ellipse cx="43" cy="43" rx="1.8" ry="3" fill="#fef3c7"/>
    <rect x="354" y="52" width="6" height="52" fill="#3f2a1a"/>
    <ellipse cx="357" cy="48" rx="6" ry="9" fill="#f97316"/>
    <ellipse cx="357" cy="45" rx="3.4" ry="5.4" fill="#fbbf24"/>
    <ellipse cx="357" cy="43" rx="1.8" ry="3" fill="#fef3c7"/>
    <path d="M96,104 L96,88 Q96,82 102,82 L114,82 Q120,82 120,88 L120,104 Z" fill="#b45309"/>
    <path d="M100,82 Q108,72 116,82" fill="none" stroke="#fbbf24" stroke-width="2"/>
    <rect x="94" y="102" width="28" height="5" rx="2" fill="#92400e"/>
    ${_sceneParticles(19, 15, "#fca5a5")}
  `, "0 0 400 132");
}

function sceneCouncilSVG(c1 = "#a78bfa", c2 = "#38bdf8") {
  return svgWrap(`
    <defs>
      <linearGradient id="cncSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#0c1030"/><stop offset="1" stop-color="#141031"/>
      </linearGradient>
    </defs>
    <rect width="400" height="132" fill="url(#cncSky)"/>
    <circle cx="340" cy="24" r="2" fill="#e0e7ff"/>
    <circle cx="60" cy="18" r="1.6" fill="#e0e7ff" opacity=".8"/>
    <circle cx="150" cy="12" r="1.4" fill="#e0e7ff" opacity=".7"/>
    <circle cx="250" cy="20" r="1.8" fill="#e0e7ff" opacity=".9"/>
    <path d="M120,96 L200,40 L280,96 Z" fill="#1e1b4b"/>
    <path d="M200,40 L200,96" stroke="#312e81" stroke-width="2"/>
    <path d="M120,96 Q160,88 200,96 Q240,88 280,96 L280,100 L120,100 Z" fill="#272456"/>
    <path d="M188,96 L188,72 Q200,64 212,72 L212,96 Z" fill="#0f0a24"/>
    <rect x="60" y="86" width="70" height="6" rx="2" fill="#3f2a1a"/>
    <rect x="66" y="92" width="6" height="22" fill="#3f2a1a"/>
    <rect x="118" y="92" width="6" height="22" fill="#3f2a1a"/>
    <rect x="72" y="76" width="44" height="12" rx="1" fill="#d6c9a8" opacity=".9"/>
    <path d="M78,80 Q86,86 94,79 Q102,85 110,80" fill="none" stroke="#7c5c2e" stroke-width="1"/>
    <circle cx="84" cy="84" r="1.6" fill="#ef4444"/>
    <circle cx="100" cy="82" r="1.6" fill="#38bdf8"/>
    <rect x="316" y="56" width="5" height="56" fill="#3f2a1a"/>
    <path d="M321,58 L356,64 L321,74 Z" fill="${c1}"/>
    <rect x="84" y="56" width="5" height="56" fill="#3f2a1a"/>
    <path d="M89,58 L54,64 L89,74 Z" fill="${c2}"/>
    <ellipse cx="200" cy="118" rx="90" ry="8" fill="#0a0820"/>
    ${_sceneParticles(53, 12, c1)}
  `, "0 0 400 132");
}

/* Реестр сцен: экран → SVG */
const SCENE_ART = {
  fishing: sceneFishingSVG,
  alchemy: sceneAlchemySVG,
  market: sceneMarketSVG,
  mounts: sceneMountsSVG,
  duels: sceneDuelsSVG,
  council: sceneCouncilSVG,
};

function sceneArtSVG(screenId) {
  // v9: раскрашенная webp-сцена приоритетна; инлайн-SVG — фолбэк (onerror / нет арта)
  const fn = SCENE_ART[screenId];
  const svg = fn ? fn() : "";
  const webpId = "sc_" + screenId;
  if (typeof artImg === "function" && typeof ART !== "undefined" && ART[webpId]) {
    return artImg(webpId, svg);
  }
  return svg;
}
