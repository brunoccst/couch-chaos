/** Suspiciously True is played in a detective's office at night. */
import { line, oval, painted } from '@couch-chaos/web/art/ink';
import { box, hat, INK, lens, place, repeat } from './props.ts';

const panel = (i: number): string => painted(box(i * 122 + 14, 572, 92, 86), '#6b3f27', '', 4);

export function stageSvg(): string {
  const wall =
    `<rect width="1280" height="800" fill="#17423c"/>` +
    repeat(17, (i) => `<rect x="${i * 80}" y="0" width="34" height="680" fill="#1b4d45"/>`) +
    painted(box(-20, 550, 1320, 140), '#5a3320', repeat(11, panel), 6);
  const skyline = 'M54 324V262H86V232H118V276H150V244H190V290H212V324Z';
  const window =
    painted(box(38, 60, 190, 280), '#7a4a2c') +
    painted(
      box(54, 76, 158, 248),
      '#142a52',
      oval(150, 140, 34, 34, '#f8e9a6') +
        oval(164, 132, 28, 28, '#142a52') +
        painted(
          skyline,
          '#0c1a35',
          '<path d="M94 246h9v11h-9ZM162 262h9v11h-9Z" fill="#f8d667"/>',
          3,
        ),
    ) +
    repeat(
      8,
      (i) => line(`M50 ${92 + i * 30}H216`, '#d9b98a', 9) + line(`M50 ${97 + i * 30}H216`, INK, 3),
    ) +
    line('M80 76V324M186 76V324', '#a98556', 3);
  const light = `<path d="M640 -10L300 690H980Z" fill="#ffe28a" opacity=".12"/>`;
  const lamp =
    line('M640 -10V8', INK, 9) +
    painted('M560 46Q566 0 640 -2Q714 0 720 46Z', '#2f7d57') +
    oval(640, 48, 26, 13, '#fff3b0', 5);
  const drawer = (i: number): string =>
    painted(
      box(1104, 360 + i * 108, 128, 92),
      '#93a194',
      painted(box(1146, 376 + i * 108, 44, 18), '#fff6e5', '', 3) +
        line(`M1150 ${420 + i * 108}h36`, INK, 9) +
        line(`M1150 ${420 + i * 108}h36`, '#d9b98a', 4),
      5,
    );
  const cabinet = painted(box(1088, 342, 160, 350), '#7f8c80', repeat(3, drawer));
  const desk = painted(
    box(-30, 686, 1340, 150),
    '#8a4b26',
    line('M0 714H1280', '#b06b3a', 7) +
      line('M60 752q200 -14 420 0M700 768q220 12 480 -4', '#6e3717', 5),
  );
  const mug = place(
    116,
    686,
    1,
    painted('M-34 -50H34L28 20H-28Z', '#e8eef0') +
      line('M34 -36q26 2 22 24t-26 18', INK, 13) +
      line('M34 -36q26 2 22 24t-26 18', '#e8eef0', 6) +
      oval(0, -50, 34, 9, '#4a2612', 5) +
      line('M-10 -72q-12 -14 0 -28t0 -28M12 -76q-10 -12 0 -24', '#ffffff88', 5),
  );
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    wall +
    window +
    light +
    cabinet +
    place(1168, 330, 1, hat('#b08a5a', INK)) +
    desk +
    mug +
    lens(1010, 730, 38) +
    lamp +
    `</svg>`
  );
}
