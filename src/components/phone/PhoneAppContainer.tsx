import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { PhoneDevice } from "./PhoneDevice";
import { HiddenPhonePeek } from "./HiddenPhonePeek";
import {
  SecondaryPhonePeek,
  type SecondaryPhonePeekPayload,
} from "./SecondaryPhonePeek";
import {
  PhoneProvider,
  useContactsStore,
  useMessagesStore,
  useCallsStore,
  useNotificationsStore,
  useSettingsStore,
  usePhoneCoreStore,
  useBankStore,
  useAppsStore,
} from "@/phone/store";
import { fetchNui, isFiveMBuildMode, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { Smartphone, Eye, EyeOff, Radio, Bell, PhoneCall } from "lucide-react";
import { getFrame } from "@/phone/frames";
import {
  DEFAULT_HIDDEN_PEEK_CONFIG,
  type HiddenPhonePeekConfig,
} from "@/phone/config";

const secondaryMessageGroupKey = (data: SecondaryPhonePeekPayload | null | undefined) => {
  if (!data || data.kind !== "notification") return null;
  const appId = String(data.appId || "").toLowerCase();
  const payload = (data.payload || {}) as any;
  if (appId !== "messages" && appId !== "sms" && appId !== "chat" && !payload.convId && !payload.conversationId) return null;
  const thread = payload.notificationGroupKey || payload.convId || payload.conversationId || payload.number || data.title;
  return thread ? `${data.deviceId}:${String(thread)}` : null;
};

const secondaryMessageLines = (data: SecondaryPhonePeekPayload) => {
  const payload = (data.payload || {}) as any;
  const raw = Array.isArray(payload.messageLines) ? payload.messageLines : [];
  if (raw.length > 0) {
    return raw
      .map((line: any) => ({ id: line?.id ? String(line.id) : undefined, text: String(line?.text ?? line?.body ?? "").trim(), time: line?.time ? String(line.time) : undefined }))
      .filter((line: { text: string }) => line.text.length > 0);
  }
  return data.body ? [{ id: data.id, text: data.body, time: undefined }] : [];
};

const mergeSecondaryMessageNotification = (existing: SecondaryPhonePeekPayload, incoming: SecondaryPhonePeekPayload): SecondaryPhonePeekPayload => {
  const seen = new Set<string>();
  const lines: Array<{ id?: string; text: string; time?: string }> = [];
  for (const line of [...secondaryMessageLines(existing), ...secondaryMessageLines(incoming)]) {
    const key = line.id ? `id:${line.id}` : `text:${line.time || ""}:${line.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    lines.push(line);
  }
  const visible = lines.slice(-6);
  return {
    ...existing,
    ...incoming,
    id: existing.id || incoming.id,
    body: visible[visible.length - 1]?.text || incoming.body || existing.body,
    payload: {
      ...((existing.payload || {}) as any),
      ...((incoming.payload || {}) as any),
      notificationGroupKey:
        (incoming.payload as any)?.notificationGroupKey
        || (existing.payload as any)?.notificationGroupKey
        || (incoming.payload as any)?.convId
        || (existing.payload as any)?.convId
        || (incoming.payload as any)?.number
        || (existing.payload as any)?.number
        || incoming.title
        || existing.title,
      messageLines: visible,
      messageCount: lines.length,
    },
  };
};

function PhoneAppContent() {
  const { frameId, setLocale, setFrameId, setAllowFrameChange, phoneScale, backgroundBlur } = useSettingsStore();
  const { setPhoneNumber, activeDeviceId, openApp } = usePhoneCoreStore();
  const { setNotifications, notify, clearHeadsUp } = useNotificationsStore();
  const { setContacts } = useContactsStore();
  const { setConversations } = useMessagesStore();
  const { setCallHistory, callState, receiveCall, answerCall, endCall } = useCallsStore();
  const { setBankData } = useBankStore();
  const { setBadges } = useAppsStore();

  const [visible, setVisible] = useState(() => !isFiveMEnv());
  const [showGameSim, setShowGameSim] = useState(false);
  const [isCaptureHidden, setIsCaptureHidden] = useState(false);
  const [cameraOrientation, setCameraOrientation] = useState<"portrait" | "landscape">("portrait");
  const [peekConfig, setPeekConfig] = useState<HiddenPhonePeekConfig>(DEFAULT_HIDDEN_PEEK_CONFIG);
  const [secondaryPeek, setSecondaryPeek] = useState<SecondaryPhonePeekPayload | null>(null);
  const secondaryNotificationTimerRef = useRef<number | null>(null);
  const pendingSecondaryNotificationRef = useRef<SecondaryPhonePeekPayload | null>(null);
  const isFiveM = isFiveMEnv();
  const isFiveMBuild = isFiveMBuildMode();
  const activeFrame = getFrame(frameId);
  const frameOuterWidth = activeFrame.width + activeFrame.bezel * 2 + 8;
  const frameOuterHeight = activeFrame.height + activeFrame.bezel * 2 + 8;
  const landscapeOffset = Math.max(0, (frameOuterHeight - frameOuterWidth) / 2);

  useEffect(() => {
    if (!isFiveM) return;
    void fetchNui("setBackgroundBlur", { value: visible ? backgroundBlur : 0 });
  }, [backgroundBlur, isFiveM, visible]);

  useEffect(() => {
    const handleOrientation = (event: Event) => {
      const orientation = (event as CustomEvent<"portrait" | "landscape">).detail;
      setCameraOrientation(orientation === "landscape" ? "landscape" : "portrait");
    };
    window.addEventListener("nexus-phone:camera-orientation", handleOrientation);
    return () => window.removeEventListener("nexus-phone:camera-orientation", handleOrientation);
  }, []);

  // Camera Capture Hiding: Hide entire phone UI during screenshot capture
  useNuiEvent("camera:captureStarted", () => {
    setIsCaptureHidden(true);
  });
  useNuiEvent("camera:captureFinished", () => {
    setIsCaptureHidden(false);
  });
  useNuiEvent("camera:photoSaved", () => {
    setIsCaptureHidden(false);
  });

  // NUI Visibility Listeners
  useNuiEvent<boolean | { visible?: boolean }>("setVisible", (data) => {
    if (typeof data === "boolean") {
      setVisible(data);
    } else if (data && typeof data.visible === "boolean") {
      setVisible(data.visible);
    }
  });

  useNuiEvent<boolean | { visible?: boolean }>("phone:setVisible", (data) => {
    if (typeof data === "boolean") {
      setVisible(data);
    } else if (data && typeof data.visible === "boolean") {
      setVisible(data.visible);
    }
  });

  // Granular NUI State Listeners
  useNuiEvent<any[]>("setContacts", (data) => Array.isArray(data) && setContacts(data));
  useNuiEvent<any[]>("setConversations", (data) => Array.isArray(data) && setConversations(data));
  useNuiEvent<any[]>("setCallHistory", (data) => Array.isArray(data) && setCallHistory(data));
  useNuiEvent<any[]>("setNotifications", (data) => Array.isArray(data) && setNotifications(data));
  useNuiEvent<any>("setBankData", (data) => data && setBankData(data));
  useNuiEvent<Record<string, number>>("setBadges", (data) => data && typeof data === "object" && setBadges(data));
  useNuiEvent<string>("setPhoneNumber", (data) => typeof data === "string" && setPhoneNumber(data));
  useNuiEvent<Record<string, unknown>>("hydrateSettings", (data) => {
    if (data && typeof data === "object") {
      window.dispatchEvent(new CustomEvent("nexus-phone:hydrate-settings", { detail: data }));
    }
  });
  useNuiEvent<Partial<HiddenPhonePeekConfig>>("phone:peekConfig", (data) => {
    if (!data || typeof data !== "object") return;
    setPeekConfig((current) => ({ ...current, ...data }));
  });
  const clearSecondaryNotificationTimer = () => {
    if (secondaryNotificationTimerRef.current !== null) {
      window.clearTimeout(secondaryNotificationTimerRef.current);
      secondaryNotificationTimerRef.current = null;
    }
  };

  useNuiEvent<SecondaryPhonePeekPayload>("phone:secondaryNotification", (data) => {
    if (!data?.deviceId || !data?.phoneId) return;

    clearSecondaryNotificationTimer();
    let notification: SecondaryPhonePeekPayload = { ...data, kind: "notification" as const };
    const incomingGroup = secondaryMessageGroupKey(notification);
    const pending = pendingSecondaryNotificationRef.current;
    if (incomingGroup && pending && secondaryMessageGroupKey(pending) === incomingGroup) {
      notification = mergeSecondaryMessageNotification(pending, notification);
    }
    pendingSecondaryNotificationRef.current = notification;

    const delay = data.callId ? 700 : 0;
    secondaryNotificationTimerRef.current = window.setTimeout(() => {
      const next = pendingSecondaryNotificationRef.current;
      if (!next) return;
      setSecondaryPeek((current) => {
        if (current?.kind === "call") return current;
        const currentGroup = secondaryMessageGroupKey(current);
        const nextGroup = secondaryMessageGroupKey(next);
        if (current && currentGroup && nextGroup && currentGroup === nextGroup) {
          return mergeSecondaryMessageNotification(current, next);
        }
        return next;
      });
      pendingSecondaryNotificationRef.current = null;
      secondaryNotificationTimerRef.current = null;
    }, delay);
  });

  useNuiEvent<{ callId?: string }>("phone:secondaryCallStarting", () => {
    clearSecondaryNotificationTimer();
    pendingSecondaryNotificationRef.current = null;
    setSecondaryPeek((current) => current?.kind === "notification" ? null : current);
  });

  useNuiEvent<SecondaryPhonePeekPayload>("phone:secondaryCall", (data) => {
    if (!data?.deviceId || !data?.phoneId || !data?.callId) return;
    clearSecondaryNotificationTimer();
    pendingSecondaryNotificationRef.current = null;
    // A legujabb authoritative incoming call felulir minden stale peeket.
    setSecondaryPeek({ ...data, kind: "call" });
  });
  useNuiEvent<{ callId?: string; deviceId?: string; phoneId?: string }>("phone:secondaryCallEnded", (data) => {
    setSecondaryPeek((current) => {
      if (!current || current.kind !== "call") return current;

      // A callId a hivas authoritative azonositója. Ugyanazon player ket sajat
      // fizikai telefonja kozott a caller/callee deviceId elterhet, mikozben
      // ugyanahhoz az egy hivasahoz tartoznak. Ha a callId egyezik, a peeket
      // mindig zarjuk. Device/phone ellenorzest csak callId nelkuli fallbacknel
      // hasznalunk.
      if (data?.callId) {
        return current.callId === data.callId ? null : current;
      }
      if (data?.deviceId && current.deviceId !== data.deviceId) return current;
      if (data?.phoneId && current.phoneId !== data.phoneId) return current;
      return null;
    });
  });
  useNuiEvent<{ callId?: string; deviceId?: string; phoneId?: string; requestId?: string }>("phone:callUiReset", (data) => {
    const pending = pendingSecondaryNotificationRef.current;
    const pendingBelongsToCall = Boolean(
      pending
        && data?.callId
        && pending.callId
        && String(pending.callId) === String(data.callId),
    );

    // Never let a delayed reset from call A delete a notification/peek that already
    // belongs to a newer call B or to an unrelated message notification.
    if (pendingBelongsToCall) {
      clearSecondaryNotificationTimer();
      pendingSecondaryNotificationRef.current = null;
    }

    setSecondaryPeek((current) => {
      if (!current) return null;
      if (!data?.callId) return current.kind === "call" ? null : current;
      return current.kind === "call" && current.callId === data.callId ? null : current;
    });
  });

  useEffect(() => () => {
    clearSecondaryNotificationTimer();
    pendingSecondaryNotificationRef.current = null;
  }, []);

  useNuiEvent<{ deviceId?: string }>("phone:deviceReady", (data) => {
    if (!data?.deviceId) return;
    setSecondaryPeek((current) => current?.deviceId === data.deviceId ? null : current);
  });

  // On mount in FiveM, request configuration and initial data from Lua client
  useEffect(() => {
    if (isFiveM) {
      fetchNui<{
        locale?: string;
        defaultFrame?: string;
        allowFrameChange?: boolean;
        phoneNumber?: string;
        contacts?: any[];
        conversations?: any[];
        callHistory?: any[];
        notifications?: any[];
        bankData?: any;
        badges?: Record<string, number>;
        settings?: Record<string, unknown>;
        peekConfig?: Partial<HiddenPhonePeekConfig>;
      }>("getPhoneData").then((data) => {
        if (!data) return;
        if (data.locale === "hu" || data.locale === "en") setLocale(data.locale);
        if (data.defaultFrame) setFrameId(data.defaultFrame);
        if (typeof data.allowFrameChange === "boolean") setAllowFrameChange(data.allowFrameChange);
        if (data.phoneNumber) setPhoneNumber(data.phoneNumber);
        if (Array.isArray(data.contacts)) setContacts(data.contacts);
        if (Array.isArray(data.conversations)) setConversations(data.conversations);
        if (Array.isArray(data.callHistory)) setCallHistory(data.callHistory);
        if (Array.isArray(data.notifications)) setNotifications(data.notifications);
        if (data.bankData) setBankData(data.bankData);
        if (data.badges && typeof data.badges === "object") setBadges(data.badges);
        if (data.settings && typeof data.settings === "object") {
          window.dispatchEvent(new CustomEvent("nexus-phone:hydrate-settings", { detail: data.settings }));
        }
        if (data.peekConfig && typeof data.peekConfig === "object") {
          setPeekConfig((current) => ({ ...current, ...data.peekConfig }));
        }
      });
    }
  }, [isFiveM, setLocale, setFrameId, setAllowFrameChange, setPhoneNumber, setContacts, setConversations, setCallHistory, setNotifications, setBankData, setBadges]);

  // ESC Key Listener for FiveM close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isFiveM) {
          setVisible(false);
          fetchNui("close");
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isFiveM]);

  const openFromPeek = async (appId?: string, payload?: unknown) => {
    clearHeadsUp();
    if (isFiveM) {
      await fetchNui("openFromPeek", { appId, payload });
      return;
    }
    setVisible(true);
    if (appId) openApp(appId === "calls" ? "phone" : appId, payload);
  };

  const acceptPeekCall = async () => {
    if (isFiveM) {
      await fetchNui("openFromPeek", { appId: "phone", reason: "incoming_call" });
    } else {
      setVisible(true);
    }
    answerCall();
  };

  const dismissSecondaryPeek = (data: SecondaryPhonePeekPayload) => {
    setSecondaryPeek((current) => current === data ? null : current);
  };

  const openSecondaryNotification = async (data: SecondaryPhonePeekPayload) => {
    setSecondaryPeek(null);
    if (isFiveM) {
      await fetchNui("openSecondaryPhone", {
        deviceId: data.deviceId,
        phoneId: data.phoneId,
        appId: data.appId,
        payload: data.payload,
      });
      return;
    }
    if (data.appId) openApp(data.appId === "calls" ? "phone" : data.appId, data.payload);
  };

  const acceptSecondaryCall = async (data: SecondaryPhonePeekPayload) => {
    if (!isFiveM) return;
    await fetchNui("answerSecondaryCall", {
      callId: data.callId,
      deviceId: data.deviceId,
      phoneId: data.phoneId,
    });
  };

  const declineSecondaryCall = async (data: SecondaryPhonePeekPayload) => {
    setSecondaryPeek(null);
    if (!isFiveM) return;
    await fetchNui("endSecondaryCall", {
      callId: data.callId,
      deviceId: data.deviceId,
      phoneId: data.phoneId,
    });
  };

  const testHiddenNotification = () => {
    if (callState) endCall();
    setVisible(false);
    window.setTimeout(() => {
      notify({
        appId: "messages",
        title: "Új Nexus üzenet",
        body: "Ez a zárt telefon modern értesítés-előnézete. Három másodperc múlva eltűnik.",
        tile: "bg-gradient-to-br from-sky-400 to-indigo-600",
        payload: { previewTest: true },
      });
    }, 120);
  };

  const testIncomingCall = () => {
    if (callState) endCall();
    setVisible(false);
    window.setTimeout(() => receiveCall("555-0137", "Nexus teszthívás"), callState ? 220 : 120);
  };

  // FiveM Mode: transparent full-screen overlay with bottom-right alignment
  if (isFiveMBuild || isFiveM) {
    return (
      <div className="fixed inset-0 w-full h-full flex items-end justify-end p-4 sm:p-6 bg-transparent pointer-events-none select-none overflow-hidden z-50">
        <AnimatePresence>
          {visible && (
            <motion.div
              key="fivem-phone"
              initial={{ y: "110%", opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: "110%", opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 250 }}
              className="pointer-events-auto origin-bottom-right"
            >
              <div
                style={{
                  opacity: isCaptureHidden ? 0 : 1,
                  zoom: phoneScale / 100,
                  transform: cameraOrientation === "landscape"
                    ? `translate(${-landscapeOffset}px, ${landscapeOffset}px) rotate(90deg) translateZ(0)`
                    : "translateZ(0)",
                  transformOrigin: cameraOrientation === "landscape" ? "center" : "bottom right",
                  marginRight: 0,
                  marginBottom: 0,
                  transition: cameraOrientation === "landscape"
                    ? "opacity 0.04s ease, transform 0.3s ease, margin 0.3s ease"
                    : "opacity 0.04s ease",
                  backfaceVisibility: "hidden",
                  WebkitFontSmoothing: "antialiased",
                }}
              >
                <PhoneDevice key={activeDeviceId ?? "fivem-device"} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {visible && (
          <SecondaryPhonePeek
            config={peekConfig}
            data={secondaryPeek}
            phoneScale={phoneScale}
            rightOffset={frameOuterWidth * (phoneScale / 100) + 14}
            onDismiss={dismissSecondaryPeek}
            onOpenNotification={openSecondaryNotification}
            onAcceptCall={acceptSecondaryCall}
            onDeclineCall={declineSecondaryCall}
          />
        )}
        {!visible && (
          <HiddenPhonePeek
            config={peekConfig}
            onOpenNotification={openFromPeek}
            onAcceptCall={acceptPeekCall}
          />
        )}
      </div>
    );
  }

  // Browser / Lovable Preview Mode - Fully transparent backdrop by default so FiveM game is visible
  return (
    <div
      className={`fixed inset-0 w-full h-full flex items-end justify-end p-4 sm:p-6 pointer-events-none select-none overflow-hidden z-50 transition-colors duration-300 ${
        showGameSim
          ? "bg-[url('https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1920&q=80')] bg-cover bg-center"
          : "bg-transparent"
      }`}
    >
      {/* Top Preview Toolbar */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-3 bg-slate-900/90 backdrop-blur-md px-4 py-1.5 rounded-full border border-slate-700/60 text-xs font-medium text-slate-300 shadow-2xl z-50 pointer-events-auto">
        <span className="flex items-center gap-1.5 text-emerald-400">
          <Radio className="w-3.5 h-3.5 animate-pulse" />
          Átlátszó NUI Módban
        </span>
        <span className="text-slate-600">|</span>
        <button
          onClick={() => setShowGameSim((v) => !v)}
          className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
          title="Játék háttér szimuláció ki/bekapcsolása"
        >
          <Smartphone className="w-3.5 h-3.5 text-amber-400" />
          {showGameSim ? "Háttér elrejtése (Átlátszó)" : "Játék háttér teszt"}
        </button>
        <span className="text-slate-600">|</span>
        <button
          onClick={() => setVisible((v) => !v)}
          className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white transition-colors cursor-pointer"
          title="Telefon megnyitása / bezárása"
        >
          {visible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
          {visible ? "Elrejtés" : "Megjelenítés"}
        </button>
        <span className="text-slate-600">|</span>
        <button
          onClick={testHiddenNotification}
          className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white transition-colors cursor-pointer"
          title="Zárt telefonos értesítés tesztelése"
        >
          <Bell className="w-3 h-3 text-cyan-300" />
          Értesítés teszt
        </button>
        <button
          onClick={testIncomingCall}
          className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-white transition-colors cursor-pointer"
          title="Zárt telefonos bejövő hívás tesztelése"
        >
          <PhoneCall className="w-3 h-3 text-emerald-300" />
          Hívás teszt
        </button>
      </div>

      <AnimatePresence mode="wait">
        {visible ? (
          <motion.div
            key="phone-device-active"
            initial={{ y: "115%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "115%", opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 240 }}
            className="pointer-events-auto origin-bottom-right"
          >
            <div
              style={{
                zoom: phoneScale / 100,
                transform: cameraOrientation === "landscape"
                  ? `rotate(90deg) translateZ(0)`
                  : "translateZ(0)",
                transformOrigin: cameraOrientation === "landscape" ? "center" : "bottom right",
                marginRight: cameraOrientation === "landscape" ? landscapeOffset : 0,
                marginBottom: cameraOrientation === "landscape" ? landscapeOffset : 0,
                transition: cameraOrientation === "landscape"
                  ? "transform 0.3s ease, margin 0.3s ease"
                  : undefined,
                backfaceVisibility: "hidden",
                WebkitFontSmoothing: "antialiased",
              }}
            >
              <PhoneDevice key={activeDeviceId ?? "preview-device"} />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
      {visible && (
        <SecondaryPhonePeek
          config={peekConfig}
          data={secondaryPeek}
          phoneScale={phoneScale}
          rightOffset={frameOuterWidth * (phoneScale / 100) + 14}
          onDismiss={dismissSecondaryPeek}
          onOpenNotification={openSecondaryNotification}
          onAcceptCall={acceptSecondaryCall}
          onDeclineCall={declineSecondaryCall}
        />
      )}
      {!visible && (
        <HiddenPhonePeek
          config={peekConfig}
          onOpenNotification={openFromPeek}
          onAcceptCall={acceptPeekCall}
        />
      )}
    </div>
  );
}

export function PhoneAppContainer() {
  return (
    <PhoneProvider>
      <PhoneAppContent />
    </PhoneProvider>
  );
}
