// Yayın paketi: web/ klasörünü tek JS ve tek CSS dosyasına indirir. Adlarında içerik özeti durduğu için
// telefon değişmeyen dosyayı bir daha indirmez; değişen dosyanın adı da değişir.
// node araclar/paketle.mjs [kaynak] [hedef]
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const [kaynak = 'web', hedef = 'site'] = process.argv.slice(2);
const KOPYA = ['icon.svg', 'icon-192.png', 'icon-512.png', 'manifest.json', 'kurallar.json', 'sw.js'];
const SAYFALAR = ['index.html', 'kurulum.html'];

fs.rmSync(hedef, { recursive: true, force: true });
fs.mkdirSync(hedef, { recursive: true });
for (const f of KOPYA) fs.copyFileSync(path.join(kaynak, f), path.join(hedef, f));

const ortak = {
  bundle: true,
  minify: true,
  charset: 'utf8',
  legalComments: 'none',
  outdir: hedef,
  metafile: true,
  logLevel: 'warning',
  loader: { '.woff2': 'file', '.svg': 'file', '.webp': 'file' },
  assetNames: 'varlik/[name]-[hash]',
  entryNames: '[name]-[hash]',
};
const cikti = r => Object.keys(r.metafile.outputs).map(f => path.relative(hedef, f));

for (const ad of SAYFALAR) {
  let h = fs.readFileSync(path.join(kaynak, ad), 'utf8');
  const kok = path.basename(ad, '.html') === 'index' ? 'oyun' : path.basename(ad, '.html');
  const stiller = [...h.matchAll(/^ *<link rel="stylesheet" href="([^"]+)" \/>\n/gm)];
  const betik = h.match(/<script type="module" src="([^"]+)"><\/script>/);
  const css = await build({
    ...ortak,
    stdin: { contents: stiller.map(m => `@import './${m[1]}';`).join('\n'), loader: 'css', resolveDir: kaynak },
    entryNames: `${kok}-[hash]`,
  });
  const js = await build({
    ...ortak,
    entryPoints: { [kok]: path.join(kaynak, betik[1]) },
    format: 'esm',
    target: 'es2022',
  });
  const dosyalar = [...cikti(css), ...cikti(js)],
    bul = r => dosyalar.find(f => r.test(f));
  const stil = bul(/^[^/]+\.css$/),
    kod = bul(/^[^/]+\.js$/);
  stiller.forEach((m, i) => (h = h.replace(m[0], i ? '' : `    <link rel="stylesheet" href="${stil}" />\n`)));
  h = h
    .replace(/^ *<link rel="modulepreload"[^>]*>\n/gm, '')
    .replace(/href="fonts\/([\w-]+)\.woff2"/g, (_, f) => `href="${bul(new RegExp(`/${f}-[^/-]+\\.woff2$`))}"`)
    .replace(betik[0], `<script type="module" src="${kod}"></script>`)
    // servis çalışanı yeni sürümün bütün dosyalarını buradan öğrenir
    .replace(
      '<meta charset="utf-8" />',
      `<meta charset="utf-8" />\n    <meta name="dosyalar" content="${dosyalar.join(' ')}" />`,
    );
  if (/(?:href|src)="(?:js|css|fonts|lib)\//.test(h)) throw new Error(`${ad}: paketlenmemiş dosya bağlantısı kaldı`);
  fs.writeFileSync(path.join(hedef, ad), h);
}
const boy = fs
  .readdirSync(hedef, { recursive: true, withFileTypes: true })
  .filter(d => d.isFile())
  .map(d => [path.relative(hedef, path.join(d.parentPath, d.name)), fs.statSync(path.join(d.parentPath, d.name)).size]);
console.log(boy.map(([f, n]) => `${String(Math.round(n / 1024)).padStart(5)} KB  ${f}`).join('\n'));
