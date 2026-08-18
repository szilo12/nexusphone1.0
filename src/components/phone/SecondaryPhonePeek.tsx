import { useEffect, useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Phone, PhoneOff, X } from "lucide-react";
import { getApp } from "@/phone/apps";
import { getFrame } from "@/phone/frames";
import type { HiddenPhonePeekConfig } from "@/phone/config";
import { PhoneFrame } from "./PhoneFrame";

export type SecondaryPhonePeekPayload = {
  kind: "notification" | "call";
  id?: string;
  callId?: string;
  deviceId: string;
  phoneId: string;
  phoneNumber?: string;
  phoneLabel?: string;
  frameId?: string;
  appId?: string;
  title?: string;
  body?: string;
  tile?: string;
  number?: string;
  name?: string;
  payload?: unknown;
};

type SecondaryPhonePeekProps = {
  config: HiddenPhonePeekConfig;
  data: SecondaryPhonePeekPayload | null;
  phoneScale: number;
  rightOffset: number;
  onDismiss: (data: SecondaryPhonePeekPayload) => void;
  onOpenNotification: (data: SecondaryPhonePeekPayload) => void;
  onAcceptCall: (data: SecondaryPhonePeekPayload) => void;
  onDeclineCall: (data: SecondaryPhonePeekPayload) => void;
};

const appIdForRegistry = (appId: string) => (appId === "calls" ? "phone" : appId);

const secondaryMessageLines = (data: SecondaryPhonePeekPayload | null) => {
  const raw = (data?.payload as any)?.messageLines;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((line: any) => ({ id: line?.id ? String(line.id) : undefined, text: String(line?.text ?? line?.body ?? "").trim() }))
    .filter((line: { text: string }) => line.text.length > 0)
    .slice(-3);
};

const secondaryNotificationGroupKey = (data: SecondaryPhonePeekPayload | null) => {
  if (!data || data.kind !== "notification") return null;
  const payload = (data.payload || {}) as any;
  const appId = String(data.appId || "").toLowerCase();
  if (appId !== "messages" && appId !== "sms" && appId !== "chat" && !payload.convId && !payload.conversationId) return null;
  return `${data.deviceId}:${String(payload.notificationGroupKey || payload.convId || payload.conversationId || payload.number || data.title || "messages")}`;
};

export function SecondaryPhonePeek({
  config,
  data,
  phoneScale,
  rightOffset,
  onDismiss,
  onOpenNotification,
  onAcceptCall,
  onDeclineCall,
}: SecondaryPhonePeekProps) {
  const isAllowed = Boolean(
    data
      && config.enabled
      && (data.kind === "call" ? config.showIncomingCalls : config.showNotifications),
  );

  useEffect(() => {
    if (!data || data.kind !== "notification" || !isAllowed) return;
    const timer = window.setTimeout(
      () => onDismiss(data),
      Math.max(500, Number(config.notificationDurationMs) || 3000),
    );
    return () => window.clearTimeout(timer);
  }, [config.notificationDurationMs, data, isAllowed, onDismiss]);

  const frame = getFrame(data?.frameId || "samsung-s25");
  const scale = Math.max(0.55, Math.min(1.2, phoneScale / 100));
  const outerWidth = frame.width + frame.bezel * 2 + 8;
  const outerHeight = frame.height + frame.bezel * 2 + 8;
  const revealedHeight = data?.kind === "call" ? 232 : 188;
  const app = useMemo(
    () => data?.appId ? getApp(appIdForRegistry(data.appId)) : undefined,
    [data?.appId],
  );
  const AppIcon = app?.icon;
  const displayName = data?.name || data?.number || "Ismeretlen hívó";
  const deviceLabel = data?.phoneLabel || data?.phoneNumber || "Másik telefon";
  const messageLines = secondaryMessageLines(data);
  const notificationGroup = secondaryNotificationGroupKey(data);
  const key = data?.kind === "call"
    ? `secondary-call-${data.callId || data.id || data.deviceId}`
    : `secondary-notification-${notificationGroup || data?.id || data?.deviceId}`;

  return (
    <div
      className="pointer-events-none absolute bottom-4 right-4 sm:bottom-6 sm:right-6"
      style={{ marginRight: rightOffset }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isAllowed && data && (
          <motion.div
            key={key}
            initial={{ y: outerHeight * scale + 20, opacity: 0.85 }}
            animate={{ y: (outerHeight - revealedHeight) * scale, opacity: 1 }}
            exit={{ y: outerHeight * scale + 20, opacity: 0.85 }}
            transition={{ type: "spring", damping: 25, stiffness: 280 }}
            className="pointer-events-auto relative origin-bottom-right"
            style={{ width: outerWidth * scale, height: outerHeight * scale }}
          >
            <div
              className="absolute bottom-0 right-0"
              style={{
                zoom: scale,
                transform: "translateZ(0)",
                transformOrigin: "bottom right",
                backfaceVisibility: "hidden",
                WebkitFontSmoothing: "antialiased",
              }}
            >
              <PhoneFrame spec={frame}>
                <div className="relative h-full overflow-hidden bg-[radial-gradient(circle_at_20%_0%,rgba(67,56,202,0.5),transparent_48%),linear-gradient(145deg,#111827,#07090e_72%)] text-white">
                  <div className="flex items-center justify-between px-5 pt-3 text-[10px] font-semibold text-white/75">
                    <span>{new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" })}</span>
                    <span className="max-w-[185px] truncate tracking-[0.08em]">{deviceLabel}</span>
                  </div>

                  {data.kind === "notification" ? (
                    <motion.button
                      type="button"
                      initial={{ y: 12, opacity: 0 }}
                      animate={{ y: 0, opacity: 1 }}
                      onClick={() => onOpenNotification(data)}
                      className="absolute inset-x-3 top-10 flex min-h-[105px] w-[calc(100%-1.5rem)] items-start gap-3 rounded-[24px] border border-white/15 bg-black/55 p-3.5 text-left shadow-2xl backdrop-blur-2xl transition-colors hover:bg-black/65"
                    >
                      <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-[15px] shadow-lg ${data.tile ?? app?.tile ?? "bg-gradient-to-br from-indigo-500 to-cyan-400"}`}>
                        {AppIcon ? <AppIcon className="h-5 w-5 text-white" /> : <Phone className="h-5 w-5" />}
                      </span>
                      <span className="min-w-0 flex-1 pt-0.5">
                        <span className="flex items-center justify-between gap-2">
                          <strong className="truncate text-[13px] font-bold">{data.title || "Új értesítés"}</strong>
                          <span className="shrink-0 text-[9px] text-white/45">most</span>
                        </span>
                        {messageLines.length > 0 ? (
                          <span className="mt-1.5 block space-y-0.5">
                            {messageLines.map((line, index) => (
                              <span key={line.id || index} className="block truncate text-[11px] leading-[1.3] text-white/75">{line.text}</span>
                            ))}
                          </span>
                        ) : (
                          <span className="mt-1.5 line-clamp-2 block text-[12px] leading-[1.35] text-white/70">{data.body}</span>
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
                          onDismiss(data);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.stopPropagation();
                            onDismiss(data);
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
                          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-300">Bejövő hívás · {deviceLabel}</p>
                          <p className="mt-1 truncate text-[17px] font-extrabold">{displayName}</p>
                          <p className="truncate text-[11px] text-white/55">{data.number}</p>
                        </div>
                      </div>
                      {config.allowCallActions && (
                        <div className="mt-3 grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => onDeclineCall(data)}
                            className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-rose-500 font-bold text-white shadow-lg shadow-rose-950/30 transition-transform hover:scale-[1.02] active:scale-95"
                          >
                            <PhoneOff className="h-4 w-4" /> Elutasítás
                          </button>
                          <button
                            type="button"
                            onClick={() => onAcceptCall(data)}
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
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
