import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

/** Renders the app icons from cushion.svg. Run with `npm run render-icon` and commit the PNGs. */
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const PLUM = '#2b2140';
const RAY = '#3a2c56';

const cushion = readFileSync(here('cushion.svg'), 'utf8')
  .replace(/^[\s\S]*?<svg[^>]*>/, '')
  .replace('</svg>', '');

/** A burst behind the cushion, around the middle of the drawing. */
function rays(): string {
  const point = (turn: number) => {
    const angle = turn * Math.PI * 2;
    return `${(100 + Math.cos(angle) * 400).toFixed(1)} ${(100 + Math.sin(angle) * 400).toFixed(1)}`;
  };
  return Array.from(
    { length: 12 },
    (_, i) => `<path d="M100 100L${point(i / 12)}L${point((i + 0.5) / 12)}Z" fill="${RAY}"/>`,
  ).join('');
}

const backdrop = `<rect x="-200" y="-200" width="600" height="600" fill="${PLUM}"/>${rays()}`;

/**
 * Android's adaptive icon is 108 units wide, of which a launcher shows 72 and may round off all
 * but a circle, so the cushion stays inside that circle.
 */
const ADAPTIVE = '-116 -116 432 432';

/** The desktop icon is a rounded tile with a small clear margin around it. */
const tile = `<clipPath id="tile"><rect x="-40" y="-40" width="280" height="280" rx="62"/></clipPath>
<g clip-path="url(#tile)">${backdrop}${cushion}</g>`;

const android = '../../apps/android/app/src/main/res/mipmap-xxxhdpi';
const icons = [
  { file: `${android}/icon_foreground.png`, size: 432, viewBox: ADAPTIVE, drawing: cushion },
  { file: `${android}/icon_background.png`, size: 432, viewBox: ADAPTIVE, drawing: backdrop },
  { file: '../../apps/desktop/icon.png', size: 1024, viewBox: '-52 -52 304 304', drawing: tile },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, viewBox, drawing } of icons) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${viewBox}" style="display:block">${drawing}</svg>`,
  );
  writeFileSync(here(file), await page.screenshot({ omitBackground: true }));
}
await browser.close();
