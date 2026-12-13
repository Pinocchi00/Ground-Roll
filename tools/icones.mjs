/** Dessine l'icône du jeu, l'emblème aux huit couleurs : node tools/icones.mjs <dossier de playwright-core> */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { embleme } from '../src/ui/icones.ts';

const { chromium } = createRequire(import.meta.url)(resolve(process.argv[2]));
const police = readFileSync('src/assets/extracondensed-800.ttf').toString('base64');
const nav = await chromium.launch({ channel: 'chrome' });
for (const t of [180, 192, 512]) {
  const page = await nav.newPage({ viewport: { width: t, height: t } });
  // L'emblème tient dans le cercle central : les téléphones qui arrondissent l'icône ne le coupent pas.
  await page.setContent(`<style>@font-face{font-family:T;src:url(data:font/ttf;base64,${police})}body{margin:0;height:100vh;display:grid;place-items:center;background:#0D0B0B}text{font:800 40px/1 T;fill:#E9E6E1}</style>${embleme(Math.round(t * 0.78))}`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `public/icone-${t}.png` });
}
await nav.close();
