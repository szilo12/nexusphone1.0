import { useEffect, useRef, useState } from "react";
import { Camera, Loader2, RefreshCw, X } from "lucide-react";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { FiveMGameView } from "../FiveMGameView";
import { LivePhotoEffects } from "../../LivePhotoEffects";
import {
  DEFAULT_PHOTO_EDIT,
  buildPhotoCssFilter,
  previewOverlayStyle,
  renderEditedPhoto,
  type PhotoEditSettings,
} from "@/phone/media/photoEffects";

type UploadResponsePayload = {
  id?: string;
  fileId?: string;
  url?: string;
  fileUrl?: string;
};

type UploadResponse = UploadResponsePayload & { data?: UploadResponsePayload };

type Props = {
  onClose: () => void;
  onCapture: (url: string) => void;
};

export function InstaSnapCameraCapture({ onClose, onCapture }: Props) {
  const isFiveM = isFiveMEnv();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pendingRef = useRef<{ source: string; settings: PhotoEditSettings } | null>(null);
  const uploadInFlightRef = useRef(false);
  const draggingRef = useRef(false);
  const lastPointerRef = useRef({ x: 0, y: 0 });

  const [mode, setMode] = useState<"rear" | "selfie">("rear");
  const [settings, setSettings] = useState<PhotoEditSettings>({ ...DEFAULT_PHOTO_EDIT });
  const [effectTool, setEffectTool] = useState<"filters" | "adjust">("filters");
  const [effectsOpen, setEffectsOpen] = useState(true);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isFiveM) void fetchNui("camera:open", { mode: "rear" });
    return () => {
      pendingRef.current = null;
      if (isFiveM) void fetchNui("camera:close");
    };
  }, [isFiveM]);

  useNuiEvent<{ mode?: "rear" | "selfie" }>("camera:setMode", (payload) => {
    if (payload?.mode === "rear" || payload?.mode === "selfie") setMode(payload.mode);
  });

  useNuiEvent<{ requestId?: string; uploadUrl?: string }>("camera:uploadReady", async (payload) => {
    if (!isFiveM || uploadInFlightRef.current || !pendingRef.current) return;
    if (!payload?.requestId || !payload?.uploadUrl) return;

    uploadInFlightRef.current = true;
    try {
      const pending = pendingRef.current;
      const processed = await renderEditedPhoto(pending.source, pending.settings, 0.94);
      const formData = new FormData();
      formData.append("file", processed.blob, `instasnap-${Date.now()}.jpg`);
      formData.append("metadata", JSON.stringify({ source: "instasnap-camera", cameraMode: mode, editor: pending.settings }));

      const response = await fetch(payload.uploadUrl, { method: "POST", body: formData });
      const responseText = await response.text();
      let parsed: UploadResponse | null = null;
      try {
        parsed = responseText ? JSON.parse(responseText) : null;
      } catch {
        parsed = null;
      }
      const result = parsed?.data ?? parsed;
      const url = result?.url ?? result?.fileUrl;
      const fileId = result?.id ?? result?.fileId;
      if (!response.ok || typeof url !== "string" || !url.startsWith("https://")) throw new Error("upload_failed");

      const confirmed = await fetchNui<{ ok?: boolean }>("camera:confirmCanvasUpload", {
        requestId: payload.requestId,
        url,
        fileId,
        mimeType: processed.blob.type || "image/jpeg",
        size: processed.blob.size,
        width: processed.width,
        height: processed.height,
        orientation: "portrait",
        editor: pending.settings,
      });
      if (!confirmed?.ok) throw new Error("confirm_failed");
    } catch (captureError) {
      console.error("[InstaSnap Camera] upload failed", captureError);
      setError("Nem sikerült elmenteni a képet.");
      setCapturing(false);
      if (payload?.requestId) {
        await fetchNui("camera:canvasUploadFailed", { requestId: payload.requestId, error: "upload_failed" });
      }
    } finally {
      uploadInFlightRef.current = false;
    }
  });

  useNuiEvent<{ success?: boolean; photo?: { url?: string }; error?: string }>("camera:photoSaved", (payload) => {
    setCapturing(false);
    if (payload?.success && payload.photo?.url) {
      pendingRef.current = null;
      onCapture(payload.photo.url);
      return;
    }
    if (payload?.error) setError("A kép mentése sikertelen. Próbáld újra.");
  });

  useNuiEvent<{ error?: string }>("camera:error", () => {
    setError("A kamera jelenleg nem elérhető.");
    setCapturing(false);
  });

  const switchCamera = () => {
    if (capturing) return;
    const next = mode === "rear" ? "selfie" : "rear";
    setMode(next);
    if (isFiveM) void fetchNui("camera:switch", { mode: next });
  };

  const takePhoto = async () => {
    if (capturing) return;
    setError(null);

    if (!isFiveM) {
      onCapture("https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=900&auto=format&fit=crop&q=85");
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas || canvas.width < 2 || canvas.height < 2) {
      setError("A kamerakép még nem áll készen.");
      return;
    }

    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const source = canvas.toDataURL("image/jpeg", 0.97);
      if (!source || source.length < 128) throw new Error("snapshot_failed");
      pendingRef.current = { source, settings: { ...settings } };
      setCapturing(true);
      const started = await fetchNui<{ success?: boolean; error?: string }>("camera:takePhoto");
      if (!started) throw new Error("capture_failed");
    } catch (captureError) {
      console.error("[InstaSnap Camera] capture failed", captureError);
      pendingRef.current = null;
      setCapturing(false);
      setError("Nem sikerült elkészíteni a képet.");
    }
  };

  return (
    <div className="absolute inset-0 z-[80] overflow-hidden bg-black text-white">
      <div
        className="absolute inset-0"
        style={{
          filter: buildPhotoCssFilter(settings),
          transform: settings.mirror ? "scaleX(-1)" : undefined,
        }}
      >
        {isFiveM ? (
          <FiveMGameView ref={canvasRef} orientation="portrait" />
        ) : (
          <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=900&auto=format&fit=crop&q=85')] bg-cover bg-center" />
        )}
      </div>
      <div className="pointer-events-none absolute inset-0 z-[2]" style={{ backgroundImage: previewOverlayStyle(settings) }} />
      {settings.vignette > 0 && (
        <div
          className="pointer-events-none absolute inset-0 z-[3]"
          style={{ background: `radial-gradient(circle at center, transparent 38%, rgba(0,0,0,${Math.min(0.72, settings.vignette / 100 * 0.68)}) 100%)` }}
        />
      )}

      <div
        className="absolute inset-0 z-10"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          draggingRef.current = true;
          lastPointerRef.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={(event) => {
          if (!draggingRef.current || !isFiveM) return;
          const x = event.clientX - lastPointerRef.current.x;
          const y = event.clientY - lastPointerRef.current.y;
          lastPointerRef.current = { x: event.clientX, y: event.clientY };
          if (Math.abs(x) > 1 || Math.abs(y) > 1) void fetchNui("camera:rotate", { x, y });
        }}
        onPointerUp={() => { draggingRef.current = false; }}
        onPointerCancel={() => { draggingRef.current = false; }}
      />

      <div className="absolute inset-x-0 top-0 z-30 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent px-3 pb-8 pt-3">
        <button type="button" onClick={onClose} disabled={capturing} className="grid h-8 w-8 place-items-center rounded-full bg-black/45 backdrop-blur-xl disabled:opacity-40">
          <X className="h-4 w-4" />
        </button>
        <div className="text-center">
          <p className="text-[11px] font-black">InstaSnap Kamera</p>
          <p className="text-[8px] font-semibold text-white/55">Az effekt élőben és a mentett képen is megmarad</p>
        </div>
        <button type="button" onClick={switchCamera} disabled={capturing} className="grid h-8 w-8 place-items-center rounded-full bg-black/45 backdrop-blur-xl disabled:opacity-40">
          <RefreshCw className="h-4 w-4" />
        </button>
      </div>

      {error && <div className="absolute left-1/2 top-16 z-40 -translate-x-1/2 rounded-full bg-rose-600/90 px-3 py-1.5 text-[9px] font-bold shadow-xl">{error}</div>}

      {effectsOpen && (
        <div className="absolute inset-x-3 bottom-[108px] z-40" onPointerDown={(event) => event.stopPropagation()}>
          <LivePhotoEffects
            settings={settings}
            onChange={setSettings}
            tool={effectTool}
            onToolChange={setEffectTool}
            compact
            accentClassName="bg-gradient-to-r from-pink-500 to-purple-500 text-white"
          />
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 z-40 flex items-end justify-between bg-gradient-to-t from-black/85 via-black/50 to-transparent px-5 pb-5 pt-12">
        <button
          type="button"
          onClick={() => setEffectsOpen((value) => !value)}
          className={`flex h-10 min-w-14 items-center justify-center rounded-2xl border px-2 text-[9px] font-black backdrop-blur-xl ${effectsOpen ? "border-pink-400 bg-pink-500/25 text-pink-100" : "border-white/15 bg-black/35 text-white"}`}
        >
          ✦ FX
        </button>
        <button
          type="button"
          onClick={() => void takePhoto()}
          disabled={capturing}
          className="grid h-[70px] w-[70px] place-items-center rounded-full border-4 border-white bg-white/15 p-1 shadow-2xl disabled:opacity-55"
        >
          {capturing ? <Loader2 className="h-7 w-7 animate-spin" /> : <span className="h-full w-full rounded-full bg-white" />}
        </button>
        <div className="flex h-10 min-w-14 items-center justify-center rounded-2xl border border-white/15 bg-black/35 px-2 text-[8px] font-black text-white/75 backdrop-blur-xl">
          <Camera className="mr-1 h-3.5 w-3.5" /> {mode === "selfie" ? "ELŐ" : "HÁT"}
        </div>
      </div>
    </div>
  );
}
