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
  routeLine?: {
    start: { x: number; y: number };
    end: { x: number; y: number };
    path?: Array<{ x: number; y: number }>;
  } | null;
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
    <div style="position:relative;width:40px;height:40px;display:grid;place-items:center;">
      <!-- Accuracy / pulse ring -->
      <div style="position:absolute;width:40px;height:40px;border-radius:50%;background:rgba(26,115,232,0.18);animation:nexus-pulse 2s ease-out infinite;"></div>
      <!-- Heading cone -->
      ${showHeading ? `
        <div style="position:absolute;width:0;height:0;
          border-left:7px solid transparent;
          border-right:7px solid transparent;
          border-bottom:16px solid rgba(26,115,232,0.55);
          top:0px;
          transform:rotate(${rotation}deg);
          transform-origin:50% 20px;
          transition:transform 0.15s linear;"></div>` : ""}
      <!-- White border -->
      <div style="width:20px;height:20px;border-radius:50%;background:#1a73e8;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(26,115,232,0.6);z-index:2;"></div>
    </div>
  `;
  return L.divIcon({
    html,
    className: "nexus-player-marker-icon",
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

function locationIcon(marker: GtaMapMarker, isSelected = false) {
  let bgGradient = "linear-gradient(135deg, #0C79FE, #0055c4)";
  let shadowColor = "rgba(12, 121, 254, 0.4)";
  let iconSvg = `<path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="currentColor"/>`;

  if (marker.id === "custom-pin") {
    bgGradient = "linear-gradient(135deg, #EF4444, #DC2626)";
    shadowColor = "rgba(239, 68, 68, 0.5)";
    iconSvg = `<path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z" fill="white"/>`;
  } else if (marker.id.startsWith("saved-")) {
    bgGradient = "linear-gradient(135deg, #F59E0B, #D97706)";
    shadowColor = "rgba(245, 158, 11, 0.5)";
    iconSvg = `<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" fill="white"/>`;
  } else if (marker.kind === "vehicle") {
    bgGradient = "linear-gradient(135deg, #8B5CF6, #7C3AED)";
    shadowColor = "rgba(139, 92, 246, 0.5)";
    iconSvg = `<path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z" fill="white"/>`;
  } else if (marker.tone === "red") {
    bgGradient = "linear-gradient(135deg, #F43F5E, #E11D48)";
    shadowColor = "rgba(244, 63, 94, 0.5)";
    iconSvg = `<path d="M19 10.5h-5.5V5h-3v5.5H5v3h5.5V19h3v-5.5H19v-3z" fill="white"/>`;
  } else if (marker.tone === "blue") {
    bgGradient = "linear-gradient(135deg, #2563EB, #1D4ED8)";
    shadowColor = "rgba(37, 99, 235, 0.5)";
    iconSvg = `<path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-5.45 9-12V5l-9-4z" fill="white"/>`;
  } else if (marker.tone === "amber") {
    bgGradient = "linear-gradient(135deg, #D97706, #B45309)";
    shadowColor = "rgba(217, 119, 6, 0.5)";
    iconSvg = `<path d="M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2.1-2.1-5.5-2.5-8.1-.9l4.5 4.5-3.1 3.1-4.5-4.5c-1.6 2.6-1.2 6 .9 8.1 1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l1.4-1.4c.4-.4.4-1 0-1.4z" fill="white"/>`;
  } else if (marker.tone === "purple") {
    bgGradient = "linear-gradient(135deg, #9333EA, #7E22CE)";
    shadowColor = "rgba(147, 51, 234, 0.5)";
    iconSvg = `<path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-6 15H6v-2h7v2zm5-4H6v-2h12v2zm0-4H6V8h12v2z" fill="white"/>`;
  } else if (marker.tone === "green") {
    bgGradient = "linear-gradient(135deg, #10B981, #059669)";
    shadowColor = "rgba(16, 185, 129, 0.5)";
    iconSvg = `<path d="M4 10v7h3v-7H4zm6 0v7h3v-7h-3zM2 22h19v-3H2v3zm14-12v7h3v-7h-3zm-5-7L2 7v1h19V7l-10-5z" fill="white"/>`;
  }

  const scale = isSelected ? "scale(1.25)" : "scale(1)";
  const html = `
    <div style="position:relative;width:34px;height:40px;display:flex;flex-direction:column;align-items:center;transform:${scale};transition:transform 0.2s cubic-bezier(0.34,1.56,0.64,1);cursor:pointer;">
      <div style="width:34px;height:34px;border-radius:12px;background:${bgGradient};border:2px solid #ffffff;box-shadow:0 6px 16px ${shadowColor};display:grid;place-items:center;">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">${iconSvg}</svg>
      </div>
      <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid #ffffff;margin-top:-1px;"></div>
    </div>
  `;

  return L.divIcon({
    html,
    className: "nexus-custom-marker-pin",
    iconSize: [34, 40],
    iconAnchor: [17, 40],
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
  smoothMotion = true,
  routeLine,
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
  const routeLayerRef = useRef<any>(null);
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
      const isSelected = marker.id === selectedMarkerId;
      const item = L.marker([marker.y, marker.x], {
        icon: locationIcon(marker, isSelected),
        zIndexOffset: isSelected ? 800 : marker.kind === "live" ? 700 : 100,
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

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (routeLayerRef.current) {
      map.removeLayer(routeLayerRef.current);
      routeLayerRef.current = null;
    }

    if (!routeLine || !routeLine.start || !routeLine.end) return;
    if (!Number.isFinite(routeLine.start.x) || !Number.isFinite(routeLine.start.y)) return;
    if (!Number.isFinite(routeLine.end.x) || !Number.isFinite(routeLine.end.y)) return;

    const startLatLng: [number, number] = [routeLine.start.y, routeLine.start.x];
    const endLatLng: [number, number] = [routeLine.end.y, routeLine.end.x];

    const routePath: Array<[number, number]> = (Array.isArray(routeLine.path) && routeLine.path.length >= 2)
      ? routeLine.path.map((pt) => [pt.y, pt.x] as [number, number])
      : [startLatLng, endLatLng];

    // === Google Maps style route: white casing + blue fill ===

    // 1. White casing / border line (thicker, below)
    const casingLine = L.polyline(routePath, {
      color: "#ffffff",
      weight: 14,
      opacity: 1,
      lineCap: "round",
      lineJoin: "round",
    });

    // 2. Blue fill line (inner, on top)
    const fillLine = L.polyline(routePath, {
      color: "#1a73e8",
      weight: 9,
      opacity: 1,
      lineCap: "round",
      lineJoin: "round",
    });

    // 3. Destination pin — Google Maps style red tear-drop
    const destPinHtml = `
      <div style="display:flex;flex-direction:column;align-items:center;">
        <div style="
          width:32px;height:32px;border-radius:50% 50% 50% 0;
          background:#ea4335;
          border:3px solid #fff;
          box-shadow:0 3px 12px rgba(234,67,53,0.5);
          transform:rotate(-45deg);
          display:grid;place-items:center;
        ">
          <div style="width:10px;height:10px;border-radius:50%;background:#fff;transform:rotate(45deg);"></div>
        </div>
        <div style="width:0;height:0;
          border-left:5px solid transparent;
          border-right:5px solid transparent;
          border-top:8px solid #ea4335;
          margin-top:-2px;"></div>
      </div>
    `;
    const destPin = L.marker(endLatLng, {
      icon: L.divIcon({
        html: destPinHtml,
        className: "nexus-dest-pin",
        iconSize: [32, 44],
        iconAnchor: [16, 44],
      }),
      zIndexOffset: 900,
      interactive: false,
    });

    // 4. ETA bubble at midpoint of path
    const midIdx = Math.floor(routePath.length / 2);
    const midLatLng = routePath[midIdx] || startLatLng;
    const dx = routeLine.end.x - routeLine.start.x;
    const dy = routeLine.end.y - routeLine.start.y;
    const rawDist = Math.sqrt(dx * dx + dy * dy);
    const distLabel = rawDist < 1000 ? `${Math.max(1, Math.round(rawDist))} m` : `${(rawDist / 1000).toFixed(1)} km`;
    const etaMins = Math.max(1, Math.ceil(rawDist / 850));
    const etaLabel = etaMins < 60 ? `${etaMins} perc` : `${Math.floor(etaMins/60)}ó ${etaMins%60}p`;
    const etaHtml = `
      <div style="
        background:#1a73e8;
        color:#fff;
        font-family:system-ui,sans-serif;
        font-size:11px;
        font-weight:700;
        padding:5px 10px;
        border-radius:20px;
        border:2px solid #fff;
        box-shadow:0 3px 10px rgba(26,115,232,0.45);
        white-space:nowrap;
        text-align:center;
        line-height:1.3;
      ">${etaLabel}<br><span style="font-size:9px;font-weight:500;opacity:0.9;">${distLabel}</span></div>
    `;
    const etaBubble = L.marker(midLatLng, {
      icon: L.divIcon({
        html: etaHtml,
        className: "nexus-eta-bubble",
        iconSize: [80, 42],
        iconAnchor: [40, 21],
      }),
      interactive: false,
    });

    const group = L.layerGroup([casingLine, fillLine, etaBubble, destPin]).addTo(map);
    routeLayerRef.current = group;

    // Fit both endpoints into view
    try {
      const bounds = L.latLngBounds([startLatLng, endLatLng]);
      map.fitBounds(bounds, { padding: [60, 60], maxZoom: 5, animate: true });
    } catch {}
  }, [routeLine?.start?.x, routeLine?.start?.y, routeLine?.end?.x, routeLine?.end?.y, routeLine?.path]);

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
