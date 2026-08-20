export type PhotoPresetId = "original" | "vivid" | "warm" | "cool" | "mono" | "noir" | "vintage" | "cinema";

export type PhotoEditSettings = {
  preset: PhotoPresetId;
  exposure: number;
  contrast: number;
  saturation: number;
  warmth: number;
  fade: number;
  vignette: number;
  rotation: 0 | 90 | 180 | 270;
  mirror: boolean;
};

export const DEFAULT_PHOTO_EDIT: PhotoEditSettings = {
  preset: "original",
  exposure: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  fade: 0,
  vignette: 0,
  rotation: 0,
  mirror: false,
};

export const PHOTO_PRESETS: Array<{
  id: PhotoPresetId;
  label: string;
  values: Pick<PhotoEditSettings, "exposure" | "contrast" | "saturation" | "warmth" | "fade" | "vignette">;
}> = [
  { id: "original", label: "Eredeti", values: { exposure: 0, contrast: 0, saturation: 0, warmth: 0, fade: 0, vignette: 0 } },
  { id: "vivid", label: "Élénk", values: { exposure: 4, contrast: 16, saturation: 28, warmth: 3, fade: 0, vignette: 5 } },
  { id: "warm", label: "Meleg", values: { exposure: 5, contrast: 6, saturation: 10, warmth: 38, fade: 4, vignette: 6 } },
  { id: "cool", label: "Hideg", values: { exposure: 1, contrast: 10, saturation: 7, warmth: -34, fade: 2, vignette: 8 } },
  { id: "mono", label: "Mono", values: { exposure: 2, contrast: 14, saturation: -100, warmth: 0, fade: 0, vignette: 10 } },
  { id: "noir", label: "Noir", values: { exposure: -8, contrast: 38, saturation: -100, warmth: -4, fade: 0, vignette: 32 } },
  { id: "vintage", label: "Vintage", values: { exposure: 6, contrast: -8, saturation: -18, warmth: 32, fade: 18, vignette: 18 } },
  { id: "cinema", label: "Mozi", values: { exposure: -2, contrast: 24, saturation: -6, warmth: -12, fade: 5, vignette: 24 } },
];

export function presetSettings(id: PhotoPresetId, current?: PhotoEditSettings): PhotoEditSettings {
  const preset = PHOTO_PRESETS.find((item) => item.id === id) || PHOTO_PRESETS[0];
  return {
    ...(current || DEFAULT_PHOTO_EDIT),
    preset: preset.id,
    ...preset.values,
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function buildPhotoCssFilter(settings: PhotoEditSettings) {
  const brightness = clamp(100 + settings.exposure, 35, 180);
  const contrast = clamp(100 + settings.contrast, 25, 190);
  const saturation = clamp(100 + settings.saturation, 0, 220);
  const sepia = clamp(Math.max(0, settings.warmth) * 0.22 + settings.fade * 0.08, 0, 36);
  const hue = clamp(settings.warmth * -0.18, -22, 22);
  return `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) sepia(${sepia}%) hue-rotate(${hue}deg)`;
}

export function previewOverlayStyle(settings: PhotoEditSettings) {
  const warm = settings.warmth / 100;
  const fade = settings.fade / 100;
  const warmColor = warm >= 0 ? `rgba(255,145,65,${Math.abs(warm) * 0.16})` : `rgba(75,145,255,${Math.abs(warm) * 0.15})`;
  const fadeColor = `rgba(241,226,205,${Math.max(0, fade) * 0.18})`;
  return `linear-gradient(${warmColor},${warmColor}),linear-gradient(${fadeColor},${fadeColor})`;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("photo_source_load_failed"));
    image.src = src;
  });
}

export async function renderEditedPhoto(source: string, settings: PhotoEditSettings, quality = 0.94) {
  const image = await loadImage(source);
  const rotated = settings.rotation === 90 || settings.rotation === 270;
  const canvas = document.createElement("canvas");
  canvas.width = rotated ? image.naturalHeight : image.naturalWidth;
  canvas.height = rotated ? image.naturalWidth : image.naturalHeight;

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("photo_canvas_unavailable");

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((settings.rotation * Math.PI) / 180);
  ctx.scale(settings.mirror ? -1 : 1, 1);
  ctx.filter = buildPhotoCssFilter(settings);
  ctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  ctx.restore();
  ctx.filter = "none";

  if (settings.warmth !== 0) {
    const amount = Math.min(0.18, Math.abs(settings.warmth) / 100 * 0.16);
    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    ctx.fillStyle = settings.warmth > 0 ? `rgba(255,145,65,${amount})` : `rgba(70,140,255,${amount})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  if (settings.fade > 0) {
    const amount = Math.min(0.22, settings.fade / 100 * 0.2);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = `rgba(238,220,198,${amount})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }

  if (settings.vignette > 0) {
    const vignette = Math.min(0.72, settings.vignette / 100 * 0.68);
    const radius = Math.max(canvas.width, canvas.height) * 0.72;
    const gradient = ctx.createRadialGradient(
      canvas.width / 2,
      canvas.height / 2,
      Math.min(canvas.width, canvas.height) * 0.22,
      canvas.width / 2,
      canvas.height / 2,
      radius,
    );
    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(0.58, "rgba(0,0,0,0)");
    gradient.addColorStop(1, `rgba(0,0,0,${vignette})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (value) => (value ? resolve(value) : reject(new Error("photo_blob_failed"))),
      "image/jpeg",
      quality,
    );
  });

  return { blob, width: canvas.width, height: canvas.height };
}
