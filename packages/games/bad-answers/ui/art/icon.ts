/** A speech balloon that has been hit by a tomato. */
import { inked, oval, painted, smooth } from '@couch-chaos/web/art/ink';
import { ellipse, type Point } from '@couch-chaos/web/art/paper';

const tile = (): string =>
  smooth(
    [
      [16, 24],
      [70, 13],
      [170, 14],
      [224, 24],
      [228, 120],
      [223, 216],
      [120, 228],
      [18, 218],
      [12, 120],
    ],
    true,
    5.2,
  );

const rays = Array.from({ length: 10 }, (_, i) => {
  const point = (angle: number) => `${120 + Math.cos(angle) * 260} ${120 + Math.sin(angle) * 260}`;
  return `<path d="M120 120L${point(i * 0.628)}L${point(i * 0.628 + 0.314)}Z" fill="#c23a34"/>`;
}).join('');

/** A round tomato with its leaves. */
const tomato =
  painted(
    smooth(ellipse(180, 186, 37, 31, 10), true),
    '#e23b26',
    oval(165, 175, 8, 5, '#ff9d85', 0),
  ) +
  painted(
    'M180 158L160 151L172 162L164 173L180 165L194 174L188 161L199 152L184 154L186 143L176 143Z',
    '#4f9a3c',
    '',
    4,
  );

const splat: Point[] = Array.from({ length: 24 }, (_, i) => {
  const angle = (i / 24) * Math.PI * 2;
  const reach = i % 3 === 0 ? 48 : i % 3 === 1 ? 30 : 36;
  return [128 + Math.cos(angle) * reach, 94 + Math.sin(angle) * reach * 0.9];
});

export function iconSvg(): string {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" width="240" height="240">' +
    inked('theatre-tile', tile(), '#a51d2f', rays, { width: 8 }) +
    painted(
      'M44 50Q118 34 196 50Q212 102 196 152Q150 164 112 160L74 198L78 157Q56 156 44 150Q30 100 44 50Z',
      '#fff3dc',
      '',
      8,
    ) +
    [
      [70, 74],
      [70, 130],
      [172, 130],
    ]
      .map(([x, y]) => oval(x!, y!, 9, 9, '#ffc21f', 4))
      .join('') +
    painted(smooth(splat, true, 5), '#e23b26', '', 6) +
    painted('M112 126Q108 168 119 172Q130 170 128 128Z', '#e23b26', '', 5) +
    tomato +
    '</svg>'
  );
}
