import { build } from 'esbuild';
import fs from 'fs';

// Crea due versioni dello stesso gioco, entrambe in un unico file HTML:
//  - index.html (nella cartella principale): per GitHub Pages, installabile sul telefono
//  - dist/index.html: per la pagina pubblicata su Claude (senza service worker)
// i personaggi scolpiti si costruiscono in un worker: il suo codice finisce dentro il gioco come testo
const wk = await build({
  entryPoints: ['src/toon/worker.js'],
  bundle: true,
  minify: !process.argv.includes('--dev'),
  format: 'iife',
  write: false,
  target: ['es2020', 'safari15'],
  legalComments: 'none',
  logLevel: 'warning',
});
const r = await build({
  entryPoints: ['src/main.js'],
  define: { __TOON_WORKER__: JSON.stringify(wk.outputFiles[0].text) },
  bundle: true,
  minify: !process.argv.includes('--dev'),
  format: 'iife',
  write: false,
  target: ['es2020', 'safari15'],
  legalComments: 'none',
  logLevel: 'warning',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const tpl = fs.readFileSync('index.template.html', 'utf8').replace('/*__BUNDLE__*/', () => js);
const version = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12);

const artifact = tpl.replace('<!--PWA_HEAD-->', '').replace('<!--PWA_BODY-->', '');
fs.mkdirSync('dist', { recursive: true });
fs.writeFileSync('dist/index.html', artifact);

const pwaHead = [
  '<link rel="manifest" href="manifest.webmanifest">',
  '<link rel="icon" type="image/png" href="icon-192.png">',
  '<link rel="apple-touch-icon" href="apple-touch-icon.png">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
  '<meta name="apple-mobile-web-app-title" content="Maranza Run">',
].join('\n');
const pwaBody = "<script>if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));</script>";
const pwa = tpl
  .replace('<!--PWA_HEAD-->', pwaHead)
  .replace('<!--PWA_BODY-->', pwaBody)
  .replace('user-scalable=no">', 'user-scalable=no, viewport-fit=cover">');
fs.writeFileSync('index.html', pwa);
fs.writeFileSync('sw.js', fs.readFileSync('sw.template.js', 'utf8').replace('__VERSION__', version));
console.log('index.html', (pwa.length / 1024).toFixed(0) + ' KB · dist/index.html', (artifact.length / 1024).toFixed(0) + ' KB · versione', version);
