import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Phone, PhoneOff, X } from "lucide-react";
import { getApp } from "@/phone/apps";
import { getFrame } from "@/phone/frames";
import { PhoneFrame } from "./PhoneFrame";
import type { HiddenPhonePeekConfig } from "@/phone/config";
import {
  useCallsStore,
  useNotificationsStore,
  useSettingsStore,
} from "@/phone/store";

type HiddenPhonePeekProps = {
  config: HiddenPhonePeekConfig;
  onOpenNotification: (appId: string, payload?: unknown) => void;
  onAcceptCall: () => void;
};

const appIdForRegistry = (appId: string) => (appId === "calls" ? "phone" : appId);

const messageLinesForPeek = (notification: any) => {
  const raw = notification?.payload?.messageLines;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((line: any) => ({ id: line?.id ? String(line.id) : undefined, text: String(line?.text ?? line?.body ?? "").trim() }))
    .filter((line: { text: string }) => line.text.length > 0)
    .slice(-3);
};

export function HiddenPhonePeek({
  config,
  onOpenNotification,
  onAcceptCall,
}: HiddenPhonePeekProps) {
  const { frameId, phoneScale, dndMode } = useSettingsStore();
  const { latestHeadsUp, clearHeadsUp } = useNotificationsStore();
  const { callState, endCall } = useCallsStore();
  const [notificationVisible, setNotificationVisible] = useState(false);
  const [callTimedOut, setCallTimedOut] = useState(false);

  const incomingCall = Boolean(
    config.enabled
      && config.showIncomingCalls
      && callState?.active
      && callState.incoming
      && !callState.answered
      && callState.status !== "ending"
      && callState.status !== "failed",
  );

  useEffect(() => {
    if (!config.enabled || !config.showNotifications || dndMode || !latestHeadsUp) {
      setNotificationVisible(false);
      return;
    }

    setNotificationVisible(true);
    const duration = Math.max(500, Number(config.notificationDurationMs) || 3000);
    const notificationId = latestHeadsUp.id;
    const timer = window.setTimeout(() => {
      setNotificationVisible(false);
      clearHeadsUp(notificationId);
    }, duration);
    return () => window.clearTimeout(timer);
  }, [clearHeadsUp, config.enabled, config.notificationDurationMs, config.showNotifications, dndMode, latestHeadsUp]);

  useEffect(() => {
    setCallTimedOut(false);
    if (!incomingCall || config.incomingCallDurationMs <= 0) return;
    const timer = window.setTimeout(
      () => setCallTimedOut(true),
      Math.max(1000, config.incomingCallDurationMs),
    );
    return () => window.clearTimeout(timer);
  }, [callState?.callId, config.incomingCallDurationMs, incomingCall]);

  const mode = incomingCall && !callTimedOut
    ? "call"
    : notificationVisible && latestHeadsUp
      ? "notification"
      : null;
  const frame = getFrame(frameId);
  const outerHeight = frame.height + frame.bezel * 2 + 8;
  const revealedHeight = mode === "call" ? 232 : 188;
  const app = useMemo(
    () => latestHeadsUp ? getApp(appIdForRegistry(latestHeadsUp.appId)) : undefined,
    [latestHeadsUp],
  );
  const AppIcon = app?.icon;
  const displayName = callState?.name || callState?.number || "Ismeretlen hívó";
  const headsUpMessageLines = latestHeadsUp ? messageLinesForPeek(latestHeadsUp) : [];

  return (
    <AnimatePresence mode="wait" initial={false}>
      {mode && (
        <motion.div
          key={mode === "call" ? `call-${callState?.callId || callState?.number}` : `notification-${latestHeadsUp?.id}`}
          initial={{ y: outerHeight + 20, opacity: 0.85 }}
          animate={{ y: outerHeight - revealedHeight, opacity: 1 }}
          exit={{ y: outerHeight + 20, opacity: 0.85 }}
          transition={{ type: "spring", damping: 25, stiffness: 280 }}
          className="pointer-events-auto origin-bottom-right"
          style={{ zoom: phoneScale / 100 }}
        >
          <PhoneFrame spec={frame}>
            <div
              className="relative h-full overflow-hidden bg-[radial-gradient(circle_at_20%_0%,rgba(67,56,202,0.5),transparent_48%),linear-gradient(145deg,#111827,#07090e_72%)] text-white"
            >
              <div className="flex items-center justify-between px-5 pt-3 text-[10px] font-semibold text-white/75">
                <span>{new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" })}</span>
                <span className="tracking-[0.16em]">NEXUS · 100%</span>
              </div>

              {mode === "notification" && latestHeadsUp ? (
                <motion.button
                  type="button"
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  onClick={() => onOpenNotification(latestHeadsUp.appId, latestHeadsUp.payload)}
                  className="absolute inset-x-3 top-10 flex min-h-[105px] w-[calc(100%-1.5rem)] items-start gap-3 rounded-[24px] border border-white/15 bg-black/55 p-3.5 text-left shadow-2xl backdrop-blur-2xl transition-colors hover:bg-black/65"
                >
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[15px] shadow-lg ${latestHeadsUp.tile ?? app?.tile ?? "bg-gradient-to-br from-indigo-500 to-cyan-400"}`}>
                    {AppIcon ? <AppIcon className="h-5 w-5 text-white" /> : <Phone className="h-5 w-5" />}
                  </span>
                  <span className="min-w-0 flex-1 pt-0.5">
                    <span className="flex items-center justify-between gap-2">
                      <strong className="truncate text-[13px] font-bold">{latestHeadsUp.title}</strong>
                      <span className="shrink-0 text-[9px] text-white/45">most</span>
                    </span>
                    {headsUpMessageLines.length > 0 ? (
                      <span className="mt-1.5 block space-y-0.5">
                        {headsUpMessageLines.map((line: any, index: number) => (
                          <span key={line.id || index} className="block truncate text-[11px] leading-[1.3] text-white/75">{line.text}</span>
                        ))}
                      </span>
                    ) : (
                      <span className="mt-1.5 line-clamp-2 block text-[12px] leading-[1.35] text-white/70">{latestHeadsUp.body}</span>
                    )}
                    <span className="mt-2 flex items-center gap-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-cyan-300/90">
                      Megnyitás <Check className="h-3 w-3" />
                    </span>
                  </span>
                  <span
                    role="button"
                    tabIndex={0}
                    aria-label="Értesítés bezárása"
                    onClick={(event) => {
                      event.stopPropagation();
                      setNotificationVisible(false);
                      clearHeadsUp();
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.stopPropagation();
                        setNotificationVisible(false);
                        clearHeadsUp();
                      }
                    }}
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-white/55 hover:bg-white/20 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </span>
                </motion.button>
              ) : (
                <div className="absolute inset-x-3 top-9 rounded-[26px] border border-white/15 bg-black/55 px-4 py-3.5 shadow-2xl backdrop-blur-2xl">
                  <div className="flex items-center gap-3">
                    <div className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-400 via-violet-500 to-fuchsia-500 text-xl font-black shadow-[0_0_28px_rgba(168,85,247,0.45)]">
                      {displayName.slice(0, 1).toUpperCase()}
                      <span className="absolute inset-0 animate-ping rounded-full border border-fuchsia-300/50" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300">Bejövő hívás</p>
                      <p className="mt-1 truncate text-[17px] font-extrabold">{displayName}</p>
                      <p className="truncate text-[11px] text-white/55">{callState?.number}</p>
                    </div>
                  </div>
                  {config.allowCallActions && (
                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={endCall}
                        className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-rose-500 font-bold text-white shadow-lg shadow-rose-950/30 transition-transform hover:scale-[1.02] active:scale-95"
                      >
                        <PhoneOff className="h-4 w-4" /> Elutasítás
                      </button>
                      <button
                        type="button"
                        onClick={onAcceptCall}
                        className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-500 font-bold text-white shadow-lg shadow-emerald-950/30 transition-transform hover:scale-[1.02] active:scale-95"
                      >
                        <Phone className="h-4 w-4" /> Fogadás
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </PhoneFrame>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
