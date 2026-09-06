import React, { useState, useRef, useEffect } from "react";
import {
  X,
  Wifi,
  Signal,
  Bluetooth,
  Flashlight,
  Moon,
  Bell,
  BellOff,
  Plane,
  Volume2,
  VolumeX,
  Vibrate,
  Sun,
  Share2,
  ChevronDown,
  ChevronUp,
  Trash2,
  Send,
  CornerUpLeft,
  Check,
} from "lucide-react";
import { usePhone, useMusicStore } from "@/phone/store";
import type { PhoneNotification } from "@/phone/types";
import { getApp } from "@/phone/apps";
import { MediaNotificationCard } from "./MediaNotificationCard";
import { fetchNui, isFiveMEnv } from "@/lib/nui";

interface NotificationCenterProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}

const COMPACT_H = 430;
const EXPANDED_H = 590;

const getMessageLines = (notification: PhoneNotification) => {
  const raw = notification.payload?.messageLines;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((line: any) => ({
      id: line?.id ? String(line.id) : undefined,
      text: String(line?.text ?? line?.body ?? "").trim(),
      time: line?.time ? String(line.time) : undefined,
    }))
    .filter((line: { text: string }) => line.text.length > 0);
};

interface NotificationItemProps {
  key?: string;
  notification: PhoneNotification;
  onDismiss: (id: string) => void;
  onClick: (n: PhoneNotification) => void;
  onReply: (n: PhoneNotification, replyText: string) => void;
}

function NotificationItem({ notification, onDismiss, onClick, onReply }: NotificationItemProps) {
  const { t } = usePhone();
  const [swipeX, setSwipeX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [replyInput, setReplyInput] = useState("");
  const [sentSuccess, setSentSuccess] = useState(false);

  const startXRef = useRef<number | null>(null);
  const startYRef = useRef<number | null>(null);
  const swipeXRef = useRef<number>(0);
  const isDraggingXRef = useRef<boolean>(false);

  const isMessageApp =
    notification.appId === "messages" ||
    notification.appId === "chat" ||
    notification.appId === "SMS" ||
    Boolean(notification.payload?.convId) ||
    Boolean(notification.payload?.number);
  const messageLines = isMessageApp ? getMessageLines(notification) : [];
  const visibleMessageLines = messageLines.slice(-4);
  const hiddenMessageCount = Math.max(0, messageLines.length - visibleMessageLines.length);

  const appObj = getApp(notification.appId);
  const AppIcon = appObj?.icon ?? Bell;
  const tileClass = notification.tile ?? appObj?.tile ?? "bg-app-blue";

  const handlePointerDown = (e: React.PointerEvent) => {
    // Only capture horizontal gestures if not typing in reply field
    if (isReplying) return;

    startXRef.current = e.clientX;
    startYRef.current = e.clientY;
    swipeXRef.current = 0;
    isDraggingXRef.current = false;

    const handlePointerMove = (moveEv: PointerEvent) => {
      if (startXRef.current === null || startYRef.current === null) return;
      const dx = moveEv.clientX - startXRef.current;
      const dy = moveEv.clientY - startYRef.current;

      // Lock to horizontal dragging if dx > dy and movement > 6px
      if (!isDraggingXRef.current) {
        if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
          isDraggingXRef.current = true;
          setIsSwiping(true);
        } else if (Math.abs(dy) > 6) {
          // Vertical scroll, ignore horizontal swipe
          return;
        }
      }

      if (isDraggingXRef.current) {
        swipeXRef.current = dx;
        setSwipeX(dx);
      }
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);

      const finalDx = swipeXRef.current;
      setIsSwiping(false);
      setSwipeX(0);

      startXRef.current = null;
      startYRef.current = null;

      if (isDraggingXRef.current) {
        isDraggingXRef.current = false;

        if (finalDx > 85) {
          // Swiped Right -> Delete notification
          onDismiss(notification.id);
        } else if (finalDx < -65) {
          // Swiped Left
          if (isMessageApp) {
            // Open inline reply field
            setIsReplying(true);
          } else {
            // Delete generic notification on left swipe
            onDismiss(notification.id);
          }
        }
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: false });
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  };

  const handleSendReply = () => {
    if (!replyInput.trim()) return;
    setSentSuccess(true);
    onReply(notification, replyInput.trim());

    setTimeout(() => {
      setSentSuccess(false);
      setIsReplying(false);
      setReplyInput("");
      onDismiss(notification.id);
    }, 500);
  };

  return (
    <div className="relative overflow-hidden rounded-2xl select-none my-1">
      {/* Background action layers behind card */}
      <div className="absolute inset-0 flex items-center justify-between px-4 text-xs font-semibold">
        {/* Left background: revealed when swiping RIGHT (Delete) */}
        <div
          onClick={() => onDismiss(notification.id)}
          className={`flex items-center gap-1.5 text-rose-300 cursor-pointer transition-opacity ${
            swipeX > 10 ? "opacity-100" : "opacity-0"
          }`}
        >
          <Trash2 className="h-4 w-4 text-rose-400" />
          <span>{t("delete") || "Delete"}</span>
        </div>

        {/* Right background: revealed when swiping LEFT (Reply for Messages, Delete for others) */}
        <div
          onClick={() => {
            if (isMessageApp) setIsReplying(true);
            else onDismiss(notification.id);
          }}
          className={`flex items-center gap-1.5 cursor-pointer ml-auto transition-opacity ${
            swipeX < -10 ? "opacity-100" : "opacity-0"
          } ${isMessageApp ? "text-app-sky" : "text-rose-300"}`}
        >
          {isMessageApp ? (
            <>
              <span>{t("reply") || "Reply"}</span>
              <CornerUpLeft className="h-4 w-4 text-app-sky" />
            </>
          ) : (
            <>
              <span>{t("delete") || "Delete"}</span>
              <Trash2 className="h-4 w-4 text-rose-400" />
            </>
          )}
        </div>
      </div>

      {/* Foreground Notification Card */}
      <div
        onPointerDown={handlePointerDown}
        style={{
          transform: `translateX(${swipeX}px)`,
        }}
        className={`relative z-10 bg-white/10 border border-white/5 p-3 rounded-2xl backdrop-blur-md transition-all ${
          isSwiping ? "transition-none" : "transition-transform duration-200 ease-out"
        } ${isReplying ? "ring-2 ring-app-sky/50 bg-white/15" : "hover:bg-white/15"}`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 h-8 w-8 shrink-0 rounded-xl flex items-center justify-center text-white shadow-sm ${tileClass}`}
          >
            <AppIcon className="h-4 w-4 text-white" />
          </div>

          <div
            onClick={() => {
              if (!isSwiping) onClick(notification);
            }}
            className="min-w-0 flex-1 cursor-pointer"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-[13px] font-bold text-white truncate">{notification.title}</p>
              <span className="text-[10px] text-white/60 shrink-0">{notification.time}</span>
            </div>
            {visibleMessageLines.length > 0 ? (
              <div className="mt-1 space-y-0.5">
                {hiddenMessageCount > 0 && (
                  <p className="text-[10px] text-white/45">+{hiddenMessageCount} korábbi üzenet</p>
                )}
                {visibleMessageLines.map((line, index) => (
                  <div key={line.id || `${line.time || "msg"}-${index}`} className="flex items-start gap-2 text-[12px] leading-[1.35] text-white/85">
                    <span className="min-w-0 flex-1 break-words">{line.text}</span>
                    {line.time && <span className="shrink-0 pt-[1px] text-[9px] text-white/35">{line.time}</span>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-white/80 line-clamp-2 mt-0.5">{notification.body}</p>
            )}
          </div>

          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onDismiss(notification.id)}
            className="text-white/50 hover:text-white p-1 rounded-lg hover:bg-white/10"
            title={t("delete") || "Delete"}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Inline Message Reply Box */}
        {isReplying && (
          <div
            className="mt-3 pt-2.5 border-t border-white/15 flex flex-col gap-2"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold text-app-sky">
              <div className="flex items-center gap-1.5">
                <CornerUpLeft className="h-3.5 w-3.5" />
                <span>{t("replyTo", { name: notification.title }) || `Reply to: ${notification.title}`}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsReplying(false)}
                className="text-white/60 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                autoFocus
                value={replyInput}
                onChange={(e) => setReplyInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSendReply();
                  if (e.key === "Escape") setIsReplying(false);
                }}
                placeholder={t("writeReplyPlaceholder") || "Write a reply..."}
                className="flex-1 bg-black/40 border border-white/20 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-app-sky"
              />
              <button
                type="button"
                onClick={handleSendReply}
                disabled={!replyInput.trim()}
                className="bg-app-blue text-white p-2 rounded-xl disabled:opacity-40 active:scale-95 transition-all flex items-center justify-center shrink-0"
                title={t("send") || "Send"}
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>

            {sentSuccess && (
              <div className="flex items-center gap-1 text-[11px] text-emerald-400 font-medium animate-in fade-in">
                <Check className="h-3.5 w-3.5" />
                <span>{t("replySent") || "Reply sent!"}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function NotificationCenter({ open, onOpen, onClose }: NotificationCenterProps) {
  const {
    t,
    notifications,
    dismissNotification,
    clearNotifications,
    openApp,
    locked,
    setPendingUnlockIntent,
    dark,
    setDark,
    airplaneMode,
    setAirplaneMode,
    dndMode,
    setDndMode,
    soundMode,
    setSoundMode,
    brightness,
    setBrightness,
    nexusShare,
    setNexusShare,
    sendMessage,
    startConversation,
    conversations,
  } = usePhone();

  const [wifi, setWifi] = useState(true);
  const [cellular, setCellular] = useState(true);
  const [bluetooth, setBluetooth] = useState(false);
  const [flashlight, setFlashlight] = useState(false);

  const toggleFlashlight = async () => {
    const next = !flashlight;
    if (isFiveMEnv()) {
      const response = await fetchNui<{ enabled?: boolean }>("toggleFlashlight", { toggled: next });
      setFlashlight(response?.enabled ?? next);
    } else {
      setFlashlight(next);
    }
  };

  // Stage: 1 = Compact, 2 = Expanded
  const [stage, setStage] = useState<1 | 2>(1);

  // Dragging height state
  const [isDragging, setIsDragging] = useState(false);
  const [currentPullH, setCurrentPullH] = useState<number | null>(null);

  const startYRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const startHRef = useRef<number>(0);
  const currentPullHRef = useRef<number>(0);
  const lastYRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const lastVelocityRef = useRef<number>(0);

  useEffect(() => {
    if (!open && !isDragging) {
      setStage(1);
    }
  }, [open, isDragging]);

  const handleDragStart = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const clientY = e.clientY;
    const now = Date.now();

    startYRef.current = clientY;
    startTimeRef.current = now;
    lastYRef.current = clientY;
    lastTimeRef.current = now;
    lastVelocityRef.current = 0;

    const startH = open ? (stage === 2 ? EXPANDED_H : COMPACT_H) : 0;
    startHRef.current = startH;
    currentPullHRef.current = startH;

    setIsDragging(true);
    setCurrentPullH(startH);

    const handlePointerMove = (moveEv: PointerEvent) => {
      if (startYRef.current === null) return;
      const currentTime = Date.now();
      const currentY = moveEv.clientY;
      const deltaY = currentY - startYRef.current;

      const timeDelta = currentTime - lastTimeRef.current;
      if (timeDelta > 0) {
        lastVelocityRef.current = (currentY - lastYRef.current) / timeDelta;
        lastYRef.current = currentY;
        lastTimeRef.current = currentTime;
      }

      const newH = Math.max(0, Math.min(EXPANDED_H + 40, startHRef.current + deltaY));
      currentPullHRef.current = newH;
      setCurrentPullH(newH);

      // Switch stage preview dynamically
      if (newH > 420) {
        setStage(2);
      } else if (newH < 380) {
        setStage(1);
      }
    };

    const handlePointerUp = () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);

      setIsDragging(false);

      const now = Date.now();
      const startH = startHRef.current;
      const totalDeltaY = startYRef.current !== null ? lastYRef.current - startYRef.current : 0;
      const totalElapsed = Math.max(1, now - (startTimeRef.current || now));
      const overallVelocity = totalDeltaY / totalElapsed;

      const velocity = Math.abs(lastVelocityRef.current) > 0.05 ? lastVelocityRef.current : overallVelocity;

      setCurrentPullH(null);
      startYRef.current = null;

      if (startH === 0) {
        // Pulling DOWN from completely closed
        // Distance threshold: must pull down >= 75px OR velocity >= 0.35 px/ms
        const distancePassed = totalDeltaY >= 75;
        const velocityPassed = velocity >= 0.35 && totalDeltaY > 20;

        if (!distancePassed && !velocityPassed) {
          // Did not reach distance or velocity threshold -> SNAP BACK TO CLOSED
          onClose();
          setStage(1);
        } else {
          // Threshold passed -> Commit to open
          if (totalDeltaY > 320 || velocity > 0.85) {
            setStage(2);
            onOpen();
          } else {
            setStage(1);
            onOpen();
          }
        }
      } else if (startH === COMPACT_H) {
        // Dragging from COMPACT (Stage 1)
        if (totalDeltaY < 0) {
          // Dragging UP towards closed
          if (totalDeltaY < -90 || velocity < -0.35) {
            onClose();
          } else {
            setStage(1);
            onOpen();
          }
        } else {
          // Dragging DOWN towards Expanded
          if (totalDeltaY > 100 || velocity > 0.35) {
            setStage(2);
            onOpen();
          } else {
            setStage(1);
            onOpen();
          }
        }
      } else {
        // Dragging from EXPANDED (Stage 2)
        if (totalDeltaY < 0) {
          // Dragging UP
          if (totalDeltaY < -240 || velocity < -0.8) {
            onClose();
          } else if (totalDeltaY < -100 || velocity < -0.35) {
            setStage(1);
            onOpen();
          } else {
            setStage(2);
            onOpen();
          }
        } else {
          setStage(2);
          onOpen();
        }
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: false });
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
  };

  const cycleSoundMode = () => {
    if (soundMode === "ring") setSoundMode("vibrate");
    else if (soundMode === "vibrate") setSoundMode("silent");
    else setSoundMode("ring");
  };

  const SoundIcon = soundMode === "ring" ? Volume2 : soundMode === "vibrate" ? Vibrate : VolumeX;

  const handleNotificationClick = (n: PhoneNotification) => {
    dismissNotification(n.id);
    if (locked) {
      setPendingUnlockIntent({ appId: n.appId, payload: n.payload });
      onClose();
    } else {
      openApp(n.appId, n.payload);
      onClose();
    }
  };

  const handleReplyToNotification = (n: PhoneNotification, replyText: string) => {
    let convId = n.payload?.convId;
    if (!convId) {
      const match = conversations.find(
        (c) =>
          c.id === n.payload?.convId ||
          c.number === n.payload?.number ||
          c.name.toLowerCase() === n.title.toLowerCase() ||
          c.number === n.title,
      );
      if (match) convId = match.id;
    }

    if (convId) {
      sendMessage(convId, replyText);
    } else {
      const targetNum = n.payload?.number || n.title;
      startConversation(targetNum, replyText);
    }
  };

  const handleOpenMusic = () => {
    if (locked) {
      setPendingUnlockIntent({ appId: "music" });
      onClose();
    } else {
      openApp("music");
      onClose();
    }
  };

  const targetPanelH = stage === 2 ? EXPANDED_H : COMPACT_H;
  const effectiveH =
    isDragging && currentPullH !== null ? currentPullH : open ? targetPanelH : 0;

  const translateY = Math.min(0, effectiveH - targetPanelH);
  const backdropOpacity = Math.min(1, effectiveH / 220) * 0.55;

  return (
    <>
      {/* Top persistent grab zone across status bar */}
      <div
        onPointerDown={handleDragStart}
        style={{ touchAction: "none", userSelect: "none" }}
        className="absolute top-0 inset-x-0 h-8 z-[70] cursor-s-resize hover:bg-white/5 active:bg-white/10"
        title={t("pullDownNotifications") || "Húzd le az értesítésekhez"}
      />

      {/* Dark backdrop overlay */}
      <div
        onClick={onClose}
        style={{
          opacity: backdropOpacity,
          pointerEvents: effectiveH > 0 ? "auto" : "none",
        }}
        className="absolute inset-0 z-[60] bg-black backdrop-blur-[2px] transition-opacity duration-150"
      />

      {/* Main Notification Shade Container */}
      <div
        style={{
          height: `${targetPanelH}px`,
          transform: `translateY(${translateY}px)`,
          touchAction: "none",
          userSelect: "none",
          pointerEvents: effectiveH > 0 || isDragging ? "auto" : "none",
        }}
        className={`absolute inset-x-0 top-0 z-[65] flex flex-col rounded-b-[2rem] bg-slate-900/95 text-white shadow-2xl backdrop-blur-2xl overflow-hidden ${
          isDragging ? "transition-none" : "transition-transform duration-250 ease-out"
        }`}
      >
        <div className="px-5 pt-7 pb-2" onPointerDown={(e) => e.stopPropagation()}>
          {/* Top Quick Control Header */}
          <div className="flex items-center justify-between mb-3">
            <span className="text-[13px] font-bold text-white/90 uppercase tracking-wider">
              {stage === 2 ? (t("controlCenter") || "Control Center") : (t("quickControls") || "Quick Controls")}
            </span>
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setStage(stage === 1 ? 2 : 1)}
              className="flex items-center gap-1 text-[11px] font-semibold text-app-sky bg-white/10 px-2.5 py-1 rounded-full active:scale-95 transition-all"
            >
              {stage === 1 ? (
                <>
                  {t("details") || "Details"} <ChevronDown className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  {t("less") || "Less"} <ChevronUp className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>

          {/* Quick Settings Grid */}
          <div className={`grid gap-2.5 mb-3 ${stage === 2 ? "grid-cols-4" : "grid-cols-5"}`}>
            {/* Airplane Mode */}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setAirplaneMode(!airplaneMode)}
              className={`flex flex-col items-center justify-center p-2.5 rounded-2xl transition-all active:scale-90 ${
                airplaneMode
                  ? "bg-amber-500 text-slate-950 font-bold shadow-lg"
                  : "bg-white/10 text-white/80 hover:bg-white/15"
              }`}
            >
              <Plane className="h-4 w-4 mb-1" />
              <span className="text-[9px] truncate">{t("airplane") || "Plane"}</span>
            </button>

            {/* Wi-Fi */}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setWifi(!wifi)}
              className={`flex flex-col items-center justify-center p-2.5 rounded-2xl transition-all active:scale-90 ${
                wifi && !airplaneMode
                  ? "bg-app-blue text-white shadow-lg"
                  : "bg-white/10 text-white/40 hover:bg-white/15"
              }`}
            >
              <Wifi className="h-4 w-4 mb-1" />
              <span className="text-[9px] truncate">{t("wifi")}</span>
            </button>

            {/* DND */}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setDndMode(!dndMode)}
              className={`flex flex-col items-center justify-center p-2.5 rounded-2xl transition-all active:scale-90 ${
                dndMode
                  ? "bg-indigo-600 text-white shadow-lg"
                  : "bg-white/10 text-white/80 hover:bg-white/15"
              }`}
            >
              <BellOff className="h-4 w-4 mb-1" />
              <span className="text-[9px] truncate">{t("dnd")}</span>
            </button>

            {/* Sound Mode */}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={cycleSoundMode}
              className={`flex flex-col items-center justify-center p-2.5 rounded-2xl transition-all active:scale-90 ${
                soundMode !== "silent"
                  ? "bg-emerald-600 text-white shadow-lg"
                  : "bg-white/10 text-white/50 hover:bg-white/15"
              }`}
            >
              <SoundIcon className="h-4 w-4 mb-1" />
              <span className="text-[9px] truncate capitalize">
                {soundMode === "ring" ? (t("ring") || "Ring") : soundMode === "vibrate" ? (t("vibrate") || "Vibrate") : (t("silent") || "Silent")}
              </span>
            </button>

            {/* Stage 1 items */}
            {stage === 1 && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => { void toggleFlashlight(); }}
                className={`flex flex-col items-center justify-center p-2.5 rounded-2xl transition-all active:scale-90 ${
                  flashlight
                    ? "bg-amber-400 text-slate-900 shadow-lg"
                    : "bg-white/10 text-white/80 hover:bg-white/15"
                }`}
              >
                <Flashlight className="h-4 w-4 mb-1" />
                <span className="text-[9px] truncate">{t("flashlight") || "Torch"}</span>
              </button>
            )}

            {/* Stage 2 expanded items */}
            {stage === 2 && (
              <>
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setCellular(!cellular)}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-2xl transition-all active:scale-90 ${
                    cellular && !airplaneMode
                      ? "bg-app-green text-white shadow-lg"
                      : "bg-white/10 text-white/40 hover:bg-white/15"
                  }`}
                >
                  <Signal className="h-4 w-4 mb-1" />
                  <span className="text-[9px] truncate">{t("data")}</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setBluetooth(!bluetooth)}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-2xl transition-all active:scale-90 ${
                    bluetooth
                      ? "bg-blue-600 text-white shadow-lg"
                      : "bg-white/10 text-white/40 hover:bg-white/15"
                  }`}
                >
                  <Bluetooth className="h-4 w-4 mb-1" />
                  <span className="text-[9px] truncate">BT</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => { void toggleFlashlight(); }}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-2xl transition-all active:scale-90 ${
                    flashlight
                      ? "bg-amber-400 text-slate-900 shadow-lg"
                      : "bg-white/10 text-white/80 hover:bg-white/15"
                  }`}
                >
                  <Flashlight className="h-4 w-4 mb-1" />
                  <span className="text-[9px] truncate">{t("flashlight") || "Torch"}</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setDark(!dark)}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-2xl transition-all active:scale-90 ${
                    dark
                      ? "bg-purple-600 text-white shadow-lg"
                      : "bg-white/10 text-white/80 hover:bg-white/15"
                  }`}
                >
                  <Moon className="h-4 w-4 mb-1" />
                  <span className="text-[9px] truncate">{t("dark")}</span>
                </button>

                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setNexusShare(!nexusShare)}
                  className={`flex flex-col items-center justify-center p-2.5 rounded-2xl transition-all active:scale-90 col-span-2 ${
                    nexusShare
                      ? "bg-teal-500 text-slate-950 font-bold shadow-lg"
                      : "bg-white/10 text-white/80 hover:bg-white/15"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Share2 className="h-4 w-4" />
                    <span className="text-[11px] font-semibold">Nexus Share</span>
                  </div>
                </button>
              </>
            )}
          </div>

          {/* Brightness Slider */}
          <div
            className="flex items-center gap-3 bg-white/10 rounded-2xl px-3 py-2 mb-3"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <Sun className="h-4 w-4 text-amber-300 shrink-0" />
            <input
              type="range"
              min="10"
              max="100"
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="w-full accent-amber-400 h-1.5 bg-white/20 rounded-lg cursor-pointer"
            />
            <span className="text-[10px] font-mono w-8 text-right text-white/80">
              {brightness}%
            </span>
          </div>
        </div>

        {/* Notifications Section */}
        <div
          className="flex-1 overflow-y-auto px-5 pb-2 touch-pan-y"
          onPointerDown={(e) => e.stopPropagation()}
        >
          {/* Active Music Player Notification Widget */}
          <MediaNotificationCard
            variant="notification"
            onOpenMusic={handleOpenMusic}
            className="mb-3"
          />

          <div className="flex items-center justify-between mb-2">
            <span className="text-[13px] font-bold text-white/90">{t("notifications")}</span>
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={clearNotifications}
                className="text-[11px] text-app-sky hover:underline"
              >
                {t("clearAll")}
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-white/50">{t("noNotifications")}</p>
          ) : (
            <div className="space-y-2">
              {notifications.map((n) => (
                <NotificationItem
                  key={n.id}
                  notification={n}
                  onDismiss={dismissNotification}
                  onClick={handleNotificationClick}
                  onReply={handleReplyToNotification}
                />
              ))}
            </div>
          )}
        </div>

        {/* Bottom Drag Handle Bar */}
        <div
          onPointerDown={handleDragStart}
          style={{ touchAction: "none", userSelect: "none" }}
          className="mx-auto mt-2 mb-2 h-2.5 w-28 rounded-full bg-white/50 hover:bg-white/80 active:bg-white transition-colors cursor-grab active:cursor-grabbing flex items-center justify-center"
        >
          <div className="h-1 w-16 bg-white/80 rounded-full" />
        </div>
      </div>
    </>
  );
}
