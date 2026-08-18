import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { SEED_NOTIFICATIONS } from "../data";
import type { PhoneNotification } from "../types";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useSettingsStore } from "./settingsStore";
import {
  coalesceGroupedNotifications,
  getMessageNotificationGroupKey,
  mergeMessageNotifications,
  upsertGroupedNotification,
} from "../notificationGrouping";

const now = () => new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });
const uid = () => Math.random().toString(36).slice(2, 10);

type NotificationsContextType = {
  notifications: PhoneNotification[];
  latestHeadsUp: PhoneNotification | null;
  setNotifications: (n: PhoneNotification[]) => void;
  notify: (n: Omit<PhoneNotification, "id" | "time"> & { time?: string }) => void;
  addNotification: (n: Omit<PhoneNotification, "id" | "time"> & { id?: string; time?: string }) => void;
  dismissNotification: (id: string) => void;
  clearNotifications: () => void;
  clearHeadsUp: (expectedId?: string) => void;
};

const NotificationsContext = createContext<NotificationsContextType | null>(null);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotificationsState] = useState<PhoneNotification[]>(() => coalesceGroupedNotifications(SEED_NOTIFICATIONS));
  const [latestHeadsUp, setLatestHeadsUp] = useState<PhoneNotification | null>(null);
  const { appNotifications } = useSettingsStore();

  const pushNotification = useCallback((newNotif: PhoneNotification) => {
    setNotificationsState((prev) => upsertGroupedNotification(prev, newNotif));
    setLatestHeadsUp((current) => {
      const currentKey = current ? getMessageNotificationGroupKey(current) : null;
      const incomingKey = getMessageNotificationGroupKey(newNotif);
      if (current && currentKey && incomingKey && currentKey === incomingKey) {
        return mergeMessageNotifications(current, newNotif);
      }
      return newNotif;
    });
  }, []);

  const setNotifications = useCallback((list: PhoneNotification[]) => {
    setNotificationsState(coalesceGroupedNotifications(Array.isArray(list) ? list : []));
  }, []);

  const notify = useCallback((n: Omit<PhoneNotification, "id" | "time"> & { time?: string }) => {
    if (appNotifications[n.appId] === false) return;
    pushNotification({ id: uid(), time: n.time ?? now(), ...n });
  }, [appNotifications, pushNotification]);

  const addNotification = useCallback((n: Omit<PhoneNotification, "id" | "time"> & { id?: string; time?: string }) => {
    if (appNotifications[n.appId] === false) return;
    pushNotification({ id: n.id || uid(), time: n.time ?? now(), ...n });
  }, [appNotifications, pushNotification]);

  const dismissNotification = useCallback((id: string) => {
    setNotificationsState((prev) => prev.filter((n) => n.id !== id));
    setLatestHeadsUp((current) => current?.id === id ? null : current);
    if (isFiveMEnv()) void fetchNui("notifications:dismiss", { id });
  }, []);

  const clearNotifications = useCallback(() => {
    setNotificationsState([]);
    setLatestHeadsUp(null);
    if (isFiveMEnv()) void fetchNui("notifications:clear");
  }, []);

  const clearHeadsUp = useCallback((expectedId?: string) => {
    setLatestHeadsUp((current) => {
      if (!current) return null;
      if (expectedId && current.id !== expectedId) return current;
      return null;
    });
  }, []);

  useNuiEvent("phone:deviceReady", () => {
    if (!isFiveMEnv()) return;
    setNotificationsState([]);
    setLatestHeadsUp(null);
  });

  useNuiEvent<{ preserveHeadsUp?: boolean }>("phone:deviceClosed", (data) => {
    if (!isFiveMEnv()) return;
    if (data?.preserveHeadsUp) return;
    setNotificationsState([]);
    setLatestHeadsUp(null);
  });

  useNuiEvent<PhoneNotification[]>("setNotifications", (list) => {
    if (Array.isArray(list)) setNotifications(list);
  });

  const receiveGenericNotification = useCallback((data: any) => {
    if (!data) return;
    notify({
      appId: data.appId || data.app || "phone",
      title: data.title || "Értesítés",
      body: data.body || data.message || data.text || "",
      tile: data.tile,
      payload: data.payload,
      time: data.time || now(),
    });
  }, [notify]);

  useNuiEvent<any>("notification", receiveGenericNotification);
  useNuiEvent<any>("notify", receiveGenericNotification);
  useNuiEvent<any>("notifications:notify", receiveGenericNotification);

  useNuiEvent<{ id: string }>("dismissNotification", (data) => {
    if (data?.id) dismissNotification(data.id);
  });
  useNuiEvent<void>("clearNotifications", clearNotifications);

  return (
    <NotificationsContext.Provider value={{
      notifications,
      latestHeadsUp,
      setNotifications,
      notify,
      addNotification,
      dismissNotification,
      clearNotifications,
      clearHeadsUp,
    }}>
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotificationsStore() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error("useNotificationsStore must be used inside <NotificationsProvider>");
  return ctx;
}
