/** The sign of the player who holds the remote. */
export function RemoteIcon({ label }: { label?: string }) {
  return (
    <svg
      class="remote-icon"
      viewBox="0 0 12 22"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <rect x="1" y="1" width="10" height="20" rx="3" fill="#d9493a" stroke="#21162b" />
      <circle cx="6" cy="6" r="2.2" fill="#fff6e5" />
      <path
        d="M3.5 11.5h1.6M7 11.5h1.6M3.5 14.5h1.6M7 14.5h1.6M3.5 17.5h1.6M7 17.5h1.6"
        stroke="#fff6e5"
        stroke-width="1.6"
      />
    </svg>
  );
}
