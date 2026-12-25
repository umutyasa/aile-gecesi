// Uygulamaya özel çizilmiş ikon seti. Hepsi 48x48 düzlemde, okey taşı paletinden renklerle.
const R = '#d62828',
  B = '#1e6fd9',
  K = '#1f2421',
  Y = '#e0a100',
  G = '#2d9d5c',
  I = '#f6efdc',
  W = '#6b3e1d',
  P = '#8e2fb8',
  O = '#f07f13',
  S = '#cbbd94';
const svg = (body, vb = '0 0 48 48') => `<svg viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;

const GAME = {
  ish: `<rect x="9" y="6" width="26" height="36" rx="3" fill="#fff" stroke="${K}" stroke-width="2"/><path d="M14 15h16M14 21h16M14 27h10" stroke="${B}" stroke-width="2.5" stroke-linecap="round"/><path d="M29 38l11-17 4 2.6-11 17-5 1.4z" fill="${Y}" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M40 21l4 2.6" stroke="${R}" stroke-width="3"/>`,
  xox: `<path d="M17 6v36M31 6v36M6 17h36M6 31h36" stroke="${K}" stroke-width="2.5" stroke-linecap="round" opacity=".35"/><path d="M8 8l7 7M15 8l-7 7" stroke="${R}" stroke-width="3.5" stroke-linecap="round"/><circle cx="24" cy="24" r="4.5" fill="none" stroke="${B}" stroke-width="3.5"/><path d="M34 34l6 6M40 34l-6 6" stroke="${R}" stroke-width="3.5" stroke-linecap="round"/>`,
  casus: `<path d="M8 22c2-9 7-14 16-14s14 5 16 14z" fill="${K}"/><rect x="4" y="21" width="40" height="5" rx="2.5" fill="${K}"/><path d="M14 22h20" stroke="${R}" stroke-width="3"/><circle cx="16" cy="33" r="6" fill="#fff" stroke="${K}" stroke-width="2.5"/><circle cx="32" cy="33" r="6" fill="#fff" stroke="${K}" stroke-width="2.5"/><path d="M22 33h4" stroke="${K}" stroke-width="2.5"/>`,
  ciz: `<path d="M24 6C12 6 5 14 5 23c0 8 6 12 11 11 4 0 4-4 7-4s4 6 9 6c7 0 11-6 11-13C43 14 35 6 24 6z" fill="${S}" stroke="${W}" stroke-width="2"/><circle cx="15" cy="20" r="3.5" fill="${R}"/><circle cx="24" cy="14" r="3.5" fill="${Y}"/><circle cx="33" cy="19" r="3.5" fill="${B}"/><circle cx="34" cy="28" r="3.5" fill="${G}"/><path d="M39 44l-12-14" stroke="${W}" stroke-width="4" stroke-linecap="round"/><path d="M27 30l-3-4 4 1z" fill="${K}"/>`,
  tombala: `<circle cx="24" cy="24" r="18" fill="${R}"/><circle cx="24" cy="24" r="10" fill="#fff"/><text x="24" y="29" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="13" fill="${K}">90</text><path d="M12 13a16 16 0 0 1 9-6" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>`,
  blof: `<path d="M6 12c6-3 12-3 17 0v12c0 8-5 13-8.5 13S6 32 6 24z" fill="#fff" stroke="${K}" stroke-width="2"/><path d="M25 16c5-3 11-3 17 0v12c0 8-5 13-8.5 13S25 36 25 28z" fill="${P}" stroke="${K}" stroke-width="2"/><path d="M10 19h3M16 19h3M29 23h3M35 23h3" stroke="${K}" stroke-width="2.5" stroke-linecap="round"/><path d="M10 28q4.5 4 9 0M29 34q4.5-4 9 0" stroke="${K}" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  kim: `<circle cx="16" cy="16" r="6" fill="${Y}"/><path d="M5 38c0-8 5-13 11-13s11 5 11 13z" fill="${Y}"/><path d="M30 24h12M36 18l6 6-6 6" stroke="${R}" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="36" y="12" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="12" fill="${B}">?</text>`,
  bilgi: `<path d="M24 5c-8 0-13 6-13 13 0 5 3 8 5 10 1 1 2 3 2 5h12c0-2 1-4 2-5 2-2 5-5 5-10 0-7-5-13-13-13z" fill="${Y}" stroke="${W}" stroke-width="2"/><rect x="18" y="35" width="12" height="4" rx="1" fill="${K}"/><rect x="19.5" y="40" width="9" height="3" rx="1.5" fill="${K}"/><path d="M19 17a6 6 0 0 1 5-5" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>`,
  emoji: `<circle cx="22" cy="24" r="16" fill="${Y}"/><circle cx="16" cy="21" r="2.5" fill="${K}"/><circle cx="28" cy="21" r="2.5" fill="${K}"/><path d="M15 30q7 5 14 0" stroke="${K}" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="39" cy="11" r="7" fill="${B}"/><text x="39" y="15.5" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="11" fill="#fff">?</text>`,
  sayi: `<rect x="5" y="9" width="12" height="30" rx="3" fill="${R}"/><rect x="18" y="9" width="12" height="30" rx="3" fill="${B}"/><rect x="31" y="9" width="12" height="30" rx="3" fill="${Y}"/><text font-family="Arial Black,Arial" font-weight="900" font-size="15" fill="#fff" text-anchor="middle"><tspan x="11" y="29">1</tspan><tspan x="24" y="29">2</tspan><tspan x="37" y="29">3</tspan></text>`,
  refleks: `<path d="M27 4L10 27h11l-3 17 19-25H26z" fill="${Y}" stroke="${W}" stroke-width="2" stroke-linejoin="round"/>`,
  patates: `<circle cx="21" cy="28" r="14" fill="${K}"/><rect x="25" y="11" width="8" height="7" rx="1.5" transform="rotate(35 29 14)" fill="#555"/><path d="M32 10q4-6 9-3" stroke="${W}" stroke-width="2.5" fill="none"/><path d="M41 4l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="${O}"/><path d="M14 22a9 9 0 0 1 6-4" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".5"/>`,
  adam: `<path d="M8 43h22M14 43V6h18v6" stroke="${W}" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="32" cy="17" r="5" fill="none" stroke="${K}" stroke-width="2.5"/><path d="M32 22v10M32 25l-5 5M32 25l5 5M32 32l-4 7M32 32l4 7" stroke="${K}" stroke-width="2.5" stroke-linecap="round"/>`,
  zincir: `<rect x="5" y="17" width="20" height="14" rx="7" fill="none" stroke="${B}" stroke-width="4"/><rect x="23" y="17" width="20" height="14" rx="7" fill="none" stroke="${G}" stroke-width="4"/><path d="M19 24h10" stroke="${K}" stroke-width="3" stroke-linecap="round"/>`,
  avi: `<g font-family="Arial Black,Arial" font-weight="900" font-size="9" text-anchor="middle">${[
    ['K', 6, 8],
    ['E', 18, 8],
    ['L', 30, 8],
    ['A', 6, 20],
    ['M', 18, 20],
    ['İ', 30, 20],
    ['S', 6, 32],
    ['T', 18, 32],
    ['R', 30, 32],
  ]
    .map(
      ([c, x, y]) =>
        `<rect x="${x - 5}" y="${y - 5}" width="11" height="11" rx="2" fill="#f5e6c8"/><text x="${x + 0.5}" y="${y + 3.5}" fill="${W}">${c}</text>`,
    )
    .join(
      '',
    )}</g><circle cx="33" cy="33" r="7" fill="#ffffff55" stroke="${K}" stroke-width="3"/><path d="M38 38l7 7" stroke="${K}" stroke-width="4" stroke-linecap="round"/>`,
  tabu: `<rect x="10" y="5" width="28" height="38" rx="4" fill="#fff" stroke="${K}" stroke-width="2"/><rect x="14" y="10" width="20" height="6" rx="2" fill="${P}"/><path d="M15 23h18M15 29h18M15 35h12" stroke="${R}" stroke-width="2.5" stroke-linecap="round"/><circle cx="36" cy="36" r="9" fill="${R}"/><path d="M30 42l12-12" stroke="#fff" stroke-width="3"/>`,
  sinema: `<rect x="6" y="19" width="36" height="23" rx="3" fill="${K}"/><path d="M6 13l34-8 2 7-34 8z" fill="${K}"/><path d="M12 11.5l5 6M21 9.5l5 6M30 7.4l5 6" stroke="#fff" stroke-width="3"/><path d="M12 27h24M12 33h16" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`,
  vampir: `<circle cx="34" cy="13" r="8" fill="${Y}"/><circle cx="30" cy="11" r="7" fill="#2a1840"/><path d="M8 18q16-10 32 0v6q-16 10-32 0z" fill="${K}"/><path d="M14 24l3 8 3-7M28 25l3 7 3-8" fill="#fff"/><path d="M9 20q15 8 30 0" stroke="${R}" stroke-width="2.5" fill="none"/>`,
  dort: `<rect x="5" y="6" width="38" height="36" rx="5" fill="${B}"/>${[0, 1, 2]
    .flatMap(r =>
      [0, 1, 2].map(
        c =>
          `<circle cx="${14 + c * 10}" cy="${15 + r * 10}" r="3.8" fill="${
            [
              [0, 0, 0],
              [0, Y, 0],
              [R, R, Y],
            ][r][c] || '#0b1640'
          }"/>`,
      ),
    )
    .join('')}`,
  tkm: `<path d="M10 26c0-6 3-9 7-9 2 0 3 1 3 1s1-2 4-2 4 2 4 2 1-1 3-1c3 0 4 3 4 6v8c0 6-5 11-12 11S10 37 10 31z" fill="${Y}" stroke="${W}" stroke-width="2"/><path d="M20 18v8M28 18v8" stroke="${W}" stroke-width="2"/><circle cx="38" cy="10" r="5" fill="none" stroke="${R}" stroke-width="2.5"/><circle cx="31" cy="10" r="5" fill="none" stroke="${R}" stroke-width="2.5"/><path d="M34.5 13.5l7 7M34.5 13.5l-7 7" stroke="${R}" stroke-width="2.5"/>`,
  hafiza: `<rect x="5" y="11" width="20" height="28" rx="3" fill="${P}" transform="rotate(-10 15 25)"/><path d="M11 18l8 12M19 18l-8 12" stroke="#fff" stroke-width="1.5" opacity=".4" transform="rotate(-10 15 25)"/><rect x="23" y="9" width="20" height="28" rx="3" fill="#fff" stroke="${K}" stroke-width="2" transform="rotate(8 33 23)"/><circle cx="33" cy="22" r="6" fill="${R}" transform="rotate(8 33 23)"/>`,
  amiral: `<path d="M5 30h38l-6 9H11z" fill="${K}"/><rect x="14" y="21" width="18" height="9" fill="#8395a7"/><rect x="20" y="13" width="6" height="8" fill="#8395a7"/><path d="M24 13V5l8 4-8 3" fill="${R}"/><path d="M2 42q4-3 8 0t8 0 8 0 8 0 8 0 6 0" stroke="${B}" stroke-width="3" fill="none"/>`,
  dama: `<rect x="4" y="4" width="40" height="40" rx="3" fill="#f0d9b5"/><path d="M4 4h10v10H4zM24 4h10v10H24zM14 14h10v10H14zM34 14h10v10H34zM4 24h10v10H4zM24 24h10v10H24zM14 34h10v10H14zM34 34h10v10H34z" fill="#b58863"/><circle cx="19" cy="19" r="6" fill="${K}"/><circle cx="29" cy="29" r="6" fill="#fff" stroke="#999" stroke-width="1.5"/>`,
  kizma: `<rect x="7" y="7" width="34" height="34" rx="8" fill="#fff" stroke="${K}" stroke-width="2.5"/><circle cx="16" cy="16" r="3.5" fill="${R}"/><circle cx="32" cy="16" r="3.5" fill="${B}"/><circle cx="24" cy="24" r="3.5" fill="${K}"/><circle cx="16" cy="32" r="3.5" fill="${G}"/><circle cx="32" cy="32" r="3.5" fill="${Y}"/>`,
  emlak: `<rect x="24" y="8" width="16" height="34" rx="2" fill="${B}"/><path d="M28 13h3M34 13h3M28 19h3M34 19h3M28 25h3M34 25h3M28 31h3M34 31h3" stroke="#fff" stroke-width="2.5"/><path d="M4 26l11-10 11 10v16H4z" fill="${R}"/><rect x="12" y="31" width="6" height="11" fill="${I}"/><path d="M2 42h44" stroke="${K}" stroke-width="2.5" stroke-linecap="round"/>`,
  pisti: `<rect x="6" y="9" width="22" height="31" rx="3" fill="#fff" stroke="${K}" stroke-width="2" transform="rotate(-12 17 25)"/><text x="15" y="30" font-family="Arial Black,Arial" font-weight="900" font-size="12" fill="${K}" transform="rotate(-12 17 25)">V</text><rect x="20" y="8" width="22" height="31" rx="3" fill="#fff" stroke="${K}" stroke-width="2" transform="rotate(10 31 24)"/><text x="27" y="29" font-family="Arial Black,Arial" font-weight="900" font-size="12" fill="${R}" transform="rotate(10 31 24)">V</text>`,
  batak: `<path d="M24 5C18 14 8 19 8 27c0 5 4 8 8 8 3 0 5-1 6-3l-2 9h8l-2-9c1 2 3 3 6 3 4 0 8-3 8-8 0-8-10-13-16-22z" fill="${K}"/>`,
  okey: `<rect x="11" y="5" width="26" height="38" rx="5" fill="${S}"/><rect x="11" y="3" width="26" height="38" rx="5" fill="${I}" stroke="${W}" stroke-width="1.5"/><text x="24" y="27" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="18" fill="${R}">7</text><circle cx="24" cy="33" r="2.5" fill="${R}"/>`,
  sonkart: `<rect x="5" y="12" width="18" height="27" rx="3" fill="${G}" stroke="#fff" stroke-width="2" transform="rotate(-18 14 25)"/><rect x="15" y="9" width="18" height="27" rx="3" fill="${B}" stroke="#fff" stroke-width="2"/><rect x="25" y="12" width="18" height="27" rx="3" fill="${R}" stroke="#fff" stroke-width="2" transform="rotate(18 34 25)"/><text x="24" y="27" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="11" fill="#fff">+4</text>`,
  papaz: `<path d="M7 34l-2-20 10 8 9-14 9 14 10-8-2 20z" fill="${Y}" stroke="${W}" stroke-width="2" stroke-linejoin="round"/><rect x="7" y="35" width="34" height="6" rx="2" fill="${R}"/><circle cx="24" cy="25" r="3" fill="${R}"/><circle cx="14" cy="28" r="2" fill="${B}"/><circle cx="34" cy="28" r="2" fill="${B}"/>`,
  yalanci: `<rect x="8" y="8" width="20" height="30" rx="3" fill="${R}" transform="rotate(-10 18 23)"/><path d="M12 14l12 18M24 14L12 32" stroke="#fff" stroke-width="1.5" opacity=".35" transform="rotate(-10 18 23)"/><rect x="20" y="10" width="20" height="30" rx="3" fill="${R}" transform="rotate(8 30 25)"/><circle cx="34" cy="34" r="10" fill="${Y}" stroke="${W}" stroke-width="2"/><text x="34" y="39" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="13" fill="${K}">?</text>`,
  otuzbir: `<rect x="12" y="5" width="26" height="38" rx="4" fill="#fff" stroke="${K}" stroke-width="2"/><text x="25" y="30" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="17" fill="${K}">31</text><path d="M17 12l2-3 2 3-2 3z" fill="${R}"/><path d="M33 36l-2 3-2-3 2-3z" fill="${R}"/>`,
  yazboz: `<rect x="9" y="7" width="30" height="36" rx="3" fill="#fff" stroke="${K}" stroke-width="2"/><rect x="17" y="4" width="14" height="7" rx="2" fill="${W}"/><path d="M14 18h20M14 25h20M14 32h20M24 15v22" stroke="${K}" stroke-width="1.5" opacity=".4"/><text x="19" y="23" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="6" fill="${B}">12</text><text x="29" y="30" text-anchor="middle" font-family="Arial Black,Arial" font-weight="900" font-size="6" fill="${R}">7</text>`,
};
export const gicon = (id, fallback = '🎲') => (GAME[id] ? svg(GAME[id]) : fallback);

const UI = {
  back: `<path d="M15 5l-7 7 7 7" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  chat: `<path d="M4 5h16v11H9l-5 4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>`,
  smile: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="9" cy="10" r="1.3" fill="currentColor"/><circle cx="15" cy="10" r="1.3" fill="currentColor"/><path d="M8 14.5q4 3.5 8 0" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>`,
  music: `<path d="M9 18V6l10-2v12" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linejoin="round"/><circle cx="7" cy="18" r="2.6" fill="currentColor"/><circle cx="17" cy="16" r="2.6" fill="currentColor"/>`,
  mute: `<path d="M9 18V6l10-2v12" stroke="currentColor" stroke-width="2.2" fill="none" opacity=".45"/><circle cx="7" cy="18" r="2.6" fill="currentColor" opacity=".45"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
  gear: `<circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
  trophy: `<path d="M7 4h10v5a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 6H4c0 3 1.5 5 4 5M17 6h3c0 3-1.5 5-4 5" stroke="currentColor" stroke-width="2" fill="none"/><path d="M12 14v4M8 20h8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
  tv: `<rect x="3" y="5" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 21h8M12 17v4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`,
  help: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/><circle cx="12" cy="17" r="1.3" fill="currentColor"/>`,
  home: `<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>`,
  plus: `<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>`,
  enter: `<path d="M10 7l5 5-5 5M15 12H3M14 4h5a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-5" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  wheel: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" stroke="currentColor" stroke-width="1.4" opacity=".6"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/>`,
  share: `<circle cx="6" cy="12" r="2.6" fill="currentColor"/><circle cx="18" cy="6" r="2.6" fill="currentColor"/><circle cx="18" cy="18" r="2.6" fill="currentColor"/><path d="M8 11l8-4M8 13l8 4" stroke="currentColor" stroke-width="2"/>`,
  edit: `<path d="M4 20h4L19 9l-4-4L4 16z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>`,
  play: `<path d="M8 5l11 7-11 7z" fill="currentColor"/>`,
  mic: `<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/>`,
  micoff: `<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" opacity=".45"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".45"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>`,
  headset: `<path d="M4 14v-2a8 8 0 0 1 16 0v2" stroke="currentColor" stroke-width="2.2" fill="none"/><rect x="3" y="13" width="5" height="7" rx="2" fill="currentColor"/><rect x="16" y="13" width="5" height="7" rx="2" fill="currentColor"/>`,
  crown: `<path d="M3 18l-1-11 6 5 4-7 4 7 6-5-1 11z" fill="currentColor"/>`,
  menu: `<path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  kapat: `<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  kitap: `<path d="M12 7c-2-2-5-2-8-1.5V18c3-.5 6-.5 8 1.5 2-2 5-2 8-1.5V5.500C17 5 14 5 12 7zM12 7v12" stroke="currentColor" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  yenile: `<path d="M19 12a7 7 0 1 1-2.200-5.100M19 4v4h-4" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  kapi: `<path d="M14 4H6v16h8M10 12h10M17 8.500l3.500 3.500-3.500 3.500" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  dur: `<rect x="6" y="6" width="12" height="12" rx="2.500" fill="currentColor"/>`,
  ses: `<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" stroke="currentColor" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  titre: `<path d="M8.500 4.500h7v15h-7zM5 8v8M2.500 10v4M19 8v8M21.500 10v4" stroke="currentColor" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  kisi: `<path d="M12 11.500a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.8-4 3.800-6 7.500-6s6.700 2 7.500 6" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  bot: `<path d="M5 9h14v10H5zM12 9V5M9 13.500v1M15 13.500v1" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="4" r="1.500" fill="currentColor"/>`,
  tik: `<path d="M5 12.500l4.500 4.500L19 7.500" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  saat: `<path d="M12 21a8.500 8.500 0 1 0 0-17 8.500 8.500 0 0 0 0 17zM12 8v4.500l3 2" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  kopuk: `<path d="M3 9a13 13 0 0 1 18 0M6.500 12.800a8 8 0 0 1 11 0M10 16.500a3 3 0 0 1 4 0M4 4l16 16" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  gonder: `<path d="M4 4.500l17 7.500-17 7.500 2.500-7.500z" fill="currentColor"/>`,
};
export const ui = name => (UI[name] ? `<svg class="uic" viewBox="0 0 24 24" aria-hidden="true">${UI[name]}</svg>` : '');
