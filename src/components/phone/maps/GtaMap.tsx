import { useCallback, useEffect, useRef, useState } from "react";
import { Crosshair, Layers3, Minus, Plus } from "lucide-react";
import L, { LB_MAP_ENGINE } from "@/vendor/lb-leaflet-1.9.1.js";
import "@/vendor/lb-leaflet-1.9.1.css";
import type { GtaCoordinate } from "@/phone/maps/coordinates";
import { DEFAULT_NEXUS_MAP_CONFIG, NEXUS_MAP_STYLES, type NexusMapRuntimeConfig, type NexusMapStyle } from "@/phone/maps/config";

export type GtaMapMarker = {
  id: string;
  x: number;
  y: number;
  heading?: number;
  label?: string;
  subtitle?: string;
  tone?: "blue" | "red" | "green" | "amber" | "purple" | "slate";
  kind?: "poi" | "shared" | "live" | "vehicle";
  active?: boolean;
};

type FollowMode = "player" | "target" | "free";

type GtaMapProps = {
  position?: GtaCoordinate | null;
  center?: Pick<GtaCoordinate, "x" | "y"> | null;
  followTarget?: Pick<GtaCoordinate, "x" | "y"> | null;
  markers?: GtaMapMarker[];
  selectedMarkerId?: string | null;
  config?: NexusMapRuntimeConfig;
  style?: NexusMapStyle;
  height?: number | string;
  interactive?: boolean;
  controls?: boolean;
  followPlayer?: boolean;
  smoothMotion?: boolean;
  className?: string;
  onStyleChange?: (style: NexusMapStyle) => void;
  onMarkerClick?: (marker: GtaMapMarker) => void;
  onMapClick?: (coords: { x: number; y: number }) => void;
  onFollowChange?: (mode: FollowMode) => void;
};

const LB_PLAYER_ICON = "./assets/maps/lb-pin.svg";
const LB_LOCATION_ICON = "./assets/maps/lb-mappin.png";
let lbTileFixInstalled = false;

function installLbTileSeamFix() {
  if (lbTileFixInstalled) return;
  lbTileFixInstalled = true;

  // This is the same CEF/Chromium +1 px tile fix used in LB Phone Maps.
  const originalInitTile = L.GridLayer.prototype._initTile;
  L.GridLayer.include({
    _initTile(tile: HTMLElement) {
      originalInitTile.call(this, tile);
      if (!tile || !tile.style) return;
      const size = this.getTileSize();
      tile.style.width = `${size.x + 1}px`;
      tile.style.height = `${size.y + 1}px`;
    },
  });
}

function playerDivIcon(heading?: number) {
  const rotation = typeof heading === "number" ? (360 - heading) % 360 : 0;
  const showHeading = typeof heading === "number";
  const html = `
    <div style="position:relative;width:28px;height:28px;display:grid;place-items:center;">
      ${showHeading ? `<div style="position:absolute;width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:12px solid rgba(12,121,254,0.7);top:-2px;transform:rotate(${rotation}deg);transform-origin:50% 16px;transition:transform 0.1s linear;"></div>` : ""}
      <div style="width:16px;height:16px;border-radius:50%;background:#0C79FE;border:2.5px solid #ffffff;box-shadow:0 0 10px rgba(12,121,254,0.7);z-index:2;"></div>
    </div>
  `;
  return L.divIcon({
    html,
    className: "nexus-player-marker-icon",
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function locationIcon(marker: GtaMapMarker) {
  const size: [number, number] = marker.kind === "live" || marker.kind === "shared" ? [30, 30] : [25, 25];
  return new L.Icon({
    iconUrl: LB_LOCATION_ICON,
    popupAnchor: [0, 0],
    iconSize: size,
  });
}

function layerBackground(style: NexusMapStyle) {
  const backgrounds = LB_MAP_ENGINE.bi().backgrounds;
  return backgrounds?.[style] || "#0d2b4f";
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function GtaMap({
  position,
  center,
  followTarget,
  markers = [],
  selectedMarkerId,
  config = DEFAULT_NEXUS_MAP_CONFIG,
  style = config.defaultStyle,
  height = "100%",
  interactive = true,
  controls = true,
  followPlayer = true,
  className = "",
  onStyleChange,
  onMarkerClick,
  onMapClick,
  onFollowChange,
}: GtaMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const playerMarkerRef = useRef<any>(null);
  const markerLayerRef = useRef<any>(null);
  const onMapClickRef = useRef(onMapClick);
  const onMarkerClickRef = useRef(onMarkerClick);
  const followModeRef = useRef<FollowMode>(followTarget ? "target" : followPlayer ? "player" : "free");
  const [followMode, setFollowModeState] = useState<FollowMode>(followModeRef.current);
  const [layerMenu, setLayerMenu] = useState(false);

  useEffect(() => { onMapClickRef.current = onMapClick; }, [onMapClick]);
  useEffect(() => { onMarkerClickRef.current = onMarkerClick; }, [onMarkerClick]);

  const setFollowMode = useCallback((mode: FollowMode) => {
    followModeRef.current = mode;
    setFollowModeState(mode);
    onFollowChange?.(mode);
  }, [onFollowChange]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || mapRef.current) return;

    installLbTileSeamFix();

    // Exact objects/functions copied from the supplied LB Phone Maps bundle.
    const mapType = LB_MAP_ENGINE.ut.LOS_SANTOS;
    const mapDefinition = LB_MAP_ENGINE.Vt.losSantos;
    const mapTypes = LB_MAP_ENGINE.bi().mapTypes;
    const typeConfig = mapTypes.losSantos;
    const crs = LB_MAP_ENGINE.ze(mapType);
    const maxBounds = LB_MAP_ENGINE.to(mapType);

    // LB uses [y, x] directly as Leaflet LatLng. No Nexus pixel projection is
    // involved in this component anymore.
    const initialCenter: [number, number] = center
      ? [center.y, center.x]
      : position
        ? [position.y, position.x]
        : mapDefinition.defaultCenter;

    const map = L.map(node, {
      crs,
      center: initialCenter,
      zoom: typeConfig.initialZoom,
      minZoom: typeConfig.minZoom,
      maxZoom: typeConfig.maxZoom,
      bounceAtZoomLimits: true,
      maxBoundsViscosity: 0.95,
      maxBounds,
      preferCanvas: true,
      zoomControl: false,
      attributionControl: false,
      boxZoom: false,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      keyboard: interactive,
    });

    const tileLayer = L.tileLayer(mapDefinition.tileServer.replace("{layer}", style), {
      minZoom: typeConfig.minZoom,
      maxZoom: typeConfig.maxZoom,
      maxNativeZoom: typeConfig.maxZoom,
      noWrap: true,
    }).addTo(map);

    const markerLayer = L.layerGroup().addTo(map);

    map.on("dragstart", () => {
      if (followModeRef.current !== "free") setFollowMode("free");
    });
    map.on("click", (event: any) => {
      // Leaflet lat = GTA y, lng = GTA x, exactly like LB Phone.
      onMapClickRef.current?.({ x: event.latlng.lng, y: event.latlng.lat });
    });

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    markerLayerRef.current = markerLayer;
    node.style.backgroundColor = layerBackground(style);

    requestAnimationFrame(() => map.invalidateSize(false));

    return () => {
      map.off();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      playerMarkerRef.current = null;
      markerLayerRef.current = null;
    };
  }, [interactive, setFollowMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const mapDefinition = LB_MAP_ENGINE.Vt.losSantos;
    const typeConfig = LB_MAP_ENGINE.bi().mapTypes.losSantos;

    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);
    tileLayerRef.current = L.tileLayer(mapDefinition.tileServer.replace("{layer}", style), {
      minZoom: typeConfig.minZoom,
      maxZoom: typeConfig.maxZoom,
      maxNativeZoom: typeConfig.maxZoom,
      noWrap: true,
    }).addTo(map);

    map.getContainer().style.backgroundColor = layerBackground(style);
  }, [style]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) return;

    // EXACT LB axis order: [GTA y, GTA x].
    const latLng: [number, number] = [position.y, position.x];
    const icon = playerDivIcon(position.heading);
    if (!playerMarkerRef.current) {
      playerMarkerRef.current = L.marker(latLng, { icon, zIndexOffset: 1000 }).addTo(map);
    } else {
      playerMarkerRef.current.setLatLng(latLng);
      playerMarkerRef.current.setIcon(icon);
    }

    if (followModeRef.current === "player") map.panTo(latLng, { animate: false });
  }, [position?.x, position?.y, position?.heading]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !center) return;
    setFollowMode("free");
    map.panTo([center.y, center.x], { animate: false });
  }, [center?.x, center?.y, setFollowMode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !followTarget || followModeRef.current !== "target") return;
    map.panTo([followTarget.y, followTarget.x], { animate: false });
  }, [followTarget?.x, followTarget?.y, followMode]);

  useEffect(() => {
    if (followTarget && followModeRef.current === "player") setFollowMode("target");
    if (!followTarget && followModeRef.current === "target") setFollowMode(position && followPlayer ? "player" : "free");
  }, [Boolean(followTarget), followPlayer, Boolean(position), setFollowMode]);

  useEffect(() => {
    const layer = markerLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const marker of markers) {
      if (!Number.isFinite(marker.x) || !Number.isFinite(marker.y)) continue;
      const item = L.marker([marker.y, marker.x], {
        icon: locationIcon(marker),
        zIndexOffset: marker.id === selectedMarkerId ? 800 : marker.kind === "live" ? 700 : 100,
      });

      const title = escapeHtml(marker.label || "Helyszín");
      const subtitle = marker.subtitle
        ? `<div style="opacity:.65;font-size:10px;margin-top:2px">${escapeHtml(marker.subtitle)}</div>`
        : "";
      item.bindTooltip(`<div style="font-weight:700;font-size:11px">${title}</div>${subtitle}`, {
        direction: "top",
        offset: [0, -12],
        opacity: 0.95,
        interactive: false,
      });
      item.on("click", (e: any) => {
        if (e && e.originalEvent) {
          L.DomEvent.stopPropagation(e.originalEvent);
        }
        onMarkerClickRef.current?.(marker);
      });
      item.addTo(layer);
      if (marker.id === selectedMarkerId) item.openTooltip();
    }
  }, [markers, selectedMarkerId]);

  const recenter = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    if (followTarget) {
      setFollowMode("target");
      map.panTo([followTarget.y, followTarget.x], { animate: false });
      return;
    }
    if (!position) return;
    setFollowMode("player");
    map.panTo([position.y, position.x], { animate: false });
  }, [followTarget?.x, followTarget?.y, position?.x, position?.y, setFollowMode]);

  const zoomBy = (amount: number) => {
    const map = mapRef.current;
    if (map) map.setZoom(map.getZoom() + amount);
  };

  return (
    <div className={`relative overflow-hidden ${className}`} style={{ height }}>
      <div ref={containerRef} className="nexus-lb-leaflet-map absolute inset-0" style={{ backgroundColor: layerBackground(style) }} />

      {controls && (
        <div className="absolute right-2 top-2 z-10 flex flex-col gap-1.5">
          <button type="button" onClick={() => zoomBy(1)} className="grid h-8 w-8 place-items-center rounded-xl border border-white/15 bg-slate-950/80 text-white shadow-lg backdrop-blur"><Plus className="h-4 w-4" /></button>
          <button type="button" onClick={() => zoomBy(-1)} className="grid h-8 w-8 place-items-center rounded-xl border border-white/15 bg-slate-950/80 text-white shadow-lg backdrop-blur"><Minus className="h-4 w-4" /></button>
          <button type="button" onClick={() => setLayerMenu((value) => !value)} className="grid h-8 w-8 place-items-center rounded-xl border border-white/15 bg-slate-950/80 text-white shadow-lg backdrop-blur"><Layers3 className="h-4 w-4" /></button>
          <button type="button" onClick={recenter} className={`grid h-8 w-8 place-items-center rounded-xl border shadow-lg backdrop-blur ${followMode === "free" ? "border-white/15 bg-slate-950/80 text-white" : "border-blue-400/40 bg-blue-600 text-white"}`}><Crosshair className="h-4 w-4" /></button>
        </div>
      )}

      {controls && layerMenu && (
        <div className="absolute right-12 top-[86px] z-20 overflow-hidden rounded-xl border border-white/10 bg-slate-950/92 p-1 shadow-xl backdrop-blur-xl">
          {NEXUS_MAP_STYLES.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => { onStyleChange?.(item.id); setLayerMenu(false); }}
              className={`block w-full rounded-lg px-3 py-2 text-left text-[9px] font-semibold ${item.id === style ? "bg-blue-600 text-white" : "text-white/75 hover:bg-white/5"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
