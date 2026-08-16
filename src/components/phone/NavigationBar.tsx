import type React from "react";
import { useState, useRef, useEffect, MouseEvent } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ChevronLeft,
  ChevronUp,
  Circle,
  Menu,
  X,
  Trash2,
  ExternalLink,
  Layers,
  MessageSquare,
  PhoneCall,
  Camera,
  Settings,
  Landmark,
  MapPin,
  Notebook,
  Calendar as CalendarIcon,
  Car,
  ShieldAlert,
  Briefcase,
  Wallet,
  Wifi,
  Bluetooth,
  BatteryCharging,
  Send,
  User,
  CheckCircle,
} from "lucide-react";
import { getFrame } from "@/phone/frames";
import { getApp } from "@/phone/apps";
import { usePhone } from "@/phone/store";
import { PreviewProvider, useIsPreview } from "@/phone/previewContext";

/** a telefonképernyő valós méretei, ekkora vászonra rendereljük az élő előnézetet */
const PREVIEW_BASE_WIDTH = 390;
const PREVIEW_BASE_HEIGHT = 678;
const PREVIEW_SCALE = 214 / PREVIEW_BASE_WIDTH;

function AppPreviewContent({ appId }: { appId: string }) {
  const { recentPayloads, t } = usePhone();
  const app = getApp(appId);
  const Screen = app?.screen;

  // Nincs saját képernyő (pl. külső app): egyszerű jelzés
  if (!Screen) {
    return (
      <div className="flex h-full w-full select-none items-center justify-center bg-slate-900/90">
        <div className="flex flex-col items-center gap-2 text-slate-300">
          <Layers className="h-5 w-5" />
          <span className="text-[9px] font-medium">{t("backgroundProcess") || "Background process"}</span>
        </div>
      </div>
    );
  }

  // Valódi alkalmazás kicsinyítve, a legutóbbi állapotával
  return (
    <div className="relative h-full w-full overflow-hidden bg-background">
      <div
        className="pointer-events-none absolute left-0 top-0 origin-top-left select-none"
        style={{
          width: PREVIEW_BASE_WIDTH,
          height: PREVIEW_BASE_HEIGHT,
          transform: `scale(${PREVIEW_SCALE})`,
        }}
        aria-hidden
      >
        <PreviewProvider payload={recentPayloads?.[appId] ?? null}>
          <Screen onBack={() => {}} />
        </PreviewProvider>
      </div>
    </div>
  );
}


const CARD_WIDTH = 214;
const CARD_HEIGHT = 372;
/** oldalsó kártyák vízszintes eltolása */
const SIDE_SHIFT = 132;

/**
 * Egyetlen kártya a 3D-s alkalmazásváltóban.
 * A középső (aktív) kártya pontosan felénk néz (rotateY = 0),
 * a szomszédos kártyák hátrébb és elforgatva helyezkednek el.
 */
function RecentAppCard({
  appId,
  offset,
  isRunning,
  onFocus,
  onOpen,
  onRemove,
  t,
}: {
  appId: string;
  /** távolság a középponttól (0 = szemben velünk) */
  offset: number;
  isRunning: boolean;
  onFocus: () => void;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
  t: (key: string) => string;
  key?: React.Key;
}) {
  const app = getApp(appId);
  const movedRef = useRef(false);

  if (!app) return null;
  const Icon = app.icon;
  const label = t(app.labelKey);
  const isCenter = offset === 0;
  const abs = Math.abs(offset);
  const dir = Math.sign(offset);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.7, y: 60, rotateY: dir * 45 }}
      animate={{
        opacity: abs > 2 ? 0 : 1 - abs * 0.28,
        x: dir * (SIDE_SHIFT * abs + (abs > 1 ? 26 * (abs - 1) : 0)),
        y: abs * 12,
        z: -abs * 190,
        rotateY: dir * (abs === 0 ? 0 : 42 - (abs - 1) * 8),
        scale: 1 - abs * 0.08,
        filter: `blur(${abs * 1.4}px) brightness(${1 - abs * 0.18})`,
      }}
      exit={{ opacity: 0, y: -460, scale: 0.5, rotateX: 22 }}
      transition={{ type: "spring", stiffness: 260, damping: 30, mass: 0.8 }}
      drag={isCenter ? "y" : false}
      dragDirectionLock
      dragConstraints={{ top: -340, bottom: 0 }}
      dragElastic={{ top: 0.55, bottom: 0 }}
      onDragStart={() => {
        movedRef.current = true;
      }}
      onDragEnd={(_, info) => {
        if (info.offset.y < -80 || info.velocity.y < -480) onRemove(appId);
        setTimeout(() => {
          movedRef.current = false;
        }, 60);
      }}
      onClick={() => {
        if (movedRef.current) return;
        if (isCenter) onOpen(appId);
        else onFocus();
      }}
      whileHover={isCenter ? { scale: 1.02 } : undefined}
      whileTap={{ scale: isCenter ? 0.98 : 0.94 }}
      style={{
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        transformStyle: "preserve-3d",
        zIndex: 20 - abs,
        pointerEvents: abs > 2 ? "none" : "auto",
      }}
      className={`absolute left-1/2 top-1/2 -ml-[107px] -mt-[186px] flex flex-col overflow-hidden rounded-[28px] border bg-gradient-to-b from-card/95 to-background/95 shadow-2xl backdrop-blur-2xl ${
        isCenter
          ? "cursor-pointer touch-none border-app-blue/50 shadow-app-blue/20 ring-2 ring-app-blue/40"
          : "cursor-pointer border-white/10 shadow-black/50"
      }`}
    >
      {/* App fejléc */}
      <div className="flex items-center justify-between gap-2 border-b border-border/40 bg-muted/50 px-3 py-2.5">
        <div className="flex items-center gap-2 truncate">
          <div
            className={`flex h-7 w-7 items-center justify-center rounded-xl ${app.tile} shadow-md`}
          >
            <Icon className="h-4 w-4 text-white" />
          </div>
          <span className="truncate text-[13px] font-semibold text-foreground">{label}</span>
        </div>
        {isRunning && (
          <span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-app-green" />
        )}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(appId);
          }}
          className="rounded-full bg-background/70 p-1.5 text-muted-foreground transition-all hover:bg-app-red hover:text-white active:scale-90"
          title={t("close") || "Close"}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Élő előnézet */}
      <div className="relative flex flex-1 flex-col overflow-hidden">
        <AppPreviewContent appId={appId} />
        {!isCenter && <div className="absolute inset-0 bg-background/25" />}
      </div>

      {/* Felhúzás jelző csak a szemben lévő kártyán */}
      <AnimatePresence>
        {isCenter && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="flex items-center justify-center gap-1.5 border-t border-white/10 bg-black/40 py-2 text-[9px] font-semibold uppercase tracking-wider text-white/70"
          >
            <ChevronUp className="h-3 w-3 animate-bounce stroke-[3] text-app-blue" />
            <span>{t("swipeUpToClose") || "Swipe up to close"}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function NavigationBar({ onBack }: { onBack?: () => void }) {
  const isPreview = useIsPreview();
  const {
    frameId,
    currentApp,
    openApp,
    closeApp,
    recentApps,
    removeRecentApp,
    closeAllApps,
    t,
  } = usePhone();

  const [showRecents, setShowRecents] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const spec = getFrame(frameId);
  const isApple = spec.brand === "Apple";

  useEffect(() => {
    if (showRecents) setActiveIndex(0);
  }, [showRecents]);

  // ha kártya tűnik el, ne mutasson a lista végén túlra
  useEffect(() => {
    setActiveIndex((i) => Math.max(0, Math.min(i, recentApps.length - 1)));
  }, [recentApps.length]);

  const step = (delta: number) =>
    setActiveIndex((i) => Math.max(0, Math.min(i + delta, recentApps.length - 1)));

  // billentyűzetes lapozás, amíg nyitva az alkalmazásváltó
  useEffect(() => {
    if (!showRecents) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
      if (e.key === "Escape") setShowRecents(false);
      if (e.key === "Enter" && recentApps[activeIndex]) {
        setShowRecents(false);
        openApp(recentApps[activeIndex]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showRecents, activeIndex, recentApps, openApp]);

  const handleHome = () => {
    setShowRecents(false);
    closeApp();
  };

  const handleBack = () => {
    if (showRecents) {
      setShowRecents(false);
      return;
    }
    if (onBack) {
      onBack();
    } else if (currentApp) {
      closeApp();
    }
  };

  const handleRecentsToggle = () => {
    setShowRecents((v) => !v);
  };

  // Az alkalmazásváltó előnézetében nem rajzoljuk újra a navigációs sávot
  if (isPreview) return null;

  return (
    <>
      {/* Bottom Navigation Control Bar */}
      <div className="relative z-40 w-full shrink-0 select-none">
        {isApple ? (
          /* iPhone Home Indicator Pill */
          <div className="flex h-6 w-full items-center justify-center pb-1">
            <button
              type="button"
              onClick={handleHome}
              onContextMenu={(e) => {
                e.preventDefault();
                handleRecentsToggle();
              }}
              title={t("homeLongPress") || "Home / Long press: App Switcher"}
              className="group relative flex h-full w-full cursor-pointer items-center justify-center py-1"
            >
              <span className="h-1.5 w-32 rounded-full bg-foreground/35 shadow-sm transition-all group-hover:bg-foreground/60 group-active:scale-95 group-active:bg-foreground/80" />
            </button>
          </div>
        ) : (
          /* Samsung / Android 3-Button Navigation Bar */
          <div className="flex h-9 w-full items-center justify-around border-t border-border/30 bg-background/85 px-6 pb-0.5 backdrop-blur-md">
            <button
              type="button"
              onClick={handleRecentsToggle}
              title={t("recentApps") || "Recent Apps"}
              className="flex h-7 w-12 items-center justify-center rounded-xl text-foreground/80 transition-all hover:bg-muted/60 active:scale-90"
            >
              <div className="flex items-center gap-1">
                <span className="h-4 w-0.5 rounded-full bg-current" />
                <span className="h-4 w-0.5 rounded-full bg-current" />
                <span className="h-4 w-0.5 rounded-full bg-current" />
              </div>
            </button>

            <button
              type="button"
              onClick={handleHome}
              title={t("homeScreen") || "Home"}
              className="flex h-7 w-12 items-center justify-center rounded-xl text-foreground/80 transition-all hover:bg-muted/60 active:scale-90"
            >
              <Circle className="h-4 w-4 stroke-[2.5]" />
            </button>

            <button
              type="button"
              onClick={handleBack}
              title={t("back") || "Back"}
              className="flex h-7 w-12 items-center justify-center rounded-xl text-foreground/80 transition-all hover:bg-muted/60 active:scale-90"
            >
              <ChevronLeft className="h-5 w-5 stroke-[2.5]" />
            </button>
          </div>
        )}
      </div>

      {/* Alkalmazásváltó (3D kártyaváltó) */}
      <AnimatePresence>
        {showRecents && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onPointerMove={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
            className="absolute inset-0 z-[60] flex select-none flex-col overflow-hidden bg-background/80 p-4 pt-10 backdrop-blur-2xl"
          >
            {/* Fejléc */}
            <div className="mb-1 flex items-center justify-between px-2">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-app-blue/20 font-bold text-app-blue">
                  <Layers className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-[16px] font-bold leading-none text-foreground">
                    {t("recentApps") || "Recent Apps"}
                  </h3>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {t("recentsHint") || "Swipe horizontally to switch, up to close"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRecents(false)}
                className="rounded-full bg-muted p-2 text-muted-foreground transition-transform hover:bg-muted/80 hover:text-foreground active:scale-90"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {recentApps.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted/60 text-muted-foreground shadow-inner">
                  <Layers className="h-8 w-8 opacity-40" />
                </div>
                <p className="text-[14px] font-semibold text-muted-foreground">
                  {t("noOpenApps") || "No open apps"}
                </p>
              </div>
            ) : (
              <div className="relative flex flex-1 items-center justify-center">
                {/* 3D színpad */}
                <motion.div
                  drag="x"
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.16}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -50 || info.velocity.x < -420) step(1);
                    else if (info.offset.x > 50 || info.velocity.x > 420) step(-1);
                  }}
                  className="relative h-full w-full"
                  style={{ perspective: 1150, perspectiveOrigin: "50% 45%" }}
                >
                  <AnimatePresence mode="popLayout">
                    {recentApps.map((appId, i) => (
                      <RecentAppCard
                        key={`recent-card-${appId}`}
                        appId={appId}
                        offset={i - activeIndex}
                        isRunning={currentApp === appId}
                        onFocus={() => setActiveIndex(i)}
                        onOpen={(id) => {
                          setShowRecents(false);
                          openApp(id);
                        }}
                        onRemove={(id) => removeRecentApp(id)}
                        t={t}
                      />
                    ))}
                  </AnimatePresence>
                </motion.div>

                {/* Lapozó gombok */}
                {recentApps.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => step(-1)}
                      disabled={activeIndex === 0}
                      className="absolute left-0 top-1/2 z-30 -translate-y-1/2 rounded-full border border-border/50 bg-background/80 p-2 text-foreground shadow-lg backdrop-blur-md transition-all hover:bg-muted active:scale-90 disabled:opacity-30"
                      title={t("previous") || "Previous"}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => step(1)}
                      disabled={activeIndex >= recentApps.length - 1}
                      className="absolute right-0 top-1/2 z-30 -translate-y-1/2 rounded-full border border-border/50 bg-background/80 p-2 text-foreground shadow-lg backdrop-blur-md transition-all hover:bg-muted active:scale-90 disabled:opacity-30"
                      title={t("next") || "Next"}
                    >
                      <ChevronLeft className="h-4 w-4 rotate-180" />
                    </button>
                  </>
                )}
              </div>
            )}

            {/* Lapozó pontok */}
            {recentApps.length > 1 && (
              <div className="flex items-center justify-center gap-1.5 pb-2">
                {recentApps.map((appId, i) => (
                  <button
                    key={`dot-${appId}`}
                    type="button"
                    onClick={() => setActiveIndex(i)}
                    className={`h-1.5 rounded-full transition-all ${
                      i === activeIndex
                        ? "w-5 bg-app-blue"
                        : "w-1.5 bg-foreground/25 hover:bg-foreground/50"
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Összes bezárása */}
            {recentApps.length > 0 && (
              <div className="flex justify-center border-t border-border/30 pb-2 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    closeAllApps();
                    setShowRecents(false);
                  }}
                  className="flex items-center gap-2 rounded-full border border-border/50 bg-muted/90 px-6 py-2.5 text-[13px] font-bold text-foreground shadow-md transition-all hover:bg-app-red hover:text-white active:scale-95"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>{t("closeAll") || "Close All"}</span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}


