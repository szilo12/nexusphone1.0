import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Building2,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Crosshair,
  Fuel,
  HeartPulse,
  Landmark,
  Layers,
  MapPin,
  Navigation,
  Plus,
  Radio,
  Search,
  Share2,
  Shield,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { usePhone, useLiveActivitiesStore } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import { fetchNui } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { GtaMap, type GtaMapMarker } from "../maps/GtaMap";
import type { GtaCoordinate } from "@/phone/maps/coordinates";
import { formatDistance, gtaDistance, locationLabel } from "@/phone/maps/coordinates";
import { DEFAULT_NEXUS_MAP_CONFIG, normalizeMapConfig, type NexusMapRuntimeConfig, type NexusMapStyle } from "@/phone/maps/config";
import type { LiveLocationPoint } from "@/phone/maps/liveLocation";
import { liveLocationActive, liveLocationRemaining } from "@/phone/maps/liveLocation";

interface LocationPoi {
  id: string;
  name: string;
  category: "police" | "ems" | "mechanic" | "garage" | "bank" | "shop" | "gas";
  icon: any;
  color: string;
  badgeBg: string;
  tone: GtaMapMarker["tone"];
  coords: { x: number; y: number };
}

interface SavedLocation {
  id: string;
  name: string;
  x: number;
  y: number;
  createdAt: number;
}

interface OwnedVehicle {
  id: string;
  plate: string;
  modelName: string;
  coords: { x: number; y: number };
  stored: boolean;
}

const POIS: LocationPoi[] = [
  { id: "p1", name: "Rendőrség (LSPD HQ)", category: "police", icon: Shield, color: "text-blue-400", badgeBg: "bg-blue-500/20 border-blue-500/30 text-blue-300", tone: "blue", coords: { x: 425.1, y: -979.5 } },
  { id: "p2", name: "Pillbox Kórház (EMS)", category: "ems", icon: HeartPulse, color: "text-rose-400", badgeBg: "bg-rose-500/20 border-rose-500/30 text-rose-300", tone: "red", coords: { x: 298.2, y: -584.2 } },
  { id: "p3", name: "Benny's Szerelőműhely", category: "mechanic", icon: Wrench, color: "text-amber-400", badgeBg: "bg-amber-500/20 border-amber-500/30 text-amber-300", tone: "amber", coords: { x: -211.5, y: -1324.0 } },
  { id: "p4", name: "Pillbox Központi Garázs", category: "garage", icon: Building2, color: "text-purple-400", badgeBg: "bg-purple-500/20 border-purple-500/30 text-purple-300", tone: "purple", coords: { x: 215.1, y: -810.2 } },
  { id: "p5", name: "Legion Square Bank", category: "bank", icon: Landmark, color: "text-emerald-400", badgeBg: "bg-emerald-500/20 border-emerald-500/30 text-emerald-300", tone: "green", coords: { x: 150.1, y: -1040.2 } },
  { id: "p6", name: "24/7 Szupermarket", category: "shop", icon: ShoppingBag, color: "text-sky-400", badgeBg: "bg-sky-500/20 border-sky-500/30 text-sky-300", tone: "blue", coords: { x: 25.1, y: -1347.1 } },
  { id: "p7", name: "LTD Benzinkút", category: "gas", icon: Fuel, color: "text-orange-400", badgeBg: "bg-orange-500/20 border-orange-500/30 text-orange-300", tone: "amber", coords: { x: -70.1, y: -1761.5 } },
  { id: "p8", name: "Paleto Sheriff Station", category: "police", icon: Shield, color: "text-blue-400", badgeBg: "bg-blue-500/20 border-blue-500/30 text-blue-300", tone: "blue", coords: { x: -448.2, y: 6012.3 } },
  { id: "p9", name: "Sandy Shores Orvosi Központ", category: "ems", icon: HeartPulse, color: "text-rose-400", badgeBg: "bg-rose-500/20 border-rose-500/30 text-rose-300", tone: "red", coords: { x: 1839.2, y: 3672.8 } },
];

const MOCK_VEHICLES: OwnedVehicle[] = [
  { id: "v1", plate: "NEXUS-01", modelName: "Pfister Comet S2", coords: { x: 215.1, y: -810.2 }, stored: true },
  { id: "v2", plate: "POLICE-76", modelName: "Vapid Stanier Cruiser", coords: { x: 425.1, y: -979.5 }, stored: false },
];

const CATEGORY_FILTERS = [
  { id: "all", label: "Minden", icon: MapPin },
  { id: "saved", label: "Kedvencek", icon: Star },
  { id: "vehicles", label: "Autóim", icon: Car },
  { id: "police", label: "Rendőrség", icon: Shield },
  { id: "ems", label: "Mentők", icon: HeartPulse },
  { id: "mechanic", label: "Szerelő", icon: Wrench },
  { id: "garage", label: "Garázs", icon: Building2 },
  { id: "bank", label: "Bank", icon: Landmark },
  { id: "shop", label: "Bolt", icon: ShoppingBag },
  { id: "gas", label: "Benzinkút", icon: Fuel },
];

function validPoint<T extends { x?: unknown; y?: unknown }>(value: T | null | undefined): value is T & { x: number; y: number } {
  return Boolean(value && Number.isFinite(Number(value.x)) && Number.isFinite(Number(value.y)));
}

function getCompassHeading(heading?: number): string {
  if (heading == null || !Number.isFinite(heading)) return "É";
  const normalized = ((heading % 360) + 360) % 360;
  if (normalized >= 337.5 || normalized < 22.5) return "É";
  if (normalized >= 22.5 && normalized < 67.5) return "ÉNy";
  if (normalized >= 67.5 && normalized < 112.5) return "Ny";
  if (normalized >= 112.5 && normalized < 157.5) return "DNy";
  if (normalized >= 157.5 && normalized < 202.5) return "D";
  if (normalized >= 202.5 && normalized < 247.5) return "DK";
  if (normalized >= 247.5 && normalized < 292.5) return "K";
  return "ÉK";
}

function calculateEta(meters: number | null): string {
  if (meters == null || !Number.isFinite(meters) || meters <= 0) return "—";
  const minutes = Math.ceil(meters / 850);
  if (minutes < 1) return "< 1 perc";
  if (minutes < 60) return `~${minutes} perc`;
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  return `~${hours}ó ${remMinutes}p`;
}

export function MapsApp({ onBack }: { onBack: () => void }) {
  const { t, notify, appPayload, contacts, ensureConversation, sendMessage } = usePhone();
  const { upsertActivity, updateActivity, removeActivity } = useLiveActivitiesStore();
  const [position, setPosition] = useState<GtaCoordinate | null>(null);
  const [mapConfig, setMapConfig] = useState<NexusMapRuntimeConfig>(DEFAULT_NEXUS_MAP_CONFIG);
  const [mapStyle, setMapStyle] = useState<NexusMapStyle>("render");
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);
  const [focusCenter, setFocusCenter] = useState<{ x: number; y: number } | null>(null);
  const [customPin, setCustomPin] = useState<{ x: number; y: number; street?: string } | null>(null);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [saveNameInput, setSaveNameInput] = useState("");
  const [shareTarget, setShareTarget] = useState<{ x: number; y: number; label: string } | null>(null);
  const [shareRecipients, setShareRecipients] = useState<string[]>([]);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [activeWaypoint, setActiveWaypoint] = useState<{ x: number; y: number; name: string; roadDistance?: number } | null>(null);
  const [liveLocations, setLiveLocations] = useState<Record<string, LiveLocationPoint>>({});
  const [vehicles, setVehicles] = useState<OwnedVehicle[]>(MOCK_VEHICLES);
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>(() => {
    try {
      const stored = localStorage.getItem("nexus_saved_locations");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("nexus_saved_locations", JSON.stringify(savedLocations));
    } catch {}
  }, [savedLocations]);

  const onPositionUpdate = useCallback((payload: GtaCoordinate & { ok?: boolean }) => {
    if (payload && Number.isFinite(payload.x) && Number.isFinite(payload.y)) {
      setPosition((previous) => ({ ...(previous || {}), ...payload }));
      setLoading(false);
    }
  }, []);

  const onLivePosition = useCallback((payload: LiveLocationPoint) => {
    if (!payload?.sessionId || !validPoint(payload)) return;
    setLiveLocations((previous) => ({
      ...previous,
      [payload.sessionId]: { ...previous[payload.sessionId], ...payload },
    }));
  }, []);

  const onLiveEnded = useCallback((payload: { sessionId?: string; expiresAt?: number }) => {
    if (!payload?.sessionId) return;
    setLiveLocations((previous) => {
      const existing = previous[payload.sessionId!];
      if (!existing) return previous;
      return {
        ...previous,
        [payload.sessionId!]: { ...existing, active: false, expiresAt: payload.expiresAt || existing.expiresAt },
      };
    });
  }, []);

  useNuiEvent<GtaCoordinate & { ok?: boolean }>("maps:updateCoords", onPositionUpdate);
  useNuiEvent<GtaCoordinate & { ok?: boolean }>("maps:updatePosition", onPositionUpdate);
  useNuiEvent<LiveLocationPoint>("maps:livePosition", onLivePosition);
  useNuiEvent<{ sessionId?: string; expiresAt?: number }>("maps:liveShareEnded", onLiveEnded);

  useEffect(() => {
    let cancelled = false;

    const boot = async () => {
      const [cfgResult, location, liveResult] = await Promise.all([
        fetchNui<Partial<NexusMapRuntimeConfig> & { ok?: boolean }>("maps:getConfig", {}),
        fetchNui<GtaCoordinate & { ok?: boolean; mock?: boolean }>("maps:getCurrentLocation", {}).then((res) => (validPoint(res) ? res : fetchNui("Maps", { action: "getCurrentLocation" }))),
        fetchNui<{ ok?: boolean; locations?: LiveLocationPoint[] }>("maps:getLiveLocations", {}),
      ]);

      if (cancelled) return;
      if (cfgResult) {
        const normalized = normalizeMapConfig(cfgResult);
        setMapConfig(normalized);
        setMapStyle(normalized.defaultStyle || "render");
      }
      if (location && validPoint(location)) {
        setPosition(location);
        void fetchNui("maps:startTracking", {});
        void fetchNui("Maps", { action: "toggleUpdateCoords", toggle: true });
      } else {
        setPosition({ x: 215.1, y: -810.2, heading: 180, street: "San Andreas Ave", zone: "Pillbox Hill" });
      }
      if (Array.isArray(liveResult?.locations)) {
        setLiveLocations(Object.fromEntries(liveResult.locations.filter((item) => item?.sessionId && validPoint(item)).map((item) => [item.sessionId, item])));
      }
      setLoading(false);
    };

    void boot();
    return () => {
      cancelled = true;
      void fetchNui("maps:stopTracking", {});
      void fetchNui("Maps", { action: "toggleUpdateCoords", toggle: false });
    };
  }, []);

  useEffect(() => {
    const payloadPoint = appPayload?.focusLocation;
    if (!validPoint(payloadPoint)) return;
    const markerId = typeof appPayload?.markerId === "string" ? appPayload.markerId : "external-focus";
    setActiveMarkerId(markerId);
    setFocusCenter({ x: Number(payloadPoint.x), y: Number(payloadPoint.y) });
  }, [appPayload?.focusLocation?.x, appPayload?.focusLocation?.y, appPayload?.markerId]);

  const liveLocationList = useMemo<LiveLocationPoint[]>(() => Object.keys(liveLocations).map((key) => liveLocations[key]).filter(Boolean), [liveLocations]);

  const poiMarkers = useMemo<GtaMapMarker[]>(() => POIS.map((poi) => ({
    id: poi.id,
    x: poi.coords.x,
    y: poi.coords.y,
    label: poi.name,
    tone: poi.tone,
    kind: "poi",
  })), []);

  const savedMarkers = useMemo<GtaMapMarker[]>(() => savedLocations.map((item) => ({
    id: `saved-${item.id}`,
    x: item.x,
    y: item.y,
    label: item.name,
    subtitle: "Kedvenc hely",
    tone: "amber",
    kind: "shared",
  })), [savedLocations]);

  const vehicleMarkers = useMemo<GtaMapMarker[]>(() => vehicles.map((v) => ({
    id: `veh-${v.id}`,
    x: v.coords.x,
    y: v.coords.y,
    label: `${v.modelName} (${v.plate})`,
    subtitle: v.stored ? "Garázsban" : "Utcán parkol",
    tone: "purple",
    kind: "vehicle",
  })), [vehicles]);

  const liveMarkers = useMemo<GtaMapMarker[]>(() => liveLocationList
    .filter((item) => validPoint(item))
    .map((item) => ({
      id: `live-${item.sessionId}`,
      x: item.x,
      y: item.y,
      heading: item.heading,
      label: item.ownerName || item.label || item.ownerNumber || "Élő helyzet",
      subtitle: liveLocationActive(item) ? `Élő · ${liveLocationRemaining(item.expiresAt)}` : "Megosztás véget ért",
      tone: liveLocationActive(item) ? "green" : "slate",
      kind: "live",
      active: liveLocationActive(item),
    })), [liveLocationList]);

  const customPinMarker = useMemo<GtaMapMarker | null>(() => {
    if (!customPin) return null;
    return {
      id: "custom-pin",
      x: customPin.x,
      y: customPin.y,
      label: customPin.street || "Megjelölt pont",
      subtitle: `${customPin.x.toFixed(1)}, ${customPin.y.toFixed(1)}`,
      tone: "blue",
      kind: "shared",
    };
  }, [customPin]);

  const markers = useMemo(() => [
    ...poiMarkers,
    ...savedMarkers,
    ...vehicleMarkers,
    ...liveMarkers,
    ...(customPinMarker ? [customPinMarker] : []),
  ], [poiMarkers, savedMarkers, vehicleMarkers, liveMarkers, customPinMarker]);

  const selectedMarker = markers.find((marker) => marker.id === activeMarkerId) || null;
  const selectedPoi = POIS.find((poi) => poi.id === activeMarkerId) || null;
  const selectedSaved = savedLocations.find((item) => `saved-${item.id}` === activeMarkerId) || null;
  const selectedVehicle = vehicles.find((v) => `veh-${v.id}` === activeMarkerId) || null;
  const selectedLiveSessionId = activeMarkerId?.startsWith("live-") ? activeMarkerId.slice(5) : null;
  const selectedLive = selectedLiveSessionId ? liveLocations[selectedLiveSessionId] : null;
  const followTarget = selectedLive && liveLocationActive(selectedLive) ? { x: selectedLive.x, y: selectedLive.y } : null;

  const filteredPois = useMemo(() => {
    const value = query.trim().toLowerCase();
    return POIS.filter((poi) => {
      const matchesCat = selectedCategory === "all" || poi.category === selectedCategory;
      const matchesQuery = !value || poi.name.toLowerCase().includes(value);
      return matchesCat && matchesQuery;
    });
  }, [query, selectedCategory]);

  const filteredSaved = useMemo(() => {
    if (selectedCategory !== "all" && selectedCategory !== "saved") return [];
    const value = query.trim().toLowerCase();
    return savedLocations.filter((item) => !value || item.name.toLowerCase().includes(value));
  }, [query, selectedCategory, savedLocations]);

  const filteredVehicles = useMemo(() => {
    if (selectedCategory !== "all" && selectedCategory !== "vehicles") return [];
    const value = query.trim().toLowerCase();
    return vehicles.filter((v) => !value || v.modelName.toLowerCase().includes(value) || v.plate.toLowerCase().includes(value));
  }, [query, selectedCategory, vehicles]);

  const routeTo = async (coords: { x: number; y: number }, name: string) => {
    // 1. Set the in-game GPS waypoint (returns travel distance from GTA)
    const waypointRes = await fetchNui<{ ok?: boolean; distance?: number }>("maps:setWaypoint", coords);
    const roadDist = (waypointRes && typeof waypointRes.distance === "number" && waypointRes.distance > 0)
      ? waypointRes.distance
      : gtaDistance(position, coords);

    setActiveWaypoint({ x: coords.x, y: coords.y, name, roadDistance: roadDist || undefined });
    const etaMinutes = roadDist && roadDist > 0 ? Math.ceil(roadDist / 850) : null;
    upsertActivity({
      id: "gps-primary",
      type: "gps",
      title: name,
      status: "active",
      etaSeconds: etaMinutes ? etaMinutes * 60 : null,
      payload: { x: coords.x, y: coords.y, distanceMeters: roadDist || undefined, openApp: "maps" },
    });
    notify({
      appId: "maps",
      title: "GPS Útvonal Indítva",
      body: `${name} • ${formatDistance(roadDist)} (${calculateEta(roadDist)})`,
      tile: "bg-blue-600 text-white",
    });
  };

  const clearRoute = async () => {
    await fetchNui("maps:clearWaypoint", {});
    setActiveWaypoint(null);
    removeActivity("gps-primary");
    notify({
      appId: "maps",
      title: "GPS Útvonal Törölve",
      body: "A célpont eltávolítva.",
      tile: "bg-slate-800 text-white",
    });
  };

  const cycleMapStyle = () => {
    if (mapStyle === "render") setMapStyle("game");
    else if (mapStyle === "game") setMapStyle("print");
    else setMapStyle("render");
  };

  const getStyleLabel = (s: NexusMapStyle) => {
    if (s === "render") return "Műhold";
    if (s === "game") return "Radar";
    return "Atlasz";
  };

  const handleSaveCurrentOrPin = () => {
    const target = selectedMarker
      ? { x: selectedMarker.x, y: selectedMarker.y, label: selectedMarker.label }
      : customPin
        ? { x: customPin.x, y: customPin.y, label: customPin.street }
        : position
          ? { x: position.x, y: position.y, label: locationLabel(position) }
          : null;

    if (!target) return;
    setSaveNameInput(target.label || "Kedvenc Hely");
    setSaveModalOpen(true);
  };

  const confirmSaveLocation = () => {
    const name = saveNameInput.trim() || "Kedvenc Hely";
    const target = selectedMarker
      ? { x: selectedMarker.x, y: selectedMarker.y }
      : customPin
        ? { x: customPin.x, y: customPin.y }
        : position
          ? { x: position.x, y: position.y }
          : null;

    if (!target) return;
    const newLocation: SavedLocation = {
      id: `loc_${Date.now()}`,
      name,
      x: target.x,
      y: target.y,
      createdAt: Date.now(),
    };
    setSavedLocations((prev) => [newLocation, ...prev]);
    setSaveModalOpen(false);
    notify({
      appId: "maps",
      title: "Helyszín Elmentve",
      body: `"${name}" hozzáadva a kedvencekhez.`,
      tile: "bg-emerald-600 text-white",
    });
  };

  const deleteSavedLocation = (id: string) => {
    setSavedLocations((prev) => prev.filter((item) => item.id !== id));
    if (activeMarkerId === `saved-${id}`) setActiveMarkerId(null);
    notify({
      appId: "maps",
      title: "Kedvenc Törölve",
      body: "A mentett hely eltávolításra került.",
      tile: "bg-rose-600 text-white",
    });
  };

  const openSharePicker = (coords: { x: number; y: number }, label: string) => {
    setShareTarget({ x: coords.x, y: coords.y, label });
    setShareRecipients([]);
  };

  const sendSharedLocation = () => {
    if (!shareTarget || !shareRecipients.length) return;
    const recipients = contacts.filter((contact) => shareRecipients.includes(contact.id) && !contact.blocked);
    recipients.forEach((contact) => {
      const conversationId = ensureConversation(contact.number, contact.name);
      sendMessage(conversationId, {
        type: "location",
        text: `📍 ${shareTarget.label}`,
        locationData: { x: shareTarget.x, y: shareTarget.y, label: shareTarget.label },
      });
    });
    notify({ appId: "maps", title: "Helyszín megosztva", body: `${shareTarget.label} · ${recipients.length} kontakt`, tile: "bg-app-blue" });
    setShareTarget(null);
    setShareRecipients([]);
  };

  const onMapClick = useCallback((coords: { x: number; y: number }) => {
    setCustomPin({ x: coords.x, y: coords.y, street: "Kijelölt Pont" });
    setActiveMarkerId("custom-pin");
    setFocusCenter(null);
  }, []);

  const distanceToSelected = useMemo(() => {
    if (!selectedMarker || !position) return null;
    return gtaDistance(position, selectedMarker);
  }, [selectedMarker, position]);

  const [routePathPoints, setRoutePathPoints] = useState<Array<{ x: number; y: number }>>([]);

  useEffect(() => {
    if (!position || !activeWaypoint) {
      setRoutePathPoints([]);
      return;
    }

    let cancelled = false;
    void fetchNui<{ ok?: boolean; path?: Array<{ x: number; y: number }>; roadDistance?: number; visualAvailable?: boolean }>("maps:getRoutePath", {
      startX: position.x,
      startY: position.y,
      endX: activeWaypoint.x,
      endY: activeWaypoint.y,
    }).then((res) => {
      if (cancelled) return;
      if (res?.visualAvailable && Array.isArray(res.path) && res.path.length >= 2) {
        setRoutePathPoints(res.path);
      }
      // Update ETA with accurate road distance from GTA's travel distance native
      if (res?.roadDistance && res.roadDistance > 0) {
        setActiveWaypoint((prev) => prev ? { ...prev, roadDistance: res.roadDistance } : prev);
        const etaMinutes = Math.ceil(res.roadDistance / 850);
        updateActivity("gps-primary", {
          etaSeconds: etaMinutes * 60,
          payload: { x: activeWaypoint.x, y: activeWaypoint.y, distanceMeters: res.roadDistance, openApp: "maps" },
        });
      }
    });

    return () => { cancelled = true; };
  }, [position?.x, position?.y, activeWaypoint?.x, activeWaypoint?.y]);

  const currentRouteLine = useMemo(() => {
    if (!position || !activeWaypoint || routePathPoints.length < 2) return null;
    return {
      start: { x: position.x, y: position.y },
      end: { x: activeWaypoint.x, y: activeWaypoint.y },
      path: routePathPoints,
    };
  }, [position?.x, position?.y, activeWaypoint?.x, activeWaypoint?.y, routePathPoints]);

  return (
    <AppScreen title="Térkép" onBack={onBack} className="bg-white text-slate-950 font-sans">
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Full Viewport Map Canvas */}
        <GtaMap
          position={position}
          center={focusCenter}
          followTarget={followTarget}
          markers={markers}
          selectedMarkerId={activeMarkerId}
          routeLine={currentRouteLine}
          config={mapConfig}
          style={mapStyle}
          height="100%"
          interactive
          controls={false}
          followPlayer={!activeMarkerId && !customPin}
          smoothMotion
          className="h-full w-full"
          onStyleChange={setMapStyle}
          onMarkerClick={(marker) => {
            setActiveMarkerId(marker.id);
            if (marker.kind !== "live") setFocusCenter({ x: marker.x, y: marker.y });
          }}
          onMapClick={onMapClick}
        />

        {/* 🌟 FUTURISTIC FLOATING TOP ISLAND BAR */}
        <div className="pointer-events-none absolute left-3 right-3 top-3 z-[9950] space-y-1.5">
          <div className="pointer-events-auto flex items-center gap-2 rounded-[22px] border border-slate-200 bg-white/95 p-2 shadow-xl backdrop-blur-2xl">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-sky-400" />
              <input
                value={query}
                onFocus={() => setDrawerOpen(true)}
                onChange={(event) => { setQuery(event.target.value); setDrawerOpen(true); }}
                placeholder="Keresés..."
                className="w-full bg-transparent py-2 pl-8 pr-7 text-[11px] font-semibold text-slate-900 outline-none placeholder:text-slate-400"
              />
              {query && (
                <button type="button" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 hover:text-white">
                  <X className="h-3.5 w-3.5 text-slate-400" />
                </button>
              )}
            </div>

            {/* Rotating Compass Badge */}
            <div className="flex items-center gap-1.5 rounded-xl bg-slate-100 border border-slate-200 px-2.5 py-1 text-slate-700">
              <Compass
                className="h-3.5 w-3.5 transition-transform duration-300"
                style={{ transform: `rotate(${position?.heading ? (360 - position.heading) % 360 : 0}deg)` }}
              />
              <span className="text-[10px] font-black tracking-widest">{getCompassHeading(position?.heading)}</span>
            </div>

            {/* Map Layer Switcher Button */}
            <button
              type="button"
              onClick={cycleMapStyle}
              className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[9.5px] font-black text-slate-700 shadow-sm hover:bg-slate-50 active:scale-95 transition"
              title="Váltás Műhold / Radar / Atlasz között"
            >
              <Layers className="h-3 w-3" />
              <span>{getStyleLabel(mapStyle)}</span>
            </button>
          </div>

          {/* Active GPS Waypoint Banner */}
          {activeWaypoint && (
            <div className="pointer-events-auto flex items-center justify-between rounded-xl border border-emerald-500/40 bg-gradient-to-r from-emerald-950/95 via-teal-950/95 to-slate-900/95 px-3 py-1.5 text-white shadow-2xl backdrop-blur-2xl">
              <div className="flex items-center gap-2 min-w-0">
                <div className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-emerald-500/20 text-emerald-400">
                  <Navigation className="h-3.5 w-3.5 fill-current animate-pulse" />
                </div>
                <span className="truncate text-[10.5px] font-black text-emerald-300">GPS: {activeWaypoint.name}</span>
                <span className="text-[8.5px] font-bold text-white/70">({formatDistance(activeWaypoint.roadDistance ?? null)})</span>
              </div>
              <button type="button" onClick={clearRoute} className="ml-2 rounded-lg bg-rose-500/20 border border-rose-500/30 px-2 py-0.5 text-[8.5px] font-bold text-rose-300 hover:bg-rose-500/30">Törlés</button>
            </div>
          )}

          {/* Modern category dock: no raw horizontal scrollbar. */}
          <div className="pointer-events-auto rounded-2xl border border-slate-200 bg-white/95 p-1.5 shadow-lg backdrop-blur-xl">
            <div className="grid grid-cols-4 gap-1">
            {(categoriesExpanded ? CATEGORY_FILTERS : CATEGORY_FILTERS.slice(0, 3)).map((cat) => {
              const active = selectedCategory === cat.id;
              const Icon = cat.icon;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => { setSelectedCategory(cat.id); setDrawerOpen(true); }}
                  className={`flex min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[9px] font-bold transition active:scale-95 ${
                    active
                      ? "border-sky-400/50 bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-sky-500/30"
                      : "border-slate-200 bg-white/95 text-slate-700 shadow-md hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  {cat.label}
                </button>
              );
            })}
              <button type="button" onClick={() => setCategoriesExpanded((value) => !value)} className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-1.5 py-2 text-[9px] font-bold text-slate-700 transition hover:bg-slate-100">
                {categoriesExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                {categoriesExpanded ? "Kevesebb" : "Több"}
              </button>
            </div>
          </div>
        </div>

        {/* 📱 MODERN FUTURISTIC GLASS GPRS PANEL SHEET */}
        <div className="absolute bottom-2 left-2 right-2 z-[99999] pointer-events-auto">
          {selectedMarker ? (
            /* Selected Marker Card */
            <div className="overflow-hidden rounded-[26px] border border-slate-200 bg-white/96 p-3 text-slate-950 shadow-2xl backdrop-blur-3xl transition-all duration-300 animate-in slide-in-from-bottom-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border shadow-lg ${
                    selectedSaved ? "bg-amber-500/20 border-amber-500/40 text-amber-300" :
                    selectedVehicle ? "bg-purple-500/20 border-purple-500/40 text-purple-300" :
                    selectedMarker.kind === "live" ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300" :
                    selectedPoi?.color || "bg-sky-500/20 border-sky-500/40 text-sky-300"
                  }`}>
                    {selectedSaved ? <Star className="h-5 w-5 fill-current" /> : selectedVehicle ? <Car className="h-5 w-5" /> : selectedMarker.kind === "live" ? <Radio className="h-5 w-5" /> : selectedPoi ? (() => { const Icon = selectedPoi.icon; return <Icon className="h-5 w-5" />; })() : <MapPin className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-black tracking-tight text-slate-950">{selectedMarker.label || "Kijelölt Hely"}</p>
                    <p className="text-[9px] font-bold text-slate-500">
                      <span className="text-sky-400 font-extrabold">{formatDistance(distanceToSelected)}</span> · <span className="text-emerald-400 font-extrabold">{calculateEta(distanceToSelected)}</span>
                    </p>
                  </div>
                </div>

                {/* Right Action Buttons */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void routeTo({ x: selectedMarker.x, y: selectedMarker.y }, selectedMarker.label || "Helyszín")}
                    className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-emerald-500 px-3.5 py-2 text-[10.5px] font-black text-white shadow-lg shadow-sky-500/30 hover:scale-105 active:scale-95 transition duration-200"
                  >
                    <Navigation className="h-3.5 w-3.5 fill-current animate-bounce-slow" /> GPS ÚTVONAL
                  </button>

                  <button
                    type="button"
                    onClick={() => openSharePicker({ x: selectedMarker.x, y: selectedMarker.y }, selectedMarker.label || "Helyszín")}
                    className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-50 active:scale-95 transition"
                    title="Megosztás"
                  >
                    <Share2 className="h-4 w-4" />
                  </button>

                  <button type="button" onClick={() => { setActiveMarkerId(null); setCustomPin(null); }} className="rounded-full bg-slate-100 p-1 text-slate-500 hover:text-slate-950">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Minimal Bottom Bar (Leaves 90% map clear!) */
            <div className="flex items-center justify-between gap-2 rounded-full border border-slate-200 bg-white/96 px-3.5 py-2 text-slate-950 shadow-2xl backdrop-blur-2xl">
              <button
                type="button"
                onClick={() => setDrawerOpen((val) => !val)}
                className="flex items-center gap-2 text-[10.5px] font-extrabold text-slate-900 hover:text-sky-600 transition"
              >
                <MapPin className="h-4 w-4 text-sky-400" />
                <span>Helyszínek ({POIS.length + savedLocations.length})</span>
                {drawerOpen ? <ChevronDown className="h-3.5 w-3.5 text-white/50" /> : <ChevronUp className="h-3.5 w-3.5 text-white/50" />}
              </button>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="flex items-center gap-1 rounded-xl bg-purple-500/20 border border-purple-500/30 px-2.5 py-1 text-[9.5px] font-black text-purple-300 hover:bg-purple-500/30 transition"
                >
                  <Car className="h-3 w-3" /> Autóim
                </button>
                <button
                  type="button"
                  onClick={handleSaveCurrentOrPin}
                  className="grid h-8 w-8 place-items-center rounded-full border border-amber-500/30 bg-amber-500/20 text-amber-300 shadow-md hover:bg-amber-500/30 transition"
                  title="Hely mentése"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 📱 EXPANDED POI LIST SHEET OVERLAY */}
        {drawerOpen && (
          <div className="absolute bottom-14 left-2 right-2 z-[99990] max-h-[58%] overflow-y-auto rounded-[28px] border border-white/20 bg-slate-950/96 p-3 text-white shadow-2xl backdrop-blur-3xl no-scrollbar space-y-2.5 transition-all animate-in slide-in-from-bottom-5">
            <div className="mx-auto mb-1 h-1 w-10 rounded-full bg-white/20" />

            {/* Owned Vehicles List */}
            {filteredVehicles.length > 0 && (
              <div className="rounded-2xl border border-purple-500/30 bg-purple-500/10 p-2 space-y-1">
                <p className="px-1 text-[9.5px] font-black uppercase tracking-wider text-purple-300">Saját Járműveim (Find My Car)</p>
                {filteredVehicles.map((veh) => (
                  <div key={veh.id} className="flex items-center justify-between rounded-xl bg-white/5 p-2 border border-white/10">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-black text-white">{veh.modelName}</p>
                      <p className="text-[8.5px] font-bold text-white/50">Rendszám: <span className="text-purple-300 font-black">{veh.plate}</span></p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void routeTo(veh.coords, `${veh.modelName} (${veh.plate})`);
                        setDrawerOpen(false);
                      }}
                      className="flex items-center gap-1 rounded-xl bg-purple-600 px-3 py-1.5 text-[9.5px] font-black text-white shadow-sm active:scale-95 transition shrink-0"
                    >
                      <Navigation className="h-3 w-3 fill-current" /> GPS
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Saved Locations */}
            {filteredSaved.length > 0 && (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-2 space-y-1">
                <p className="px-1 text-[9.5px] font-black uppercase tracking-wider text-amber-300">Kedvenc Helyek</p>
                {filteredSaved.map((item) => (
                  <div key={item.id} className="flex items-center justify-between rounded-xl bg-white/5 p-2 border border-white/10">
                    <button
                      type="button"
                      onClick={() => { setActiveMarkerId(`saved-${item.id}`); setFocusCenter({ x: item.x, y: item.y }); setDrawerOpen(false); }}
                      className="flex flex-1 items-center gap-2 text-left min-w-0"
                    >
                      <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-amber-500/20 text-amber-300"><Star className="h-3.5 w-3.5 fill-current" /></div>
                      <div className="min-w-0 flex-1"><p className="truncate text-[10.5px] font-black text-white">{item.name}</p><p className="text-[8.5px] font-bold text-white/50">{formatDistance(gtaDistance(position, item))}</p></div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void routeTo({ x: item.x, y: item.y }, item.name);
                          setDrawerOpen(false);
                        }}
                        className="flex items-center gap-1 rounded-xl bg-blue-600 px-2.5 py-1.5 text-[9px] font-black text-white shadow active:scale-95 transition"
                      >
                        <Navigation className="h-3 w-3 fill-current" /> GPS
                      </button>
                      <button type="button" onClick={() => deleteSavedLocation(item.id)} className="p-1 text-white/40 hover:text-rose-400"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* POI List */}
            <div className="space-y-1">
              <p className="px-2 text-[9.5px] font-black uppercase tracking-wider text-white/40">Gyakori Helyszínek</p>
              {filteredPois.map((poi) => {
                const Icon = poi.icon;
                const selected = activeMarkerId === poi.id;
                return (
                  <div
                    key={poi.id}
                    className={`flex w-full items-center justify-between rounded-xl border p-2 text-left transition ${selected ? "border-sky-500/50 bg-sky-500/20" : "border-white/10 bg-white/5 hover:bg-white/10"}`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveMarkerId(poi.id);
                        setFocusCenter(poi.coords);
                        setDrawerOpen(false);
                      }}
                      className="flex flex-1 items-center gap-2.5 min-w-0 text-left"
                    >
                      <div className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl border ${poi.badgeBg}`}><Icon className="h-4 w-4" /></div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[10.5px] font-black text-white">{poi.name}</p>
                        <p className="text-[8.5px] font-bold text-white/45">{formatDistance(gtaDistance(position, poi.coords))} · {calculateEta(gtaDistance(position, poi.coords))}</p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void routeTo(poi.coords, poi.name);
                        setDrawerOpen(false);
                      }}
                      className="flex items-center gap-1 rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-emerald-500 px-3 py-1.5 text-[9.5px] font-black text-white shadow-md active:scale-95 transition shrink-0"
                    >
                      <Navigation className="h-3 w-3 fill-current" /> GPS
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Save Location Modal */}
        {saveModalOpen && (
          <div className="absolute inset-0 z-[100000] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
            <div className="w-full max-w-[285px] rounded-3xl border border-white/20 bg-slate-900 p-4 text-white shadow-2xl animate-in zoom-in-95">
              <h3 className="text-[14px] font-black text-white">Helyszín Mentése Kedvencként</h3>
              <p className="mt-1 text-[10.5px] font-semibold text-white/60">Adjon meg egy egyedi nevet a helyszínnek:</p>
              <input
                value={saveNameInput}
                onChange={(e) => setSaveNameInput(e.target.value)}
                placeholder="Pl. Saját Lakás, Széf, Találka..."
                className="mt-3 w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-[11.5px] font-bold text-white outline-none focus:border-sky-500"
                autoFocus
              />
              <div className="mt-4 flex items-center gap-2">
                <button type="button" onClick={() => setSaveModalOpen(false)} className="flex-1 rounded-xl bg-white/10 py-2.5 text-[10.5px] font-extrabold text-white/70 hover:bg-white/20 transition">Mégse</button>
                <button type="button" onClick={confirmSaveLocation} className="flex-1 rounded-xl bg-gradient-to-r from-blue-600 to-sky-500 py-2.5 text-[10.5px] font-extrabold text-white transition shadow-md">Mentés</button>
              </div>
            </div>
          </div>
        )}

        {shareTarget && (
          <div className="absolute inset-0 z-[100001] flex items-end bg-slate-950/35 p-2 backdrop-blur-sm">
            <div className="w-full overflow-hidden rounded-[28px] border border-slate-200 bg-white p-4 text-slate-950 shadow-2xl animate-in slide-in-from-bottom-5">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-200" />
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-[15px] font-black">Helyszín megosztása</p><p className="mt-0.5 truncate text-[10px] font-semibold text-slate-500">📍 {shareTarget.label}</p></div>
                <button type="button" onClick={() => setShareTarget(null)} className="rounded-full bg-slate-100 p-1.5 text-slate-500"><X className="h-4 w-4" /></button>
              </div>
              <div className="mt-3 max-h-48 space-y-1 overflow-y-auto pr-1">
                {contacts.filter((contact) => !contact.blocked).map((contact) => {
                  const selected = shareRecipients.includes(contact.id);
                  return <button key={contact.id} type="button" onClick={() => setShareRecipients((current) => selected ? current.filter((id) => id !== contact.id) : [...current, contact.id])} className={`flex w-full items-center gap-2 rounded-2xl border p-2 text-left transition ${selected ? "border-blue-500 bg-blue-50" : "border-slate-100 hover:bg-slate-50"}`}>
                    <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-[10px] font-black text-white">{contact.name.slice(0, 2).toUpperCase()}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-[11px] font-black">{contact.name}</span><span className="block text-[9px] text-slate-500">{contact.number}</span></span>
                    <span className={`grid h-5 w-5 place-items-center rounded-full border ${selected ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300"}`}>{selected && <Check className="h-3.5 w-3.5" />}</span>
                  </button>;
                })}
                {!contacts.filter((contact) => !contact.blocked).length && <p className="py-5 text-center text-[11px] font-medium text-slate-500">Nincs megosztható kontakt.</p>}
              </div>
              <button type="button" disabled={!shareRecipients.length} onClick={sendSharedLocation} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-sky-500 py-3 text-[11px] font-black text-white shadow-lg disabled:cursor-not-allowed disabled:opacity-40"><Share2 className="h-4 w-4" /> Küldés ({shareRecipients.length})</button>
            </div>
          </div>
        )}
      </div>
    </AppScreen>
  );
}
