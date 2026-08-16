export function InstaSnapLogo({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="instasnap-logo-gradient" x1="8" y1="56" x2="56" y2="8">
          <stop stopColor="#FBBF24" />
          <stop offset="0.48" stopColor="#EC4899" />
          <stop offset="1" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>
      <rect x="7" y="7" width="50" height="50" rx="15" stroke="currentColor" strokeWidth="5" />
      <circle cx="32" cy="32" r="12" stroke="currentColor" strokeWidth="5" />
      <circle cx="48" cy="17" r="3.5" fill="currentColor" />
      <path d="M15 50 49 15" stroke="url(#instasnap-logo-gradient)" strokeWidth="3" strokeLinecap="round" opacity=".9" />
    </svg>
  );
}
