// Packs the game into one HTML file that runs by double-clicking, with no server.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false });
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = readFileSync('index.html', 'utf8')
  .replace('<link rel="stylesheet" href="src/style.css">', () => `<style>\n${readFileSync('src/style.css', 'utf8')}</style>`)
  .replace('<script type="module" src="src/main.js"></script>', () => `<script>${js}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/helicopter-transport.html', html);
console.log('dist/helicopter-transport.html', Math.round(html.length / 1024) + ' KB');
