// Ortak ekran (televizyon, tablet): herkesin baktığı yerleşim.
import { app } from './durum.js';
import { kisi } from './oda.js';
import { GAMES } from './games/index.js';
import { META } from './games/meta.js';
import { baslik } from './games/common.js';
import { gicon, ui } from './icons.js';
import { esc, sayi, ranking } from './util.js';
import { seritler, siraSatiri } from './kabuk.js';
import { rozet } from './games/rozet.js';

const OKEY_C = ['#d62828', '#1e6fd9', '#1f2421', '#e0a100'];
export function tvLobby(S) {
  const ps = S.order.filter(p => S.players[p] && !S.players[p].spec);
  const url = (location.host + location.pathname).replace(/\/(index\.html)?$/, '');
  return `<section class="tv-lobby"><div class="tv-join"><p class="tv-lead">Telefonundan katıl</p><div class="tv-code" aria-label="Oda kodu ${app.code}">${[...app.code].map((d, i) => `<span style="--tc:${OKEY_C[i % 4]}">${d}</span>`).join('')}</div><p class="tv-url"><b>${esc(url)}</b> adresini aç ve bu kodu yaz</p></div>
    <div class="tv-crowd">${ps.length ? ps.map(p => `<div class="tv-p" data-k="${p}" style="--c:${S.players[p].color}"><span class="tv-av">${S.players[p].av}</span><b>${esc(S.players[p].name)}</b>${p === S.host ? `<i>${ui('crown')}</i>` : ''}</div>`).join('') : '<p class="tv-wait">İlk oyuncu bekleniyor…</p>'}</div>
    <p class="tv-hint">${ps.length ? `${ps.length} oyuncu masada. Oyunu ${esc(S.players[S.host]?.name || 'oda sahibi')} seçecek.` : 'En fazla 8 kişi katılabilir.'}</p></section>`;
}
function tvSide(S) {
  const G = S.phase === 'game' && GAMES[S.gameId];
  const r = ranking(
    Object.fromEntries(S.order.filter(p => S.players[p] && !S.players[p].spec).map(p => [p, S.tot?.[p] || 0])),
  );
  const turn = S.phase === 'game' ? S.turn?.ps || [] : [];
  // oyun sürerken o oyunun bilgisi (para, kart, can), arada toplam puan
  const puan = (p, sc) => {
    const r = G && rozet(S, p);
    return r
      ? `<span class="tv-pts rz rz-${r[0]} ${r[2] === undefined ? '' : 'rz' + r[2]}">${Number.isFinite(r[1]) ? `<b data-say="${r[1]}">${sayi(r[1])}</b>${r[0] === 'para' ? ' ₺' : ''}` : esc(r[1])}</span>`
      : `<span class="tv-pts" data-say="${sc}">${sayi(sc)}</span>`;
  };
  const chat = app.chat.slice(-3);
  return `<aside class="tv-side">${G ? `<div class="tv-now" style="--gc:${META[G.id]?.c || '#555'}"><span class="gi">${gicon(G.id, G.icon)}</span><div><small>${esc(baslik.alt) || 'Şimdi oynanıyor'}</small><b>${G.name}</b></div></div>` : ''}
    ${S.night && !S.night.end ? `<div class="tv-night">Oyun gecesi <b>${S.night.played.length}/${S.night.count}</b></div>` : ''}
    <div class="tv-board"><h4>${G ? 'Oyuncular' : 'Puan durumu'}</h4>${r.map(([p, sc, rk]) => `<div class="tv-row ${turn.includes(p) ? 'turn' : ''} ${S.players[p].off ? 'off' : ''}" data-k="${p}" style="--c:${S.players[p].color}"><span class="tv-rk">${rk + 1}</span><span class="tv-av">${S.players[p].av}</span><b>${esc(S.players[p].name)}</b>${puan(p, sc)}</div>`).join('')}</div>
    ${chat.length ? `<div class="tv-chat">${chat.map(m => `<div class="tv-msg" data-k="${m.k}"><span>${kisi(m.pid).av}</span><p><small>${esc(kisi(m.pid).name)}</small>${esc(m.text)}</p></div>`).join('')}</div>` : ''}
    <div class="tv-foot">Katılmak için oda <b>${app.code}</b></div></aside>`;
}
export function tvView(S, body) {
  const side = S.phase !== 'lobby';
  return `<div class="tv ${side ? 'has-side' : ''}"><header class="tv-top"><b class="tv-brand">${ui('tv')} Aile Gecesi</b><span class="tv-room">Oda <b>${app.code}</b></span><div class="tv-sira">${siraSatiri(S)}</div><button class="ib" data-ui="fs" aria-label="Tam ekran" title="Tam ekran">${ui('play')}</button><button class="ib" data-ui="leave" aria-label="Ortak ekrandan çık" title="Çık">${ui('back')}</button></header>${seritler(S)}<div class="tv-grid"><main class="room big-screen ph-${S.phase}">${body}</main>${side ? tvSide(S) : ''}</div></div>`;
}
