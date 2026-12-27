import { maskPart } from './mask.ts';

export function iconSvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" aria-hidden="true">` +
    maskPart(60, 55, 110, '#c9d2e6') +
    `</svg>`
  );
}
