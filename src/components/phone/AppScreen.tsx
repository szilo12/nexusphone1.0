import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { StatusBar } from "./StatusBar";
import { NavigationBar } from "./NavigationBar";

/** Közös app-váz: státuszsáv + fejléc + görgethető tartalom + navigációs sáv */
export function AppScreen({
  title,
  onBack,
  right,
  footer,
  children,
  large = true,
  className = "bg-muted",
}: {
  title: string;
  onBack: () => void;
  right?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  large?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex h-full w-full flex-col ${className}`}>
      <StatusBar />
      <div className="flex items-center gap-2 px-4 pb-2 pt-2 shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full bg-card shadow-[var(--shadow-icon)] active:scale-95"
        >
          <ChevronLeft className="h-5 w-5 text-foreground" />
        </button>
        <h2 className={`flex-1 font-bold text-foreground ${large ? "text-[24px]" : "text-[17px]"}`}>
          {title}
        </h2>
        {right}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto flex flex-col">{children}</div>
      {footer && <div className="shrink-0 z-20">{footer}</div>}
      <NavigationBar onBack={onBack} />
    </div>
  );
}