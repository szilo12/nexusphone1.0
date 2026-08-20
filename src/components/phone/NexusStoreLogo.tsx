/** Modern Nexus Store glyph. The tile owns the gradient; the SVG stays CEF-safe. */
export function NexusStoreLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <path d="M12.5 17.5h23l-1.8 20a4 4 0 0 1-4 3.5H18.3a4 4 0 0 1-4-3.5l-1.8-20Z" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M18 18v-3.5a6 6 0 0 1 12 0V18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <path d="M19 32V23.5L29 32v-8.5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m35.2 9 .85 2.15L38.2 12l-2.15.85L35.2 15l-.85-2.15L32.2 12l2.15-.85L35.2 9Z" fill="currentColor" />
    </svg>
  );
}
