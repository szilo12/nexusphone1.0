import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePhoneCoreStore } from "./phoneCoreStore";
import { useNotificationsStore } from "./notificationsStore";
import { useSettingsStore } from "./settingsStore";
import { useLiveActivitiesStore } from "./liveActivitiesStore";

export type AlarmItem = {
  id: string;
  hour: number;
  minute: number;
  label: string;
  enabled: boolean;
  repeatDays: number[];
  lastTriggeredMinute?: string | null;
};

export type StopwatchState = {
  running: boolean;
  startedAt: number | null;
  elapsedMs: number;
  laps: number[];
};

export type TimerState = {
  label: string;
  durationSec: number;
  remainingSec: number;
  running: boolean;
  endsAt: number | null;
  lastFinishedAt?: number | null;
};

type ClockState = {
  alarms: AlarmItem[];
  worldClocks: string[];
  stopwatch: StopwatchState;
  timer: TimerState;
};

type ClockContextType = ClockState & {
  now: number;
  stopwatchElapsed: number;
  timerRemaining: number;
  addAlarm: () => void;
  updateAlarm: (id: string, patch: Partial<AlarmItem>) => void;
  removeAlarm: (id: string) => void;
  addWorldClock: (zone: string) => void;
  removeWorldClock: (zone: string) => void;
  toggleStopwatch: () => void;
  lapStopwatch: () => void;
  resetStopwatch: () => void;
  setTimerPreset: (seconds: number) => void;
  setTimerDuration: (seconds: number) => void;
  setTimerLabel: (label: string) => void;
  toggleTimer: () => void;
  resetTimer: () => void;
};

const ClockContext = createContext<ClockContextType | null>(null);
const DEFAULT_WORLD_CLOCKS = ["Europe/Budapest", "America/New_York", "Asia/Tokyo"];
const uid = () => globalThis.crypto?.randomUUID?.() || `clock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const createDefaultState = (): ClockState => ({
  alarms: [{ id: uid(), hour: 7, minute: 30, label: "", enabled: false, repeatDays: [1, 2, 3, 4, 5], lastTriggeredMinute: null }],
  worldClocks: DEFAULT_WORLD_CLOCKS,
  stopwatch: { running: false, startedAt: null, elapsedMs: 0, laps: [] },
  timer: { label: "", durationSec: 300, remainingSec: 300, running: false, endsAt: null, lastFinishedAt: null },
});

function stopwatchElapsed(state: StopwatchState, now: number) {
  if (!state.running || !state.startedAt) return state.elapsedMs;
  return state.elapsedMs + Math.max(0, now - state.startedAt);
}

function isAlarmDue(alarm: AlarmItem, now: Date) {
  if (!alarm.enabled || alarm.hour !== now.getHours() || alarm.minute !== now.getMinutes()) return false;
  if (alarm.repeatDays.length > 0 && !alarm.repeatDays.includes(now.getDay())) return false;
  const minuteKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}-${now.getMinutes()}`;
  return alarm.lastTriggeredMinute !== minuteKey;
}

export function ClockProvider({ children }: { children: ReactNode }) {
  const { activePhoneId, activeDeviceId, phoneNumber } = usePhoneCoreStore();
  const { notify } = useNotificationsStore();
  const { t } = useSettingsStore();
  const { upsertActivity, removeActivity } = useLiveActivitiesStore();
  const [state, setState] = useState<ClockState>(() => createDefaultState());
  const [now, setNow] = useState(Date.now());
  const hydratedKey = useRef<string | null>(null);
  const lastPhysicalStorageId = useRef<string>(activePhoneId || activeDeviceId || phoneNumber || "default");
  if (activePhoneId || activeDeviceId) {
    lastPhysicalStorageId.current = activePhoneId || activeDeviceId || lastPhysicalStorageId.current;
  }
  const storageId = activePhoneId || activeDeviceId || lastPhysicalStorageId.current || phoneNumber || "default";
  const key = `nexus_phone_clock:${storageId}`;

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      setState(createDefaultState());
      hydratedKey.current = key;
      return;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<ClockState>;
      const base = createDefaultState();
      setState({
        alarms: Array.isArray(parsed.alarms) ? parsed.alarms : base.alarms,
        worldClocks: Array.isArray(parsed.worldClocks) && parsed.worldClocks.length ? parsed.worldClocks : base.worldClocks,
        stopwatch: parsed.stopwatch ? { ...base.stopwatch, ...parsed.stopwatch } : base.stopwatch,
        timer: parsed.timer ? { ...base.timer, ...parsed.timer } : base.timer,
      });
    } catch {
      setState(createDefaultState());
    }
    hydratedKey.current = key;
  }, [key]);

  useEffect(() => {
    if (hydratedKey.current !== key) return;
    window.localStorage.setItem(key, JSON.stringify(state));
  }, [key, state]);

  const currentStopwatch = useMemo(() => stopwatchElapsed(state.stopwatch, now), [state.stopwatch, now]);
  const currentTimer = useMemo(() => {
    if (!state.timer.running || !state.timer.endsAt) return Math.max(0, state.timer.remainingSec);
    return Math.max(0, Math.ceil((state.timer.endsAt - now) / 1000));
  }, [state.timer, now]);

  useEffect(() => {
    const date = new Date(now);
    const minuteKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${date.getHours()}-${date.getMinutes()}`;
    const triggered: AlarmItem[] = [];
    const nextAlarms = state.alarms.map((alarm) => {
      if (!isAlarmDue(alarm, date)) return alarm;
      triggered.push(alarm);
      return { ...alarm, enabled: alarm.repeatDays.length > 0 ? alarm.enabled : false, lastTriggeredMinute: minuteKey };
    });

    const timerFinished = Boolean(state.timer.running && state.timer.endsAt && now >= state.timer.endsAt && state.timer.lastFinishedAt !== state.timer.endsAt);
    if (!triggered.length && !timerFinished) return;

    triggered.forEach((alarm) => notify({
      appId: "clock",
      title: t("clockAlarmRingingTitle"),
      body: alarm.label.trim() || t("clockAlarmRingingBody"),
      tile: "bg-gradient-to-br from-app-orange to-app-red",
    }));

    if (timerFinished) {
      notify({
        appId: "clock",
        title: t("clockTimerDoneTitle"),
        body: state.timer.label.trim() || t("clockTimerDoneBody"),
        tile: "bg-gradient-to-br from-app-blue to-app-sky",
      });
    }

    setState((current) => ({
      ...current,
      alarms: triggered.length ? nextAlarms : current.alarms,
      timer: timerFinished ? { ...current.timer, running: false, remainingSec: 0, endsAt: null, lastFinishedAt: state.timer.endsAt } : current.timer,
    }));
  }, [now, state.alarms, state.timer, notify, t]);

  useEffect(() => {
    if (!state.stopwatch.running && state.stopwatch.elapsedMs <= 0) {
      removeActivity("stopwatch-primary");
      return;
    }
    upsertActivity({
      id: "stopwatch-primary",
      type: "stopwatch",
      status: state.stopwatch.running ? "running" : "paused",
      startedAt: state.stopwatch.running ? state.stopwatch.startedAt : null,
      payload: { elapsedMs: state.stopwatch.elapsedMs, laps: state.stopwatch.laps.length, openApp: "clock" },
    });
  }, [state.stopwatch.running, state.stopwatch.startedAt, state.stopwatch.elapsedMs, state.stopwatch.laps.length, upsertActivity, removeActivity]);

  const addAlarm = useCallback(() => setState((current) => ({
    ...current,
    alarms: [{ id: uid(), hour: 8, minute: 0, label: "", enabled: true, repeatDays: [], lastTriggeredMinute: null }, ...current.alarms],
  })), []);

  const updateAlarm = useCallback((id: string, patch: Partial<AlarmItem>) => setState((current) => ({
    ...current,
    alarms: current.alarms.map((alarm) => alarm.id === id ? { ...alarm, ...patch } : alarm),
  })), []);

  const removeAlarm = useCallback((id: string) => setState((current) => ({ ...current, alarms: current.alarms.filter((alarm) => alarm.id !== id) })), []);
  const addWorldClock = useCallback((zone: string) => setState((current) => current.worldClocks.includes(zone) ? current : { ...current, worldClocks: [...current.worldClocks, zone] }), []);
  const removeWorldClock = useCallback((zone: string) => setState((current) => ({ ...current, worldClocks: current.worldClocks.filter((item) => item !== zone) })), []);

  const toggleStopwatch = useCallback(() => setState((current) => {
    if (current.stopwatch.running) {
      const elapsed = stopwatchElapsed(current.stopwatch, Date.now());
      return { ...current, stopwatch: { ...current.stopwatch, running: false, startedAt: null, elapsedMs: elapsed } };
    }
    return { ...current, stopwatch: { ...current.stopwatch, running: true, startedAt: Date.now() } };
  }), []);

  const lapStopwatch = useCallback(() => setState((current) => current.stopwatch.running ? ({
    ...current,
    stopwatch: { ...current.stopwatch, laps: [stopwatchElapsed(current.stopwatch, Date.now()), ...current.stopwatch.laps] },
  }) : current), []);

  const resetStopwatch = useCallback(() => {
    setState((current) => ({ ...current, stopwatch: { running: false, startedAt: null, elapsedMs: 0, laps: [] } }));
    removeActivity("stopwatch-primary");
  }, [removeActivity]);

  const setTimerPreset = useCallback((seconds: number) => setState((current) => ({
    ...current,
    timer: { ...current.timer, durationSec: Math.max(1, seconds), remainingSec: Math.max(1, seconds), running: false, endsAt: null, lastFinishedAt: null },
  })), []);

  const setTimerDuration = useCallback((seconds: number) => setState((current) => ({
    ...current,
    timer: { ...current.timer, durationSec: Math.max(1, seconds), remainingSec: Math.max(1, seconds), running: false, endsAt: null, lastFinishedAt: null },
  })), []);

  const setTimerLabel = useCallback((label: string) => setState((current) => ({ ...current, timer: { ...current.timer, label } })), []);

  const toggleTimer = useCallback(() => setState((current) => {
    if (current.timer.running) {
      return { ...current, timer: { ...current.timer, running: false, remainingSec: Math.max(0, Math.ceil(((current.timer.endsAt || Date.now()) - Date.now()) / 1000)), endsAt: null } };
    }
    const remaining = current.timer.remainingSec > 0 ? current.timer.remainingSec : current.timer.durationSec;
    return { ...current, timer: { ...current.timer, running: true, remainingSec: remaining, endsAt: Date.now() + remaining * 1000, lastFinishedAt: null } };
  }), []);

  const resetTimer = useCallback(() => setState((current) => ({
    ...current,
    timer: { ...current.timer, running: false, endsAt: null, remainingSec: current.timer.durationSec, lastFinishedAt: null },
  })), []);

  const value = useMemo<ClockContextType>(() => ({
    ...state,
    now,
    stopwatchElapsed: currentStopwatch,
    timerRemaining: currentTimer,
    addAlarm,
    updateAlarm,
    removeAlarm,
    addWorldClock,
    removeWorldClock,
    toggleStopwatch,
    lapStopwatch,
    resetStopwatch,
    setTimerPreset,
    setTimerDuration,
    setTimerLabel,
    toggleTimer,
    resetTimer,
  }), [state, now, currentStopwatch, currentTimer, addAlarm, updateAlarm, removeAlarm, addWorldClock, removeWorldClock, toggleStopwatch, lapStopwatch, resetStopwatch, setTimerPreset, setTimerDuration, setTimerLabel, toggleTimer, resetTimer]);

  return <ClockContext.Provider value={value}>{children}</ClockContext.Provider>;
}

export function useClockStore() {
  const context = useContext(ClockContext);
  if (!context) throw new Error("useClockStore must be used inside ClockProvider");
  return context;
}
