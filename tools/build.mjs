// Packs the game into play/helicopter.js, which index.html loads, and stamps the version into the page.
// Then packs everything into one HTML file that runs by double-clicking, with no server.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { VERSION } from '../src/version.js';

// One file for the whole game. Ad blockers refuse files by their name (v0.60 did not start because of a logview.js), and with
// many files a reload can mix two builds. three.js stays a file of its own, because it hardly ever changes.
const pack = more => build({ entryPoints: ['src/main.js'], bundle: true, minify: true, ...more });
await pack({ format: 'esm', outfile: 'play/helicopter.js', external: ['../vendor/three.min.js'] });

// Browsers keep old files for a while, so every version has a new address.
const THREE = JSON.parse(readFileSync('package.json', 'utf8')).devDependencies.three;
const map = JSON.stringify({ imports: { './vendor/three.min.js': `./vendor/three.min.js?v=${THREE}` } });
const page = readFileSync('index.html', 'utf8')
  .replace(/(<script type="importmap">).*?(<\/script>)/s, (_, a, b) => a + map + b)
  .replace(/src\/style\.css[^"]*/, `src/style.css?v=${VERSION}`)
  .replace(/src="(src\/main|play\/helicopter)\.js[^"]*"/, `src="play/helicopter.js?v=${VERSION}"`);
writeFileSync('index.html', page);

const js = (await pack({ format: 'iife', write: false })).outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = page
  .replace(/<script type="importmap">.*?<\/script>\n/s, '')
  .replace(/<link rel="stylesheet" href="src\/style\.css[^>]*>/, () => `<style>\n${readFileSync('src/style.css', 'utf8')}</style>`)
  .replace(/<script type="module" src="play\/helicopter\.js[^>]*><\/script>/, () => `<script>${js}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/helicopter-transport.html', html);
console.log('dist/helicopter-transport.html', `v${VERSION}`, Math.round(html.length / 1024) + ' KB');
