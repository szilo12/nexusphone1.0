/**
 * Nexus Áruház logó — tiszta SVG, design tokenekből színezve.
 * Egy „bevásárló-táska” sziluett benne a Nexus „N” jellel + orbit pont.
 */
export function NexusStoreLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="nexus-store-bag" x1="8" y1="6" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.95" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.55" />
        </linearGradient>
      </defs>
      <path
        d="M11 16h26l-2.4 24.2A4 4 0 0 1 30.6 44H17.4a4 4 0 0 1-4-3.8L11 16Z"
        fill="url(#nexus-store-bag)"
      />
      <path
        d="M17.5 17v-4.5a6.5 6.5 0 0 1 13 0V17"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M19.5 34V23l9 11V23"
        stroke="var(--color-background)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <circle cx="33.2" cy="21.4" r="2.4" fill="var(--color-background)" />
    </svg>
  );
}
