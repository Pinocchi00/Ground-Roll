/**
 * Rassemble la page, son style et son script en un seul fichier.
 * dist/index.html : le site, avec son icône et son mode hors connexion. seul/ground-and-roll.html : la même page, qui n'a besoin de rien d'autre.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
let html = readFileSync('dist/index.html', 'utf8');
const lire = (src) => readFileSync(`dist/${src.replace(/^\.\//, '')}`, 'utf8');
let script = '';
html = html.replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/, (_, src) => `<style>${lire(src)}</style>`);
html = html.replace(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, (_, src) => { script = lire(src); return ''; });
if (!script || /(?:src|href)="[^"]*assets\//.test(html)) throw new Error('Un fichier n’a pas été embarqué');
if (script.includes('</script')) throw new Error('Le script contient une balise fermante');
const seul = html.replace(/<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '');
const finir = (page) => page.replace('</body>', () => `<script type="module">${script}</script>\n</body>`);
writeFileSync('dist/index.html', finir(html));
rmSync('dist/assets', { recursive: true });
mkdirSync('seul', { recursive: true });
writeFileSync('seul/ground-and-roll.html', finir(seul));
console.log(`dist/index.html : ${(finir(html).length / 1024).toFixed(0)} Ko`);
