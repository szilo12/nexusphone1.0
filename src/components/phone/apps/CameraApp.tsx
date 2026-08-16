import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  Camera,
  RefreshCw,
  Images,
  Zap,
  ChevronLeft,
  Loader2,
  CheckCircle2,
  Compass,
} from "lucide-react";
import { usePhone, useGalleryStore } from "@/phone/store";
import { getFrame } from "@/phone/frames";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { StatusBar } from "../StatusBar";
import { GalleryApp } from "./GalleryApp";
import { FiveMGameView } from "./FiveMGameView";

type UploadResponsePayload = {
  id?: string;
  fileId?: string;
  url?: string;
  fileUrl?: string;
};

type UploadResponse = UploadResponsePayload & {
  data?: UploadResponsePayload;
};

export function CameraApp({ onBack }: { onBack: () => void }) {
  const { t, notify, frameId } = usePhone();
  const frameSpec = getFrame(frameId);
  const { photos, addPhoto } = useGalleryStore();

  const [mode, setMode] = useState<"rear" | "selfie">("rear");
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [flash, setFlash] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [showSavedFeedback, setShowSavedFeedback] = useState(false);
  const [showGalleryView, setShowGalleryView] = useState(false);
  const [gridOverlay, setGridOverlay] = useState(true);
  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");

  const isFiveM = isFiveMEnv();
  const isLandscape = orientation === "landscape";
  const isDraggingRef = useRef(false);
  const lastMousePosRef = useRef({ x: 0, y: 0 });
  const gameViewCanvasRef = useRef<HTMLCanvasElement>(null);
  const canvasUploadInFlightRef = useRef(false);
  const captureContextRef = useRef<{ orientation: "portrait" | "landscape"; mode: "rear" | "selfie" }>({
    orientation: "portrait",
    mode: "rear",
  });

  // 0. Fotó mentés és kamera események figyelése a Lua felől
  useNuiEvent<{ success: boolean; photo?: any; error?: string }>("camera:photoSaved", (res) => {
    setIsCapturing(false);
    if (res && res.success) {
      setShowSavedFeedback(true);
      setTimeout(() => setShowSavedFeedback(false), 2000);
      // A GalleryProvider ugyanebből az eseményből egyszer, ID alapján
      // frissíti a listát; itt nem mentjük el másodszor.
    } else if (res && res.error) {
      notify({
        appId: "camera",
        title: t("camera") || "Kamera",
        body: "Nem sikerült elmenteni a fotót.",
        tile: "bg-rose-600",
      });
    }
  });

  useNuiEvent<{ requestId: string; uploadUrl: string }>("camera:uploadReady", async (payload) => {
    if (!isFiveM || canvasUploadInFlightRef.current) return;

    const requestId = payload?.requestId;
    const uploadUrl = payload?.uploadUrl;
    const canvas = gameViewCanvasRef.current;

    if (!requestId || !uploadUrl || !canvas || canvas.width < 2 || canvas.height < 2) {
      await fetchNui("camera:canvasUploadFailed", {
        requestId,
        error: "camera_frame_unavailable",
      });
      return;
    }

    canvasUploadInFlightRef.current = true;

    try {
      // Várunk két render frame-et, hogy mindig a legfrissebb GTA-kép kerüljön a fotóba.
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (result) => (result ? resolve(result) : reject(new Error("canvas_to_blob_failed"))),
          "image/jpeg",
          0.94,
        );
      });

      const formData = new FormData();
      formData.append("file", blob, `nexus-photo-${Date.now()}.jpg`);
      formData.append(
        "metadata",
        JSON.stringify({
          source: "nexus-phone",
          orientation: captureContextRef.current.orientation,
          cameraMode: captureContextRef.current.mode,
        }),
      );

      // Fontos: Content-Type header nincs kézzel beállítva, a browser adja hozzá
      // a multipart boundary-t a FormData feltöltéshez.
      const response = await fetch(uploadUrl, {
        method: "POST",
        body: formData,
      });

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

      if (!response.ok || typeof url !== "string" || !url.startsWith("https://")) {
        throw new Error("canvas_upload_failed");
      }

      const confirmResult = await fetchNui<{ ok?: boolean }>("camera:confirmCanvasUpload", {
        requestId,
        url,
        fileId,
        mimeType: blob.type || "image/jpeg",
        size: blob.size,
        width: canvas.width,
        height: canvas.height,
        orientation: captureContextRef.current.orientation,
      });

      if (!confirmResult?.ok) {
        throw new Error("canvas_upload_confirm_failed");
      }
    } catch (error) {
      console.error("[Nexus Camera] Canvas photo upload failed:", error);
      await fetchNui("camera:canvasUploadFailed", {
        requestId,
        error: "upload_failed",
      });
    } finally {
      canvasUploadInFlightRef.current = false;
    }
  });

  useNuiEvent<{ mode: "rear" | "selfie" }>("camera:setMode", (payload) => {
    if (payload && (payload.mode === "rear" || payload.mode === "selfie")) {
      setMode(payload.mode);
    }
  });

  useNuiEvent<{ error: string }>("camera:error", (payload) => {
    setIsCapturing(false);
    const err = payload?.error || "camera_unavailable";
    const msg =
      err === "player_dead"
        ? "A kamera nem használható ebben az állapotban."
        : err === "camera_unavailable_in_vehicle"
        ? "A kamera nem használható járműben."
        : "A kamera jelenleg nem elérhető.";
    notify({
      appId: "camera",
      title: t("camera") || "Kamera",
      body: msg,
      tile: "bg-rose-600",
    });
  });

  // 1. Kamera megnyitása és cleanup
  useEffect(() => {
    if (isFiveM && !showGalleryView) {
      fetchNui("camera:open", { mode: "rear" });
    }

    return () => {
      window.dispatchEvent(new CustomEvent("nexus-phone:camera-orientation", { detail: "portrait" }));
      if (isFiveM && !showGalleryView) {
        fetchNui("camera:close");
      }
    };
  }, [isFiveM, showGalleryView]);

  const handleToggleOrientation = useCallback(() => {
    if (isCapturing) return;
    const next = orientation === "portrait" ? "landscape" : "portrait";
    setOrientation(next);
    window.dispatchEvent(new CustomEvent("nexus-phone:camera-orientation", { detail: next }));
    if (isFiveM) fetchNui("camera:setOrientation", { orientation: next });
  }, [orientation, isFiveM, isCapturing]);

  // 2. Kameramód váltás (Rear <-> Selfie)
  const handleSwitchMode = useCallback(() => {
    if (isCapturing) return;
    const newMode = mode === "rear" ? "selfie" : "rear";
    setMode(newMode);
    if (isFiveM) {
      fetchNui("camera:switch", { mode: newMode });
    }
  }, [mode, isFiveM, isCapturing]);

  // 3. Zoom állítása pontos FOV értékekkel
  const zoomFovMap: Record<number, number> = {
    0.5: 70.0,
    1: 50.0,
    2: 35.0,
    3: 25.0,
  };

  const handleSetZoom = useCallback(
    (targetZoom: number) => {
      setZoomLevel(targetZoom);
      if (isFiveM) {
        const targetFov = zoomFovMap[targetZoom] || 50.0;
        fetchNui("camera:setZoom", { fov: targetFov, zoomLevel: targetZoom });
      }
    },
    [isFiveM]
  );

  // 4. Egérgörgős zoom listener a keresőben
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      const zoomLevels = [0.5, 1, 2, 3];
      const currentIndex = zoomLevels.indexOf(zoomLevel);
      let nextIndex = currentIndex;

      if (e.deltaY < 0 && currentIndex < zoomLevels.length - 1) {
        nextIndex = currentIndex + 1; // Zoom In
      } else if (e.deltaY > 0 && currentIndex > 0) {
        nextIndex = currentIndex - 1; // Zoom Out
      }

      if (nextIndex !== currentIndex) {
        const nextZoom = zoomLevels[nextIndex];
        setZoomLevel(nextZoom);
        if (isFiveM) {
          const targetFov = zoomFovMap[nextZoom] || 50.0;
          fetchNui("camera:setZoom", { fov: targetFov, zoomLevel: nextZoom });
        }
      }
    },
    [zoomLevel, isFiveM]
  );

  // 5. Egérrel való kameraforgatás (Drag to rotate)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) {
      e.preventDefault();
      if (isFiveM) fetchNui("camera:beginFreeLook");
      return;
    }
    if (e.button !== 0) return;
    isDraggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - lastMousePosRef.current.x;
    const deltaY = e.clientY - lastMousePosRef.current.y;
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };

    if (isFiveM && (Math.abs(deltaX) > 1 || Math.abs(deltaY) > 1)) {
      fetchNui("camera:rotate", { x: deltaX, y: deltaY });
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  // 6. Fotó készítése (Shutter Action)
  const handleTakePhoto = async () => {
    if (isCapturing) return;

    captureContextRef.current = { orientation, mode };

    // Shutter flash effekt
    setFlash(true);
    setTimeout(() => setFlash(false), 160);

    setIsCapturing(true);

    if (isFiveM) {
      // A végleges siker/hiba forrása kizárólag a camera:photoSaved NUI event.
      // Így nem kapunk dupla vagy idő előtti "nem sikerült" üzenetet az első fotónál.
      const res = await fetchNui<{ success: boolean; error?: string }>("camera:takePhoto");

      // A normál siker- és hibaválaszt a useNuiEvent("camera:photoSaved") kezeli.
      // Csak akkor oldjuk fel itt a state-et, ha maga a NUI transport nem adott választ.
      if (!res) {
        setIsCapturing(false);
        notify({
          appId: "camera",
          title: t("camera") || "Kamera",
          body: "Nem sikerült elindítani a fotó mentését.",
          tile: "bg-rose-600",
        });
      }
    } else {
      // Böngésző / Dev teszt módban élethű Los Santos fotó mentése a galériába
      setTimeout(() => {
        setIsCapturing(false);
        const sampleUrl =
          mode === "selfie"
            ? "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=80"
            : "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80";

        addPhoto({
          id: `photo-${Date.now()}`,
          url: sampleUrl,
          mediaType: "image",
          isFavourite: false,
          createdAt: Date.now(),
          metadata: { location: "Los Santos", mode },
        });

        setShowSavedFeedback(true);
        setTimeout(() => setShowSavedFeedback(false), 2000);
      }, 500);
    }
  };

  // Legutóbbi fotó a thumbnailhez
  const latestPhoto = photos[0];

  if (showGalleryView) {
    return <GalleryApp onBack={() => setShowGalleryView(false)} />;
  }

  return (
    <div
      className={`relative h-full w-full select-none overflow-hidden ${
        isFiveM ? "bg-black" : "bg-neutral-950"
      }`}
      style={
        isLandscape
          ? {
              position: "absolute",
              left: "50%",
              top: "50%",
              width: frameSpec.height,
              height: frameSpec.width,
              transform: "translate(-50%, -50%) rotate(-90deg)",
              transformOrigin: "center",
            }
          : undefined
      }
    >
      {/*
        MODERN FULL-SCREEN CAMERA:
        A FiveM game view kitölti a teljes telefon kijelzőt. A státuszsáv,
        a zoom és az exponáló kezelőszervek csak áttetsző overlayként ülnek rajta.
        Emiatt nincs külön fekete "kameraablak" vagy letterbox sáv.
      */}
      {isFiveM && <FiveMGameView ref={gameViewCanvasRef} orientation={orientation} />}

      {!isFiveM && (
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80')] bg-cover bg-center transition-all duration-300">
          <div className="absolute inset-0 bg-black/15" />
          <div className="absolute left-1/2 top-24 z-20 -translate-x-1/2 rounded-full border border-emerald-500/30 bg-black/55 px-3 py-1 text-[10px] font-medium text-emerald-400 backdrop-blur">
            FiveM Kliens Nézet Szimuláció
          </div>
        </div>
      )}

      {/* A teljes kijelzőn lehessen draggelni/zoomolni, a gombok a nagyobb z-index miatt fölötte maradnak. */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onContextMenu={(e) => e.preventDefault()}
        onWheel={handleWheel}
        className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing"
      />

      {/* 3x3 kompozíciós segédrács – a teljes élő képre kerül. */}
      {gridOverlay && (
        <div className="pointer-events-none absolute inset-0 z-20 grid grid-cols-3 grid-rows-3 opacity-25">
          <div className="border-r border-b border-white" />
          <div className="border-r border-b border-white" />
          <div className="border-b border-white" />
          <div className="border-r border-b border-white" />
          <div className="border-r border-b border-white" />
          <div className="border-b border-white" />
          <div className="border-r border-white" />
          <div className="border-r border-white" />
          <div />
        </div>
      )}

      {/* Fókuszcélkereszt */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center">
        <div className="h-12 w-12 rounded-lg border border-white/40 opacity-70" />
      </div>

      {/* Rövid súgó – a felső overlay alatt, de a kép fölött. */}
      <div
        className={`pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/45 px-2.5 py-1 text-[9px] font-semibold text-white/90 shadow-lg backdrop-blur ${
          isLandscape ? "top-[58px]" : "top-[92px]"
        }`}
      >
        Jobb klikk: gyors célzás · Space: fotó
      </div>

      {/* Shutter flash – csak UI effekt; a canvasból mentett fotóba nem kerül bele. */}
      {flash && <div className="pointer-events-none absolute inset-0 z-50 bg-white animate-out fade-out duration-150" />}

      {showSavedFeedback && (
        <div
          className={`pointer-events-none absolute left-1/2 z-[60] flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-emerald-600/90 px-3 py-1 text-xs font-semibold text-white shadow-xl backdrop-blur animate-in fade-in slide-in-from-top-2 ${
            isLandscape ? "top-[62px]" : "top-[98px]"
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          Fotó elmentve a Galériába
        </div>
      )}

      {/* FELSŐ OVERLAY: nincs tömör fekete sáv, csak finom gradient a game view fölött. */}
      <div
        className={`absolute inset-x-0 top-0 z-40 bg-gradient-to-b from-black/72 via-black/30 to-transparent ${
          isLandscape ? "pb-3 pt-1" : "pb-5 pt-1"
        }`}
      >
        <StatusBar className="text-white drop-shadow-md" />

        <div className={`flex items-center justify-between ${isLandscape ? "mt-0 px-3" : "mt-1 px-4"}`}>
          <button
            type="button"
            onClick={onBack}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-black/35 text-white shadow-lg backdrop-blur-md transition-all hover:bg-black/55 active:scale-95"
            title={t("back") || "Vissza"}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleOrientation}
              className="flex h-8 items-center justify-center rounded-full border border-white/10 bg-black/35 px-2.5 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md transition-all hover:bg-black/55 active:scale-95"
              title="Telefon elforgatása"
            >
              <RefreshCw className="mr-1 h-3.5 w-3.5" />
              {orientation === "portrait" ? "Fekvő" : "Álló"}
            </button>
            <button
              type="button"
              onClick={() => setGridOverlay((v) => !v)}
              className={`flex h-8 items-center justify-center rounded-full border border-white/10 px-2.5 text-[11px] font-medium shadow-lg backdrop-blur-md transition-all ${
                gridOverlay ? "bg-white/25 text-white" : "bg-black/35 text-white/75 hover:bg-black/55 hover:text-white"
              }`}
              title="Kompozíciós rács ki/bekapcsolása"
            >
              Rács
            </button>
            <div className="flex h-8 items-center rounded-full border border-white/10 bg-black/35 px-2.5 text-[11px] font-semibold text-white/90 shadow-lg backdrop-blur-md">
              <Compass className="mr-1 h-3.5 w-3.5 text-app-sky" />
              {mode === "selfie" ? "ELŐLAPI" : "HÁTLAPI"}
            </div>
          </div>
        </div>
      </div>

      {/* Zoom lebegő vezérlő – a kép fölött, közvetlenül a shutter rész felett. */}
      <div
        className={`absolute left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/10 bg-black/45 p-1 shadow-lg backdrop-blur-md ${
          isLandscape ? "bottom-[82px]" : "bottom-[126px]"
        }`}
      >
        {[0.5, 1, 2, 3].map((z) => (
          <button
            key={z}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleSetZoom(z);
            }}
            className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold transition-all ${
              zoomLevel === z ? "bg-amber-400 text-black shadow" : "text-white/85 hover:bg-white/10 hover:text-white"
            }`}
          >
            {z}x
          </button>
        ))}
      </div>

      {/* ALSÓ OVERLAY: modern kamera mód, a kép végig mögötte látszik. */}
      <div
        className={`absolute inset-x-0 bottom-0 z-40 bg-gradient-to-t from-black/82 via-black/42 to-transparent ${
          isLandscape ? "px-8 pb-3 pt-8" : "px-6 pb-6 pt-12"
        }`}
      >
        <p
          className={`text-center text-[11px] font-bold uppercase tracking-widest text-amber-400 drop-shadow ${
            isLandscape ? "mb-1" : "mb-2"
          }`}
        >
          {mode === "selfie" ? "SZELFI FOTÓ" : "HÁTLAPI FOTÓ"}
        </p>

        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label={t("gallery") || "Galéria"}
            onClick={() => setShowGalleryView(true)}
            className={`group relative flex items-center justify-center overflow-hidden rounded-2xl border border-white/25 bg-black/30 shadow-lg backdrop-blur-md transition-all active:scale-95 ${
              isLandscape ? "h-10 w-10" : "h-12 w-12"
            }`}
            title="Galéria megnyitása"
          >
            {latestPhoto ? (
              <img src={latestPhoto.url} alt="" className="h-full w-full object-cover transition-transform group-hover:scale-110" />
            ) : (
              <Images className="h-5 w-5 text-white" />
            )}
          </button>

          <button
            type="button"
            aria-label={t("takePhoto") || "Fotó készítése"}
            onClick={handleTakePhoto}
            disabled={isCapturing}
            className="relative flex items-center justify-center rounded-full border-4 border-white/95 bg-black/10 p-1 shadow-2xl backdrop-blur-sm transition-all active:scale-90 disabled:opacity-70"
            style={isLandscape ? { height: 60, width: 60 } : { height: 74, width: 74 }}
          >
            {isCapturing ? (
              <Loader2 className="h-8 w-8 animate-spin text-white" />
            ) : (
              <span className="block h-full w-full rounded-full bg-white shadow-inner transition-transform active:scale-95" />
            )}
          </button>

          <button
            type="button"
            aria-label="Kamera váltása"
            onClick={handleSwitchMode}
            className={`flex items-center justify-center rounded-2xl border border-white/25 bg-black/30 text-white shadow-lg backdrop-blur-md transition-all hover:bg-black/50 active:scale-95 ${
              isLandscape ? "h-10 w-10" : "h-12 w-12"
            }`}
            title="Váltás első és hátsó kamera között"
          >
            <RefreshCw className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
