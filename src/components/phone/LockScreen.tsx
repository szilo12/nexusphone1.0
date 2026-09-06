import React, { useEffect, useState, useRef } from "react";
import { Lock, Delete, ChevronUp, ChevronDown, Flashlight, Camera, ShieldAlert, Bell, LockOpen } from "lucide-react";
import cityBg from "@/assets/city-bg.jpg";
import { usePhone, useSetupStore, useMusicStore } from "@/phone/store";
import { getApp } from "@/phone/apps";
import { StatusBar } from "./StatusBar";
import { MediaNotificationCard } from "./MediaNotificationCard";
import type { PhoneNotification } from "@/phone/types";
import { fetchNui, isFiveMEnv } from "@/lib/nui";

export function LockScreen() {
  const {
    t,
    unlock,
    notifications,
    locale,
    openApp,
    notificationPrivacy,
    setPendingUnlockIntent,
    lockWallpaper,
    pinCode,
    dismissNotification,
  } = usePhone();
  const { currentTrack, isPlaying, isMediaActive, togglePlay, nextTrack, prevTrack } = useMusicStore();
  const { owner } = useSetupStore();
  const pinLength = Math.max(4, pinCode?.length ?? 4);

  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockoutTimer, setLockoutTimer] = useState(0);
  const [flashlightOn, setFlashlightOn] = useState(false);

  const toggleFlashlight = async () => {
    const next = !flashlightOn;
    if (isFiveMEnv()) {
      const response = await fetchNui<{ enabled?: boolean }>("toggleFlashlight", { toggled: next });
      setFlashlightOn(response?.enabled ?? next);
    } else {
      setFlashlightOn(next);
    }
  };
  const [clock, setClock] = useState({ time: "", date: "" });
  const [expandedGroup, setExpandedGroup] = useState<string | null>(null);

  // Drag UP gesture state
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startYRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const lastYRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      const localeMap: Record<string, string> = {
        hu: "hu-HU",
        en: "en-US",
        de: "de-DE",
        es: "es-ES",
        fr: "fr-FR",
        it: "it-IT",
        pl: "pl-PL",
        pt: "pt-PT",
        ro: "ro-RO",
        ru: "ru-RU",
        tr: "tr-TR",
        cs: "cs-CZ",
        sk: "sk-SK",
      };
      const lc = localeMap[locale] || "en-US";
      setClock({
        time: d.toLocaleTimeString(lc, { hour: "2-digit", minute: "2-digit" }),
        date: d.toLocaleDateString(lc, { weekday: "long", month: "long", day: "numeric" }),
      });
    };
    tick();
    const i = setInterval(tick, 10000);
    return () => clearInterval(i);
  }, [locale]);

  // Lockout countdown timer
  useEffect(() => {
    if (lockoutTimer <= 0) return;
    const interval = setInterval(() => {
      setLockoutTimer((prev) => {
        if (prev <= 1) {
          setAttempts(0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutTimer]);

  useEffect(() => {
    if (pin.length < pinLength) return;
    
    if (unlock(pin)) {
      setAttempts(0);
      setPin("");
      return;
    }

    // Wrong PIN
    const newAttempts = attempts + 1;
    setAttempts(newAttempts);
    setError(true);
    setPin("");

    if (newAttempts >= 3) {
      setLockoutTimer(30);
    }

    const to = setTimeout(() => setError(false), 1200);
    return () => clearTimeout(to);
  }, [pin, unlock, attempts, pinLength]);

  // Group notifications by appId
  const groupedNotifs = notifications.reduce((acc, n) => {
    if (!acc[n.appId]) acc[n.appId] = [];
    acc[n.appId].push(n);
    return acc;
  }, {} as Record<string, PhoneNotification[]>);

  const handleNotifClick = (n: PhoneNotification) => {
    dismissNotification(n.id);
    setPendingUnlockIntent({ appId: n.appId, payload: n.payload });
    setShowPin(true);
  };

  // Drag UP Handler for Swipe-to-Unlock
  const handlePointerDown = (e: React.PointerEvent) => {
    if (showPin) return; // Don't drag if PIN keypad is already up

    startYRef.current = e.clientY;
    startTimeRef.current = Date.now();
    lastYRef.current = e.clientY;
    lastTimeRef.current = Date.now();
    velocityRef.current = 0;

    const handlePointerMove = (moveEv: PointerEvent) => {
      if (startYRef.current === null) return;
      const currentY = moveEv.clientY;
      const now = Date.now();
      const dt = Math.max(1, now - lastTimeRef.current);
      
      velocityRef.current = (currentY - lastYRef.current) / dt;
      lastYRef.current = currentY;
      lastTimeRef.current = now;

      const dy = currentY - startYRef.current;
      // Only care about UPWARD dragging (negative dy)
      if (dy < 0) {
        setIsDragging(true);
        setDragY(dy);
      } else {
        setDragY(0);
      }
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);

      setIsDragging(false);

      if (startYRef.current !== null) {
        const totalDy = startYRef.current - lastYRef.current; // positive when dragged UP
        const velocity = velocityRef.current; // negative when moving UP fast

        // Thresholds: dragged UP >= 70px OR fast flick UP (velocity < -0.3)
        if (totalDy >= 70 || velocity < -0.3) {
          setShowPin(true);
        }
      }

      setDragY(0);
      startYRef.current = null;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: false });
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  };

  const lockContentTranslateY = showPin ? -200 : dragY;
  const lockContentOpacity = Math.max(0, 1 - Math.abs(dragY) / 220);

  return (
    <div
      onPointerDown={handlePointerDown}
      className={`relative flex h-full w-full flex-col overflow-hidden select-none transition-all touch-none ${
        flashlightOn ? "brightness-125" : ""
      }`}
    >
      <img src={lockWallpaper || cityBg} alt={t("lockWallpaperAlt") || "Zárolási képernyő háttér"} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,oklch(0.2_0.03_260/45%),oklch(0.15_0.03_260/75%))] backdrop-blur-[2px]" />

      <div className="relative z-10 flex h-full flex-col text-primary-foreground">
        <StatusBar className="text-primary-foreground" />

        {/* Lock Screen Header & Notifications Container (Animated on Drag UP) */}
        <div
          style={{
            transform: `translateY(${lockContentTranslateY}px)`,
            opacity: showPin ? 0 : lockContentOpacity,
          }}
          className={`flex-1 flex flex-col transition-all ${
            isDragging ? "transition-none" : "duration-200 ease-out"
          }`}
        >
          <div className="mt-5 flex flex-col items-center">
            <Lock className="mb-2 h-4 w-4 opacity-80" />
            <p className="text-[58px] font-semibold leading-none tracking-tight">{clock.time}</p>
            <p className="mt-1 text-[13px] capitalize opacity-85">{clock.date}</p>
            {owner && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[oklch(1_0_0/16%)] px-3 py-1 text-[12px] font-semibold backdrop-blur">
                <Lock className="h-3 w-3" /> {owner}
              </p>
            )}
          </div>

          {/* Now Playing Widget on Lock Screen */}
          {isMediaActive && currentTrack && (
            <div className="mx-4 mt-3" onClick={(e) => e.stopPropagation()}>
              <MediaNotificationCard
                variant="lockscreen"
                onOpenMusic={() => {
                  if (pinCode) {
                    setPendingUnlockIntent({ appId: "music" });
                    setShowPin(true);
                  } else {
                    unlock();
                    openApp("music");
                  }
                }}
              />
            </div>
          )}

          {!showPin && notificationPrivacy !== "never" && (
            <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto px-4 max-h-[290px] scrollbar-thin">
              {Object.keys(groupedNotifs).length === 0 ? (
                <div className="text-center py-6 text-white/50 text-[12px] font-medium">
                  {t("noNotifications") || "Nincsenek új értesítések"}
                </div>
              ) : (
                Object.entries(groupedNotifs).map(([appId, items]: [string, PhoneNotification[]]) => {
                  const first = items[0];
                  const isGrouped = items.length > 1;
                  const isExpanded = expandedGroup === appId;

                  const appObj = getApp(appId);
                  const GroupIcon = appObj?.icon ?? Bell;
                  const groupTile = first.tile ?? appObj?.tile ?? "bg-gradient-to-br from-app-blue to-app-sky";
                  const appName = appObj ? t(appObj.labelKey) : (appId.charAt(0).toUpperCase() + appId.slice(1));

                  return (
                    <div
                      key={appId}
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedGroup(isExpanded ? null : appId);
                      }}
                      className={`rounded-2xl border transition-all duration-200 backdrop-blur-xl overflow-hidden cursor-pointer select-none ${
                        isExpanded
                          ? "bg-white/20 border-white/30 shadow-2xl ring-1 ring-white/20"
                          : "bg-white/12 hover:bg-white/18 border-white/15 shadow-md hover:shadow-lg"
                      }`}
                    >
                      {/* Header / Main Card Summary */}
                      <div className="p-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className={`h-6 w-6 rounded-lg ${groupTile} flex items-center justify-center text-white shrink-0 shadow-sm`}>
                              <GroupIcon className="h-3.5 w-3.5" />
                            </div>
                            <span className="text-[12px] font-bold text-white tracking-wide truncate">
                              {appName}
                            </span>
                            {isGrouped && (
                              <span className="bg-white/25 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0">
                                {t("newNotificationsCount", { count: items.length }) || `${items.length} új`}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="text-[10px] text-white/70 font-medium">{first.time}</span>
                            <div className="text-white/70 hover:text-white p-0.5 rounded-md transition-colors">
                              {isExpanded ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4 opacity-70" />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Compact Preview when NOT expanded */}
                        {!isExpanded && (
                          <div className="mt-1.5 pl-8">
                            <p className="text-[13px] font-bold text-white truncate">{first.title}</p>
                            <p className="text-[12px] text-white/80 line-clamp-1">
                              {notificationPrivacy === "when_unlocked"
                                ? (t("lockedNotification") || "Új értesítés (Telefónia zárolva)")
                                : first.body}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* EXPANDED FULL DETAILS VIEW */}
                      {isExpanded && (
                        <div className="px-3 pb-3 pt-1 border-t border-white/15 space-y-2.5 animate-in fade-in duration-150">
                          <div className="space-y-2">
                            {items.map((n, idx) => {
                              const itemApp = getApp(n.appId);
                              const ItemIcon = itemApp?.icon ?? Bell;
                              const itemTile = n.tile ?? itemApp?.tile ?? "bg-app-blue";

                              return (
                                <div
                                  key={n.id || idx}
                                  className="bg-black/25 border border-white/10 rounded-xl p-2.5 backdrop-blur-sm"
                                >
                                  <div className="flex items-center justify-between gap-2 mb-1">
                                    <div className="flex items-center gap-1.5 min-w-0">
                                      {isGrouped && (
                                        <div className={`h-4 w-4 rounded-md ${itemTile} flex items-center justify-center text-white shrink-0`}>
                                          <ItemIcon className="h-2.5 w-2.5" />
                                        </div>
                                      )}
                                      <p className="text-[12px] font-bold text-white truncate">{n.title}</p>
                                    </div>
                                    <span className="text-[10px] text-white/60 shrink-0">{n.time}</span>
                                  </div>

                                  <p className="text-[12px] text-white/95 leading-relaxed break-words font-normal">
                                    {notificationPrivacy === "when_unlocked"
                                      ? (t("lockedNotification") || "Új értesítés (Telefónia zárolva)")
                                      : n.body}
                                  </p>

                                  {/* Direct action button */}
                                  <div className="mt-2 flex justify-end">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleNotifClick(n);
                                      }}
                                      className="bg-app-blue/90 hover:bg-app-blue text-white text-[11px] font-semibold px-2.5 py-1 rounded-lg flex items-center gap-1.5 active:scale-95 transition-all shadow-sm"
                                    >
                                      <LockOpen className="h-3 w-3" />
                                      <span>{t("unlockAndOpen") || "Feloldás és Megnyitás"}</span>
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Bottom Card Controls */}
                          <div className="flex items-center justify-between pt-0.5">
                            <span className="text-[10px] text-white/60 font-medium">
                              {items.length > 1
                                ? (t("viewNotifications", { count: items.length }) || `${items.length} értesítés megtekintése`)
                                : (t("viewDetails") || "Részletes nézet")}
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedGroup(null);
                              }}
                              className="text-[11px] font-medium text-white/80 hover:text-white px-2 py-0.5 rounded-lg bg-white/10 hover:bg-white/20 transition-all"
                            >
                              {t("collapse") || "Összecsukás"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Quick Action Buttons (Flashlight, Camera) & Bottom Swipe prompt */}
          <div className="mt-auto pb-4">
            <div className="mb-6 flex justify-between px-10">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void toggleFlashlight();
                }}
                className={`flex h-11 w-11 items-center justify-center rounded-full backdrop-blur transition-all active:scale-90 ${
                  flashlightOn ? "bg-amber-400 text-slate-900 shadow-lg shadow-amber-400/50" : "bg-[oklch(1_0_0/18%)] hover:bg-white/20"
                }`}
              >
                <Flashlight className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  unlock();
                  openApp("camera");
                }}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[oklch(1_0_0/18%)] hover:bg-white/20 backdrop-blur transition-all active:scale-90"
              >
                <Camera className="h-5 w-5" />
              </button>
            </div>

            {/* Animated Bottom Swipe-Up Prompt */}
            <div
              onClick={() => setShowPin(true)}
              className="flex w-full flex-col items-center justify-center gap-1.5 cursor-pointer py-2 group"
            >
              <ChevronUp className="h-5 w-5 animate-bounce text-white/90 drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)]" />
              <span className="text-[12px] font-semibold tracking-wide text-white/85 animate-pulse drop-shadow">
                {t("lockSwipeUp")}
              </span>
            </div>
          </div>
        </div>

        {/* PIN Pad Layer (Slides up smoothly) */}
        <div
          style={{
            transform: showPin ? "translateY(0%)" : "translateY(100%)",
          }}
          className="absolute inset-0 z-20 flex flex-col items-center justify-end pb-8 bg-slate-950/80 backdrop-blur-xl transition-transform duration-300 ease-out"
        >
          {lockoutTimer > 0 ? (
            <div className="flex flex-col items-center gap-2 bg-app-red/20 border border-app-red/50 p-4 rounded-2xl text-center backdrop-blur mb-8 mx-6">
              <ShieldAlert className="h-8 w-8 text-app-red animate-pulse" />
              <p className="text-[14px] font-bold text-app-red">{t("tooManyAttempts") || "Túl sok hibás próbálkozás!"}</p>
              <p className="text-[12px] text-white/90">
                {t("tryAgainInSeconds", { sec: lockoutTimer }) || `Próbáld újra ${lockoutTimer} másodperc múlva.`}
              </p>
            </div>
          ) : (
            <div className="w-full flex flex-col items-center px-6">
              <p className={`mb-3 text-[14px] font-medium transition-all ${error ? "text-app-red animate-bounce font-bold" : "text-white/90"}`}>
                {error
                  ? (t("wrongPinAttempts", { current: attempts, max: 3 }) || `Hibás PIN kód! (${attempts}/3 próbálkozás)`)
                  : t("enterPin")}
              </p>

              {/* PIN Dots */}
              <div className={`mb-6 flex gap-3.5 ${error ? "animate-shake" : ""}`}>
                {Array.from({ length: pinLength }).map((_, i) => (
                  <span
                    key={i}
                    className={`h-3.5 w-3.5 rounded-full transition-all duration-150 ${
                      i < pin.length
                        ? "bg-white scale-125 shadow-[0_0_8px_rgba(255,255,255,0.8)]"
                        : "bg-white/30"
                    }`}
                  />
                ))}
              </div>

              {/* Keypad */}
              <div className="grid grid-cols-3 gap-4 mb-6">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((k) => (
                  <button
                    key={k}
                    type="button"
                    disabled={lockoutTimer > 0}
                    onClick={() => setPin((p) => p + k)}
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-white/15 text-[24px] font-semibold text-white backdrop-blur hover:bg-white/25 active:scale-90 transition-all disabled:opacity-30"
                  >
                    {k}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setShowPin(false);
                    setPin("");
                  }}
                  className="flex h-16 w-16 items-center justify-center rounded-full text-[13px] font-semibold text-white/80 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
                >
                  {t("cancel") || "Mégse"}
                </button>
                <button
                  type="button"
                  disabled={lockoutTimer > 0}
                  onClick={() => setPin((p) => p + "0")}
                  className="flex h-16 w-16 items-center justify-center rounded-full bg-white/15 text-[24px] font-semibold text-white backdrop-blur hover:bg-white/25 active:scale-90 transition-all disabled:opacity-30"
                >
                  0
                </button>
                <button
                  type="button"
                  aria-label={t("delete")}
                  disabled={lockoutTimer > 0}
                  onClick={() => setPin((p) => p.slice(0, -1))}
                  className="flex h-16 w-16 items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 active:scale-90 transition-all disabled:opacity-30"
                >
                  <Delete className="h-6 w-6" />
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setShowPin(false);
              setPin("");
            }}
            className="flex items-center gap-1 text-[12px] font-medium text-white/60 hover:text-white transition-colors py-1"
          >
            <ChevronUp className="h-4 w-4 rotate-180" />
            <span>{t("backToScreen") || "Vissza a képernyőre"}</span>
          </button>
        </div>

        {/* Animated Bottom Home Handle Bar */}
        <div className="relative z-30 mx-auto mb-2 h-1.5 w-36 shrink-0 rounded-full bg-white/80 shadow-[0_0_10px_rgba(255,255,255,0.6)] animate-pulse transition-transform active:scale-95" />
      </div>
    </div>
  );
}
