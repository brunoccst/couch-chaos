import type { BrowserContext } from '@playwright/test';

/** Rings where a finger or a mouse presses, so that a GIF shows what was tapped. */
export async function showTaps(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    addEventListener(
      'pointerdown',
      (event) => {
        const ring = document.createElement('div');
        // Set one by one: the page's content security policy allows no style attribute.
        Object.assign(ring.style, {
          position: 'fixed',
          left: `${event.clientX - 22}px`,
          top: `${event.clientY - 22}px`,
          width: '36px',
          height: '36px',
          borderRadius: '50%',
          border: '4px solid #ff2d75',
          background: '#ff2d7555',
          pointerEvents: 'none',
          zIndex: '2147483647',
        });
        // Inside an open dialog, which is drawn above everything else.
        const target = event.target instanceof Element ? event.target.closest('dialog') : null;
        (target ?? document.body).append(ring);
        setTimeout(() => ring.remove(), 450);
      },
      true,
    );
  });
}
