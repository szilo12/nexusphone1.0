import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePhoneCoreStore } from "./phoneCoreStore";
import { fetchNui, isFiveMEnv } from "@/lib/nui";

export type PhoneSetupState = {
  /** végigment-e már az első beállításon ez a telefon */
  completed: boolean;
  /** tulajdonos neve, amit a beállítás varázslóban adott meg */
  owner: string;
  /** a beállítás varázslóban megadott PIN kód (feloldáshoz) */
  pin: string;
  /** ISO időbélyeg */
  completedAt: string | null;
};

const DEFAULT_STATE = (): PhoneSetupState => ({
  completed: false,
  owner: "",
  pin: "",
  completedAt: null,
});

/** minden telefonszám külön "készülék" -> új szám = új, üres telefon */
const storageKey = (phoneNumber: string) => `nexus-phone:setup:${phoneNumber}`;

function readState(phoneNumber: string): PhoneSetupState {
  if (typeof window === "undefined") return DEFAULT_STATE();
  try {
    const raw = window.localStorage.getItem(storageKey(phoneNumber));
    if (!raw) return DEFAULT_STATE();
    const parsed = JSON.parse(raw) as Partial<PhoneSetupState>;
    return {
      completed: Boolean(parsed.completed),
      owner: typeof parsed.owner === "string" ? parsed.owner : "",
      pin: typeof parsed.pin === "string" ? parsed.pin : "",
      completedAt: typeof parsed.completedAt === "string" ? parsed.completedAt : null,
    };
  } catch {
    return DEFAULT_STATE();
  }
}

type SetupContextType = PhoneSetupState & {
  /** true, amíg a tárolt állapot betöltése zajlik */
  loading: boolean;
  /** kell-e futtatni a kezdeti beállítást (új telefon) */
  needsSetup: boolean;
  completeSetup: (owner: string, pin?: string) => void;
  setPin: (pin: string) => void;
  resetSetup: () => void;
};

const SetupContext = createContext<SetupContextType | null>(null);

export function SetupProvider({ children }: { children: ReactNode }) {
  const { phoneNumber, activeDeviceId, activePhoneId } = usePhoneCoreStore();
  const [state, setState] = useState<PhoneSetupState>(DEFAULT_STATE);
  const [loading, setLoading] = useState(true);
  const hydrated = useRef<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setState(readState(phoneNumber));
    hydrated.current = phoneNumber;
    setLoading(false);

    if (isFiveMEnv()) {
      // a szerver a forrás: ha ott már van adat, nem kell újra beállítani
      const requestDeviceId = activeDeviceId;
      fetchNui<PhoneSetupState & { deviceId?: string; phoneId?: string }>("getSetupState", {
        phoneNumber,
        deviceId: requestDeviceId,
        phoneId: activePhoneId,
      }).then((data) => {
        if (!data) return;
        if (data.deviceId && data.deviceId !== requestDeviceId) return;
        if (data.phoneId && data.phoneId !== activePhoneId) return;
        setState({
          completed: Boolean(data.completed),
          owner: data.owner ?? "",
          pin: typeof data.pin === "string" ? data.pin : "",
          completedAt: data.completedAt ?? null,
        });
      });
    }
  }, [phoneNumber, activeDeviceId, activePhoneId]);

  useEffect(() => {
    if (hydrated.current !== phoneNumber) return;
    try {
      window.localStorage.setItem(storageKey(phoneNumber), JSON.stringify(state));
    } catch {
      /* storage nem elérhető */
    }
  }, [state, phoneNumber]);

  const completeSetup = useCallback(
    (owner: string, pin = "") => {
      const next: PhoneSetupState = {
        completed: true,
        owner,
        pin,
        completedAt: new Date().toISOString(),
      };
      setState(next);
      if (isFiveMEnv()) {
        fetchNui("saveSetupState", {
          phoneNumber,
          deviceId: activeDeviceId,
          phoneId: activePhoneId,
          ...next,
        });
      }
    },
    [phoneNumber, activeDeviceId, activePhoneId],
  );

  const setPin = useCallback(
    (pin: string) => {
      setState((prev) => {
        const next = { ...prev, pin };
        if (isFiveMEnv()) fetchNui("saveSetupState", {
          phoneNumber,
          deviceId: activeDeviceId,
          phoneId: activePhoneId,
          ...next,
        });
        return next;
      });
    },
    [phoneNumber, activeDeviceId, activePhoneId],
  );

  const resetSetup = useCallback(() => {
    const next = DEFAULT_STATE();
    setState(next);
    if (isFiveMEnv()) {
      fetchNui("saveSetupState", {
        phoneNumber,
        deviceId: activeDeviceId,
        phoneId: activePhoneId,
        ...next,
      });
    }
  }, [phoneNumber, activeDeviceId, activePhoneId]);

  return (
    <SetupContext.Provider
      value={{
        ...state,
        loading,
        needsSetup: !loading && !state.completed,
        completeSetup,
        setPin,
        resetSetup,
      }}
    >
      {children}
    </SetupContext.Provider>
  );
}

export function useSetupStore() {
  const ctx = useContext(SetupContext);
  if (!ctx) throw new Error("useSetupStore must be used inside <SetupProvider>");
  return ctx;
}
