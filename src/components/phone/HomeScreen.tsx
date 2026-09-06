import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Mic,
  ScanLine,
  Sun,
  MapPin,
  BadgeCheck,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Trash2,
  Check,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Plus,
  Move,
  Info,
  CheckCircle2,
  Clock,
  Magnet,
  Lock,
} from "lucide-react";
import { motion, AnimatePresence, useAnimationControls } from "motion/react";
import cityBg from "@/assets/city-bg.jpg";
import logo from "@/assets/nexus-logo.png";
import { AppIcon } from "./AppIcon";
import { StatusBar } from "./StatusBar";
import { NavigationBar } from "./NavigationBar";
import { WidgetRenderer } from "./Widgets";
import { PHONE_APPS, DOCK_APPS, paginate, type PhoneApp } from "@/phone/apps";
import { useInstallStore } from "@/phone/stores/installStore";
import { usePhone } from "@/phone/store";
import { type GridItem, type WidgetType, moveAppInGrid } from "@/phone/stores/appsStore";
import { usePhoneCoreStore } from "@/phone/stores/phoneCoreStore";

export function HomeScreen({
  onOpen,
  onPullDown,
}: {
  onOpen?: ((id: string) => void) | undefined;
  onPullDown?: (() => void) | undefined;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [showWidgetPicker, setShowWidgetPicker] = useState(false);

  // Samsung One UI style popup context menu state
  const [popupMenu, setPopupMenu] = useState<{
    app: PhoneApp;
    index: number;
    rect: DOMRect;
  } | null>(null);

  // Direct Drag-to-Reorder & Press State for GridItem
  const [pressState, setPressState] = useState<{
    item: GridItem;
    globalIndex: number;
    startPoint: { x: number; y: number };
    rect: DOMRect;
    startTime: number;
  } | null>(null);

  const [activeDrag, setActiveDrag] = useState<{
    item: GridItem;
    fromIndex: number;
    startPoint: { x: number; y: number };
    hasMoved: boolean;
  } | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [nearEdge, setNearEdge] = useState<"left" | "right" | null>(null);

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDraggingRef = useRef(false);
  const edgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastEdgeTriggerTimeRef = useRef<number>(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const phoneContainerRef = useRef<HTMLDivElement>(null);
  const phoneFrameRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(320);
  const pageMotionControls = useAnimationControls();

  const {
    t,
    notifications,
    notify,
    wallpaper,
    phoneScale,
    installedApps,
    dockApps,
    gridSlots,
    removeApp,
    moveApp,
    addApp,
    addWidget,
    resetApps,
    lockLayout,
    setDockSlot,
    removeFromDock,
    addToDock,
    getBadge,
    recentApps,
  } = usePhone();
  const startPos = useRef<{ x: number; y: number } | null>(null);

  // Automatically turn off editing mode if layout is locked
  useEffect(() => {
    if (lockLayout && isEditing) {
      setIsEditing(false);
    }
  }, [lockLayout, isEditing]);


  useEffect(() => {
    if (!containerRef.current) return;
    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.clientWidth);
      }
    };
    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  // Slot position cache ref to eliminate DOM queries during dragging
  const slotRectsRef = useRef<{ index: number; cx: number; cy: number; rect: DOMRect }[]>([]);

  const refreshSlotRects = () => {
    const phoneElement = phoneContainerRef.current;
    if (!phoneElement) {
      slotRectsRef.current = [];
      return;
    }

    // Only measure slots belonging to this phone. Querying the whole document also
    // picked up hidden/preview phone instances and produced incorrect drop targets.
    const slots = Array.from(
      phoneElement.querySelectorAll("[data-grid-index], [data-dock-index]")
    ) as HTMLElement[];
    slotRectsRef.current = slots.map((s) => {
      const rect = s.getBoundingClientRect();
      const gridIdxAttr = s.getAttribute("data-grid-index");
      const dockIdxAttr = s.getAttribute("data-dock-index");
      const idx = gridIdxAttr !== null ? parseInt(gridIdxAttr, 10) : (dockIdxAttr !== null ? 9000 + parseInt(dockIdxAttr, 10) : 0);
      return {
        index: isNaN(idx) ? 0 : idx,
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
        rect,
      };
    }).filter((slot) => slot.rect.width > 0 && slot.rect.height > 0);
  };

  // Helper function to find the grid or dock slot closest to a pointer coordinate
  const findClosestSlotIndex = (point: { x: number; y: number }): number | null => {
    if (slotRectsRef.current.length === 0) {
      refreshSlotRects();
    }
    let closestInsideIdx: number | null = null;
    let closestNearbyIdx: number | null = null;
    let minInsideDistance = Infinity;
    let minNearbyDistance = Infinity;

    for (const slot of slotRectsRef.current) {
      // Pointer coordinates and DOMRects are both viewport coordinates, so this
      // remains correct at every phone zoom level.
      const padding = Math.max(3, Math.min(slot.rect.width, slot.rect.height) * 0.1);
      const isInside =
        point.x >= slot.rect.left - padding &&
        point.x <= slot.rect.right + padding &&
        point.y >= slot.rect.top - padding &&
        point.y <= slot.rect.bottom + padding;

      const dist = Math.hypot(point.x - slot.cx, point.y - slot.cy);
      const nearbyRadius = Math.max(slot.rect.width, slot.rect.height) * 1.25;

      if (isInside && dist < minInsideDistance) {
        minInsideDistance = dist;
        closestInsideIdx = slot.index;
      } else if (dist < nearbyRadius && dist < minNearbyDistance) {
        minNearbyDistance = dist;
        closestNearbyIdx = slot.index;
      }
    }

    return closestInsideIdx ?? closestNearbyIdx;
  };

  // Handle press start on any grid item (App or Widget)
  const handleItemPressStart = (
    item: GridItem,
    globalIndex: number,
    rect: DOMRect,
    point: { x: number; y: number }
  ) => {
    isDraggingRef.current = false;
    refreshSlotRects();
    setPressState({
      item,
      globalIndex,
      startPoint: point,
      rect,
      startTime: Date.now(),
    });

    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);

    longPressTimerRef.current = setTimeout(() => {
      if (!isDraggingRef.current) {
        if (lockLayout) {
          notify({
            appId: "settings",
            title: t("layoutLockedToastTitle") || "Layout Locked 🔒",
            body: t("layoutLockedToastBody") || "Home screen layout is locked. Go to Settings to unlock.",
            tile: "bg-app-blue",
          });
          return;
        }
        if (item.type === "app") {
          setPopupMenu({ app: item.app, index: globalIndex, rect });
        } else {
          setIsEditing(true);
        }
      }
    }, 280);
  };

  const pageRef = useRef(page);
  pageRef.current = page;
  const totalDotsRef = useRef(2);

  const rafRef = useRef<number | null>(null);
  const latestPointRef = useRef<{ x: number; y: number } | null>(null);

  // Global Pointer Listeners for Direct Dragging and Tapping
  useEffect(() => {
    if (!pressState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const point = { x: e.clientX, y: e.clientY };
      latestPointRef.current = point;

      if (rafRef.current !== null) return;

      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = null;
        const currentPoint = latestPointRef.current;
        if (!currentPoint || !pressState) return;

        const dx = Math.abs(currentPoint.x - pressState.startPoint.x);
        const dy = Math.abs(currentPoint.y - pressState.startPoint.y);

        // If user moved > 4px, enter direct drag mode!
        if (dx > 4 || dy > 4) {
          if (lockLayout) {
            return;
          }
          if (!isDraggingRef.current) {
            isDraggingRef.current = true;
            refreshSlotRects();
            if (longPressTimerRef.current) {
              clearTimeout(longPressTimerRef.current);
              longPressTimerRef.current = null;
            }
            setPopupMenu(null); // Hide popup menu if dragging started
          }

          setActiveDrag({
            item: pressState.item,
            fromIndex: pressState.globalIndex,
            startPoint: pressState.startPoint,
            hasMoved: true,
          });

          setDragPos(currentPoint);

          const closest = findClosestSlotIndex(currentPoint);
          if (closest !== null) {
            let targetIdx = closest;
            if (pressState.item.type === "widget" && pressState.item.span === 4 && closest < 9000) {
              targetIdx = Math.floor(closest / 4) * 4;
            } else if (pressState.item.type === "widget" && pressState.item.span === 2 && closest < 9000) {
              targetIdx = Math.floor(closest / 2) * 2;
            }
            setDragOverIndex(targetIdx);
          } else {
            setDragOverIndex(null);
          }

          // Check edge dragging for auto page switching
          if (phoneContainerRef.current) {
            const rect = phoneContainerRef.current.getBoundingClientRect();
            const relX = currentPoint.x - rect.left;
            const edgeThreshold = Math.max(22, rect.width * 0.12);
            const now = Date.now();

            if (relX < edgeThreshold && pageRef.current > 0) {
              setNearEdge("left");
              if (!edgeTimerRef.current && now - lastEdgeTriggerTimeRef.current > 400) {
                edgeTimerRef.current = setTimeout(() => {
                  setPage((p) => Math.max(0, p - 1));
                  lastEdgeTriggerTimeRef.current = Date.now();
                  edgeTimerRef.current = null;
                  setNearEdge(null);
                  setTimeout(() => refreshSlotRects(), 100);
                }, 300);
              }
            } else if (relX > rect.width - edgeThreshold && pageRef.current < totalDotsRef.current - 1) {
              setNearEdge("right");
              if (!edgeTimerRef.current && now - lastEdgeTriggerTimeRef.current > 400) {
                edgeTimerRef.current = setTimeout(() => {
                  setPage((p) => Math.min(totalDotsRef.current - 1, p + 1));
                  lastEdgeTriggerTimeRef.current = Date.now();
                  edgeTimerRef.current = null;
                  setNearEdge(null);
                  setTimeout(() => refreshSlotRects(), 100);
                }, 300);
              }
            } else {
              setNearEdge(null);
              if (edgeTimerRef.current) {
                clearTimeout(edgeTimerRef.current);
                edgeTimerRef.current = null;
              }
            }
          }
        }
      });
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }

      if (edgeTimerRef.current) {
        clearTimeout(edgeTimerRef.current);
        edgeTimerRef.current = null;
      }
      setNearEdge(null);

      if (isDraggingRef.current) {
        // User dragged: commit item movement / swap
        const finalPoint = { x: e.clientX, y: e.clientY };
        // Re-measure immediately before the drop so a phone scale/page change
        // cannot leave stale slot coordinates behind.
        refreshSlotRects();
        const rawIdx = findClosestSlotIndex(finalPoint);
        if (rawIdx !== null) {
          let targetIdx = rawIdx;
          if (pressState.item.type === "widget" && pressState.item.span === 4 && rawIdx < 9000) {
            targetIdx = Math.floor(rawIdx / 4) * 4;
          } else if (pressState.item.type === "widget" && pressState.item.span === 2 && rawIdx < 9000) {
            targetIdx = Math.floor(rawIdx / 2) * 2;
          }
          if (targetIdx !== pressState.globalIndex) {
            moveApp(pressState.globalIndex, targetIdx);
          }
        }
      } else {
        // User did not drag: check if quick tap (< 280ms)
        const duration = Date.now() - pressState.startTime;
        if (duration < 280) {
          if (pressState.item.type === "app") {
            onOpen?.(pressState.item.app.id);
          }
        }
      }

      setPressState(null);
      setActiveDrag(null);
      setDragPos(null);
      setDragOverIndex(null);
      isDraggingRef.current = false;
      slotRectsRef.current = [];
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
      if (edgeTimerRef.current) {
        clearTimeout(edgeTimerRef.current);
        edgeTimerRef.current = null;
      }
    };
  }, [pressState, moveApp, onOpen, lockLayout, t, notify]);

  const { isInstalled } = useInstallStore();
  const { openApp } = usePhoneCoreStore();
  const badgeFor = (id: string) => getBadge(id);

  const rawGridSource = gridSlots && gridSlots.length > 0 ? gridSlots : [...(installedApps || PHONE_APPS), ...Array(34).fill(null)];
  // Csak a telefonra ténylegesen letöltött appok jelennek meg
  const rawGrid = rawGridSource.map((item: any) =>
    item && item.type !== "widget" && !isInstalled((item.app?.id ?? item.id) as string) ? null : item
  );
  // Grid remains stable during drag, highlighting the target drop slot cleanly
  const grid = rawGrid;
  const SLOTS_PER_PAGE = 28; // 4 columns x 7 rows – az ikonrács az Alkalmazásfiók gombig ér

  const isSearchActive = search.trim().length > 0;
  const searchResults = isSearchActive
    ? grid.filter(
        (app): app is PhoneApp =>
          app !== null &&
          (t(app.labelKey).toLowerCase().includes(search.toLowerCase()) ||
            app.id.toLowerCase().includes(search.toLowerCase()))
      )
    : [];

  const totalPages = isSearchActive ? Math.max(Math.ceil(searchResults.length / SLOTS_PER_PAGE), 1) : 2;
  const totalDots = totalPages;
  totalDotsRef.current = totalDots;
  const currentPageIndex = Math.min(page, totalDots - 1);

  // A drag utan mindig kulon animacios parancsot adunk. Ez akkor is
  // visszahuzza a lapot, ha a kuszob nem teljesult es a page state nem valtozik.
  useEffect(() => {
    void pageMotionControls.start({
      x: -currentPageIndex * containerWidth,
      transition: { type: "spring", stiffness: 320, damping: 32 },
    });
  }, [containerWidth, currentPageIndex, pageMotionControls]);


  const installedDrawerAppsBase = PHONE_APPS.filter((app) => isInstalled(app.id)).sort((a, b) =>
    t(a.labelKey).localeCompare(t(b.labelKey))
  );
  const drawerSearchLower = drawerSearch.trim().toLowerCase();
  const drawerApps = installedDrawerAppsBase.filter((app) => {
    if (!drawerSearchLower) return true;
    const label = t(app.labelKey).toLowerCase();
    return label.includes(drawerSearchLower) || app.id.toLowerCase().includes(drawerSearchLower);
  });

  const recentDrawerApps = recentApps
    .map((id) => installedDrawerAppsBase.find((app) => app.id === id))
    .filter((app): app is PhoneApp => Boolean(app));

  const suggestedDrawerApps = (() => {
    const unique = new Map<string, PhoneApp>();
    for (const app of recentDrawerApps) {
      if (!unique.has(app.id)) unique.set(app.id, app);
    }
    for (const app of installedDrawerAppsBase) {
      if (unique.size >= 8) break;
      if (!unique.has(app.id)) unique.set(app.id, app);
    }
    return Array.from(unique.values()).slice(0, 8);
  })();

  const openDrawerApp = (app: PhoneApp) => {
    setDrawerOpen(false);
    setDrawerSearch("");
    if (onOpen) onOpen(app.id);
    else openApp(app.id);
  };

  const handleRemoveApp = (appId: string) => {
    removeApp(appId);
    setPopupMenu(null);
  };

  const isMagneticSnapped = dragOverIndex !== null;
  const dragPreviewScale = Math.max(0.55, Math.min(1, phoneScale / 100));

  return (
    <div
      ref={phoneContainerRef}
      className="relative flex h-full w-full flex-col overflow-hidden bg-background select-none touch-pan-y"
      onPointerDown={(e) => {
        // If user pressed an app icon, widget, dock item, button, or editing mode / active drag is on, do not record pull-down start
        const target = e.target as HTMLElement | null;
        if (
          target?.closest("button, [data-grid-index], [data-dock-index], [data-app-id], input, select, textarea, .app-icon") ||
          isEditing ||
          activeDrag ||
          pressState
        ) {
          startPos.current = null;
          return;
        }
        if (!phoneContainerRef.current) return;
        const rect = phoneContainerRef.current.getBoundingClientRect();
        const relX = e.clientX - rect.left;
        const relY = e.clientY - rect.top;
        startPos.current = { x: relX, y: relY };
      }}
      onPointerUp={(e) => {
        if (!startPos.current || isDraggingRef.current || activeDrag || isEditing || pressState) {
          startPos.current = null;
          return;
        }
        if (!phoneContainerRef.current) return;
        const rect = phoneContainerRef.current.getBoundingClientRect();
        const relX = e.clientX - rect.left;
        const relY = e.clientY - rect.top;
        const deltaX = relX - startPos.current.x;
        const deltaY = relY - startPos.current.y;

        // Pull down notification shade ONLY if swipe started strictly in top status bar area (Y < 32px of phone) and pulled down > 40px
        if (startPos.current.y < 32 && deltaY > 40 && Math.abs(deltaY) > Math.abs(deltaX) * 1.5) {
          onPullDown?.();
        }
        // Swipe UP from empty wallpaper area to open App Drawer
        else if (deltaY < -60 && Math.abs(deltaY) > Math.abs(deltaX) + 15 && !isEditing && !activeDrag) {
          setDrawerOpen(true);
        }

        startPos.current = null;
      }}
    >
      <img
        src={wallpaper || cityBg}
        alt={t("homeScreen") || "Home Screen Wallpaper"}
        width={768}
        height={1024}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div className="home-wallpaper-overlay pointer-events-none absolute inset-0" />

      <StatusBar />

      {/* Edit Mode Header Bar */}
      <AnimatePresence>
        {isEditing && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="relative z-30 mx-4 mt-2 flex items-center justify-between gap-2 rounded-2xl bg-app-red/90 px-4 py-2 text-white shadow-lg backdrop-blur-md"
          >
            <div className="flex items-center gap-2">
              <Move className="h-4 w-4 animate-bounce shrink-0" />
              <span className="text-[12px] font-bold">{t("homeScreen") || "Kezdőképernyő"}</span>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Add Widget Dropdown Button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowWidgetPicker(!showWidgetPicker)}
                  className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-bold hover:bg-white/30 active:scale-95 transition-all"
                >
                  <Plus className="h-3.5 w-3.5" /> {t("widget") || "Widget"}
                </button>

                {showWidgetPicker && (
                  <div className="absolute right-0 top-8 z-40 flex flex-col gap-1 rounded-2xl bg-black/90 p-2 shadow-2xl backdrop-blur-md border border-white/20 text-[11px] min-w-[150px]">
                    <button
                      type="button"
                      onClick={() => {
                        addWidget("clock");
                        setShowWidgetPicker(false);
                      }}
                      className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-white/20 text-left font-medium text-white transition-colors"
                    >
                      <Clock className="h-3.5 w-3.5 text-app-blue" /> {t("clockAndDate") || "Óra & Dátum"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        addWidget("weather");
                        setShowWidgetPicker(false);
                      }}
                      className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-white/20 text-left font-medium text-white transition-colors"
                    >
                      <Sun className="h-3.5 w-3.5 text-app-orange" /> {t("weather") || "Időjárás"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        addWidget("citizen");
                        setShowWidgetPicker(false);
                      }}
                      className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-white/20 text-left font-medium text-white transition-colors"
                    >
                      <BadgeCheck className="h-3.5 w-3.5 text-app-green" /> {t("citizen") || "Állampolgár"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        addWidget("search");
                        setShowWidgetPicker(false);
                      }}
                      className="flex items-center gap-2 rounded-xl px-2.5 py-1.5 hover:bg-white/20 text-left font-medium text-white transition-colors"
                    >
                      <Search className="h-3.5 w-3.5 text-white" /> {t("searchBar") || "Keresősáv"}
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-[11px] font-bold hover:bg-white/30 active:scale-95 transition-all"
              >
                <Check className="h-3.5 w-3.5" /> {t("done") || "Kész"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background Grid Dots Overlay while Dragging */}
      <AnimatePresence>
        {activeDrag && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-center px-8"
          >
            <div className="grid grid-cols-4 gap-x-12 gap-y-16 justify-items-center">
              {Array.from({ length: 12 }).map((_, i) => (
                <div key={i} className="h-2 w-2 rounded-full bg-foreground/40 shadow-sm animate-pulse" />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Dragged Item Following Pointer */}
      {activeDrag && dragPos && typeof document !== "undefined" && createPortal(
        <div
          style={{
            position: "fixed",
            left: `${dragPos.x}px`,
            top: `${dragPos.y}px`,
            width:
              activeDrag.item.type === "widget"
                ? activeDrag.item.span === 4
                  ? `${Math.max(280, (containerWidth || 320) - 32)}px`
                  : `${Math.max(140, (containerWidth || 320) / 2 - 20)}px`
                : "80px",
            zIndex: 2147483646,
            transform: `translate(-50%, -50%) scale(${dragPreviewScale})`,
            transformOrigin: "center center",
          }}
          className={`pointer-events-none relative flex flex-col items-center gap-1 transition-none will-change-transform ${
            isMagneticSnapped
              ? "drop-shadow-[0_0_25px_rgba(251,191,36,0.85)]"
              : "drop-shadow-[0_20px_30px_rgba(0,0,0,0.65)]"
          }`}
        >
          {/* Magnetic Snap Badge */}
          {isMagneticSnapped && (
            <motion.div
              initial={{ scale: 0.6, opacity: 0, y: 5 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              className="absolute bottom-[calc(100%+6px)] left-1/2 flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-extrabold text-black shadow-lg ring-2 ring-amber-300 backdrop-blur-md"
            >
              <Magnet className="h-3 w-3 animate-pulse" />
              <span>{t("magneticAlignment") || "Magnetic Alignment"}</span>
            </motion.div>
          )}

          {activeDrag.item.type === "app" ? (
            <div className="flex flex-col items-center gap-1">
              <span
                className={`flex h-16 w-16 items-center justify-center rounded-[1.25rem] ${
                  activeDrag.item.app.tile
                } ${
                  isMagneticSnapped
                    ? "ring-4 ring-amber-400 shadow-[0_0_22px_rgba(251,191,36,0.9)]"
                    : "ring-2 ring-app-blue shadow-2xl"
                } text-white transition-all`}
              >
                {(() => {
                  const IconComp = activeDrag.item.app.icon;
                  return <IconComp className="h-8 w-8" />;
                })()}
              </span>
              <span className="rounded-full bg-card/90 px-2.5 py-0.5 text-[11px] font-bold text-foreground shadow backdrop-blur-md">
                {t(activeDrag.item.app.labelKey)}
              </span>
            </div>
          ) : (
            <div
              className={`w-full p-1 rounded-3xl backdrop-blur-md bg-black/40 transition-all ${
                isMagneticSnapped
                  ? "ring-4 ring-amber-400 shadow-[0_0_30px_rgba(251,191,36,0.9)]"
                  : "ring-2 ring-white/90 shadow-2xl"
              }`}
            >
              <WidgetRenderer widgetType={activeDrag.item.widgetType} />
            </div>
          )}
        </div>,
        document.body
      )}

      {/* Edge Page Flip Indicators during dragging near phone screen edges */}
      {activeDrag && nearEdge === "left" && page > 0 && (
        <div className="absolute left-0 top-0 bottom-0 w-12 bg-gradient-to-r from-sky-500/50 via-sky-500/20 to-transparent z-40 pointer-events-none flex items-center justify-start pl-1 animate-pulse">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-500/90 text-white shadow-xl backdrop-blur-sm">
            <ChevronLeft className="h-6 w-6 animate-pulse" />
          </div>
        </div>
      )}
      {activeDrag && nearEdge === "right" && page < totalDots - 1 && (
        <div className="absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-sky-500/50 via-sky-500/20 to-transparent z-40 pointer-events-none flex items-center justify-end pr-1 animate-pulse">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-500/90 text-white shadow-xl backdrop-blur-sm">
            <ChevronRight className="h-6 w-6 animate-pulse" />
          </div>
        </div>
      )}

      {/* Alkalmazás és Widget rács (1:1 Valódi Szabad Grid Ráccsal) */}
      <div ref={containerRef} className="relative z-10 mt-3 flex-1 overflow-y-auto overflow-x-hidden">
        {isSearchActive && searchResults.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <p className="text-[14px] font-medium text-muted-foreground">{t("noResultsFor", { query: search }) || `No results for "${search}"`}</p>
          </div>
        ) : (
          <motion.div
            drag={isEditing || activeDrag ? false : "x"}
            dragConstraints={{
              left: -(totalDots - 1) * containerWidth,
              right: 0,
            }}
            dragElastic={0.15}
            animate={pageMotionControls}
            onDragEnd={(_, info) => {
              if (isEditing || activeDrag) {
                void pageMotionControls.start({
                  x: -currentPageIndex * containerWidth,
                  transition: { type: "spring", stiffness: 360, damping: 34 },
                });
                return;
              }
              const threshold = containerWidth * 0.15;
              const velocityThreshold = 180;
              let targetPageIndex = currentPageIndex;

              if (info.offset.x < -threshold || info.velocity.x < -velocityThreshold) {
                if (currentPageIndex < totalDots - 1) {
                  targetPageIndex = currentPageIndex + 1;
                }
              } else if (info.offset.x > threshold || info.velocity.x > velocityThreshold) {
                if (currentPageIndex > 0) {
                  targetPageIndex = currentPageIndex - 1;
                }
              }

              setPage(targetPageIndex);
              // Akkor is explicit visszapattanas kell, ha targetPageIndex
              // megegyezik az aktualis oldallal es nincs React state-valtozas.
              void pageMotionControls.start({
                x: -targetPageIndex * containerWidth,
                transition: { type: "spring", stiffness: 360, damping: 34 },
              });
            }}
            className="flex h-full cursor-grab active:cursor-grabbing"
            style={{ width: `${totalDots * 100}%` }}
          >
            {Array.from({ length: totalPages }).map((_, pIndex) => {
              const pageSlotIndices = isSearchActive
                ? searchResults.slice(pIndex * SLOTS_PER_PAGE, (pIndex + 1) * SLOTS_PER_PAGE)
                : Array.from({ length: SLOTS_PER_PAGE }, (__, i) => pIndex * SLOTS_PER_PAGE + i);

              // Calculate slots covered by multi-span widgets
              const slotsToSkip = new Set<number>();
              grid.forEach((gItem, gIdx) => {
                if (gItem && gItem.type === "widget" && gItem.span > 1) {
                  for (let s = 1; s < gItem.span; s++) {
                    slotsToSkip.add(gIdx + s);
                  }
                }
              });

              return (
                <div
                  key={pIndex}
                  className="px-4 grid grid-cols-4 gap-x-2.5 gap-y-3 h-max shrink-0"
                  style={{ width: `${containerWidth}px` }}
                >
                  {pageSlotIndices.map((item, itemIdx) => {
                    const globalIdx = typeof item === "number" ? item : grid.findIndex((a) => a?.id === item.id);
                    const slotItem = typeof item === "number" ? grid[globalIdx] : item;

                    if (slotsToSkip.has(globalIdx)) {
                      return null;
                    }

                    const isBeingDragged = slotItem && activeDrag?.item.id === slotItem.id;
                    const isDragTarget = activeDrag?.hasMoved && dragOverIndex === globalIdx && !isBeingDragged;
                    const isWidgetDragOver = isDragTarget && activeDrag?.item.type === "widget";
                    const dragSpan = isWidgetDragOver ? activeDrag.item.span : 1;

                    if (!slotItem) {
                      // EMPTY GRID SLOT
                      const spanClass = dragSpan === 4 ? "col-span-4" : dragSpan === 2 ? "col-span-2" : "col-span-1";

                      return (
                        <motion.div
                          layout
                          key={`empty-slot-${globalIdx}`}
                          layoutId={`empty-slot-${globalIdx}`}
                          transition={{ type: "spring", stiffness: 350, damping: 28 }}
                          data-grid-index={globalIdx}
                          className={`relative flex flex-col items-center justify-center rounded-2xl min-h-[72px] transition-all duration-200 ${spanClass} ${
                            isEditing || activeDrag
                              ? "border border-dashed border-white/20 bg-white/5"
                              : ""
                          }`}
                        >
                          {/* Target Drop Slot Ring Indicator on empty slot */}
                          {isDragTarget && (
                            <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none p-0.5">
                              {isWidgetDragOver ? (
                                <div className="h-full w-full rounded-3xl border-2 border-dashed border-amber-400 bg-amber-400/25 shadow-[0_0_20px_rgba(251,191,36,0.6)] backdrop-blur-md animate-pulse flex items-center justify-center gap-2 text-amber-200 font-semibold text-xs">
                                  <Move className="h-4 w-4 animate-bounce text-amber-300" />
                                  <span>{t("placeHere") || "Place here"}</span>
                                </div>
                              ) : (
                                <div className="h-14 w-14 rounded-[1.25rem] border-2 border-dashed border-amber-400 bg-amber-400/25 shadow-[0_0_15px_rgba(251,191,36,0.5)] backdrop-blur-sm animate-pulse flex items-center justify-center">
                                  <Plus className="h-5 w-5 text-amber-300" />
                                </div>
                              )}
                            </div>
                          )}
                        </motion.div>
                      );
                    }

                    if (slotItem.type === "widget") {
                      // WIDGET ITEM (Span 2 or Span 4)
                      const effectiveSpan = isWidgetDragOver ? activeDrag.item.span : slotItem.span;
                      const spanClass =
                        effectiveSpan === 4 ? "col-span-4" : effectiveSpan === 2 ? "col-span-2" : "col-span-1";

                      if (isBeingDragged) {
                        return (
                          <motion.div
                            layout
                            key={slotItem.id}
                            layoutId={slotItem.id}
                            transition={{ type: "spring", stiffness: 350, damping: 28 }}
                            data-grid-index={globalIdx}
                            className={`relative flex items-center justify-center rounded-3xl min-h-[72px] p-2 border-2 border-dashed border-amber-400 bg-amber-400/25 shadow-[0_0_22px_rgba(251,191,36,0.5)] backdrop-blur-md animate-pulse ${spanClass}`}
                          >
                            <div className="flex items-center gap-2 text-amber-100 font-semibold text-xs pointer-events-none">
                              <Move className="h-4 w-4 animate-bounce text-amber-300" />
                              <span>{t("placeHere") || "Place here"}</span>
                            </div>
                          </motion.div>
                        );
                      }

                      return (
                        <motion.div
                          layout
                          key={slotItem.id}
                          layoutId={slotItem.id}
                          transition={{ type: "spring", stiffness: 350, damping: 28 }}
                          data-grid-index={globalIdx}
                          className={`relative flex flex-col justify-center rounded-3xl transition-all duration-200 p-0.5 ${spanClass} min-h-[72px]`}
                          onPointerDown={(e) => {
                            const rect = e.currentTarget.getBoundingClientRect();
                            handleItemPressStart(slotItem, globalIdx, rect, {
                              x: e.clientX,
                              y: e.clientY,
                            });
                          }}
                        >
                          {/* Target Drop Slot Ring Indicator */}
                          {isDragTarget && (
                            <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none p-0.5">
                              {isWidgetDragOver ? (
                                <div className="h-full w-full rounded-3xl border-2 border-dashed border-amber-400 bg-amber-400/30 shadow-[0_0_25px_rgba(251,191,36,0.7)] backdrop-blur-md animate-pulse flex items-center justify-center gap-2 text-amber-100 font-bold text-xs">
                                  <Magnet className="h-4 w-4 animate-bounce text-amber-300" />
                                  <span>{t("magneticTarget") || "Magnetic target"}</span>
                                </div>
                              ) : (
                                <div className="h-14 w-14 rounded-[1.25rem] border-2 border-dashed border-amber-400 bg-amber-400/30 shadow-[0_0_18px_rgba(251,191,36,0.6)] backdrop-blur-sm animate-pulse flex items-center justify-center">
                                  <Magnet className="h-5 w-5 text-amber-300 animate-pulse" />
                                </div>
                              )}
                            </div>
                          )}

                          <WidgetRenderer
                            widgetType={slotItem.widgetType}
                            isEditing={isEditing}
                            onRemove={() => removeApp(slotItem.id)}
                            searchQuery={search}
                            onSearchChange={setSearch}
                          />
                        </motion.div>
                      );
                    }

                    // APP ITEM
                    const appSpanClass = isWidgetDragOver ? (activeDrag.item.span === 4 ? "col-span-4" : activeDrag.item.span === 2 ? "col-span-2" : "col-span-1") : "col-span-1";

                    if (isBeingDragged) {
                      return (
                        <motion.div
                          layout
                          key={slotItem.id}
                          layoutId={slotItem.id}
                          transition={{ type: "spring", stiffness: 350, damping: 28 }}
                          data-grid-index={globalIdx}
                          className="relative flex flex-col items-center justify-center rounded-2xl p-1 col-span-1 min-h-[72px]"
                        >
                          <div className="flex h-14 w-14 items-center justify-center rounded-[1.25rem] border-2 border-dashed border-amber-400 bg-amber-400/25 shadow-[0_0_18px_rgba(251,191,36,0.5)] backdrop-blur-md animate-pulse">
                            <Plus className="h-5 w-5 text-amber-300" />
                          </div>
                        </motion.div>
                      );
                    }

                    return (
                      <motion.div
                        layout
                        key={slotItem.id}
                        layoutId={slotItem.id}
                        transition={{ type: "spring", stiffness: 350, damping: 28 }}
                        data-grid-index={globalIdx}
                        className={`relative flex flex-col items-center group/item rounded-2xl p-1 transition-all duration-200 min-h-[72px] ${appSpanClass}`}
                      >
                        {/* Target Drop Slot Ring Indicator */}
                        {isDragTarget && (
                          <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none p-0.5">
                            {isWidgetDragOver ? (
                              <div className="h-full w-full rounded-3xl border-2 border-dashed border-amber-400 bg-amber-400/30 shadow-[0_0_25px_rgba(251,191,36,0.7)] backdrop-blur-md animate-pulse flex items-center justify-center gap-2 text-amber-100 font-bold text-xs">
                                <Magnet className="h-4 w-4 animate-bounce text-amber-300" />
                                <span>{t("magneticTarget") || "Mágneses Cél"}</span>
                              </div>
                            ) : (
                              <div className="h-14 w-14 rounded-[1.25rem] border-2 border-dashed border-amber-400 bg-amber-400/30 shadow-[0_0_18px_rgba(251,191,36,0.6)] backdrop-blur-sm animate-pulse flex items-center justify-center">
                                <Magnet className="h-5 w-5 text-amber-300 animate-pulse" />
                              </div>
                            )}
                          </div>
                        )}

                        <AppIcon
                          app={slotItem.app}
                          onOpen={onOpen}
                          badge={badgeFor(slotItem.app.id)}
                          isEditing={isEditing}
                          isDragging={isBeingDragged}
                          onRemove={handleRemoveApp}
                          onPressStart={(_, rect, point) => {
                            handleItemPressStart(slotItem, globalIdx, rect, point);
                          }}
                        />
                      </motion.div>
                    );
                  })}
                </div>
              );
            })}
          </motion.div>
        )}
      </div>

      {/* Oldal pöttyök */}
      <div className="relative z-10 flex justify-center gap-2 py-2">
        {Array.from({ length: totalDots }).map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`${i + 1}. ${t("page") || "oldal"}`}
            onClick={() => setPage(i)}
            className={`h-2 rounded-full transition-all duration-300 ${
              i === currentPageIndex ? "w-5 bg-app-blue" : "w-2 bg-foreground/30 hover:bg-foreground/50"
            }`}
          />
        ))}
      </div>

      {/* Android-style Swipe Up for App Drawer Handle */}
      {!isEditing && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="relative z-10 mx-auto mb-1 flex items-center gap-1 rounded-full bg-card/60 px-3 py-0.5 text-[10px] font-medium text-foreground/70 shadow-sm backdrop-blur-sm hover:bg-card/90 transition-colors"
        >
          <ChevronUp className="h-3 w-3 animate-bounce" />
          <span>{t("appDrawer") || "Alkalmazásfiók"}</span>
        </button>
      )}

      {/* Dock Area (Gyors elérés) */}
      <div className="relative z-10 grid grid-cols-4 gap-x-2 px-4 pb-2">
        {dockApps.map((app, index) => {
          const dockGlobalIndex = 9000 + index;
          const isBeingDragged = activeDrag && activeDrag.fromIndex === dockGlobalIndex;
          const isDragTarget = activeDrag?.hasMoved && dragOverIndex === dockGlobalIndex && !isBeingDragged;

          return app ? (
            <div
              key={`dock-${app.id}-${index}`}
              data-dock-index={index}
              className="relative flex flex-col items-center justify-center rounded-2xl min-h-[56px]"
            >
              {/* Target Drop Slot Ring Indicator */}
              {isDragTarget && (
                <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none p-0.5">
                  <div className="h-14 w-14 rounded-[1.25rem] border-2 border-dashed border-amber-400 bg-amber-400/30 shadow-[0_0_18px_rgba(251,191,36,0.6)] backdrop-blur-sm animate-pulse flex items-center justify-center">
                    <Magnet className="h-5 w-5 text-amber-300 animate-pulse" />
                  </div>
                </div>
              )}

              {isBeingDragged ? (
                <div className="flex h-14 w-14 items-center justify-center rounded-[1.25rem] border-2 border-dashed border-amber-400 bg-amber-400/25 shadow-[0_0_18px_rgba(251,191,36,0.5)] backdrop-blur-md animate-pulse">
                  <Plus className="h-5 w-5 text-amber-300" />
                </div>
              ) : (
                <AppIcon
                  app={app}
                  onOpen={onOpen}
                  badge={badgeFor(app.id)}
                  isEditing={isEditing}
                  onPressStart={(pressedApp, rect, point) =>
                    handleItemPressStart(
                      { type: "app", id: pressedApp.id, app: pressedApp, span: 1 },
                      dockGlobalIndex,
                      rect,
                      point
                    )
                  }
                />
              )}

              {isEditing && !isBeingDragged && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFromDock(app.id);
                  }}
                  className="absolute -top-1 -right-1 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-app-red text-white shadow-md hover:scale-110 active:scale-95 transition-transform"
                  title={t("removeFromDock") || "Eltávolítás a dockból"}
                >
                  <X className="h-3 w-3 stroke-[3]" />
                </button>
              )}
            </div>
          ) : (
            <div
              key={`dock-empty-${index}`}
              data-dock-index={index}
              className={`relative flex h-14 w-full items-center justify-center rounded-2xl border border-dashed transition-colors ${
                isDragTarget
                  ? "border-amber-400 bg-amber-400/25 shadow-[0_0_15px_rgba(251,191,36,0.5)]"
                  : "border-foreground/20 bg-foreground/5 text-[10px] text-muted-foreground font-medium"
              }`}
            >
              {isDragTarget ? (
                <Plus className="h-5 w-5 text-amber-300 animate-pulse" />
              ) : (
                "+"
              )}
            </div>
          );
        })}
      </div>

      {/* Navigation Bar (Samsung 3-Button or iPhone Home Indicator depending on Frame) */}
      <NavigationBar />

      {/* Samsung One UI Style Context Menu Popup (Matching Screenshot 2!) */}
      <AnimatePresence>
        {popupMenu && (!activeDrag || !activeDrag.hasMoved) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPopupMenu(null)}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          >
            <motion.div
              initial={{ scale: 0.88, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.88, opacity: 0, y: 12 }}
              transition={{ type: "spring", damping: 26, stiffness: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[260px] overflow-hidden rounded-3xl bg-card/95 p-3.5 shadow-2xl ring-1 ring-white/15 backdrop-blur-xl"
            >
              {/* Header: Title + Info button (as in One UI Screenshot 2) */}
              <div className="flex items-center justify-between border-b border-border/50 pb-2.5 px-1">
                <span className="text-[15px] font-bold text-foreground truncate">
                  {t(popupMenu.app.labelKey)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const id = popupMenu.app.id;
                    setPopupMenu(null);
                    onOpen?.(id);
                  }}
                  className="rounded-full bg-muted/80 p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                  title={t("appDetails") || "Alkalmazás részletei"}
                >
                  <Info className="h-4 w-4" />
                </button>
              </div>

              {/* Quick Search inside Popup */}
              <div className="my-2.5 flex items-center gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-[12px] text-muted-foreground">
                <Search className="h-3.5 w-3.5 text-app-blue" />
                <span className="truncate">{t("searchInApp", { app: t(popupMenu.app.labelKey) }) || `Keresés a ${t(popupMenu.app.labelKey)}ban...`}</span>
              </div>

              {/* Dock Toggle Action */}
              <div className="mb-2">
                {dockApps.some((a) => a?.id === popupMenu.app.id) ? (
                  <button
                    type="button"
                    onClick={() => {
                      removeFromDock(popupMenu.app.id);
                      setPopupMenu(null);
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-muted/70 py-2 text-[12px] font-semibold text-foreground hover:bg-muted active:scale-95 transition-all"
                  >
                    <span>{t("removeFromDock") || "Eltávolítás a Dockból"}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      addToDock(popupMenu.app);
                      setPopupMenu(null);
                    }}
                    className="w-full flex items-center justify-center gap-2 rounded-2xl bg-app-blue/15 py-2 text-[12px] font-semibold text-app-blue hover:bg-app-blue/25 active:scale-95 transition-all"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t("addToDock") || "Hozzáadás a Dockhoz"}</span>
                  </button>
                )}
              </div>

              {/* Bottom Actions Row: Kiválaszt / Eltávolítás */}
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-border/40">
                <button
                  type="button"
                  onClick={() => {
                    if (lockLayout) {
                      notify({
                        appId: "settings",
                        title: t("layoutLocked") || "Elrendezés Zárolva 🔒",
                        body: t("layoutLockedBody") || "Nem módosítható, mert a kezdőképernyő elrendezése zárolva van.",
                        tile: "bg-app-blue",
                      });
                      return;
                    }
                    setIsEditing(true);
                    setPopupMenu(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-2xl py-2 px-2 text-[12px] font-semibold transition-all ${
                    lockLayout
                      ? "bg-muted/40 text-muted-foreground opacity-60 cursor-not-allowed"
                      : "bg-muted/80 text-foreground hover:bg-muted active:scale-95"
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 text-app-blue" />
                  <span>{t("select") || "Kiválaszt"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (lockLayout) {
                      notify({
                        appId: "settings",
                        title: t("layoutLocked") || "Elrendezés Zárolva 🔒",
                        body: t("layoutLockedDelete") || "Nem törölhető, mert a kezdőképernyő elrendezése zárolva van.",
                        tile: "bg-app-blue",
                      });
                      return;
                    }
                    handleRemoveApp(popupMenu.app.id);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-2xl py-2 px-2 text-[12px] font-semibold transition-all ${
                    lockLayout
                      ? "bg-muted/40 text-muted-foreground opacity-60 cursor-not-allowed"
                      : "bg-app-red/15 text-app-red hover:bg-app-red/25 active:scale-95"
                  }`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t("remove") || "Eltávolít"}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* iPhone / Samsung style installed apps drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 280 }}
            drag="y"
            dragConstraints={{ top: 0 }}
            dragElastic={0.16}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 420) setDrawerOpen(false);
            }}
            className="absolute inset-0 z-50 flex flex-col bg-[linear-gradient(180deg,rgba(243,246,251,0.98)_0%,rgba(234,239,247,0.96)_100%)] pt-7 text-slate-900 backdrop-blur-2xl"
          >
            <div className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-slate-400/40" />

            <div className="px-4 pb-3">
              <div className="rounded-[30px] bg-white/88 p-4 shadow-[0_18px_54px_rgba(15,23,42,0.10)] ring-1 ring-white/75">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-[0.18em] text-app-blue/90">App Library</p>
                    <h2 className="mt-1 text-[24px] font-black leading-none text-slate-950">{t("allApps") || "Összes alkalmazás"}</h2>
                    <p className="mt-1 text-[12px] text-slate-500">
                      {drawerApps.length} {t("installed") || "telepített alkalmazás"} • {t("onlyInstalledShown") || "itt csak a telefonra letöltött appok jelennek meg"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="grid h-10 w-10 place-items-center rounded-full bg-slate-100/90 text-slate-500 ring-1 ring-slate-200 transition active:scale-95"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-[22px] bg-slate-100/90 px-3.5 py-3 ring-1 ring-slate-200/80">
                  <Search className="h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={drawerSearch}
                    onChange={(e) => setDrawerSearch(e.target.value)}
                    placeholder={t("searchApps") || "Keresés a telepített alkalmazások között..."}
                    className="flex-1 bg-transparent text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    autoFocus
                  />
                  {drawerSearch ? (
                    <button type="button" onClick={() => setDrawerSearch("")} className="text-slate-400 transition active:scale-95">
                      <X className="h-4 w-4" />
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-8">
              {drawerSearch.length === 0 && suggestedDrawerApps.length > 0 ? (
                <section>
                  <div className="mb-3 flex items-center justify-between px-1">
                    <div>
                      <p className="text-[17px] font-black text-slate-950">{t("recentApps") || "Legutóbb használt"}</p>
                      <p className="text-[11px] text-slate-500">{t("tapToOpen") || "Koppints a megnyitáshoz"}</p>
                    </div>
                    <div className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200/80">{suggestedDrawerApps.length}</div>
                  </div>

                  <div className="grid grid-cols-4 gap-3 rounded-[28px] bg-white/90 p-4 shadow-[0_14px_40px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/80">
                    {suggestedDrawerApps.map((app) => {
                      const Icon = app.icon;
                      const badge = badgeFor(app.id);
                      return (
                        <button
                          key={`drawer-suggested-${app.id}`}
                          type="button"
                          onClick={() => openDrawerApp(app)}
                          className="flex flex-col items-center gap-2 rounded-[20px] px-1 py-1.5 transition active:scale-95"
                        >
                          <div className={`relative flex h-14 w-14 items-center justify-center rounded-[18px] ${app.tile} shadow-[0_14px_26px_rgba(15,23,42,0.16)]`}>
                            <Icon className={`h-7 w-7 ${app.iconClass || "text-white"}`} />
                            {badge > 0 ? (
                              <span className="absolute -right-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-app-red px-1 text-[10px] font-black text-white">
                                {badge > 99 ? "99+" : badge}
                              </span>
                            ) : null}
                          </div>
                          <span className="w-full truncate text-center text-[10px] font-semibold text-slate-700">{t(app.labelKey)}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              <section className={drawerSearch.length === 0 && suggestedDrawerApps.length > 0 ? "mt-5" : ""}>
                <div className="mb-3 flex items-center justify-between px-1">
                  <div>
                    <p className="text-[17px] font-black text-slate-950">{t("installed") || "Telepített alkalmazások"}</p>
                    <p className="text-[11px] text-slate-500">{t("onlyInstalledShown") || "Csak a telefonon lévő appok látszanak"}</p>
                  </div>
                  <div className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200/80">{drawerApps.length}</div>
                </div>

                {drawerApps.length > 0 ? (
                  <div className="rounded-[30px] bg-white/92 px-2 py-3 shadow-[0_14px_40px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/80">
                    <div className="grid grid-cols-4 gap-y-4">
                      {drawerApps.map((app) => {
                        const Icon = app.icon;
                        const badge = badgeFor(app.id);
                        return (
                          <button
                            key={`drawer-installed-${app.id}`}
                            type="button"
                            onClick={() => openDrawerApp(app)}
                            className="flex flex-col items-center gap-2 px-1 transition active:scale-95"
                          >
                            <div className={`relative flex h-14 w-14 items-center justify-center rounded-[18px] ${app.tile} shadow-[0_14px_26px_rgba(15,23,42,0.15)]`}>
                              <Icon className={`h-7 w-7 ${app.iconClass || "text-white"}`} />
                              {badge > 0 ? (
                                <span className="absolute -right-1 -top-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-app-red px-1 text-[10px] font-black text-white">
                                  {badge > 99 ? "99+" : badge}
                                </span>
                              ) : null}
                            </div>
                            <span className="w-full truncate px-1 text-center text-[10px] font-semibold leading-3 text-slate-700">
                              {t(app.labelKey)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-[28px] bg-white/92 px-5 py-10 text-center text-[14px] text-slate-500 shadow-[0_14px_40px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/80">
                    {drawerSearch
                      ? (t("noResultsFor", { query: drawerSearch }) || `Nincs találat: "${drawerSearch}"`)
                      : (t("noInstalledApps") || "Nincs telepített alkalmazás.")}
                  </div>
                )}
              </section>
            </div>

            <div className="mx-auto mb-2 h-1.5 w-32 rounded-full bg-slate-500/25" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
