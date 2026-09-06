/** Modern Nexus Store glyph. The tile owns the gradient; the SVG stays CEF-safe. */
export function NexusStoreLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <rect x="10" y="14.5" width="28" height="24" rx="8" stroke="currentColor" strokeWidth="3" />
      <path d="M17 18v-2.5C17 12.46 19.46 10 22.5 10h3c3.04 0 5.5 2.46 5.5 5.5V18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M18 31V21.5l11 9.5V21.5" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m36.2 8 .82 2.08L39.1 11l-2.08.82L36.2 13.9l-.82-2.08L33.3 11l2.08-.92L36.2 8Z" fill="currentColor" />
    </svg>
  );
}
