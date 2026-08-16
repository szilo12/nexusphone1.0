import { useState } from "react";
import { Car, MapPin, Gauge, Fuel, ShieldAlert, CheckCircle2, Search } from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import { fetchNui } from "@/lib/nui";

interface Vehicle {
  id: string;
  name: string;
  plate: string;
  garage: string;
  state: "stored" | "out" | "impounded";
  fuel: number;
  engine: number;
  body: number;
  coords?: { x: number; y: number };
}

export function GarageApp({ onBack }: { onBack: () => void }) {
  const { t, notify } = usePhone();
  const [search, setSearch] = useState("");

  const [vehicles] = useState<Vehicle[]>([
    {
      id: "v1",
      name: "Pegassi Zentorno",
      plate: "NEX-101",
      garage: "Pillbox Hill Garage",
      state: "stored",
      fuel: 85,
      engine: 98,
      body: 100,
      coords: { x: 215.1, y: -810.2 },
    },
    {
      id: "v2",
      name: "Pfister Comet S2",
      plate: "VIP-888",
      garage: "Legion Square",
      state: "out",
      fuel: 42,
      engine: 88,
      body: 92,
      coords: { x: 198.4, y: -934.1 },
    },
    {
      id: "v3",
      name: "Bravado Buffalo STX",
      plate: "PD-902",
      garage: "Police Impound",
      state: "impounded",
      fuel: 10,
      engine: 65,
      body: 70,
    },
  ]);

  const handleLocate = (v: Vehicle) => {
    if (v.coords) {
      fetchNui("setWaypoint", { x: v.coords.x, y: v.coords.y });
      notify({
        appId: "garage",
        title: t("gpsWaypoint") || "GPS Útpont",
        body: t("vehicleGpsSet", { name: v.name, plate: v.plate }) || `${v.name} (${v.plate}) helyzete megjelölve a térképen!`,
        tile: "bg-app-blue",
      });
    } else {
      notify({
        appId: "garage",
        title: t("garageGps") || "Garázs GPS",
        body: t("garageGpsSet", { garage: v.garage }) || `${v.garage} helyzete megjelölve a térképen!`,
        tile: "bg-app-blue",
      });
    }
  };

  const filtered = vehicles.filter(
    (v) =>
      v.name.toLowerCase().includes(search.toLowerCase()) ||
      v.plate.toLowerCase().includes(search.toLowerCase()) ||
      v.garage.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <AppScreen title={t("garage")} onBack={onBack}>
      <div className="px-4 pb-6 space-y-3">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchVehicles") || "Jármű vagy rendszám keresése..."}
            className="w-full rounded-xl bg-card pl-9 pr-3 py-2 text-[13px] text-foreground border border-border focus:outline-none focus:ring-1 focus:ring-app-blue"
          />
        </div>

        {/* Vehicle List */}
        <div className="space-y-3">
          {filtered.map((v) => (
            <div
              key={v.id}
              className="rounded-2xl bg-card p-4 shadow-sm border border-border space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-app-ink/10 text-foreground">
                    <Car className="h-5 w-5 text-app-blue" />
                  </div>
                  <div>
                    <h3 className="text-[15px] font-bold text-foreground leading-tight">{v.name}</h3>
                    <p className="text-[12px] font-mono font-semibold text-muted-foreground">{v.plate}</p>
                  </div>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1 ${
                    v.state === "stored"
                      ? "bg-app-green/15 text-app-green"
                      : v.state === "out"
                      ? "bg-app-orange/15 text-app-orange"
                      : "bg-app-red/15 text-app-red"
                  }`}
                >
                  {v.state === "stored" && <CheckCircle2 className="h-3 w-3" />}
                  {v.state === "out" && <Car className="h-3 w-3" />}
                  {v.state === "impounded" && <ShieldAlert className="h-3 w-3" />}
                  {v.state === "stored"
                    ? (t("inGarage") || "Garázsban")
                    : v.state === "out"
                    ? (t("onStreet") || "Utcán")
                    : (t("impounded") || "Lefoglalva")}
                </span>
              </div>

              <div className="text-[12px] text-muted-foreground flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-app-blue shrink-0" />
                <span className="truncate">{v.garage}</span>
              </div>

              {/* Vehicle Stats */}
              <div className="grid grid-cols-3 gap-2 pt-1 border-t border-border text-[11px]">
                <div className="flex items-center gap-1.5 bg-muted/50 p-2 rounded-lg">
                  <Fuel className="h-3.5 w-3.5 text-app-orange shrink-0" />
                  <div>
                    <span className="block text-[9px] text-muted-foreground font-medium uppercase">{t("fuel") || "Üzemanyag"}</span>
                    <span className="font-bold text-foreground">{v.fuel}%</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 bg-muted/50 p-2 rounded-lg">
                  <Gauge className="h-3.5 w-3.5 text-app-blue shrink-0" />
                  <div>
                    <span className="block text-[9px] text-muted-foreground font-medium uppercase">{t("engine") || "Motor"}</span>
                    <span className="font-bold text-foreground">{v.engine}%</span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 bg-muted/50 p-2 rounded-lg">
                  <Car className="h-3.5 w-3.5 text-app-green shrink-0" />
                  <div>
                    <span className="block text-[9px] text-muted-foreground font-medium uppercase">{t("body") || "Karosszéria"}</span>
                    <span className="font-bold text-foreground">{v.body}%</span>
                  </div>
                </div>
              </div>

              {/* Action */}
              <button
                type="button"
                onClick={() => handleLocate(v)}
                className="w-full py-2 bg-app-blue/10 hover:bg-app-blue/20 text-app-blue text-[12px] font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors active:scale-95"
              >
                <MapPin className="h-3.5 w-3.5" />
                <span>{t("locateOnMap") || "Megkeresés térképen"}</span>
              </button>
            </div>
          ))}
        </div>
      </div>
    </AppScreen>
  );
}
