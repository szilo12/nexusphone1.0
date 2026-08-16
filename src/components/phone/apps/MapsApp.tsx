import { useState } from "react";
import { MapPin, Navigation, Shield, HeartPulse, Wrench, Building2, Landmark, ShoppingBag, Fuel, Check } from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import { fetchNui } from "@/lib/nui";

interface LocationPoi {
  id: string;
  nameKey: string;
  fallbackName: string;
  category: string;
  icon: any;
  color: string;
  coords: { x: number; y: number };
}

const POIS: LocationPoi[] = [
  { id: "p1", nameKey: "poiPolice", fallbackName: "Rendőrség (LSPD HQ)", category: "police", icon: Shield, color: "text-app-blue bg-app-blue/15", coords: { x: 425.1, y: -979.5 } },
  { id: "p2", nameKey: "poiHospital", fallbackName: "Pillbox Kórház (EMS)", category: "ems", icon: HeartPulse, color: "text-app-red bg-app-red/15", coords: { x: 298.2, y: -584.2 } },
  { id: "p3", nameKey: "poiMechanic", fallbackName: "Benny's Szerelőműhely", category: "mechanic", icon: Wrench, color: "text-app-orange bg-app-orange/15", coords: { x: -211.5, y: -1324.0 } },
  { id: "p4", nameKey: "poiGarage", fallbackName: "Pillbox Központi Garázs", category: "garage", icon: Building2, color: "text-purple-500 bg-purple-500/15", coords: { x: 215.1, y: -810.2 } },
  { id: "p5", nameKey: "poiBank", fallbackName: "Legion Square Bank", category: "bank", icon: Landmark, color: "text-app-green bg-app-green/15", coords: { x: 150.1, y: -1040.2 } },
  { id: "p6", nameKey: "poiShop", fallbackName: "24/7 Szupermarket", category: "shop", icon: ShoppingBag, color: "text-sky-500 bg-sky-500/15", coords: { x: 25.1, y: -1347.1 } },
  { id: "p7", nameKey: "poiGas", fallbackName: "LTD Benzinkút", category: "gas", icon: Fuel, color: "text-amber-500 bg-amber-500/15", coords: { x: -70.1, y: -1761.5 } },
];

export function MapsApp({ onBack }: { onBack: () => void }) {
  const { t, notify } = usePhone();
  const [activePoi, setActivePoi] = useState<string | null>(null);

  const setWaypoint = (poi: LocationPoi) => {
    const poiName = t(poi.nameKey) || poi.fallbackName;
    fetchNui("setWaypoint", poi.coords);
    setActivePoi(poi.id);
    notify({
      appId: "maps",
      title: t("gpsRouteSet") || "GPS Útvonal beállítva",
      body: t("locationMarkedOnMap", { name: poiName }) || `${poiName} megjelölve a térképen!`,
      tile: "bg-app-green",
    });
  };

  return (
    <AppScreen title={t("maps")} onBack={onBack}>
      <div className="px-4 pb-6 space-y-4">
        {/* Map Header Card */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-app-ink/90 to-slate-900 p-4 text-white shadow-md">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-app-green/20 text-app-green backdrop-blur">
              <Navigation className="h-6 w-6 animate-pulse" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold">{t("mapsHeaderTitle") || "Nexus GPS & Navigáció"}</h2>
              <p className="text-[12px] text-slate-300">{t("mapsHeaderSubtitle") || "Válassz úti célt a kijelöléshez"}</p>
            </div>
          </div>
        </div>

        {/* POI List */}
        <div className="space-y-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
            {t("importantLocations") || "Fontos Helyszínek"}
          </h3>

          {POIS.map((poi) => {
            const Icon = poi.icon;
            const isSelected = activePoi === poi.id;
            const poiName = t(poi.nameKey) || poi.fallbackName;
            return (
              <div
                key={poi.id}
                className="flex items-center justify-between rounded-2xl bg-card p-3 border border-border shadow-sm hover:border-app-blue/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${poi.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-[14px] font-semibold text-foreground">{poiName}</h4>
                    <p className="text-[11px] text-muted-foreground">{t("gpsCoordinateSetting") || "GPS Koordináta beállítás"}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setWaypoint(poi)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-semibold transition-all active:scale-95 ${
                    isSelected
                      ? "bg-app-green text-white shadow-md"
                      : "bg-app-blue/10 text-app-blue hover:bg-app-blue/20"
                  }`}
                >
                  {isSelected ? <Check className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}
                  <span>{isSelected ? (t("selected") || "Kijelölve") : (t("route") || "Útvonal")}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </AppScreen>
  );
}
