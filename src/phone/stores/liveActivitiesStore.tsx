import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { useNuiEvent } from "@/hooks/useNuiEvent";

export type LiveActivityType = "call" | "music" | "taxi" | "gps" | "order" | "stopwatch";

export type LiveActivity = {
  id: string;
  type: LiveActivityType;
  title?: string;
  subtitle?: string;
  status?: string;
  progress?: number | null;
  startedAt?: number | null;
  endsAt?: number | null;
  etaSeconds?: number | null;
  payload?: Record<string, any>;
  deviceId?: string;
  phoneId?: string;
};

type LiveActivitiesContextType = {
  activities: LiveActivity[];
  upsertActivity: (activity: LiveActivity) => void;
  updateActivity: (id: string, patch: Partial<LiveActivity>) => void;
  removeActivity: (id: string) => void;
  clearActivities: () => void;
};

const LiveActivitiesContext = createContext<LiveActivitiesContextType | null>(null);

const PRIORITY: Record<LiveActivityType, number> = {
  call: 100,
  gps: 90,
  taxi: 80,
  order: 70,
  stopwatch: 60,
  music: 50,
};

const sortActivities = (items: LiveActivity[]) => [...items].sort((a, b) => {
  const priority = (PRIORITY[b.type] ?? 0) - (PRIORITY[a.type] ?? 0);
  if (priority !== 0) return priority;
  return (b.startedAt ?? 0) - (a.startedAt ?? 0);
});

function normalizeActivity(raw: Partial<LiveActivity> | null | undefined): LiveActivity | null {
  if (!raw || !raw.type) return null;
  const validTypes: LiveActivityType[] = ["call", "music", "taxi", "gps", "order", "stopwatch"];
  if (!validTypes.includes(raw.type)) return null;
  return {
    id: typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : `${raw.type}-primary`,
    type: raw.type,
    title: typeof raw.title === "string" ? raw.title : undefined,
    subtitle: typeof raw.subtitle === "string" ? raw.subtitle : undefined,
    status: typeof raw.status === "string" ? raw.status : undefined,
    progress: typeof raw.progress === "number" ? Math.max(0, Math.min(1, raw.progress)) : null,
    startedAt: typeof raw.startedAt === "number" ? raw.startedAt : null,
    endsAt: typeof raw.endsAt === "number" ? raw.endsAt : null,
    etaSeconds: typeof raw.etaSeconds === "number" ? Math.max(0, Math.floor(raw.etaSeconds)) : null,
    payload: raw.payload && typeof raw.payload === "object" ? raw.payload : undefined,
    deviceId: typeof raw.deviceId === "string" ? raw.deviceId : undefined,
    phoneId: typeof raw.phoneId === "string" ? raw.phoneId : undefined,
  };
}

export function LiveActivitiesProvider({ children }: { children: ReactNode }) {
  const [activities, setActivities] = useState<LiveActivity[]>([]);
  const lastDeviceRef = useRef<{ deviceId?: string; phoneId?: string } | null>(null);

  const upsertActivity = useCallback((raw: LiveActivity) => {
    const activity = normalizeActivity(raw);
    if (!activity) return;
    setActivities((current) => sortActivities([
      ...current.filter((item) => item.id !== activity.id),
      activity,
    ]));
  }, []);

  const updateActivity = useCallback((id: string, patch: Partial<LiveActivity>) => {
    if (!id) return;
    setActivities((current) => sortActivities(current.map((item) => {
      if (item.id !== id) return item;
      return normalizeActivity({ ...item, ...patch, id: item.id, type: item.type }) ?? item;
    })));
  }, []);

  const removeActivity = useCallback((id: string) => {
    if (!id) return;
    setActivities((current) => current.filter((item) => item.id !== id));
  }, []);

  const clearActivities = useCallback(() => setActivities([]), []);

  useNuiEvent<{ deviceId?: string; phoneId?: string }>("phone:deviceReady", (payload) => {
    const previous = lastDeviceRef.current;
    const changed = Boolean(
      previous && (
        (payload?.deviceId && previous.deviceId && String(payload.deviceId) !== String(previous.deviceId)) ||
        (payload?.phoneId && previous.phoneId && String(payload.phoneId) !== String(previous.phoneId))
      )
    );
    if (changed) clearActivities();
    lastDeviceRef.current = { deviceId: payload?.deviceId, phoneId: payload?.phoneId };
  });

  // A telefon bezárásakor szándékosan nem töröljük az activity-ket.
  // Így a stopper / taxi / rendelés / GPS tovább él, amikor a készüléket újra megnyitják.
  useNuiEvent<any>("liveActivity:set", (payload) => {
    const activity = normalizeActivity(payload);
    if (activity) upsertActivity(activity);
  });
  useNuiEvent<any>("liveActivity:update", (payload) => {
    if (payload?.id) updateActivity(String(payload.id), payload);
  });
  useNuiEvent<any>("liveActivity:remove", (payload) => {
    if (payload?.id) removeActivity(String(payload.id));
  });
  useNuiEvent<any[]>("liveActivities:set", (payload) => {
    if (!Array.isArray(payload)) return;
    setActivities(sortActivities(payload.map((item) => normalizeActivity(item)).filter((item): item is LiveActivity => Boolean(item))));
  });
  useNuiEvent("liveActivities:clear", clearActivities);

  const value = useMemo(() => ({ activities, upsertActivity, updateActivity, removeActivity, clearActivities }), [activities, upsertActivity, updateActivity, removeActivity, clearActivities]);

  return <LiveActivitiesContext.Provider value={value}>{children}</LiveActivitiesContext.Provider>;
}

export function useLiveActivitiesStore() {
  const context = useContext(LiveActivitiesContext);
  if (!context) throw new Error("useLiveActivitiesStore must be used inside LiveActivitiesProvider");
  return context;
}
