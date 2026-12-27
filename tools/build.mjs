// Stamps the version into index.html, then packs the game into one HTML file
// that runs by double-clicking, with no server.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { VERSION } from '../src/version.js';

// Browsers keep old files for a while. A new address for every file with each
// version means a reload can never mix two builds.
const files = [...readdirSync('src').filter(f => f.endsWith('.js')).map(f => `./src/${f}`), './vendor/three.min.js'];
const map = JSON.stringify({ imports: Object.fromEntries(files.map(f => [f, `${f}?v=${VERSION}`])) });
const page = readFileSync('index.html', 'utf8')
  .replace(/(<script type="importmap">).*?(<\/script>)/s, (_, a, b) => a + map + b)
  .replace(/src\/style\.css[^"]*/, `src/style.css?v=${VERSION}`)
  .replace(/src="src\/main\.js[^"]*"/, `src="src/main.js?v=${VERSION}"`);
writeFileSync('index.html', page);

const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false });
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = page
  .replace(/<script type="importmap">.*?<\/script>\n/s, '')
  .replace(/<link rel="stylesheet" href="src\/style\.css[^>]*>/, () => `<style>\n${readFileSync('src/style.css', 'utf8')}</style>`)
  .replace(/<script type="module" src="src\/main\.js[^>]*><\/script>/, () => `<script>${js}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/helicopter-transport.html', html);
console.log('dist/helicopter-transport.html', `v${VERSION}`, Math.round(html.length / 1024) + ' KB');
