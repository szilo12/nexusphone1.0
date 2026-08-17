import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { SEED_CALLS } from "../data";
import type { CallEntry, CallState } from "../types";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { useNotificationsStore } from "./notificationsStore";

const now = () =>
  new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });

const uid = () => Math.random().toString(36).slice(2, 10);

type CallEventPayload = {
  deviceId?: string;
  phoneId?: string;
  callId?: string;
  status?: CallState["status"];
  reason?: string;
  number?: string;
  name?: string;
  caller?: string;
  callerName?: string;
  voiceProvider?: string;
  record?: CallEntry;
};

type CallsContextType = {
  callHistory: CallEntry[];
  setCallHistory: (calls: CallEntry[]) => void;
  callState: CallState | null;
  startCall: (number: string, name?: string) => void;
  receiveCall: (number: string, name?: string) => void;
  answerCall: () => void;
  markCallAnswered: (payload?: CallEventPayload) => void;
  endCall: () => void;
};

const CallsContext = createContext<CallsContextType | null>(null);

export function CallsProvider({ children }: { children: ReactNode }) {
  const [callHistory, setCallHistoryState] = useState<CallEntry[]>(SEED_CALLS);
  const [callState, setCallState] = useState<CallState | null>(null);
  const callStateRef = useRef<CallState | null>(null);
  const { notify } = useNotificationsStore();
  const activeDeviceRef = useRef<{ deviceId: string; phoneId?: string } | null>(null);

  useEffect(() => {
    callStateRef.current = callState;
  }, [callState]);

  const matchesActiveDevice = useCallback((payload?: CallEventPayload) => {
    if (!isFiveMEnv()) return true;
    const active = activeDeviceRef.current;
    if (!active) return false;
    if (payload?.deviceId && payload.deviceId !== active.deviceId) return false;
    if (payload?.phoneId && active.phoneId && payload.phoneId !== active.phoneId) return false;
    return true;
  }, []);

  const addHistoryRecord = useCallback((record?: CallEntry) => {
    if (!record?.id || !record.number) return;
    setCallHistoryState((history) => {
      const withoutDuplicate = history.filter((entry) => entry.id !== record.id);
      return [record, ...withoutDuplicate].slice(0, 100);
    });
  }, []);

  const receiveCall = useCallback((number: string, name?: string) => {
    setCallState({
      active: true,
      number,
      name: name ?? number,
      incoming: true,
      answered: false,
      seconds: 0,
      status: "incoming",
    });
  }, []);

  const markCallAnswered = useCallback((payload?: CallEventPayload) => {
    setCallState((current) =>
      current
        ? {
            ...current,
            callId: payload?.callId ?? current.callId,
            voiceProvider: payload?.voiceProvider ?? current.voiceProvider,
            answered: true,
            status: "active",
            reason: undefined,
            seconds: 0,
          }
        : current,
    );
  }, []);

  useNuiEvent<CallEntry[]>("setCallHistory", (calls) => {
    if (Array.isArray(calls)) setCallHistoryState(calls);
  });

  useNuiEvent<{ deviceId?: string; phoneId?: string }>("phone:deviceReady", (data) => {
    activeDeviceRef.current = typeof data?.deviceId === "string"
      ? { deviceId: data.deviceId, phoneId: data.phoneId }
      : null;
    setCallState(null);
    setCallHistoryState([]);
  });

  useNuiEvent("phone:deviceClosed", () => {
    activeDeviceRef.current = null;
    setCallState(null);
    setCallHistoryState([]);
  });

  useNuiEvent<CallEventPayload>("receiveCall", (data) => {
    if (!matchesActiveDevice(data)) return;
    const number = data?.number || data?.caller || "Ismeretlen";
    setCallState({
      active: true,
      callId: data?.callId,
      number,
      name: data?.name || data?.callerName || number,
      incoming: true,
      answered: false,
      seconds: 0,
      status: "incoming",
      voiceProvider: data?.voiceProvider,
    });
  });

  useNuiEvent<CallEventPayload>("callAnswered", (data) => {
    if (!matchesActiveDevice(data)) return;
    markCallAnswered(data);
  });

  useNuiEvent<CallEventPayload>("callHistoryRecord", (data) => {
    if (!data || !matchesActiveDevice(data)) return;
    addHistoryRecord(data.record);
  });

  useNuiEvent<CallEventPayload>("callStatus", (data) => {
    if (!data || !matchesActiveDevice(data)) return;
    addHistoryRecord(data.record);
    if (data.status === "ended") {
      setCallState(null);
      return;
    }
    setCallState((current) => {
      if (!current && !data.number) return current;
      const base: CallState = current ?? {
        active: true,
        name: data.name || data.number || "Ismeretlen",
        number: data.number || "Ismeretlen",
        incoming: false,
        answered: false,
        seconds: 0,
      };
      return {
        ...base,
        callId: data.callId ?? base.callId,
        name: data.name ?? base.name,
        number: data.number ?? base.number,
        status: data.status ?? base.status,
        reason: data.reason,
        voiceProvider: data.voiceProvider ?? base.voiceProvider,
        answered: data.status === "active" ? true : base.answered,
      };
    });
  });

  useNuiEvent<CallEventPayload>("missedCall", (data) => {
    if (!matchesActiveDevice(data)) return;
    addHistoryRecord(data?.record);
    const callerName = data?.name || data?.number || "Ismeretlen hívó";
    notify({
      appId: "calls",
      title: "Nem fogadott hívás",
      body: `${callerName} hívott`,
      tile: "bg-gradient-to-br from-app-red to-rose-500",
    });
  });

  useNuiEvent<CallEventPayload>("endCall", (data) => {
    const current = callStateRef.current;
    const sameCall = Boolean(
      current
        && (!data?.callId || !current.callId || String(data.callId) === String(current.callId)),
    );
    if (!matchesActiveDevice(data) && !sameCall) return;
    if (current?.callId && data?.callId && String(current.callId) !== String(data.callId)) return;
    addHistoryRecord(data?.record);
    setCallState(null);
  });

  useEffect(() => {
    if (!callState?.answered) return;
    const interval = setInterval(
      () => setCallState((current) => (current ? { ...current, seconds: current.seconds + 1 } : current)),
      1000,
    );
    return () => clearInterval(interval);
  }, [callState?.answered]);

  const startCall = useCallback((number: string, name?: string) => {
    const requestDevice = activeDeviceRef.current;
    setCallState({
      active: true,
      number,
      name: name ?? number,
      incoming: false,
      answered: false,
      seconds: 0,
      status: "dialing",
    });

    if (isFiveMEnv()) {
      void fetchNui<{ ok?: boolean; error?: string }>("startCall", {
        number,
        name,
        deviceId: requestDevice?.deviceId,
        phoneId: requestDevice?.phoneId,
      }).then((result) => {
        if (activeDeviceRef.current?.deviceId !== requestDevice?.deviceId) return;
        if (result?.ok === false) {
          setCallState((current) =>
            current ? { ...current, status: "failed", reason: result.error || "call_failed" } : current,
          );
        }
      });
    }
  }, []);

  const answerCall = useCallback(() => {
    setCallState((current) => (current ? { ...current, status: "connecting" } : current));
    if (isFiveMEnv()) {
      void fetchNui("answerCall", {
        callId: callState?.callId,
        deviceId: activeDeviceRef.current?.deviceId,
        phoneId: activeDeviceRef.current?.phoneId,
      });
    } else {
      markCallAnswered();
    }
  }, [callState?.callId, markCallAnswered]);

  const endCall = useCallback(() => {
    if (isFiveMEnv()) {
      const endingCall = callStateRef.current;
      // A bontas gomb azonnal zarja be a hivas UI-t. A szerver ettol fuggetlenul
      // megkapja a pontos call/device azonositot es mindket fel hangjat leallitja.
      setCallState(null);
      void fetchNui("endCall", {
        callId: endingCall?.callId,
        deviceId: activeDeviceRef.current?.deviceId,
        phoneId: activeDeviceRef.current?.phoneId,
      });
      return;
    }

    setCallState((current) => {
      if (!current) return null;
      addHistoryRecord({
        id: uid(),
        name: current.name === current.number ? undefined : current.name,
        number: current.number,
        direction: current.incoming ? "incoming" : "outgoing",
        missed: !current.answered,
        time: now(),
        duration: current.seconds,
      });
      return null;
    });
  }, [addHistoryRecord]);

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
