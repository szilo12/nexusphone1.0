import type { PointerEvent, MouseEvent } from "react";
import { Minus } from "lucide-react";
import type { PhoneApp } from "@/phone/apps";
import { usePhone } from "@/phone/store";

export function AppIcon({
  app,
  onOpen,
  badge = 0,
  isEditing = false,
  isDragging = false,
  isPlaceholder = false,
  onRemove,
  onPressStart,
}: {
  key?: string | number;
  app: PhoneApp;
  onOpen?: ((id: string) => void) | undefined;
  badge?: number;
  isEditing?: boolean;
  isDragging?: boolean;
  isPlaceholder?: boolean;
  onRemove?: ((id: string) => void) | undefined;
  onPressStart?: ((app: PhoneApp, rect: DOMRect, point: { x: number; y: number }) => void) | undefined;
}) {
  const Icon = app.icon;
  const { t } = usePhone();
  const label = t(app.labelKey);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // Only trigger if primary click / touch
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const point = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onPressStart?.(app, rect, point);
  };

  const handleClick = (e: MouseEvent) => {
    // When drag handling is enabled, HomeScreen decides whether this gesture
    // was a tap or a drag on pointer-up. Opening here as well could launch the
    // app immediately after it had just been repositioned.
    if (isEditing || onPressStart) return;
    onOpen?.(app.id);
  };

  if (isPlaceholder) {
    return (
      <div className="flex w-full flex-col items-center gap-1.5 opacity-30">
        <div className="flex h-14 w-14 items-center justify-center rounded-[1.15rem] border-2 border-dashed border-app-blue/60 bg-app-blue/10" />
        <span className="h-3 w-12 rounded bg-muted-foreground/20" />
      </div>
    );
  }

  return (
    <div
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      className={`group relative flex w-full flex-col items-center gap-1.5 outline-none cursor-pointer select-none transition-transform duration-150 ${
        isEditing ? "animate-jiggle" : ""
      } ${isDragging ? "scale-95 opacity-20" : "active:scale-90"}`}
      aria-label={label}
    >
      <span className="relative">
        <span
          className={`flex h-14 w-14 items-center justify-center rounded-[1.15rem] ${app.tile} shadow-[var(--shadow-icon)] ring-1 ring-inset ring-primary-foreground/15 transition-transform duration-200 active:scale-90`}
        >
          <Icon className={`h-7 w-7 ${app.iconClass ?? "text-foreground"}`} strokeWidth={2.1} />
          <span className="pointer-events-none absolute inset-0 rounded-[1.15rem] bg-[linear-gradient(160deg,oklch(1_0_0/28%),transparent_55%)]" />
        </span>

        {/* Eltávolítás gomb szerkesztési módban */}
        {isEditing && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove?.(app.id);
            }}
            className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-app-red text-white shadow-md ring-2 ring-background hover:scale-110 active:scale-95 transition-transform"
            title="Eltávolítás"
          >
            <Minus className="h-3.5 w-3.5 stroke-[3]" />
          </button>
        )}

        {/* Értesítési jelvény */}
        {!isEditing && badge > 0 && (
          <span className="absolute -right-1 -top-1 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-app-red px-1.5 text-[10px] font-bold text-white shadow-md ring-2 ring-background animate-in zoom-in-75 duration-200">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </span>
      <span className="text-[11px] font-medium leading-tight text-foreground/85 text-center truncate max-w-full">
        {label}
      </span>
    </div>
  );
}
