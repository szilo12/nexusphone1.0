import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { PhoneDevice } from "./PhoneDevice";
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
import { Smartphone, Eye, EyeOff, Radio } from "lucide-react";
import { getFrame } from "@/phone/frames";

function PhoneAppContent() {
  const { frameId, setLocale, setFrameId, setAllowFrameChange, phoneScale } = useSettingsStore();
  const { setPhoneNumber } = usePhoneCoreStore();
  const { setNotifications } = useNotificationsStore();
  const { setContacts } = useContactsStore();
  const { setConversations } = useMessagesStore();
  const { setCallHistory } = useCallsStore();
  const { setBankData } = useBankStore();
  const { setBadges } = useAppsStore();

  const [visible, setVisible] = useState(() => !isFiveMEnv());
  const [showGameSim, setShowGameSim] = useState(false);
  const [isCaptureHidden, setIsCaptureHidden] = useState(false);
  const [cameraOrientation, setCameraOrientation] = useState<"portrait" | "landscape">("portrait");
  const isFiveM = isFiveMEnv();
  const isFiveMBuild = isFiveMBuildMode();
  const activeFrame = getFrame(frameId);
  const frameOuterWidth = activeFrame.width + activeFrame.bezel * 2 + 8;
  const frameOuterHeight = activeFrame.height + activeFrame.bezel * 2 + 8;
  const landscapeOffset = Math.max(0, (frameOuterHeight - frameOuterWidth) / 2);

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
                    ? `translate(${-landscapeOffset}px, ${landscapeOffset}px) rotate(90deg)`
                    : undefined,
                  transformOrigin: cameraOrientation === "landscape" ? "center" : undefined,
                  marginRight: 0,
                  marginBottom: 0,
                  transition: cameraOrientation === "landscape"
                    ? "opacity 0.04s ease, transform 0.3s ease, margin 0.3s ease"
                    : "opacity 0.04s ease"
                }}
              >
                <PhoneDevice />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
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
                transform: cameraOrientation === "landscape" ? "rotate(90deg)" : undefined,
                transformOrigin: cameraOrientation === "landscape" ? "center" : undefined,
                marginRight: cameraOrientation === "landscape" ? landscapeOffset : 0,
                marginBottom: cameraOrientation === "landscape" ? landscapeOffset : 0,
                transition: cameraOrientation === "landscape"
                  ? "transform 0.3s ease, margin 0.3s ease"
                  : undefined,
              }}
            >
              <PhoneDevice />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="phone-hidden-placeholder"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            className="pointer-events-auto flex flex-col items-center justify-center gap-3 text-slate-400 bg-slate-900/90 p-8 rounded-2xl border border-slate-700/50 max-w-sm text-center shadow-2xl m-auto"
          >
            <Smartphone className="w-12 h-12 text-slate-500" />
            <p className="text-sm font-medium text-slate-300">A telefon rejtett állapotban van (NUI hidden)</p>
            <button
              onClick={() => setVisible(true)}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow transition-all cursor-pointer"
            >
              Telefon megnyitása
            </button>
          </motion.div>
        )}
      </AnimatePresence>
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
