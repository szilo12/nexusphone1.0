export function NexusBankLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <rect x="8.5" y="10" width="31" height="28" rx="9" stroke="currentColor" strokeWidth="3" />
      <path d="M14 18.5h20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" opacity=".9" />
      <path d="M16 32V22l7.8 10V22L32 32V22" stroke="currentColor" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="34" cy="15" r="2.2" fill="currentColor" />
    </svg>
  );
}
