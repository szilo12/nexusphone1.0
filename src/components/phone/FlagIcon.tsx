import React from "react";

export function FlagIcon({
  code,
  className = "w-6 h-4",
}: {
  code: string;
  className?: string;
}) {
  const c = code.toLowerCase();

  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden rounded-[4px] shadow-sm ring-1 ring-white/20 shrink-0 ${className}`}
      style={{ aspectRatio: "4/3" }}
    >
      {c === "hu" && (
        <svg viewBox="0 0 600 400" className="w-full h-full object-cover">
          <rect width="600" height="133.3" fill="#CE2939" />
          <rect y="133.3" width="600" height="133.4" fill="#FFFFFF" />
          <rect y="266.7" width="600" height="133.3" fill="#477050" />
        </svg>
      )}

      {c === "en" && (
        <svg viewBox="0 0 60 30" className="w-full h-full object-cover">
          <clipPath id="s">
            <path d="M0,0 v30 h60 v-30 z" />
          </clipPath>
          <clipPath id="t">
            <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
          </clipPath>
          <g clipPath="url(#s)">
            <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
            <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
            <path
              d="M0,0 L60,30 M60,0 L0,30"
              clipPath="url(#t)"
              stroke="#C8102E"
              strokeWidth="4"
            />
            <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
            <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
          </g>
        </svg>
      )}

      {c === "de" && (
        <svg viewBox="0 0 5 3" className="w-full h-full object-cover">
          <rect width="5" height="1" y="0" fill="#000" />
          <rect width="5" height="1" y="1" fill="#DD0000" />
          <rect width="5" height="1" y="2" fill="#FFCE00" />
        </svg>
      )}

      {c === "es" && (
        <svg viewBox="0 0 750 500" className="w-full h-full object-cover">
          <rect width="750" height="500" fill="#AA151B" />
          <rect y="125" width="750" height="250" fill="#F1BF00" />
          <circle cx="230" cy="250" r="45" fill="#AA151B" opacity="0.8" />
        </svg>
      )}

      {c === "fr" && (
        <svg viewBox="0 0 3 2" className="w-full h-full object-cover">
          <rect width="1" height="2" x="0" fill="#002395" />
          <rect width="1" height="2" x="1" fill="#FFFFFF" />
          <rect width="1" height="2" x="2" fill="#ED2939" />
        </svg>
      )}

      {c === "it" && (
        <svg viewBox="0 0 3 2" className="w-full h-full object-cover">
          <rect width="1" height="2" x="0" fill="#009246" />
          <rect width="1" height="2" x="1" fill="#FFFFFF" />
          <rect width="1" height="2" x="2" fill="#CE2B37" />
        </svg>
      )}

      {c === "pl" && (
        <svg viewBox="0 0 16 10" className="w-full h-full object-cover">
          <rect width="16" height="5" fill="#FFFFFF" />
          <rect y="5" width="16" height="5" fill="#DC143C" />
        </svg>
      )}

      {c === "pt" && (
        <svg viewBox="0 0 600 400" className="w-full h-full object-cover">
          <rect width="240" height="400" fill="#006600" />
          <rect x="240" width="360" height="400" fill="#FF0000" />
          <circle cx="240" cy="200" r="60" fill="#FFFF00" />
          <circle cx="240" cy="200" r="40" fill="#006600" />
        </svg>
      )}

      {c === "ro" && (
        <svg viewBox="0 0 3 2" className="w-full h-full object-cover">
          <rect width="1" height="2" x="0" fill="#002B7F" />
          <rect width="1" height="2" x="1" fill="#FCD116" />
          <rect width="1" height="2" x="2" fill="#CE1126" />
        </svg>
      )}

      {c === "ru" && (
        <svg viewBox="0 0 9 6" className="w-full h-full object-cover">
          <rect width="9" height="2" y="0" fill="#FFFFFF" />
          <rect width="9" height="2" y="2" fill="#0039A6" />
          <rect width="9" height="2" y="4" fill="#D52B1E" />
        </svg>
      )}

      {c === "tr" && (
        <svg viewBox="0 0 1200 800" className="w-full h-full object-cover">
          <rect width="1200" height="800" fill="#E30A17" />
          <circle cx="450" cy="400" r="200" fill="#FFFFFF" />
          <circle cx="500" cy="400" r="160" fill="#E30A17" />
          <polygon
            points="620,400 690,422 645,365 645,435 690,378"
            fill="#FFFFFF"
          />
        </svg>
      )}

      {c === "cs" && (
        <svg viewBox="0 0 900 600" className="w-full h-full object-cover">
          <rect width="900" height="300" fill="#FFFFFF" />
          <rect y="300" width="900" height="300" fill="#D7141A" />
          <polygon points="0,0 450,300 0,600" fill="#11457E" />
        </svg>
      )}

      {c === "sk" && (
        <svg viewBox="0 0 900 600" className="w-full h-full object-cover">
          <rect width="900" height="200" y="0" fill="#FFFFFF" />
          <rect width="900" height="200" y="200" fill="#0B4EA2" />
          <rect width="900" height="200" y="400" fill="#EE1C25" />
          <rect x="180" y="150" width="160" height="220" rx="30" fill="#EE1C25" stroke="#FFFFFF" strokeWidth="8" />
          <rect x="250" y="190" width="20" height="140" fill="#FFFFFF" />
          <rect x="220" y="230" width="80" height="20" fill="#FFFFFF" />
          <rect x="230" y="270" width="60" height="18" fill="#FFFFFF" />
        </svg>
      )}

      {!["hu", "en", "de", "es", "fr", "it", "pl", "pt", "ro", "ru", "tr", "cs", "sk"].includes(c) && (
        <span className="text-[10px] font-bold text-slate-300 uppercase">{c}</span>
      )}
    </span>
  );
}
