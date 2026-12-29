/** The sign of an idea. */
import './bulb.css';

export function Bulb() {
  return (
    <svg class="bulb" viewBox="0 0 20 26" aria-hidden="true">
      <path
        d="M10 2a8 8 0 0 0-4.5 14.6c.8.6 1.3 1.4 1.4 2.4h6.2c.1-1 .6-1.8 1.4-2.4A8 8 0 0 0 10 2Z"
        fill="#ffd23f"
        stroke="#21162b"
        stroke-width="2"
        stroke-linejoin="round"
      />
      <path d="M7 22h6M8 24.5h4" stroke="#21162b" stroke-width="2" stroke-linecap="round" />
    </svg>
  );
}
