import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { SEED_CALLS } from "../data";
import type { CallEntry, CallState } from "../types";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { useNotificationsStore } from "./notificationsStore";

const now = () =>
  new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });

const uid = () => Math.random().toString(36).slice(2, 10);

type CallsContextType = {
  callHistory: CallEntry[];
  setCallHistory: (calls: CallEntry[]) => void;
  callState: CallState | null;
  startCall: (number: string, name?: string) => void;
  receiveCall: (number: string, name?: string) => void;
  answerCall: () => void;
  markCallAnswered: () => void;
  endCall: () => void;
};

const CallsContext = createContext<CallsContextType | null>(null);

export function CallsProvider({ children }: { children: ReactNode }) {
  const [callHistory, setCallHistoryState] = useState<CallEntry[]>(SEED_CALLS);
  const [callState, setCallState] = useState<CallState | null>(null);
  const { notify } = useNotificationsStore();

  const receiveCall = useCallback((number: string, name?: string) => {
    setCallState({
      active: true,
      number,
      name: name ?? number,
      incoming: true,
      answered: false,
      seconds: 0,
    });
  }, []);

  const markCallAnswered = useCallback(() => {
    setCallState((c) => (c ? { ...c, answered: true, seconds: 0 } : c));
  }, []);

  // NUI Event Listeners
  useNuiEvent<CallEntry[]>("setCallHistory", (calls) => {
    if (Array.isArray(calls)) {
      setCallHistoryState(calls);
    }
  });

  useNuiEvent<{ number?: string; name?: string; caller?: string; callerName?: string }>("receiveCall", (data) => {
    const num = data?.number || data?.caller || "Ismeretlen";
    const name = data?.name || data?.callerName || num;
    receiveCall(num, name);
  });

  useNuiEvent<void>("callAnswered", () => {
    markCallAnswered();
  });

  useNuiEvent<{ number?: string; name?: string } | any>("missedCall", (data) => {
    const callerName = data?.name || data?.number || "Ismeretlen hívó";
    notify({
      appId: "calls",
      title: "Nem fogadott hívás",
      body: `${callerName} hívott`,
      tile: "bg-gradient-to-br from-app-red to-rose-500",
    });
  });

  useNuiEvent<void>("endCall", () => {
    setCallState(null);
  });

  // Call timer
  useEffect(() => {
    if (!callState?.answered) return;
    const interval = setInterval(
      () => setCallState((c) => (c ? { ...c, seconds: c.seconds + 1 } : c)),
      1000,
    );
    return () => clearInterval(interval);
  }, [callState?.answered]);

  const startCall = useCallback((number: string, name?: string) => {
    setCallState({
      active: true,
      number,
      name: name ?? number,
      incoming: false,
      answered: false,
      seconds: 0,
    });

    if (isFiveMEnv()) {
      fetchNui("startCall", { number });
    }
  }, []);

  const answerCall = useCallback(() => {
    setCallState((c) => (c ? { ...c, answered: true } : c));

    if (isFiveMEnv()) {
      fetchNui("answerCall");
    }
  }, []);

  const endCall = useCallback(() => {
    setCallState((c) => {
      if (c) {
        const record: CallEntry = {
          id: uid(),
          name: c.name === c.number ? undefined : c.name,
          number: c.number,
          direction: c.incoming ? "incoming" : "outgoing",
          missed: !c.answered,
          time: now(),
          duration: c.seconds,
        };

        setCallHistoryState((h) => [record, ...h]);

        if (isFiveMEnv()) {
          fetchNui("endCall", record);
        }
      }
      return null;
    });
  }, []);

  return (
    <CallsContext.Provider
      value={{
        callHistory,
        setCallHistory: setCallHistoryState,
        callState,
        startCall,
        receiveCall,
        answerCall,
        markCallAnswered,
        endCall,
      }}
    >
      {children}
    </CallsContext.Provider>
  );
}

export function useCallsStore() {
  const ctx = useContext(CallsContext);
  if (!ctx) throw new Error("useCallsStore must be used inside <CallsProvider>");
  return ctx;
}
