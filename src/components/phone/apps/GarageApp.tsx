import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Car,
  CheckCircle2,
  Fuel,
  Gauge,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Search,
  ShieldAlert,
  Warehouse,
} from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import { fetchNui, isFiveMEnv } from "@/lib/nui";

interface VehicleCoords {
  x: number;
  y: number;
  z?: number;
  w?: number;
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
}

interface GaragePayload {
  success: boolean;
  provider?: string;
  vehicleProvider?: string;
  readOnly?: boolean;
  vehicles?: Vehicle[];
  counts?: {
    total: number;
    stored: number;
    out: number;
    impounded: number;
  };
  error?: string;
}

const browserVehicles: Vehicle[] = [
  {
    id: "preview-1",
    vehicleId: 1,
    model: "sultanrs",
    name: "Karin Sultan RS",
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
  if (state === "stored") {
    return {
      label: "Garázsban",
      className: "bg-app-green/12 text-app-green border-app-green/20",
      Icon: CheckCircle2,
    };
  }
  if (state === "impounded") {
    return {
      label: "Lefoglalva",
      className: "bg-app-red/12 text-app-red border-app-red/20",
      Icon: ShieldAlert,
    };
  }
  return {
    label: "Kint van",
    className: "bg-app-orange/12 text-app-orange border-app-orange/20",
    Icon: Car,
  };
};

const healthClass = (value: number) => {
  if (value >= 70) return "text-app-green";
  if (value >= 35) return "text-app-orange";
  return "text-app-red";
};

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

  const loadVehicles = useCallback(async (manual = false) => {
    manual ? setRefreshing(true) : setLoading(true);
    setError(null);

    if (!isFiveMEnv()) {
      setVehicles(browserVehicles);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const response = await fetchNui<GaragePayload>("garage:getVehicles");
    if (!response?.success) {
      setError(garageErrorText(response?.error));
    } else {
      setVehicles(Array.isArray(response.vehicles) ? response.vehicles : []);
      setProvider(String(response.vehicleProvider || response.provider || "database"));
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    void loadVehicles(false);
  }, [loadVehicles]);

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
      return [v.name, v.plate, v.garage, v.model]
        .some((value) => String(value || "").toLowerCase().includes(query));
    });
  }, [filter, search, vehicles]);

  const handleLocate = async (vehicle: Vehicle) => {
    if (locatingId !== null) return;
    setLocatingId(vehicle.vehicleId);

    if (!isFiveMEnv()) {
      notify({
        appId: "garage",
        title: "GPS beállítva",
        body: vehicle.state === "out"
          ? `${vehicle.name} helyzete megjelölve.`
          : `${vehicle.garage} megjelölve a térképen.`,
        tile: "bg-app-blue",
      });
      setLocatingId(null);
      return;
    }

    const result = await fetchNui<any>("garage:locateVehicle", { vehicleId: vehicle.vehicleId });
    if (result?.success) {
      const target = result.target === "vehicle_live"
        ? "Élő járműpozíció"
        : result.target === "vehicle_last_known"
          ? "Utolsó ismert pozíció"
          : "Garázs";
      notify({
        appId: "garage",
        title: "GPS beállítva",
        body: `${vehicle.name} • ${target}`,
        tile: "bg-app-blue",
      });

      if (result.vehicle) {
        setVehicles((current) => current.map((item) =>
          item.vehicleId === vehicle.vehicleId ? { ...item, ...result.vehicle } : item
        ));
      }
    } else {
      notify({
        appId: "garage",
        title: "Nem sikerült megjelölni",
        body: garageErrorText(result?.error),
        tile: "bg-app-red",
      });
    }

    setLocatingId(null);
  };

  const filters: { id: VehicleFilter; label: string; count: number }[] = [
    { id: "all", label: "Összes", count: counts.total },
    { id: "stored", label: "Garázs", count: counts.stored },
    { id: "out", label: "Kint", count: counts.out },
    { id: "impounded", label: "Lefoglalt", count: counts.impounded },
  ];

  return (
    <AppScreen title={t("garage") || "Garázs"} onBack={onBack}>
      <div className="px-4 pb-6 space-y-3">
        <section className="overflow-hidden rounded-[22px] bg-gradient-to-br from-slate-950 via-blue-950 to-slate-900 p-4 text-white shadow-lg border border-white/10">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-sky-300">Nexus Garage</p>
              <h2 className="mt-1 text-[20px] font-extrabold">Járműveim</h2>
              <p className="mt-0.5 text-[11px] text-white/55">Valós idejű, csak olvasható járműállapot</p>
              <p className="mt-1 text-[9px] font-semibold text-sky-200/60">Provider: {provider}</p>
            </div>
            <button
              type="button"
              aria-label="Garázs frissítése"
              onClick={() => void loadVehicles(true)}
              disabled={refreshing || loading}
              className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white transition-all hover:bg-white/15 active:scale-95 disabled:opacity-40"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-white/8 px-2.5 py-2 border border-white/8">
              <p className="text-[9px] uppercase tracking-wide text-white/45">Összes</p>
              <p className="text-[17px] font-black">{counts.total}</p>
            </div>
            <div className="rounded-xl bg-emerald-400/10 px-2.5 py-2 border border-emerald-300/10">
              <p className="text-[9px] uppercase tracking-wide text-emerald-200/65">Garázsban</p>
              <p className="text-[17px] font-black text-emerald-300">{counts.stored}</p>
            </div>
            <div className="rounded-xl bg-orange-400/10 px-2.5 py-2 border border-orange-300/10">
              <p className="text-[9px] uppercase tracking-wide text-orange-200/65">Kint</p>
              <p className="text-[17px] font-black text-orange-300">{counts.out}</p>
            </div>
          </div>
        </section>

        <div className="flex items-start gap-2 rounded-2xl border border-app-blue/15 bg-app-blue/6 px-3 py-2.5">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-app-blue" />
          <div>
            <p className="text-[11px] font-bold text-foreground">Csak információs garázs</p>
            <p className="mt-0.5 text-[9px] leading-relaxed text-muted-foreground">A telefonból jármű nem vehető ki, nem spawnolható és nem rakható el. Csak a helye, állapota és lefoglalási információi láthatók.</p>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchVehicles") || "Jármű, rendszám vagy garázs..."}
            className="w-full rounded-xl bg-card pl-9 pr-3 py-2.5 text-[13px] text-foreground border border-border focus:outline-none focus:ring-1 focus:ring-app-blue"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[10px] font-bold transition-colors ${
                filter === item.id
                  ? "bg-app-blue text-white"
                  : "bg-card border border-border text-muted-foreground"
              }`}
            >
              {item.label} · {item.count}
            </button>
          ))}
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-2xl border border-app-red/20 bg-app-red/8 p-3 text-app-red">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-bold">Nem sikerült betölteni a garázst</p>
              <p className="mt-0.5 text-[10px] opacity-80">{error}</p>
            </div>
            <button type="button" onClick={() => void loadVehicles(true)} className="text-[10px] font-bold underline">Újra</button>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin text-app-blue" />
            <p className="mt-2 text-[11px]">Járművek betöltése...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/50 py-10 text-center">
            <Car className="mx-auto h-7 w-7 text-muted-foreground/40" />
            <p className="mt-2 text-[12px] font-semibold text-foreground">Nincs találat</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">Nincs a szűrésnek megfelelő járműved.</p>
            <p className="mt-1 text-[9px] text-muted-foreground/60">Adatforrás: {provider}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((vehicle) => {
              const status = stateMeta(vehicle.state);
              const StatusIcon = status.Icon;
              const locating = locatingId === vehicle.vehicleId;
              const routeLabel = vehicle.state === "out"
                ? (vehicle.locationLive ? "Jármű megkeresése" : "Utolsó hely megjelölése")
                : vehicle.state === "impounded"
                  ? "Lefoglaló GPS"
                  : "Garázs GPS";

              return (
                <article key={vehicle.id} className="overflow-hidden rounded-[20px] bg-card border border-border shadow-sm">
                  <div className="p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-gradient-to-br from-app-blue/15 to-cyan-400/10 text-app-blue border border-app-blue/10">
                          <Car className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-[14px] font-extrabold text-foreground">{vehicle.name}</h3>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[9px] font-bold text-foreground">{vehicle.plate || "N/A"}</span>
                            {vehicle.locationLive && (
                              <span className="flex items-center gap-1 text-[9px] font-bold text-app-green">
                                <span className="h-1.5 w-1.5 rounded-full bg-app-green animate-pulse" /> ÉLŐ
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <span className={`flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[9px] font-bold ${status.className}`}>
                        <StatusIcon className="h-3 w-3" /> {status.label}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                      <Warehouse className="h-3.5 w-3.5 shrink-0 text-app-blue" />
                      <span className="truncate">{vehicle.garage || "Ismeretlen garázs"}</span>
                    </div>

                    {vehicle.state === "impounded" && vehicle.depotPrice > 0 && (
                      <div className="mt-2 flex items-center justify-between rounded-xl bg-app-red/7 px-2.5 py-2 text-[10px]">
                        <span className="font-semibold text-app-red">Kiváltási díj</span>
                        <span className="font-black text-foreground">${vehicle.depotPrice.toLocaleString("hu-HU")}</span>
                      </div>
                    )}

                    {vehicle.state === "impounded" && vehicle.impoundReason && (
                      <div className="mt-1.5 rounded-xl bg-app-red/5 px-2.5 py-2 text-[9px] text-muted-foreground">
                        <span className="font-bold text-app-red">Lefoglalás oka:</span> {vehicle.impoundReason}
                      </div>
                    )}

                    <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-border pt-3">
                      <div className="rounded-xl bg-muted/55 p-2">
                        <Fuel className="h-3.5 w-3.5 text-app-orange" />
                        <p className="mt-1 text-[8px] font-semibold uppercase text-muted-foreground">Üzemanyag</p>
                        <p className={`text-[11px] font-black ${healthClass(vehicle.fuel)}`}>{vehicle.fuel}%</p>
                      </div>
                      <div className="rounded-xl bg-muted/55 p-2">
                        <Gauge className="h-3.5 w-3.5 text-app-blue" />
                        <p className="mt-1 text-[8px] font-semibold uppercase text-muted-foreground">Motor</p>
                        <p className={`text-[11px] font-black ${healthClass(vehicle.engine)}`}>{vehicle.engine}%</p>
                      </div>
                      <div className="rounded-xl bg-muted/55 p-2">
                        <Car className="h-3.5 w-3.5 text-app-green" />
                        <p className="mt-1 text-[8px] font-semibold uppercase text-muted-foreground">Karosszéria</p>
                        <p className={`text-[11px] font-black ${healthClass(vehicle.body)}`}>{vehicle.body}%</p>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={locating || (vehicle.state === "out" ? !vehicle.locationKnown : !vehicle.canRouteGarage)}
                    onClick={() => void handleLocate(vehicle)}
                    className="flex w-full items-center justify-center gap-1.5 border-t border-border bg-app-blue/7 py-2.5 text-[11px] font-bold text-app-blue transition-colors hover:bg-app-blue/12 active:bg-app-blue/15 disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : vehicle.state === "out" ? <Navigation className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
                    {routeLabel}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppScreen>
  );
}
