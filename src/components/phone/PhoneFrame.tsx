import type { ReactNode } from "react";
import type { PhoneFrameSpec } from "@/phone/frames";

/** Valósághű telefon keret: fém oldalsín + bezel + kamera kivágás + gombok */
export function PhoneFrame({
  spec,
  children,
  transparentScreen = false,
}: {
  spec: PhoneFrameSpec;
  children: ReactNode;
  transparentScreen?: boolean;
}) {
  const isApple = spec.brand === "Apple";

  return (
    <div className="relative" style={{ width: spec.width + spec.bezel * 2 + 8 }}>
      {/* Oldalgombok */}
      {isApple ? (
        <>
          <span className="absolute -left-[3px] top-[110px] z-0 h-8 w-[3px] rounded-l-sm bg-[var(--rail-titanium-lo)]" />
          <span className="absolute -left-[3px] top-[170px] z-0 h-14 w-[3px] rounded-l-sm bg-[var(--rail-titanium-lo)]" />
          <span className="absolute -left-[3px] top-[240px] z-0 h-14 w-[3px] rounded-l-sm bg-[var(--rail-titanium-lo)]" />
          <span className="absolute -right-[3px] top-[210px] z-0 h-20 w-[3px] rounded-r-sm bg-[var(--rail-titanium-lo)]" />
        </>
      ) : (
        <>
          <span className="absolute -right-[3px] top-[180px] z-0 h-16 w-[3px] rounded-r-sm bg-[var(--rail-graphite-lo)]" />
          <span className="absolute -right-[3px] top-[262px] h-24 w-[3px] rounded-r-sm bg-[var(--rail-graphite-lo)]" />
        </>
      )}

      {/* Fém oldalsín */}
      <div
        className={`relative z-10 ${spec.rail} shadow-[var(--shadow-phone)]`}
        style={{ borderRadius: spec.outerRadius, padding: 4 }}
      >
        {/* Fekete bezel */}
        <div
          className="relative bg-phone-bezel"
          style={{ borderRadius: spec.outerRadius - 4, padding: spec.bezel }}
        >
          {/* Képernyő */}
          <div
            className={`relative overflow-hidden ${transparentScreen ? "bg-transparent" : "bg-background"}`}
            style={{
              width: spec.width,
              height: spec.height,
              borderRadius: spec.innerRadius,
            }}
          >
            {spec.notch === "dynamic-island" && (
              <div className="absolute left-1/2 top-2.5 z-30 flex h-[30px] w-[112px] -translate-x-1/2 items-center justify-end rounded-full bg-phone-bezel pr-2.5">
                <span className="h-[10px] w-[10px] rounded-full bg-[oklch(0.32_0.03_260)] ring-1 ring-[oklch(0.45_0.05_250)]" />
              </div>
            )}
            {spec.notch === "punch-hole" && (
              <div className="absolute left-1/2 top-3 z-30 h-[11px] w-[11px] -translate-x-1/2 rounded-full bg-phone-bezel ring-[1.5px] ring-[oklch(0.4_0.02_260)]" />
            )}
            {spec.notch === "punch-hole-left" && (
              <div className="absolute left-5 top-3 z-30 h-[11px] w-[11px] rounded-full bg-phone-bezel" />
            )}

            {children}

            {/* képernyő üveg csillanás */}
            <div className="pointer-events-none absolute inset-0 z-40 bg-[linear-gradient(115deg,oklch(1_0_0/12%)_0%,transparent_28%,transparent_72%,oklch(1_0_0/7%)_100%)]" />
          </div>
        </div>
      </div>
    </div>
  );
}
