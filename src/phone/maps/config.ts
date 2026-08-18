import {
  LB_COMPAT_PROJECTION,
  normalizeProjection,
  type GtaMapProjection,
} from "@/phone/maps/coordinates";

export type NexusMapStyle = "render" | "game" | "print";

export type NexusMapRuntimeConfig = {
  enabled: boolean;
  tileUrl: string;
  defaultStyle: NexusMapStyle;
  minZoom: number;
  maxZoom: number;
  defaultZoom: number;
  updateInterval: number;
  movementThreshold: number;
  headingThreshold: number;
  liveShareEnabled: boolean;
  liveShareDuration: number;
  liveShareUpdateInterval: number;
  projection: GtaMapProjection;
};

export const DEFAULT_NEXUS_MAP_CONFIG: NexusMapRuntimeConfig = {
  enabled: true,
  // Same tile layout/style names as the reference LB Phone map. The endpoint is
  // configurable so a server owner can self-host an LB-compatible tile set.
  tileUrl: "https://assets.loaf-scripts.com/map-tiles/gtav/main/{layer}/{z}/{x}/{y}.jpg",
  defaultStyle: "render",
  minZoom: 2,
  maxZoom: 7,
  defaultZoom: 3,
  updateInterval: 100,
  movementThreshold: 0.05,
  headingThreshold: 1,
  liveShareEnabled: true,
  liveShareDuration: 15 * 60,
  liveShareUpdateInterval: 1000,
  projection: LB_COMPAT_PROJECTION,
};

export const NEXUS_MAP_STYLES: Array<{ id: NexusMapStyle; label: string }> = [
  { id: "render", label: "Render" },
  { id: "game", label: "Játék" },
  { id: "print", label: "Térkép" },
];

function normalizeStyle(value: unknown): NexusMapStyle {
  if (value === "game" || value === "print" || value === "render") return value;
  // Legacy Nexus configs used atlas/road/satellite/street. All of those should
  // fall back to the reference map's default layer instead of requesting a
  // non-existent tile folder.
  return "render";
}

export function normalizeMapConfig(input?: Partial<NexusMapRuntimeConfig> | null): NexusMapRuntimeConfig {
  const cfg = { ...DEFAULT_NEXUS_MAP_CONFIG, ...(input || {}) };
  const minZoom = Math.max(0, Math.min(12, Number(cfg.minZoom) || 2));
  const maxZoom = Math.max(minZoom, Math.min(12, Number(cfg.maxZoom) || 7));
  return {
    ...cfg,
    enabled: cfg.enabled !== false,
    tileUrl: typeof cfg.tileUrl === "string" && cfg.tileUrl.trim() ? cfg.tileUrl.trim() : DEFAULT_NEXUS_MAP_CONFIG.tileUrl,
    defaultStyle: normalizeStyle(cfg.defaultStyle),
    minZoom,
    maxZoom,
    defaultZoom: Math.max(minZoom, Math.min(maxZoom, Number(cfg.defaultZoom) || 3)),
    updateInterval: Math.max(50, Number(cfg.updateInterval) || 100),
    movementThreshold: Math.max(0.01, Number(cfg.movementThreshold) || 0.05),
    headingThreshold: Math.max(0.1, Number(cfg.headingThreshold) || 1),
    liveShareEnabled: cfg.liveShareEnabled !== false,
    liveShareDuration: Math.max(60, Math.min(60 * 60, Number(cfg.liveShareDuration) || 15 * 60)),
    liveShareUpdateInterval: Math.max(500, Math.min(5000, Number(cfg.liveShareUpdateInterval) || 1000)),
    projection: normalizeProjection(cfg.projection),
  };
}
