import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { CORE_APP_IDS, getListing } from "../storeCatalog";
import { usePhoneCoreStore } from "./phoneCoreStore";
import { PHONE_CONFIG } from "../config";
import { fetchNui, isFiveMEnv } from "@/lib/nui";

export type AppAccount = {
  appId: string;
  username: string;
  /** ISO időbélyeg */
  loggedInAt: string;
};

export type PhoneInstallState = {
  installed: string[];
  accounts: Record<string, AppAccount>;
};

/** gyári csomag: rendszerappok + a configban megadott alap appok */
export const FACTORY_APP_IDS = Array.from(
  new Set([...CORE_APP_IDS, ...PHONE_CONFIG.defaultApps]),
);

const DEFAULT_STATE = (): PhoneInstallState => ({
  installed: [...FACTORY_APP_IDS],
  accounts: {},
});

/** minden telefonszámhoz külön kulcs -> több telefon, külön adatok */
const storageKey = (phoneNumber: string) => `nexus-phone:installs:${phoneNumber}`;

function readState(phoneNumber: string): PhoneInstallState {
  if (typeof window === "undefined") return DEFAULT_STATE();
  try {
    const raw = window.localStorage.getItem(storageKey(phoneNumber));
    if (!raw) return DEFAULT_STATE();
    const parsed = JSON.parse(raw) as Partial<PhoneInstallState>;
    const installed = Array.isArray(parsed.installed) ? parsed.installed : [];
    return {
      // a rendszerappok mindig ott vannak
      installed: Array.from(new Set([...CORE_APP_IDS, ...installed])),
      accounts: parsed.accounts && typeof parsed.accounts === "object" ? parsed.accounts : {},
    };
  } catch {
    return DEFAULT_STATE();
  }
}

type InstallContextType = {
  installed: string[];
  accounts: Record<string, AppAccount>;
  isInstalled: (id: string) => boolean;
  isCore: (id: string) => boolean;
  installApp: (id: string) => void;
  uninstallApp: (id: string) => void;
  loginToApp: (id: string, username: string) => void;
  logoutFromApp: (id: string) => void;
  getAccount: (id: string) => AppAccount | undefined;
  /** app közben zajló letöltés folyamata 0-100 */
  progress: Record<string, number>;
  startDownload: (id: string) => void;
};

const InstallContext = createContext<InstallContextType | null>(null);

export function InstallProvider({ children }: { children: ReactNode }) {
  const { phoneNumber, activeDeviceId, activePhoneId } = usePhoneCoreStore();
  const [state, setState] = useState<PhoneInstallState>(DEFAULT_STATE);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const timers = useRef<Record<string, ReturnType<typeof setInterval>>>({});
  const hydrated = useRef<string | null>(null);

  // telefonszám váltásakor betöltjük az adott telefon tárolt állapotát
  useEffect(() => {
    setState(readState(phoneNumber));
    hydrated.current = isFiveMEnv() ? null : phoneNumber;

    if (isFiveMEnv()) {
      // szerver oldali forrás (perzisztens adatbázis) felülírja a helyi másolatot
      fetchNui("getInstalledApps", { phoneNumber, deviceId: activeDeviceId, phoneId: activePhoneId });
    }
  }, [phoneNumber, activeDeviceId, activePhoneId]);

  useEffect(() => {
    if (!isFiveMEnv()) return;
    const receiveInstalledApps = (event: MessageEvent) => {
      if (event.data?.action !== "setInstalledApps") return;
      const data = event.data.payload || {};
      if (data.deviceId && data.deviceId !== activeDeviceId) return;
      if (data.phoneId && activePhoneId && data.phoneId !== activePhoneId) return;
      setState({
        installed: Array.from(new Set([
          ...CORE_APP_IDS,
          ...(Array.isArray(data.installed) ? data.installed : FACTORY_APP_IDS),
        ])),
        accounts: data.accounts && typeof data.accounts === "object" ? data.accounts : {},
      });
      hydrated.current = phoneNumber;
    };
    window.addEventListener("message", receiveInstalledApps);
    return () => window.removeEventListener("message", receiveInstalledApps);
  }, [phoneNumber, activeDeviceId, activePhoneId]);

  // minden változás azonnal mentésre kerül (újraindítás után is megmarad)
  useEffect(() => {
    if (hydrated.current !== phoneNumber) return;
    try {
      window.localStorage.setItem(storageKey(phoneNumber), JSON.stringify(state));
    } catch {
      /* storage nem elérhető */
    }
    if (isFiveMEnv()) {
      fetchNui("saveInstalledApps", {
        phoneNumber,
        deviceId: activeDeviceId,
        phoneId: activePhoneId,
        ...state,
      });
    }
  }, [state, phoneNumber, activeDeviceId, activePhoneId]);

  useEffect(() => {
    const running = timers.current;
    return () => {
      Object.values(running).forEach((t) => clearInterval(t as any));
    };
  }, []);

  const isCore = useCallback((id: string) => CORE_APP_IDS.includes(id), []);
  const isInstalled = useCallback((id: string) => state.installed.includes(id), [state.installed]);

  const installApp = useCallback((id: string) => {
    setState((prev) =>
      prev.installed.includes(id) ? prev : { ...prev, installed: [...prev.installed, id] }
    );
  }, []);

  const uninstallApp = useCallback(
    (id: string) => {
      if (CORE_APP_IDS.includes(id)) return;
      setState((prev) => {
        const accounts = { ...prev.accounts };
        delete accounts[id];
        return { installed: prev.installed.filter((a) => a !== id), accounts };
      });
    },
    []
  );

  const loginToApp = useCallback((id: string, username: string) => {
    setState((prev) => ({
      ...prev,
      accounts: {
        ...prev.accounts,
        [id]: { appId: id, username, loggedInAt: new Date().toISOString() },
      },
    }));
  }, []);

  const logoutFromApp = useCallback((id: string) => {
    setState((prev) => {
      const accounts = { ...prev.accounts };
      delete accounts[id];
      return { ...prev, accounts };
    });
  }, []);

  const getAccount = useCallback((id: string) => state.accounts[id], [state.accounts]);

  const startDownload = useCallback(
    (id: string) => {
      if (timers.current[id]) return;
      const listing = getListing(id);
      const steps = Math.max(8, Math.round((listing?.size ?? 30) / 6));
      setProgress((p) => ({ ...p, [id]: 1 }));

      timers.current[id] = setInterval(() => {
        setProgress((p) => {
          const next = Math.min(100, (p[id] ?? 0) + Math.ceil(100 / steps));
          if (next >= 100) {
            clearInterval(timers.current[id]!);
            delete timers.current[id];
            installApp(id);
            const copy = { ...p };
            delete copy[id];
            return copy;
          }
          return { ...p, [id]: next };
        });
      }, 160);
    },
    [installApp]
  );

  const value = useMemo(
    () => ({
      installed: state.installed,
      accounts: state.accounts,
      isInstalled,
      isCore,
      installApp,
      uninstallApp,
      loginToApp,
      logoutFromApp,
      getAccount,
      progress,
      startDownload,
    }),
    [
      state.installed,
      state.accounts,
      isInstalled,
      isCore,
      installApp,
      uninstallApp,
      loginToApp,
      logoutFromApp,
      getAccount,
      progress,
      startDownload,
    ]
  );

  return <InstallContext.Provider value={value}>{children}</InstallContext.Provider>;
}

export function useInstallStore() {
  const ctx = useContext(InstallContext);
  if (!ctx) throw new Error("useInstallStore must be used inside <InstallProvider>");
  return ctx;
}
