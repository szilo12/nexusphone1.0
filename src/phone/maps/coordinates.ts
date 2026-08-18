export type GtaCoordinate = {
  x: number;
  y: number;
  z?: number;
  heading?: number;
  street?: string;
  crossing?: string;
  zone?: string;
};

/**
 * Flat GTA V map projection compatible with the map geometry used by LB Phone.
 *
 * GTA world bounds:
 *   west/east:  -4140 .. 4860
 *   south/north: -5100 .. 8400
 * Native map image: 16384 x 24576 px at zoom 7.
 *
 * IMPORTANT: Leaflet/LB uses [y, x] as the displayed LatLng pair. The helper
 * functions below keep the rest of Nexus in normal GTA { x, y } coordinates
 * and only convert at render time, so waypoint and shared-location payloads do
 * not need any axis swapping.
 */
export type GtaMapProjection = {
  imageWidth: number;
  imageHeight: number;
  topLeftX: number;
  topLeftY: number;
  bottomRightX: number;
  bottomRightY: number;
  nativeMaxZoom: number;
  tileSize: number;
};

export const LB_COMPAT_PROJECTION: GtaMapProjection = {
  imageWidth: 16384,
  imageHeight: 24576,
  topLeftX: -4140,
  topLeftY: 8400,
  bottomRightX: 4860,
  bottomRightY: -5100,
  nativeMaxZoom: 7,
  tileSize: 256,
};

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function safeProjection(input?: Partial<GtaMapProjection> | null): GtaMapProjection {
  const candidate = { ...LB_COMPAT_PROJECTION, ...(input || {}) };
  const imageWidth = Math.max(256, Number(candidate.imageWidth) || LB_COMPAT_PROJECTION.imageWidth);
  const imageHeight = Math.max(256, Number(candidate.imageHeight) || LB_COMPAT_PROJECTION.imageHeight);
  const topLeftX = Number.isFinite(Number(candidate.topLeftX)) ? Number(candidate.topLeftX) : LB_COMPAT_PROJECTION.topLeftX;
  const topLeftY = Number.isFinite(Number(candidate.topLeftY)) ? Number(candidate.topLeftY) : LB_COMPAT_PROJECTION.topLeftY;
  const bottomRightX = Number.isFinite(Number(candidate.bottomRightX)) ? Number(candidate.bottomRightX) : LB_COMPAT_PROJECTION.bottomRightX;
  const bottomRightY = Number.isFinite(Number(candidate.bottomRightY)) ? Number(candidate.bottomRightY) : LB_COMPAT_PROJECTION.bottomRightY;
  const nativeMaxZoom = Math.max(0, Math.min(12, Math.round(Number(candidate.nativeMaxZoom) || LB_COMPAT_PROJECTION.nativeMaxZoom)));
  const tileSize = Math.max(64, Math.min(1024, Math.round(Number(candidate.tileSize) || LB_COMPAT_PROJECTION.tileSize)));

  if (bottomRightX === topLeftX || bottomRightY === topLeftY) return LB_COMPAT_PROJECTION;
  return { imageWidth, imageHeight, topLeftX, topLeftY, bottomRightX, bottomRightY, nativeMaxZoom, tileSize };
}

export function normalizeProjection(input?: Partial<GtaMapProjection> | null) {
  return safeProjection(input);
}

export function mapDimensionsForZoom(zoom: number, projection: GtaMapProjection = LB_COMPAT_PROJECTION) {
  const p = safeProjection(projection);
  const scale = Math.pow(2, zoom - p.nativeMaxZoom);
  return {
    width: p.imageWidth * scale,
    height: p.imageHeight * scale,
  };
}

export function tileGridForZoom(zoom: number, projection: GtaMapProjection = LB_COMPAT_PROJECTION) {
  const p = safeProjection(projection);
  const size = mapDimensionsForZoom(zoom, p);
  return {
    x: Math.ceil(size.width / p.tileSize),
    y: Math.ceil(size.height / p.tileSize),
  };
}

export function gtaToMapPixel(
  x: number,
  y: number,
  zoom: number,
  projection: GtaMapProjection = LB_COMPAT_PROJECTION,
) {
  const p = safeProjection(projection);
  const size = mapDimensionsForZoom(zoom, p);
  const worldWidth = p.bottomRightX - p.topLeftX;
  const worldHeight = p.topLeftY - p.bottomRightY;

  return {
    x: ((x - p.topLeftX) / worldWidth) * size.width,
    y: ((p.topLeftY - y) / worldHeight) * size.height,
  };
}

export function mapPixelToGta(
  px: number,
  py: number,
  zoom: number,
  projection: GtaMapProjection = LB_COMPAT_PROJECTION,
) {
  const p = safeProjection(projection);
  const size = mapDimensionsForZoom(zoom, p);
  const worldWidth = p.bottomRightX - p.topLeftX;
  const worldHeight = p.topLeftY - p.bottomRightY;

  return {
    x: (px / size.width) * worldWidth + p.topLeftX,
    y: p.topLeftY - (py / size.height) * worldHeight,
  };
}

export function clampGtaCoordinate(
  point: Pick<GtaCoordinate, "x" | "y">,
  projection: GtaMapProjection = LB_COMPAT_PROJECTION,
) {
  const p = safeProjection(projection);
  return {
    x: clamp(point.x, Math.min(p.topLeftX, p.bottomRightX), Math.max(p.topLeftX, p.bottomRightX)),
    y: clamp(point.y, Math.min(p.bottomRightY, p.topLeftY), Math.max(p.bottomRightY, p.topLeftY)),
  };
}

export function gtaDistance(a?: Pick<GtaCoordinate, "x" | "y"> | null, b?: Pick<GtaCoordinate, "x" | "y"> | null) {
  if (!a || !b) return null;
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function formatDistance(meters: number | null) {
  if (meters == null || !Number.isFinite(meters)) return "—";
  if (meters < 1000) return `${Math.max(1, Math.round(meters))} m`;
  return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} km`;
}

export function locationLabel(location?: GtaCoordinate | null) {
  if (!location) return "Ismeretlen hely";
  if (location.street && location.crossing) return `${location.street} / ${location.crossing}`;
  if (location.street) return location.street;
  if (location.zone) return location.zone;
  return `${Math.round(location.x)}, ${Math.round(location.y)}`;
}
