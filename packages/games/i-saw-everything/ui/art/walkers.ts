/** Everyone and everything that marches, as SVG text. A walker fits a 300 x 420 box. */
import { INK, line, oval } from '@couch-chaos/web/art/ink';

export const WALKER_BOX = { width: 300, height: 420 };

const shape = (d: string, fill: string, width = 6): string =>
  `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, r = 6): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${INK}" stroke-width="5"/>`;
const eye = (x: number, y: number): string =>
  oval(x, y, 11, 13, '#fff', 3) + oval(x - 3, y + 2, 5, 6, INK);
const eyes = (y = 150, gap = 24): string => eye(140 - gap, y) + eye(140 + gap, y);
const two = (draw: (side: -1 | 1) => string): string => draw(-1) + draw(1);

const roundEars = (fill: string, inner: string, r: number): string =>
  two((s) => oval(140 + s * 55, 105, r, r, fill, 6) + oval(140 + s * 55, 105, r / 2, r / 2, inner));
const pointEars = (fill: string): string =>
  two((s) => shape(`M${140 + s * 60} 140L${140 + s * 70} 70L${140 + s * 20} 100Z`, fill));
const snout = (y: number, rx: number, ry: number, fill: string): string =>
  oval(140, y, rx, ry, fill, 5);
const nose = (y: number): string => oval(140, y, 10, 8, INK);
const smile = (y: number): string => line(`M120 ${y}q20 16 40 0`, INK, 5);
const beak = (y: number, w: number, fill: string): string =>
  shape(`M${140 - w} ${y}Q140 ${y - 18} ${140 + w} ${y}Q140 ${y + 34} ${140 - w} ${y}Z`, fill, 5);

interface Figure {
  body: string;
  /** Behind the head, and on it. */
  behind?: string;
  face: string;
}

const FIGURES: Record<string, Figure> = {
  goose: { body: '#fdfdfd', face: eyes(145, 20) + beak(180, 42, '#f58a1f') },
  pig: {
    body: '#f7a8b8',
    behind: pointEars('#f7a8b8'),
    face:
      eyes() +
      snout(187, 34, 24, '#ef7f98') +
      oval(128, 187, 6, 9, INK) +
      oval(152, 187, 6, 9, INK),
  },
  frog: {
    body: '#6cc24a',
    behind: two((s) => oval(140 + s * 34, 128, 28, 28, '#6cc24a', 6)),
    face: two((s) => eye(140 + s * 34, 128)) + line('M95 192q45 34 90 0', INK, 6),
  },
  bear: {
    body: '#a9713f',
    behind: roundEars('#a9713f', '#e0b48a', 26),
    face: eyes() + snout(190, 32, 24, '#e0b48a') + nose(180) + smile(194),
  },
  cat: {
    body: '#f39c3d',
    behind: pointEars('#f39c3d'),
    face:
      eyes() +
      nose(180) +
      smile(188) +
      two((s) => line(`M${140 + s * 25} 188l${s * 60} -8M${140 + s * 25} 196l${s * 58} 8`, INK, 3)),
  },
  rabbit: {
    body: '#cfc8d8',
    behind: two(
      (s) =>
        oval(140 + s * 30, 70, 18, 55, '#cfc8d8', 6) + oval(140 + s * 30, 70, 8, 38, '#f7a8b8'),
    ),
    face: eyes() + nose(178) + smile(186) + rect(130, 196, 20, 20, '#fff', 2),
  },
  elephant: {
    body: '#9fb3c8',
    behind: two((s) => oval(140 + s * 75, 155, 42, 55, '#9fb3c8', 6)),
    face: eyes(140) + shape('M122 165Q118 250 165 245Q178 235 160 228Q142 232 158 165Z', '#9fb3c8'),
  },
  penguin: {
    body: '#3a3f55',
    face: oval(140, 165, 56, 58, '#fff') + eyes(148, 20) + beak(180, 24, '#f5b01f'),
  },
  fox: {
    body: '#e8622c',
    behind: pointEars('#e8622c'),
    face: shape('M75 165Q140 250 205 165Q140 195 75 165Z', '#fff', 4) + eyes() + nose(200),
  },
  mouse: {
    body: '#b9aba6',
    behind: roundEars('#b9aba6', '#f7a8b8', 42),
    face: eyes() + nose(185) + smile(193),
  },
  cow: {
    body: '#fdf6ee',
    behind: two((s) =>
      shape(
        `M${140 + s * 40} 100q${s * 40} -15 ${s * 30} -48q${s * 2} 30 ${-s * 45} 28Z`,
        '#e8d9a8',
      ),
    ),
    face: oval(98, 130, 26, 20, INK) + eyes() + snout(195, 48, 28, '#f7a8b8') + nose(195),
  },
  lion: {
    body: '#f2c14e',
    behind: shape(
      'M140 55l28 28 38-6 6 38 34 20-18 34 18 34-34 20-6 38-38-6-28 28-28-28-38 6-6-38-34-20 18-34-18-34 34-20 6-38 38 6Z',
      '#b5651d',
    ),
    face: eyes() + nose(180) + smile(190),
  },
  panda: {
    body: '#fdfdfd',
    behind: roundEars(INK, '#444', 26),
    face: two((s) => oval(140 + s * 26, 150, 22, 25, INK)) + eyes() + nose(185) + smile(195),
  },
  sheep: {
    body: '#f4efe6',
    behind: [...Array(9).keys()]
      .map((i) =>
        oval(140 + 68 * Math.cos(i * 0.7), 150 + 66 * Math.sin(i * 0.7), 30, 30, '#f4efe6', 5),
      )
      .join(''),
    face: oval(140, 165, 46, 52, '#7a6a66', 5) + eyes(150, 18) + smile(188),
  },
  crocodile: {
    body: '#3f8f4f',
    face:
      eyes(132, 30) +
      rect(80, 165, 120, 55, '#3f8f4f', 26) +
      line('M88 195l13 9 13-9 13 9 13-9 13 9 13-9 13 9 13-9', '#fff', 5),
  },
  owl: {
    body: '#8a5a44',
    behind: pointEars('#8a5a44'),
    face:
      two((s) => oval(140 + s * 28, 150, 30, 30, '#f4d9a0', 5) + eye(140 + s * 28, 150)) +
      beak(188, 16, '#f5b01f'),
  },
};

/** Hats sit on a head whose top is around y 95. */
const HATS: Record<string, string> = {
  crown: shape('M92 100L85 38L118 68L140 25L162 68L195 38L188 100Z', '#ffd21f'),
  tophat:
    rect(105, 15, 70, 80, '#33263f') +
    rect(105, 68, 70, 14, '#d5402b', 0) +
    rect(80, 90, 120, 14, '#33263f'),
  cowboy:
    shape('M100 95Q95 35 125 45Q140 62 155 45Q185 35 180 95Z', '#a9713f') +
    shape('M55 80Q140 125 225 80Q215 115 140 110Q65 115 55 80Z', '#a9713f'),
  chef: shape('M108 100V65Q70 55 95 28Q120 12 140 30Q165 8 190 30Q210 55 172 65V100Z', '#fff'),
  party:
    shape('M100 102L140 8L180 102Z', '#35c4c4') +
    line('M118 62l44 10M108 85l60 12', '#ffd21f', 9) +
    oval(140, 12, 13, 13, '#d5402b', 4),
  pirate:
    shape('M55 100Q90 20 140 30Q190 20 225 100Q140 75 55 100Z', '#33263f') +
    oval(140, 60, 14, 14, '#fff') +
    line('M122 78l36 12M158 78l-36 12', '#fff', 6),
  beanie:
    shape('M90 105Q90 35 140 35Q190 35 190 105Z', '#d5402b') +
    rect(85, 90, 110, 20, '#fff') +
    oval(140, 30, 17, 17, '#fff', 5),
  wizard:
    shape('M95 102Q130 70 135 5Q165 30 160 45Q170 80 188 102Z', '#4b3fa8') +
    oval(145, 62, 8, 8, '#ffd21f') +
    oval(128, 85, 6, 6, '#ffd21f'),
  helmet:
    shape('M82 108Q82 30 140 30Q198 30 198 108Z', '#f5b01f') +
    rect(70, 98, 140, 16, '#f5b01f') +
    rect(128, 30, 24, 68, '#fff'),
  bucket: shape('M95 105L108 35H172L185 105Z', '#8fa3b0') + line('M108 36Q140 2 172 36', INK, 6),
  bow:
    shape('M140 80L70 40V115ZM140 80L210 40V115Z', '#ff5fa2') + oval(140, 80, 18, 20, '#ff5fa2', 6),
  flower:
    line('M140 100V60', '#3f8f4f', 9) +
    [...Array(6).keys()]
      .map((i) =>
        oval(140 + 27 * Math.cos(i * 1.047), 48 + 27 * Math.sin(i * 1.047), 18, 18, '#fff', 4),
      )
      .join('') +
    oval(140, 48, 17, 17, '#ffd21f', 4),
  propeller:
    shape('M92 105Q92 55 140 55Q188 55 188 105Z', '#2f7fd6') +
    line('M140 55V35', INK, 7) +
    oval(108, 32, 32, 10, '#d5402b', 4) +
    oval(172, 32, 32, 10, '#ffd21f', 4),
  sombrero:
    oval(140, 95, 112, 22, '#e8c46a', 6) +
    shape('M105 92Q115 15 140 20Q165 15 175 92Z', '#e8c46a') +
    line('M110 75h60', '#d5402b', 10),
  viking:
    two((s) =>
      shape(`M${140 + s * 45} 80q${s * 55} -5 ${s * 50} -65q${-s * 8} 38 ${-s * 55} 40Z`, '#fff'),
    ) +
    shape('M88 108Q88 40 140 40Q192 40 192 108Z', '#8fa3b0') +
    rect(85, 92, 110, 18, '#a9713f'),
  pan: rect(150, 62, 100, 16, '#33263f') + shape('M75 60H175L162 102H88Z', '#59516a'),
};

/** Held at the right hand, around x 232, y 300. */
const OBJECTS: Record<string, string> = {
  balloon:
    line('M232 300Q250 220 238 140', INK, 4) +
    oval(238, 92, 40, 50, '#d5402b', 6) +
    oval(224, 74, 9, 15, '#fff'),
  umbrella:
    line('M232 310V150q0-12 12-10', INK, 8) +
    shape('M175 165Q232 70 290 165Q270 148 252 165Q232 148 212 165Q194 148 175 165Z', '#2f7fd6'),
  trumpet:
    rect(195, 285, 65, 20, '#ffd21f') +
    shape('M255 285L295 258V330L255 305Z', '#ffd21f') +
    line('M210 285v-16M228 285v-16M246 285v-16', INK, 8),
  fish:
    shape('M195 300Q235 250 275 300Q235 350 195 300Z', '#35c4c4') +
    shape('M268 300L298 272V328Z', '#35c4c4') +
    eye(218, 292),
  cake:
    rect(200, 290, 80, 45, '#f7a8b8') +
    rect(200, 280, 80, 18, '#fff') +
    line('M240 278v-28', '#2f7fd6', 8) +
    oval(240, 238, 7, 12, '#ffb02e', 3),
  flag:
    line('M232 340V130', INK, 9) +
    shape('M236 135Q265 120 296 140V200Q265 185 236 200Z', '#3fa84a'),
  broom:
    line('M225 140L245 320', '#a9713f', 13) + shape('M228 305L268 300L290 380L215 390Z', '#f2c14e'),
  lantern:
    line('M232 300v-25q18-20 0-30', INK, 5) +
    rect(212, 300, 42, 55, '#ffe36b') +
    rect(205, 290, 56, 14, '#33263f') +
    rect(205, 352, 56, 12, '#33263f'),
  teapot:
    oval(245, 312, 38, 34, '#35a08c', 6) +
    shape('M212 305L188 275L204 270L222 292Z', '#35a08c') +
    line('M278 292q28 18 0 40', INK, 10) +
    oval(245, 276, 14, 8, '#35a08c', 5),
  guitar:
    line('M250 285L285 175', '#8c6239', 15) +
    oval(240, 320, 36, 40, '#e8883a', 6) +
    oval(256, 285, 25, 26, '#e8883a', 6) +
    oval(246, 312, 11, 11, INK),
  ladder:
    line('M205 370L235 130M260 370L290 130', '#a9713f', 11) +
    line('M211 325h55M217 280h55M223 235h55M229 190h55', '#a9713f', 9),
  cactus:
    rect(225, 225, 32, 90, '#3f8f4f', 16) +
    line('M228 280q-28 0-26-32M255 265q28 0 26-32', '#3f8f4f', 17) +
    shape('M212 305H270L260 350H222Z', '#c96a3b'),
  key:
    oval(245, 190, 32, 32, '#ffd21f', 7) +
    oval(245, 190, 11, 11, INK) +
    rect(236, 220, 18, 130, '#ffd21f') +
    rect(252, 305, 24, 15, '#ffd21f') +
    rect(252, 332, 18, 15, '#ffd21f'),
  kite:
    line('M232 300Q270 230 252 180', INK, 4) +
    shape('M252 30L298 105L252 185L208 105Z', '#ff5fa2') +
    line('M252 30V185M208 105H298', INK, 4),
  drum:
    rect(195, 285, 90, 65, '#d5402b') +
    oval(240, 285, 45, 15, '#fff', 5) +
    line('M195 290l30 60 15-60 30 60 15-60', '#fff', 4) +
    line('M205 250l30 30M285 245l-35 35', '#a9713f', 9),
  lollipop:
    line('M232 330V220', '#fff', 11) +
    oval(232, 185, 45, 45, '#ff5fa2', 6) +
    line('M232 185q14-2 8-16q-18-12-26 8q-2 30 28 26q28-10 18-40', '#fff', 8),
};

export const FIGURE_IDS = Object.keys(FIGURES);
export const HAT_IDS = Object.keys(HATS);
export const OBJECT_IDS = Object.keys(OBJECTS);

/** A whole walker, or only the parts that are asked for. */
export function walkerSvg(figure: string, hat = '', object = ''): string {
  const who = FIGURES[figure];
  const body = who?.body ?? '#cccccc';
  const figureArt = who
    ? two(
        (s) =>
          line(`M${140 + s * 28} 320v62`, INK, 18) + oval(140 + s * 38, 390, 28, 13, '#f5b01f', 5),
      ) +
      (who.behind ?? '') +
      oval(140, 280, 66, 70, body, 6) +
      line('M80 265Q45 285 55 325M200 265Q225 275 232 300', INK, 20) +
      line('M80 265Q45 285 55 325M200 265Q225 275 232 300', body, 10) +
      oval(140, 160, 74, 70, body, 6) +
      who.face +
      oval(232, 300, 15, 15, body, 5)
    : '';
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WALKER_BOX.width} ${WALKER_BOX.height}" width="${WALKER_BOX.width}" height="${WALKER_BOX.height}">` +
    figureArt +
    (HATS[hat] ?? '') +
    (OBJECTS[object] ?? '') +
    '</svg>'
  );
}
