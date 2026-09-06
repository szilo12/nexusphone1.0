import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { PHONE_APPS, DOCK_APPS, type PhoneApp } from "../apps";
import { usePhoneCoreStore } from "./phoneCoreStore";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";

export type WidgetType = "clock" | "weather" | "citizen" | "search";

export type GridItem =
  | { id: string; type: "app"; app: PhoneApp; span: 1 }
  | { id: string; type: "widget"; widgetType: WidgetType; span: number };

const GRID_SLOTS_PER_PAGE = 28; // 4 oszlop x 7 sor
const TOTAL_GRID_SLOTS = GRID_SLOTS_PER_PAGE * 2; // 2 oldal = 56 hely

export const createDefaultGridSlots = (): (GridItem | null)[] => {
  const slots: (GridItem | null)[] = Array(TOTAL_GRID_SLOTS).fill(null);

  // Slot 0: Clock Widget (span 4 -> fills slots 0..3)
  slots[0] = { id: "widget-clock", type: "widget", widgetType: "clock", span: 4 };

  // Slot 4: Weather Widget (span 4 -> fills slots 4..7)
  slots[4] = { id: "widget-weather", type: "widget", widgetType: "weather", span: 4 };

  // Slot 8: Citizen Banner Widget (span 4 -> fills slots 8..11)
  slots[8] = { id: "widget-citizen", type: "widget", widgetType: "citizen", span: 4 };

  // Slot 12: Search Widget (span 4 -> fills slots 12..15)
  slots[12] = { id: "widget-search", type: "widget", widgetType: "search", span: 4 };

  // Fill remaining slots starting from index 16 with PHONE_APPS
  let appIdx = 0;
  for (let i = 16; i < TOTAL_GRID_SLOTS && appIdx < PHONE_APPS.length; i++) {
    slots[i] = { id: PHONE_APPS[appIdx].id, type: "app", app: PHONE_APPS[appIdx], span: 1 };
    appIdx++;
  }

  return slots;
};

export function moveAppInGrid(
  slots: (GridItem | null)[],
  fromIndex: number,
  toIndex: number
): (GridItem | null)[] {
  if (
    fromIndex < 0 ||
    fromIndex >= slots.length ||
    toIndex < 0 ||
    toIndex >= slots.length ||
    fromIndex === toIndex
  ) {
    return slots;
  }

  const updated = [...slots];
  const itemToMove = updated[fromIndex];
  if (!itemToMove) return slots;

  // If itemToMove is a 4-span widget
  if (itemToMove.type === "widget" && itemToMove.span === 4) {
    const fromRow = Math.floor(fromIndex / 4) * 4;
    const targetRow = Math.floor(toIndex / 4) * 4;
    if (fromRow === targetRow) return slots;

    // Swap the 4 slots of fromRow with the 4 slots of targetRow cleanly
    for (let c = 0; c < 4; c++) {
      const temp = updated[fromRow + c];
      updated[fromRow + c] = updated[targetRow + c];
      updated[targetRow + c] = temp;
    }
    return updated;
  }

  // Moving a single-slot item (app or small widget)
  const targetItem = updated[toIndex];

  // Case 1: Target slot is empty -> Move directly without touching any other apps!
  if (targetItem === null) {
    updated[fromIndex] = null;
    updated[toIndex] = itemToMove;
    return updated;
  }

  // Case 2: Target slot is occupied by an app -> Clean direct swap between source and target
  if (targetItem.type === "app") {
    updated[fromIndex] = targetItem;
    updated[toIndex] = itemToMove;
    return updated;
  }

  // Case 3: Target slot is occupied by a 4-span widget -> Swap the app with the widget
  if (targetItem.type === "widget" && targetItem.span === 4) {
    const targetRow = Math.floor(toIndex / 4) * 4;
    // Swap item with widget at targetRow
    updated[fromIndex] = updated[targetRow];
    updated[targetRow] = itemToMove;
    return updated;
  }

  // Fallback: direct swap
  updated[fromIndex] = targetItem;
  updated[toIndex] = itemToMove;
  return updated;
}

type AppsContextType = {
  apps: PhoneApp[];
  dockApps: (PhoneApp | null)[];
  gridSlots: (GridItem | null)[];
  setApps: (apps: PhoneApp[]) => void;
  removeApp: (itemId: string) => void;
  addApp: (app: PhoneApp) => void;
  addWidget: (widgetType: WidgetType) => void;
  moveApp: (fromIndex: number, toIndex: number) => void;
  resetApps: () => void;
  badges: Record<string, number>;
  setBadge: (appId: string, count: number) => void;
  clearBadge: (appId: string) => void;
  setBadges: (badges: Record<string, number>) => void;
  incrementBadge: (appId: string, amount?: number) => void;
  decrementBadge: (appId: string, amount?: number) => void;
  setDockSlot: (index: number, app: PhoneApp | null) => void;
  removeFromDock: (appId: string) => void;
  addToDock: (app: PhoneApp) => void;
};

const AppsContext = createContext<AppsContextType | null>(null);

export function AppsProvider({ children }: { children: ReactNode }) {
  const { phoneNumber, activeDeviceId, activePhoneId } = usePhoneCoreStore();
  const [gridSlots, setGridSlots] = useState<(GridItem | null)[]>(createDefaultGridSlots);
  const [dockApps, setDockApps] = useState<(PhoneApp | null)[]>(() => [...DOCK_APPS]);
  const [badges, setBadgesState] = useState<Record<string, number>>({});
  const layoutReady = useRef(false);

  useEffect(() => {
    if (!isFiveMEnv()) return;
    layoutReady.current = false;
    setGridSlots(createDefaultGridSlots());
    setDockApps([...DOCK_APPS]);
    fetchNui("getAppLayout", { phoneNumber, deviceId: activeDeviceId, phoneId: activePhoneId });
  }, [phoneNumber, activeDeviceId, activePhoneId]);

  // NUI Event Listeners
  useNuiEvent<any>("setAppLayout", (payload) => {
    if (!payload) return;
    if (payload.deviceId && payload.deviceId !== activeDeviceId) return;
    if (payload.phoneId && activePhoneId && payload.phoneId !== activePhoneId) return;
    if (Array.isArray(payload.gridSlots)) {
      let restored = payload.gridSlots.map((item: any) => {
        if (!item) return null;
        if (item.type === "widget") return { id: item.id, type: "widget", widgetType: item.widgetType, span: item.span || 4 } as GridItem;
        const app = PHONE_APPS.find((candidate) => candidate.id === item.id);
        return app ? ({ id: app.id, type: "app", app, span: 1 } as GridItem) : null;
      });

      // Régi (4x6-os, 48 slotos) mentések migrációja az új 4x7-es rácsra.
      // Az első oldal végére és a második oldal végére kerül egy-egy új üres sor,
      // így a korábban a 2. oldalon lévő ikonok nem csúsznak át az 1. oldalra.
      if (restored.length === 48) {
        restored = [
          ...restored.slice(0, 24),
          ...Array(4).fill(null),
          ...restored.slice(24, 48),
          ...Array(4).fill(null),
        ];
      }

      while (restored.length < TOTAL_GRID_SLOTS) restored.push(null);
      setGridSlots(restored.slice(0, TOTAL_GRID_SLOTS));
    }
    if (Array.isArray(payload.dockAppIds)) {
      setDockApps(payload.dockAppIds.slice(0, 4).map((id: string | null) =>
        id ? PHONE_APPS.find((app) => app.id === id) || null : null
      ));
    }
    layoutReady.current = true;
  });

  useNuiEvent<{ appId?: string; app?: string; count?: number; badge?: number } | any>("setBadge", (data) => {
    const id = data?.appId || data?.app;
    const count = typeof data?.count === "number" ? data.count : (typeof data?.badge === "number" ? data.badge : 1);
    if (id) {
      setBadge(id, count);
    }
  });

  useNuiEvent<{ appId?: string; app?: string } | string>("clearBadge", (data) => {
    const id = typeof data === "string" ? data : (data?.appId || data?.app);
    if (id) {
      clearBadge(id);
    }
  });

  useNuiEvent<Record<string, number>>("setBadges", (badgesData) => {
    if (badgesData && typeof badgesData === "object") {
      setBadges(badgesData);
    }
  });

  useEffect(() => {
    if (!isFiveMEnv() || !layoutReady.current) return;
    const timer = window.setTimeout(() => {
      fetchNui("saveAppLayout", {
        deviceId: activeDeviceId,
        phoneId: activePhoneId,
        gridSlots: gridSlots.map((item) => item ? {
          id: item.id,
          type: item.type,
          widgetType: item.type === "widget" ? item.widgetType : undefined,
          span: item.span,
        } : null),
        dockAppIds: dockApps.map((app) => app?.id || null),
      });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [gridSlots, dockApps, phoneNumber, activeDeviceId, activePhoneId]);

  const apps = useMemo(
    () =>
      gridSlots
        .filter((item): item is GridItem & { type: "app" } => item !== null && item.type === "app")
        .map((item) => item.app),
    [gridSlots]
  );

  const setApps = useCallback((newApps: PhoneApp[]) => {
    const slots: (GridItem | null)[] = newApps.map((app) => ({
      id: app.id,
      type: "app",
      app,
      span: 1,
    }));
    while (slots.length < TOTAL_GRID_SLOTS) {
      slots.push(null);
    }
    setGridSlots(slots);
  }, []);

  const removeApp = useCallback((itemId: string) => {
    setGridSlots((prev) => prev.map((item) => (item?.id === itemId ? null : item)));
  }, []);

  const addApp = useCallback((app: PhoneApp) => {
    setGridSlots((prev) => {
      if (prev.some((a) => a?.id === app.id)) return prev;
      const firstEmptyIndex = prev.findIndex((item) => item === null);
      const updated = [...prev];
      const newItem: GridItem = { id: app.id, type: "app", app, span: 1 };
      if (firstEmptyIndex !== -1) {
        updated[firstEmptyIndex] = newItem;
      } else {
        updated.push(newItem);
      }
      return updated;
    });
  }, []);

  const addWidget = useCallback((widgetType: WidgetType) => {
    const span = 4; // All home screen widgets span 4 columns wide across the screen
    const widgetId = `widget-${widgetType}-${Date.now()}`;
    setGridSlots((prev) => {
      const firstEmptyIndex = prev.findIndex((item) => item === null);
      if (firstEmptyIndex === -1) return prev;
      const updated = [...prev];
      updated[firstEmptyIndex] = {
        id: widgetId,
        type: "widget",
        widgetType,
        span,
      };
      return updated;
    });
  }, []);

  const moveApp = useCallback((fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;

    // Moving FROM Dock
    if (fromIndex >= 9000) {
      const dockIdx = fromIndex - 9000;
      const dockApp = dockApps[dockIdx];
      if (!dockApp) return;

      // Moving TO Dock
      if (toIndex >= 9000) {
        const targetDockIdx = toIndex - 9000;
        setDockApps((prev) => {
          const next = [...prev];
          const temp = next[targetDockIdx];
          next[targetDockIdx] = dockApp;
          next[dockIdx] = temp;
          return next;
        });
        return;
      }

      // Moving FROM Dock TO Grid
      if (toIndex >= 0 && toIndex < TOTAL_GRID_SLOTS) {
        setGridSlots((prev) => {
          const updated = [...prev];
          const targetItem = updated[toIndex];
          updated[toIndex] = { id: dockApp.id, type: "app", app: dockApp, span: 1 };
          if (targetItem && targetItem.type === "app") {
            setDockApps((prevDock) => {
              const nextDock = [...prevDock];
              nextDock[dockIdx] = targetItem.app;
              return nextDock;
            });
          } else {
            setDockApps((prevDock) => {
              const nextDock = [...prevDock];
              nextDock[dockIdx] = null;
              return nextDock;
            });
          }
          return updated;
        });
        return;
      }
    }

    // Moving FROM Grid TO Dock
    if (toIndex >= 9000 && fromIndex >= 0 && fromIndex < TOTAL_GRID_SLOTS) {
      const targetDockIdx = toIndex - 9000;
      setGridSlots((prev) => {
        const itemToMove = prev[fromIndex];
        if (!itemToMove || itemToMove.type !== "app") return prev;

        const currentDockApp = dockApps[targetDockIdx];
        const updatedGrid = [...prev];
        updatedGrid[fromIndex] = currentDockApp
          ? { id: currentDockApp.id, type: "app", app: currentDockApp, span: 1 }
          : null;

        setDockApps((prevDock) => {
          const nextDock = [...prevDock];
          nextDock[targetDockIdx] = itemToMove.app;
          return nextDock;
        });

        return updatedGrid;
      });
      return;
    }

    // Standard Grid-to-Grid move
    setGridSlots((prev) => moveAppInGrid(prev, fromIndex, toIndex));
  }, [dockApps]);

  const resetApps = useCallback(() => {
    setGridSlots(createDefaultGridSlots());
    setDockApps([...DOCK_APPS]);
  }, []);

  const setBadge = useCallback((appId: string, count: number) => {
    setBadgesState((prev) => ({ ...prev, [appId]: Math.max(0, count) }));
  }, []);

  const clearBadge = useCallback((appId: string) => {
    setBadgesState((prev) => {
      if (!(appId in prev)) return prev;
      const next = { ...prev };
      delete next[appId];
      return next;
    });
  }, []);

  const setBadges = useCallback((newBadges: Record<string, number>) => {
    setBadgesState(newBadges || {});
  }, []);

  const incrementBadge = useCallback((appId: string, amount: number = 1) => {
    setBadgesState((prev) => ({
      ...prev,
      [appId]: Math.max(0, (prev[appId] || 0) + amount),
    }));
  }, []);

  const decrementBadge = useCallback((appId: string, amount: number = 1) => {
    setBadgesState((prev) => ({
      ...prev,
      [appId]: Math.max(0, (prev[appId] || 0) - amount),
    }));
  }, []);

  const setDockSlot = useCallback((index: number, app: PhoneApp | null) => {
    setDockApps((prev) => {
      const copy = [...prev];
      copy[index] = app;
      return copy;
    });
  }, []);

  const removeFromDock = useCallback((appId: string) => {
    setDockApps((prev) => prev.map((item) => (item?.id === appId ? null : item)));
  }, []);

  const addToDock = useCallback((app: PhoneApp) => {
    setDockApps((prev) => {
      if (prev.some((a) => a?.id === app.id)) return prev;
      const firstEmptySlot = prev.findIndex((item) => item === null);
      if (firstEmptySlot !== -1) {
        const copy = [...prev];
        copy[firstEmptySlot] = app;
        return copy;
      }
      return prev;
    });
  }, []);

  return (
    <AppsContext.Provider
      value={{
        apps,
        dockApps,
        gridSlots,
        setApps,
        removeApp,
        addApp,
        addWidget,
        moveApp,
        resetApps,
        badges,
        setBadge,
        clearBadge,
        setBadges,
        incrementBadge,
        decrementBadge,
        setDockSlot,
        removeFromDock,
        addToDock,
      }}
    >
      {children}
    </AppsContext.Provider>
  );
}

export function useAppsStore() {
  const ctx = useContext(AppsContext);
  if (!ctx) throw new Error("useAppsStore must be used inside <AppsProvider>");
  return ctx;
}
