import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Car,
  CheckCircle2,
  Clock3,
  Fuel,
  Gauge,
  ImageOff,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Warehouse,
  Wrench,
} from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { GtaMap, type GtaMapMarker } from "../maps/GtaMap";
import { DEFAULT_NEXUS_MAP_CONFIG, normalizeMapConfig, type NexusMapRuntimeConfig } from "@/phone/maps/config";
import type { GtaCoordinate } from "@/phone/maps/coordinates";
import { formatDistance, gtaDistance, locationLabel } from "@/phone/maps/coordinates";
import { resolveVehicleImageCandidates } from "@/phone/data/vehicleCatalog";

interface VehicleCoords {
  x: number;
  y: number;
  z?: number;
  w?: number;
  street?: string;
  crossing?: string;
  zone?: string;
}

type VehicleState = "stored" | "out" | "impounded";
type VehicleFilter = "all" | VehicleState;

interface Vehicle {
  id: string;
  vehicleId: number;
  model: string;
  name: string;
  brand?: string | null;
  category?: string | null;
  imageUrl?: string | null;
  plate: string;
  garageId: string;
  garage: string;
  garageCoords?: VehicleCoords | null;
  state: VehicleState;
  stateCode: number;
  fuel: number;
  engine: number;
  body: number;
  depotPrice: number;
  impoundReason?: string | null;
  impoundUntil?: string | number | null;
  coords?: VehicleCoords | null;
  locationLive: boolean;
  locationKnown: boolean;
  canTrack: boolean;
  canRouteGarage: boolean;
  mileage?: number | null;
  mileageUnit?: string | null;
}

interface GaragePayload {
  success: boolean;
  provider?: string;
  vehicleProvider?: string;
  readOnly?: boolean;
  vehicles?: Vehicle[];
  counts?: { total: number; stored: number; out: number; impounded: number };
  updatedAt?: number;
  error?: string;
}

const browserVehicles: Vehicle[] = [
  {
    id: "preview-1",
    vehicleId: 1,
    model: "sultanrs",
    name: "Karin Sultan RS",
    brand: "Karin",
    category: "sports",
    plate: "NEX-101",
    garageId: "motelgarage",
    garage: "Motel Parking",
    state: "stored",
    stateCode: 1,
    fuel: 85,
    engine: 98,
    body: 100,
    depotPrice: 0,
    locationLive: false,
    locationKnown: false,
    canTrack: false,
    canRouteGarage: true,
    garageCoords: { x: 275.58, y: -344.74 },
  },
  {
    id: "preview-2",
    vehicleId: 2,
    model: "comet6",
    name: "Pfister Comet S2",
    brand: "Pfister",
    category: "sports",
    plate: "VIP-888",
    garageId: "legion",
    garage: "Legion Square",
    state: "out",
    stateCode: 0,
    fuel: 42,
    engine: 88,
    body: 92,
    depotPrice: 0,
    coords: { x: 198.4, y: -934.1 },
    locationLive: true,
    locationKnown: true,
    canTrack: true,
    canRouteGarage: false,
  },
];

const garageErrorText = (error?: string) => {
  switch (error) {
    case "garage_timeout": return "A garázs nem válaszolt időben.";
    case "garage_rate_limited": return "Várj egy pillanatot a frissítés előtt.";
    case "vehicle_not_owned": return "Ez a jármű már nem tartozik hozzád.";
    case "vehicle_location_unknown": return "A jármű aktuális helyzete nem ismert.";
    case "garage_location_unknown": return "A garázshoz nincs GPS koordináta beállítva.";
    case "garage_load_failed": return "Nem sikerült betölteni a járműveket.";
    case "garage_disabled": return "A Garázs alkalmazás ki van kapcsolva.";
    case "tracking_disabled": return "A jármű követése ezen a szerveren ki van kapcsolva.";
    case "garage_routing_disabled": return "A garázs GPS ezen a szerveren ki van kapcsolva.";
    default: return "A garázsművelet nem sikerült.";
  }
};

const stateMeta = (state: VehicleState) => {
  if (state === "stored") return { label: "Garázsban", className: "bg-emerald-500/15 text-emerald-300 border-emerald-400/25", Icon: CheckCircle2, tone: "green" as const };
  if (state === "impounded") return { label: "Lefoglalva", className: "bg-rose-500/15 text-rose-300 border-rose-400/25", Icon: ShieldAlert, tone: "red" as const };
  return { label: "Kint van", className: "bg-amber-500/15 text-amber-300 border-amber-400/25", Icon: Car, tone: "purple" as const };
};

const healthClass = (value: number) => value >= 70 ? "bg-emerald-500" : value >= 35 ? "bg-amber-500" : "bg-rose-500";

function VehicleImage({ vehicle, className = "" }: { vehicle: Vehicle; className?: string }) {
  const candidates = useMemo(
    () => resolveVehicleImageCandidates(vehicle.model, vehicle.name, vehicle.category, vehicle.imageUrl, vehicle.plate),
    [vehicle.category, vehicle.imageUrl, vehicle.model, vehicle.name, vehicle.plate],
  );
  const [index, setIndex] = useState(0);

  useEffect(() => setIndex(0), [vehicle.id, candidates.join("|")]);
  const current = candidates[index];

  if (!current) {
    return <div className={`grid place-items-center bg-slate-900 ${className}`}><ImageOff className="h-8 w-8 text-white/25" /></div>;
  }

  return (
    <img
      src={current}
      alt={vehicle.name}
      loading="lazy"
      className={className}
      onError={() => setIndex((value) => Math.min(value + 1, candidates.length))}
    />
  );
}

function HealthBar({ label, value, icon: Icon }: { label: string; value: number; icon: any }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-3">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground"><Icon className="h-3.5 w-3.5" /> {label}</span>
        <span className="text-[11px] font-black text-foreground">{Math.round(value)}%</span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full ${healthClass(value)}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
      </div>
    </div>
  );
}

export function GarageApp({ onBack }: { onBack: () => void }) {
  const { t, notify } = usePhone();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<VehicleFilter>("all");
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [locatingId, setLocatingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [provider, setProvider] = useState<string>("auto");
  const [updatedAt, setUpdatedAt] = useState<number>(Date.now());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapConfig, setMapConfig] = useState<NexusMapRuntimeConfig>(DEFAULT_NEXUS_MAP_CONFIG);
  const [playerPosition, setPlayerPosition] = useState<GtaCoordinate | null>(null);
  const [routePath, setRoutePath] = useState<Array<{ x: number; y: number }> | undefined>(undefined);

  const loadMapContext = useCallback(async () => {
    if (!isFiveMEnv()) {
      setPlayerPosition({ x: 215, y: -900, z: 30, street: "Vespucci Blvd" });
      return;
    }
    const [cfg, current] = await Promise.all([
      fetchNui<any>("maps:getConfig", {}),
      fetchNui<GtaCoordinate>("maps:getCurrentLocation", {}),
    ]);
    if (cfg) setMapConfig(normalizeMapConfig(cfg));
    if (current && Number.isFinite(current.x) && Number.isFinite(current.y)) setPlayerPosition(current);
  }, []);

  const loadVehicles = useCallback(async (manual = false, silent = false) => {
    if (!silent) {
      manual ? setRefreshing(true) : setLoading(true);
      setError(null);
    }

    if (!isFiveMEnv()) {
      setVehicles(browserVehicles);
      setUpdatedAt(Date.now());
      if (!silent) {
        setLoading(false);
        setRefreshing(false);
      }
      return;
    }

    const response = await fetchNui<GaragePayload>("garage:getVehicles");
    if (!response?.success) {
      if (!silent) setError(garageErrorText(response?.error));
    } else {
      setVehicles(Array.isArray(response.vehicles) ? response.vehicles : []);
      setProvider(String(response.vehicleProvider || response.provider || "database"));
      setUpdatedAt((Number(response.updatedAt) || Math.floor(Date.now() / 1000)) * 1000);
    }

    if (!silent) {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void Promise.all([loadVehicles(false), loadMapContext()]);
  }, [loadMapContext, loadVehicles]);

  const counts = useMemo(() => ({
    total: vehicles.length,
    stored: vehicles.filter((v) => v.state === "stored").length,
    out: vehicles.filter((v) => v.state === "out").length,
    impounded: vehicles.filter((v) => v.state === "impounded").length,
  }), [vehicles]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return vehicles.filter((v) => {
      if (filter !== "all" && v.state !== filter) return false;
      if (!query) return true;
      return [v.name, v.brand, v.plate, v.garage, v.model, v.category]
        .some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [filter, search, vehicles]);

  const selectedVehicle = useMemo(() => vehicles.find((vehicle) => vehicle.id === selectedId) || null, [selectedId, vehicles]);
  const targetCoords = selectedVehicle
    ? (selectedVehicle.state === "out" ? selectedVehicle.coords : selectedVehicle.garageCoords)
    : null;

  useEffect(() => {
    if (!selectedVehicle || selectedVehicle.state !== "out" || !selectedVehicle.locationLive || !isFiveMEnv()) return;

    const refreshLivePosition = () => {
      void Promise.all([loadVehicles(false, true), loadMapContext()]);
    };

    const interval = window.setInterval(refreshLivePosition, 3000);
    return () => window.clearInterval(interval);
  }, [loadMapContext, loadVehicles, selectedVehicle?.id, selectedVehicle?.locationLive, selectedVehicle?.state]);

  useEffect(() => {
    setRoutePath(undefined);
    if (!selectedVehicle || !targetCoords || !playerPosition || !isFiveMEnv()) return;
    void fetchNui<{ ok?: boolean; path?: Array<{ x: number; y: number }> }>("maps:getRoutePath", {
      startX: playerPosition.x,
      startY: playerPosition.y,
      endX: targetCoords.x,
      endY: targetCoords.y,
    }).then((result) => {
      if (result?.ok && Array.isArray(result.path) && result.path.length > 1) setRoutePath(result.path);
    });
  }, [playerPosition?.x, playerPosition?.y, selectedVehicle?.id, targetCoords?.x, targetCoords?.y]);

  const handleLocate = async (vehicle: Vehicle) => {
    if (locatingId !== null) return;
    setLocatingId(vehicle.vehicleId);

    if (!isFiveMEnv()) {
      notify({ appId: "garage", title: "GPS beállítva", body: `${vehicle.name} helyzete megjelölve.`, tile: "bg-app-blue" });
      setLocatingId(null);
      return;
    }

    const result = await fetchNui<any>("garage:locateVehicle", { vehicleId: vehicle.vehicleId });
    if (result?.success) {
      const target = result.target === "vehicle_live" ? "Élő járműpozíció" : result.target === "vehicle_last_known" ? "Utolsó ismert pozíció" : result.target === "impound" ? "Lefoglaló" : "Garázs";
      notify({ appId: "garage", title: "GPS beállítva", body: `${vehicle.name} • ${target}`, tile: "bg-app-blue" });
      if (result.vehicle) {
        setVehicles((current) => current.map((item) => item.vehicleId === vehicle.vehicleId ? { ...item, ...result.vehicle } : item));
      }
      void loadMapContext();
    } else {
      notify({ appId: "garage", title: "Nem sikerült megjelölni", body: garageErrorText(result?.error), tile: "bg-app-red" });
    }
    setLocatingId(null);
  };

  const filters: { id: VehicleFilter; label: string; count: number }[] = [
    { id: "all", label: "Összes", count: counts.total },
    { id: "stored", label: "Garázs", count: counts.stored },
    { id: "out", label: "Kint", count: counts.out },
    { id: "impounded", label: "Lefoglalt", count: counts.impounded },
  ];

  if (selectedVehicle) {
    const status = stateMeta(selectedVehicle.state);
    const StatusIcon = status.Icon;
    const marker: GtaMapMarker | null = targetCoords ? {
      id: `garage-vehicle-${selectedVehicle.id}`,
      x: targetCoords.x,
      y: targetCoords.y,
      label: selectedVehicle.state === "out" ? selectedVehicle.name : selectedVehicle.garage,
      subtitle: selectedVehicle.plate,
      kind: "vehicle",
      tone: status.tone,
      active: true,
    } : null;
    const distance = gtaDistance(playerPosition, targetCoords);
    const locating = locatingId === selectedVehicle.vehicleId;

    return (
      <AppScreen title={t("garage") || "Garázs"} onBack={() => setSelectedId(null)}>
        <div className="space-y-3 px-4 pb-6">
          <button type="button" onClick={() => setSelectedId(null)} className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground">
            <ArrowLeft className="h-3.5 w-3.5" /> Járműveim
          </button>

          <section className="relative h-[180px] overflow-hidden rounded-[24px] border border-white/10 bg-slate-950 shadow-xl">
            <VehicleImage vehicle={selectedVehicle} className="h-full w-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-black/5" />
            <div className="absolute inset-x-0 bottom-0 p-4 text-white">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-sky-300">{selectedVehicle.brand || selectedVehicle.category || "Nexus Vehicle"}</p>
                  <h2 className="truncate text-[20px] font-black tracking-tight">{selectedVehicle.name}</h2>
                  <span className="mt-1 inline-flex rounded-md border border-white/15 bg-black/35 px-2 py-0.5 font-mono text-[10px] font-black backdrop-blur">{selectedVehicle.plate || "N/A"}</span>
                </div>
                <span className={`flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 text-[9px] font-black backdrop-blur ${status.className}`}><StatusIcon className="h-3.5 w-3.5" /> {status.label}</span>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-[22px] border border-border bg-card shadow-sm">
            <div className="flex items-center justify-between px-3.5 py-3">
              <div>
                <p className="text-[10px] font-black text-foreground">Hol van az autó?</p>
                <p className="mt-0.5 text-[9px] text-muted-foreground">
                  {targetCoords ? `${selectedVehicle.locationLive ? "Élő pozíció" : selectedVehicle.state === "out" ? "Utolsó ismert hely" : selectedVehicle.garage}` : "Nincs elérhető helyadat"}
                  {distance != null ? ` · ${formatDistance(distance)}` : ""}
                </p>
              </div>
              {selectedVehicle.locationLive && <span className="flex items-center gap-1 text-[8px] font-black text-emerald-500"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> ÉLŐ</span>}
            </div>

            <div className="h-[190px] border-y border-border bg-slate-900">
              {targetCoords && marker ? (
                <GtaMap
                  position={playerPosition}
                  center={targetCoords}
                  followTarget={targetCoords}
                  markers={[marker]}
                  selectedMarkerId={marker.id}
                  config={mapConfig}
                  style={mapConfig.defaultStyle}
                  height="100%"
                  controls={false}
                  interactive={true}
                  followPlayer={false}
                  routeLine={playerPosition ? { start: playerPosition, end: targetCoords, path: routePath } : null}
                />
              ) : (
                <div className="grid h-full place-items-center text-center text-white/55"><div><MapPin className="mx-auto h-7 w-7 opacity-40" /><p className="mt-2 text-[10px] font-bold">Nincs GPS koordináta</p></div></div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 p-3">
              <div className="rounded-xl bg-muted/55 p-2.5">
                <p className="text-[8px] font-bold uppercase text-muted-foreground">Hely</p>
                <p className="mt-0.5 line-clamp-2 text-[10px] font-black text-foreground">{targetCoords ? locationLabel(targetCoords) : "Ismeretlen"}</p>
              </div>
              <div className="rounded-xl bg-muted/55 p-2.5">
                <p className="text-[8px] font-bold uppercase text-muted-foreground">Garázs</p>
                <p className="mt-0.5 truncate text-[10px] font-black text-foreground">{selectedVehicle.garage || "Ismeretlen"}</p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-3 gap-2">
            <HealthBar label="Üzemanyag" value={selectedVehicle.fuel} icon={Fuel} />
            <HealthBar label="Motor" value={selectedVehicle.engine} icon={Gauge} />
            <HealthBar label="Karosszéria" value={selectedVehicle.body} icon={Wrench} />
          </div>

          <section className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-border bg-card p-3">
              <p className="text-[8px] font-bold uppercase text-muted-foreground">Modellkód</p>
              <p className="mt-1 truncate font-mono text-[10px] font-black text-foreground">{selectedVehicle.model || "—"}</p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-3">
              <p className="text-[8px] font-bold uppercase text-muted-foreground">Kategória</p>
              <p className="mt-1 truncate text-[10px] font-black capitalize text-foreground">{selectedVehicle.category || "—"}</p>
            </div>
            {selectedVehicle.mileage != null && (
              <div className="rounded-2xl border border-border bg-card p-3">
                <p className="text-[8px] font-bold uppercase text-muted-foreground">Futásteljesítmény</p>
                <p className="mt-1 text-[10px] font-black text-foreground">{Math.round(selectedVehicle.mileage).toLocaleString("hu-HU")} {selectedVehicle.mileageUnit || "km"}</p>
              </div>
            )}
            <div className="rounded-2xl border border-border bg-card p-3">
              <p className="text-[8px] font-bold uppercase text-muted-foreground">Adatforrás</p>
              <p className="mt-1 truncate text-[10px] font-black text-foreground">{provider}</p>
            </div>
          </section>

          {selectedVehicle.state === "impounded" && (
            <section className="rounded-[20px] border border-rose-500/20 bg-rose-500/8 p-3">
              <div className="flex items-center gap-2 text-rose-500"><ShieldAlert className="h-4 w-4" /><p className="text-[11px] font-black">Lefoglalási információ</p></div>
              {selectedVehicle.impoundReason && <p className="mt-2 text-[10px] text-muted-foreground"><b className="text-foreground">Ok:</b> {selectedVehicle.impoundReason}</p>}
              {selectedVehicle.depotPrice > 0 && <p className="mt-1 text-[10px] text-muted-foreground"><b className="text-foreground">Kiváltás:</b> ${selectedVehicle.depotPrice.toLocaleString("hu-HU")}</p>}
            </section>
          )}

          <button
            type="button"
            disabled={locating || (selectedVehicle.state === "out" ? !selectedVehicle.locationKnown : !selectedVehicle.canRouteGarage)}
            onClick={() => void handleLocate(selectedVehicle)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-app-blue py-3 text-[11px] font-black text-white shadow-lg shadow-app-blue/20 transition active:scale-[0.98] disabled:opacity-35"
          >
            {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
            {selectedVehicle.state === "out" ? "Navigáció az autóhoz" : selectedVehicle.state === "impounded" ? "Navigáció a lefoglalóhoz" : "Navigáció a garázshoz"}
          </button>
        </div>
      </AppScreen>
    );
  }

  return (
    <AppScreen title={t("garage") || "Garázs"} onBack={onBack}>
      <div className="space-y-3 px-4 pb-6">
        <section className="overflow-hidden rounded-[24px] border border-white/10 bg-gradient-to-br from-[#07111f] via-[#0d2342] to-[#092f43] p-4 text-white shadow-xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-sky-300"><Sparkles className="h-3.5 w-3.5" /><p className="text-[9px] font-black uppercase tracking-[0.18em]">Nexus Garage</p></div>
              <h2 className="mt-1 text-[21px] font-black tracking-tight">Járműveim</h2>
              <p className="mt-0.5 text-[10px] text-white/50">Állapot, kép és élő helyzet egy helyen</p>
            </div>
            <button
              type="button"
              aria-label="Garázs frissítése"
              onClick={() => void Promise.all([loadVehicles(true), loadMapContext()])}
              disabled={refreshing || loading}
              className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/10 text-white transition active:scale-95 disabled:opacity-40"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-1.5">
            {[
              ["Összes", counts.total, "text-white"],
              ["Bent", counts.stored, "text-emerald-300"],
              ["Kint", counts.out, "text-amber-300"],
              ["Lefogl.", counts.impounded, "text-rose-300"],
            ].map(([label, value, color]) => (
              <div key={String(label)} className="rounded-xl border border-white/8 bg-white/7 px-2 py-2 text-center">
                <p className="text-[7.5px] font-bold uppercase text-white/40">{label}</p>
                <p className={`text-[15px] font-black ${color}`}>{value}</p>
              </div>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-1.5 text-[8px] font-semibold text-white/35">
            <Clock3 className="h-3 w-3" /> Frissítve: {new Date(updatedAt).toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" })} · {provider}
          </div>
        </section>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchVehicles") || "Jármű, rendszám vagy garázs..."}
            className="w-full rounded-2xl border border-border bg-card py-2.5 pl-9 pr-3 text-[12px] text-foreground focus:outline-none focus:ring-1 focus:ring-app-blue"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[9px] font-black transition ${filter === item.id ? "bg-app-blue text-white shadow" : "border border-border bg-card text-muted-foreground"}`}
            >
              {item.label} · {item.count}
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-app-red/20 bg-app-red/8 p-3 text-app-red">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1"><p className="text-[11px] font-black">Nem sikerült betölteni</p><p className="mt-0.5 text-[9px] opacity-80">{error}</p></div>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin text-app-blue" /><p className="mt-2 text-[10px]">Járművek betöltése...</p></div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 py-10 text-center"><Car className="mx-auto h-7 w-7 text-muted-foreground/40" /><p className="mt-2 text-[11px] font-bold text-foreground">Nincs találat</p></div>
        ) : (
          <div className="space-y-3">
            {filtered.map((vehicle) => {
              const status = stateMeta(vehicle.state);
              const StatusIcon = status.Icon;
              const currentTarget = vehicle.state === "out" ? vehicle.coords : vehicle.garageCoords;
              return (
                <button
                  key={vehicle.id}
                  type="button"
                  onClick={() => setSelectedId(vehicle.id)}
                  className="group w-full overflow-hidden rounded-[22px] border border-border bg-card text-left shadow-sm transition active:scale-[0.99]"
                >
                  <div className="relative h-[112px] overflow-hidden bg-slate-950">
                    <VehicleImage vehicle={vehicle} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/5" />
                    <span className={`absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full border px-2 py-1 text-[8px] font-black backdrop-blur ${status.className}`}><StatusIcon className="h-3 w-3" /> {status.label}</span>
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3 text-white">
                      <div className="min-w-0">
                        <h3 className="truncate text-[14px] font-black">{vehicle.name}</h3>
                        <div className="mt-1 flex items-center gap-1.5"><span className="rounded bg-white/12 px-1.5 py-0.5 font-mono text-[8.5px] font-black">{vehicle.plate || "N/A"}</span>{vehicle.locationLive && <span className="flex items-center gap-1 text-[8px] font-black text-emerald-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> ÉLŐ</span>}</div>
                      </div>
                      <div className="shrink-0 text-right"><p className="text-[7.5px] font-bold uppercase text-white/40">{vehicle.state === "out" ? "Hely" : "Garázs"}</p><p className="max-w-[110px] truncate text-[9px] font-bold">{vehicle.state === "out" ? (currentTarget ? locationLabel(currentTarget) : "Ismeretlen") : vehicle.garage}</p></div>
                    </div>
                  </div>

                  <div className="grid grid-cols-[1fr_auto] items-center gap-3 p-3">
                    <div className="grid grid-cols-3 gap-1.5">
                      {[["Üzemanyag", vehicle.fuel], ["Motor", vehicle.engine], ["Karosszéria", vehicle.body]].map(([label, value]) => (
                        <div key={String(label)} className="min-w-0"><div className="flex justify-between text-[7.5px] font-bold text-muted-foreground"><span className="truncate">{label}</span><span>{Math.round(Number(value))}%</span></div><div className="mt-1 h-1 overflow-hidden rounded-full bg-muted"><div className={`h-full ${healthClass(Number(value))}`} style={{ width: `${Number(value)}%` }} /></div></div>
                      ))}
                    </div>
                    <div className="grid h-8 w-8 place-items-center rounded-xl bg-app-blue/10 text-app-blue"><MapPin className="h-4 w-4" /></div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-start gap-2 rounded-2xl border border-app-blue/15 bg-app-blue/6 px-3 py-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-app-blue" />
          <p className="text-[9px] leading-relaxed text-muted-foreground"><b className="text-foreground">Read-only:</b> a telefonból jármű nem spawnolható és nem tehető el. A Garázs app csak tulajdonosi, állapot- és GPS információt kezel.</p>
        </div>
      </div>
    </AppScreen>
  );
}
