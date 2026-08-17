import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { PHONE_CONFIG } from "../config";
import { readActivePin } from "../setupStorage";
import { useNuiEvent } from "@/hooks/useNuiEvent";

export type UnlockIntent = {
  appId: string;
  payload?: any;
};

type PhoneCoreContextType = {
  activeDeviceId: string | null;
  activePhoneId: string | null;
  locked: boolean;
  lock: () => void;
  unlock: (pin?: string) => boolean;
  currentApp: string | null;
  appPayload: any;
  openApp: (id: string, payload?: any) => void;
  closeApp: () => void;
  recentApps: string[];
  /** appId -> a legutóbb megnyitott állapot (pl. beszélgetés id) */
  recentPayloads: Record<string, any>;
  /** Egy alkalmazás legutóbbi állapotának mentése (alkalmazásváltó előnézethez) */
  setRecentPayload: (id: string, payload: any) => void;
  removeRecentApp: (id: string) => void;
  closeAllApps: () => void;
  phoneNumber: string;
  setPhoneNumber: (number: string) => void;

  // Deep linking & Intent
  pendingUnlockIntent: UnlockIntent | null;
  setPendingUnlockIntent: (intent: UnlockIntent | null) => void;
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
};

const PhoneCoreContext = createContext<PhoneCoreContextType | null>(null);

export function PhoneCoreProvider({ children }: { children: ReactNode }) {
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);
  const [activePhoneId, setActivePhoneId] = useState<string | null>(null);
  const [locked, setLocked] = useState(PHONE_CONFIG.lockOnOpen);
  const [currentApp, setCurrentApp] = useState<string | null>(null);
  const [appPayload, setAppPayload] = useState<any>(null);
  const [recentApps, setRecentApps] = useState<string[]>([]);
  const [recentPayloads, setRecentPayloads] = useState<Record<string, any>>({});
  const [phoneNumber, setPhoneNumberState] = useState<string>("555-0199");
  const [pendingUnlockIntent, setPendingUnlockIntent] = useState<UnlockIntent | null>(null);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  const lock = useCallback(() => {
    setLocked(true);
    setCurrentApp(null);
    setAppPayload(null);
  }, []);

  const openApp = useCallback((id: string, payload?: any) => {
    setCurrentApp(id);
    setAppPayload(payload ?? null);
    setRecentApps((prev) => [id, ...prev.filter((item) => item !== id)]);
    setRecentPayloads((prev) => ({ ...prev, [id]: payload ?? null }));
  }, []);

  const closeApp = useCallback(() => {
    setCurrentApp(null);
    setAppPayload(null);
    setActiveConversationId(null);
  }, []);

  const removeRecentApp = useCallback((id: string) => {
    setRecentApps((prev) => prev.filter((item) => item !== id));
    setRecentPayloads((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (currentApp === id) {
      setCurrentApp(null);
    }
  }, [currentApp]);

  const closeAllApps = useCallback(() => {
    setRecentApps([]);
    setRecentPayloads({});
    setCurrentApp(null);
    setAppPayload(null);
  }, []);

  const setRecentPayload = useCallback((id: string, payload: any) => {
    setRecentPayloads((prev) => ({ ...prev, [id]: payload ?? null }));
  }, []);

  const unlock = useCallback((pin?: string) => {
    if (pin !== undefined && pin !== readActivePin(phoneNumber)) return false;
    setLocked(false);

    if (pendingUnlockIntent) {
      const intent = pendingUnlockIntent;
      setPendingUnlockIntent(null);
      openApp(intent.appId, intent.payload);
    }
    return true;
  }, [pendingUnlockIntent, openApp, phoneNumber]);

  const setPhoneNumber = useCallback((num: string) => {
    setPhoneNumberState(num);
  }, []);

  const resetDeviceUi = useCallback(() => {
    setLocked(PHONE_CONFIG.lockOnOpen);
    setCurrentApp(null);
    setAppPayload(null);
    setRecentApps([]);
    setRecentPayloads({});
    setPendingUnlockIntent(null);
    setActiveConversationId(null);
  }, []);

  // NUI Event Listeners
  useNuiEvent<{ deviceId?: string; phoneId?: string; phoneNumber?: string }>("phone:deviceReady", (data) => {
    setActiveDeviceId(typeof data?.deviceId === "string" ? data.deviceId : null);
    setActivePhoneId(typeof data?.phoneId === "string" ? data.phoneId : null);
    if (typeof data?.phoneNumber === "string") setPhoneNumberState(data.phoneNumber);
    // A physical phone is a separate UI session. No open app, recent payload,
    // unlock intent or conversation may leak from the previously selected item.
    resetDeviceUi();
  });

  useNuiEvent("phone:deviceClosed", () => {
    setActiveDeviceId(null);
    setActivePhoneId(null);
    resetDeviceUi();
  });

  useNuiEvent<void>("lock", () => {
    lock();
  });

  useNuiEvent<void>("unlock", () => {
    unlock();
  });

  useNuiEvent<string | { phoneNumber?: string; number?: string }>("setPhoneNumber", (data) => {
    if (typeof data === "string") {
      setPhoneNumber(data);
    } else if (data?.phoneNumber) {
      setPhoneNumber(data.phoneNumber);
    } else if (data?.number) {
      setPhoneNumber(data.number);
    }
  });

  useNuiEvent<string | { appId?: string; app?: string; payload?: any }>("openApp", (data) => {
    if (typeof data === "string") {
      openApp(data);
    } else if (data?.appId || data?.app) {
      openApp(data.appId || data.app!, data.payload);
    }
  });

  useNuiEvent<void>("closeApp", () => {
    closeApp();
  });

  useNuiEvent<void>("closeAllApps", () => {
    closeAllApps();
  });

  return (
    <PhoneCoreContext.Provider
      value={{
        activeDeviceId,
        activePhoneId,
        locked,
        lock,
        unlock,
        currentApp,
        appPayload,
        openApp,
        closeApp,
        recentApps,
        recentPayloads,
        setRecentPayload,
        removeRecentApp,
        closeAllApps,
        phoneNumber,
        setPhoneNumber,
        pendingUnlockIntent,
        setPendingUnlockIntent,
        activeConversationId,
        setActiveConversationId,
      }}
    >
      {children}
    </PhoneCoreContext.Provider>
  );
}

export function usePhoneCoreStore() {
  const ctx = useContext(PhoneCoreContext);
  if (!ctx) throw new Error("usePhoneCoreStore must be used inside <PhoneCoreProvider>");
  return ctx;
}
