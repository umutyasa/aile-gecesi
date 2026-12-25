// Stil denetimi: aynı sınıf adı iki ayrı parçaya verilirse biri ötekinin kurallarını kapar (pencere ekranın dışına
// kayar, seçili taş büyür). Kullanılmayan kurallar da burada yakalanır.
import fs from 'node:fs';
import path from 'node:path';
import { bitir, dogru, grup } from './yardimci/dene.mjs';
import { LISTE } from '../web/js/emoji-liste.js';

const KOK = path.resolve(import.meta.dirname, '../web');
// yerleşim dosyaları (televizyon, ekran boyu) var olan sınıfları bilerek yeniden ayarlar
const YERLESIM = ['tv.css', 'boyut.css', 'hareket.css'];
/** Her yerde aynı anlama gelen ortak sınıflar */
const ORTAK = new Set(['ok', 'iyi', 'kotu', 'low', 'big', 'sm', 'ib', 'rz', 'tart', 'tpuan', 'on', 'soluk']);

const kurallar = fs
  .readdirSync(path.join(KOK, 'css'))
  .filter(f => f.endsWith('.css'))
  .flatMap(f => {
    const s = fs.readFileSync(path.join(KOK, 'css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    return [...s.matchAll(/([^{}]+)\{[^{}]*\}/g)]
      .flatMap(m => m[1].split(','))
      .map(q => ({ f, q: q.trim() }))
      .filter(x => x.q && !/^(@|from$|to$|\d)/.test(x.q));
  });

grup('Stil');
const tek = {}, // tek başına tanımlandığı dosyalar
  durum = {}; // başka bir sınıfın durumu olarak geçtiği dosyalar
for (const { f, q } of kurallar) {
  if (YERLESIM.includes(f)) continue;
  const t = q.match(/^\.([\w-]+)$/);
  if (t) (tek[t[1]] ||= new Set()).add(f);
  for (const m of q.matchAll(/\.[\w-]+\.([\w-]+)/g)) (durum[m[1]] ||= new Set()).add(f);
}
const cakisan = Object.keys(tek).filter(
  c => !ORTAK.has(c) && (tek[c].size > 1 || [...(durum[c] || [])].some(f => !tek[c].has(f))),
);
dogru(
  'aynı sınıf adı iki ayrı parçada kullanılmıyor',
  !cakisan.length,
  cakisan.map(c => `${c}: ${[...tek[c]]} / ${[...(durum[c] || [])]}`),
);

const kod = ['js', 'js/games', 'js/data', '.']
  .flatMap(d => fs.readdirSync(path.join(KOK, d)).map(f => path.join(KOK, d, f)))
  .filter(f => /\.(js|html)$/.test(f))
  .map(f => fs.readFileSync(f, 'utf8'))
  .join('\n');
// adı parça parça kurulan sınıflar: başı kodda geçiyorsa kullanılıyor sayılır (rz-${tür}, zy${n})
const parcali = [...kod.matchAll(/([\w-]{1,})\$\{/g)].map(m => m[1].split(/[^\w-]/).pop()).filter(Boolean);
const gecer = c =>
  new RegExp(`(?<![\\w-])${c}(?![\\w-])`).test(kod) || parcali.some(p => c.startsWith(p) && c.length - p.length <= 8);
const olu = [...new Set(kurallar.flatMap(({ q }) => [...q.matchAll(/\.([a-zA-Z][\w-]*)/g)].map(m => m[1])))].filter(
  c => !gecer(c),
);
dogru('kullanılmayan stil sınıfı yok', !olu.length, olu);

grup('Resimler');
// koddaki her emojinin üç boyutlu resmi olmalı; yeni emoji eklenince araclar/emoji.py yeniden çalıştırılır
const emojiler = new Set(
  kod.match(
    /\p{RI}\p{RI}|(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F)(?:\p{EMod}|\uFE0F)?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*/gu,
  ),
);
const listede = new Set(LISTE.split(' ')),
  dosyaAdi = e =>
    [...e]
      .filter(c => c !== '\uFE0F')
      .map(c => c.codePointAt(0).toString(16).padStart(4, '0'))
      .join('-');
const resimsiz = [...emojiler].filter(
  e => !listede.has(e) || !fs.existsSync(path.join(KOK, `img/e/${dosyaAdi(e)}.webp`)),
);
dogru(`koddaki ${emojiler.size} emojinin resmi var`, !resimsiz.length, resimsiz);
const css = fs
  .readdirSync(path.join(KOK, 'css'))
  .map(f => fs.readFileSync(path.join(KOK, 'css', f), 'utf8'))
  .join('\n');
const eksik = [...new Set([...css.matchAll(/url\(\.\.\/([\w/.-]+)\)/g)].map(m => m[1]))].filter(
  f => !fs.existsSync(path.join(KOK, f)),
);
dogru('stildeki bütün resim ve yazı dosyaları yerinde', !eksik.length, eksik);
const sinif = new Set([...css.matchAll(/\.(u-[\w-]+)/g)].map(m => m[1])),
  adlar = [...new Set([...kod.matchAll(/uc (u-[\w-]+)(?=[" ])/g)].map(m => m[1]))].filter(c => !sinif.has(c));
dogru('koddaki her parçanın resmi var', !adlar.length, adlar);
bitir('stil denetimi');
