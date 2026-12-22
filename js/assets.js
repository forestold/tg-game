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

function generalPortraitSVG(fid, stars = 1) {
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

  const starsRow = Array.from({ length: stars }, (_, i) =>
    `<path d="M${72 + i * 14} 200 l3 6 7 1 -5 5 1 7 -6 -3 -6 3 1 -7 -5 -5 7 -1 Z" fill="#fbbf24"/>`).join("");

  const inner = `
    <defs><radialGradient id="gp_${fid}" cx="50%" cy="42%">
      <stop offset="0%" stop-color="${c2}"/><stop offset="100%" stop-color="#0f0d1a"/>
    </radialGradient></defs>
    <rect width="200" height="220" fill="url(#gp_${fid})"/>
    ${_aura(fid, c1)}
    <path d="M40 220 L52 168 Q100 140 148 168 L160 220 Z" fill="${c2}"/>
    <path d="M52 168 Q100 148 148 168 L142 186 Q100 166 58 186 Z" fill="${c1}" opacity=".55"/>
    <path d="M46 178 L30 210 L52 200 Z M154 178 L170 210 L148 200 Z" fill="${c1}" opacity=".7"/>
    ${_head(100, 92, 33, skin)}
    ${_eyes(100, 92, c1)}
    <path d="M94 108 Q100 112 106 108" stroke="#b45309" stroke-width="2" fill="none"/>
    <path d="M60 150 Q100 138 140 150 L136 162 Q100 150 64 162 Z" fill="#fbbf24" opacity=".85"/>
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

function mapObjectSVG(obj, captured) {
  const f = obj.faction ? factionById(obj.faction) : null;
  const color = f ? f.color : "#9ca3af";
  const icon = obj.type === "oasis" ? obj.icon : MAP_TYPES[obj.type].icon;
  const r = obj.type === "capital" ? 26 : obj.type === "citadel" ? 20 : obj.type === "fortress" ? 18 : 15;
  return `
    <g class="map-obj" data-id="${obj.id}">
      <circle cx="${obj.x}" cy="${obj.y}" r="${r}" fill="${color}" opacity="${captured ? 0.25 : 0.85}" stroke="${captured ? "#22c55e" : color}" stroke-width="3"/>
      <text x="${obj.x}" y="${obj.y + 6}" text-anchor="middle" font-size="${r}" >${icon}</text>
      ${captured ? `<text x="${obj.x}" y="${obj.y - r - 4}" text-anchor="middle" font-size="14">✅</text>` : ""}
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

function unitArtSVG(fid, cls) {
  const f = factionById(fid);
  const art = UNIT_ART[cls] || UNIT_ART.inf;
  const uid = `${fid}_${cls}`;
  /* Аниме-энергия: радиальный всплеск-лайны из-за фигуры */
  const rays = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 + 0.22;
    const x1 = 60 + Math.cos(a) * 15, y1 = 60 + Math.sin(a) * 15;
    const x2 = 60 + Math.cos(a) * 63, y2 = 60 + Math.sin(a) * 63;
    const bold = i % 2 === 0;
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${f.color}" stroke-width="${bold ? 2 : 1}" opacity="${bold ? 0.24 : 0.10}"/>`;
  }).join("");
  /* Искры энергии по краям */
  const sparks = Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2 + 1.15;
    const r = 34 + (i % 3) * 10;
    const x = 60 + Math.cos(a) * r, y = 60 + Math.sin(a) * r;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.2 + (i % 2) * 0.8).toFixed(1)}" fill="${f.color2}" opacity="0.55"/>`;
  }).join("");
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
    <g>${sparks}</g>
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
  const color = b ? (lvl > 0 ? f.color : "#3f3f46") : "#27272a";
  const built = lvl > 0;
  return `
    <g class="city-plot ${built ? "built" : ""} ${isBuild ? "building" : ""}" data-b="${b ? b.id : ""}" transform="translate(${x - size / 2},${y - size / 2})">
      <rect width="${size}" height="${size}" rx="8" fill="${built ? f.color2 : "#1c1917"}" stroke="${color}" stroke-width="2.5" opacity="${built ? 1 : 0.75}"/>
      <text x="${size / 2}" y="${size / 2 + 8}" text-anchor="middle" font-size="${size * 0.5}">${b ? b.icon : "❓"}</text>
      ${built ? `<text x="${size / 2}" y="${size - 4}" text-anchor="middle" font-size="11" fill="#fff" font-weight="bold">${lvl}</text>` : ""}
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