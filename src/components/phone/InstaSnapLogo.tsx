/**
 * CEF-safe InstaSnap glyph.
 *
 * Kept inline on purpose: Vite must not convert this icon to a data URI or an
 * external SVG asset, because FiveM CEF can render those differently from the
 * normal Chromium dev preview. The colored app-tile background lives in the
 * fixed `.instasnap-app-tile` CSS class.
 */
export function InstaSnapLogo({
  className = "",
}: {
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <rect
        x="9.5"
        y="9.5"
        width="45"
        height="45"
        rx="13.5"
        stroke="currentColor"
        strokeWidth="5"
      />
      <circle cx="32" cy="32" r="11.5" stroke="currentColor" strokeWidth="5" />
      <circle cx="47.5" cy="16.5" r="3.5" fill="currentColor" />
    </svg>
  );
}
