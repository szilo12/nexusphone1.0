import { useEffect, useRef, useState } from "react";
import {
  Heart,
  Trash2,
  Share2,
  ChevronLeft,
  ChevronRight,
  Info,
  Calendar,
  Layers,
  Sparkles,
  Camera,
} from "lucide-react";
import { useGalleryStore } from "@/phone/stores/galleryStore";
import { useSettingsStore } from "@/phone/stores/settingsStore";
import { usePhoneCoreStore } from "@/phone/stores/phoneCoreStore";
import { AppScreen } from "../AppScreen";
import type { PhoneMedia } from "@/phone/types";

export function GalleryApp({ onBack }: { onBack: () => void }) {
  const { photos, filter, setFilter, fetchPhotos, deletePhoto, toggleFavourite } = useGalleryStore();
  const { t, setWallpaper } = useSettingsStore();
  const { openApp } = usePhoneCoreStore();

  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const refreshedOnOpen = useRef(false);

  useEffect(() => {
    if (refreshedOnOpen.current) return;
    refreshedOnOpen.current = true;
    void fetchPhotos(1, true);
  }, [fetchPhotos]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const displayedPhotos = photos.filter((p) => {
    if (filter === "favourites") return p.isFavourite;
    return true;
  });

  const selectedPhoto: PhoneMedia | undefined =
    selectedPhotoIndex !== null ? displayedPhotos[selectedPhotoIndex] : undefined;

  const handleNext = () => {
    if (selectedPhotoIndex === null) return;
    if (selectedPhotoIndex < displayedPhotos.length - 1) {
      setSelectedPhotoIndex(selectedPhotoIndex + 1);
    } else {
      setSelectedPhotoIndex(0);
    }
  };

  const handlePrev = () => {
    if (selectedPhotoIndex === null) return;
    if (selectedPhotoIndex > 0) {
      setSelectedPhotoIndex(selectedPhotoIndex - 1);
    } else {
      setSelectedPhotoIndex(displayedPhotos.length - 1);
    }
  };

  const handleDelete = async () => {
    if (!selectedPhoto) return;
    const photoId = selectedPhoto.id;
    await deletePhoto(photoId);
    setDeleteConfirm(false);
    showToast(t("photoDeleted") || "Fotó sikeresen törölve");
    if (displayedPhotos.length <= 1) {
      setSelectedPhotoIndex(null);
    } else {
      setSelectedPhotoIndex((prev) => (prev && prev > 0 ? prev - 1 : 0));
    }
  };

  const handleSetWallpaper = (url: string) => {
    setWallpaper(url);
    showToast(t("wallpaperUpdated") || "Új háttérkép beállítva!");
  };

  const handleShareInstaSnap = (photo: PhoneMedia) => {
    openApp("instasnap", { prefillMediaUrl: photo.url });
  };

  return (
    <AppScreen
      title={t("gallery") || "Galéria"}
      onBack={selectedPhoto ? () => setSelectedPhotoIndex(null) : onBack}
    >
      {/* Toast értesítés */}
      {toastMessage && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-50 rounded-full bg-foreground px-4 py-1.5 text-xs font-semibold text-background shadow-lg animate-in fade-in slide-in-from-top-2">
          {toastMessage}
        </div>
      )}

      {/* 1. Teljes Képernyős Fotónézegető (Lightbox) */}
      {selectedPhoto ? (
        <div className="relative flex h-full w-full flex-col bg-black text-white">
          {/* Felső vezérlősáv */}
          <div className="flex items-center justify-between px-3 py-2 bg-black/60 backdrop-blur">
            <button
              onClick={() => setSelectedPhotoIndex(null)}
              className="flex items-center gap-1 text-xs text-white/80 hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" />
              {t("back") || "Vissza"}
            </button>
            <div className="flex items-center gap-3">
              <button
                onClick={() => toggleFavourite(selectedPhoto.id)}
                className={`p-1.5 rounded-full transition-colors ${
                  selectedPhoto.isFavourite ? "text-rose-500 bg-rose-500/20" : "text-white/70 hover:text-white"
                }`}
                title="Kedvencekhez adás"
              >
                <Heart className={`h-4 w-4 ${selectedPhoto.isFavourite ? "fill-rose-500" : ""}`} />
              </button>
              <button
                onClick={() => setShowInfo((v) => !v)}
                className={`p-1.5 rounded-full transition-colors ${
                  showInfo ? "bg-white/20 text-white" : "text-white/70 hover:text-white"
                }`}
                title="Fotó részletei"
              >
                <Info className="h-4 w-4" />
              </button>
              <button
                onClick={() => setDeleteConfirm(true)}
                className="p-1.5 rounded-full text-rose-400 hover:text-rose-300 hover:bg-rose-500/20 transition-colors"
                title="Fotó törlése"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Képnézet + Navigációs nyilak */}
          <div className="relative flex-1 flex items-center justify-center overflow-hidden p-2">
            <img
              src={selectedPhoto.url}
              alt=""
              className="max-h-full max-w-full object-contain rounded-lg shadow-2xl select-none"
            />

            {displayedPhotos.length > 1 && (
              <>
                <button
                  onClick={handlePrev}
                  className="absolute left-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white/80 hover:bg-black/80 active:scale-95 transition-all backdrop-blur"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  onClick={handleNext}
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white/80 hover:bg-black/80 active:scale-95 transition-all backdrop-blur"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>

          {/* Részletek panel (Info sheet) */}
          {showInfo && (
            <div className="absolute bottom-16 left-3 right-3 rounded-2xl bg-card/95 text-foreground p-3.5 shadow-2xl border border-border/80 backdrop-blur animate-in fade-in slide-in-from-bottom-2">
              <p className="text-xs font-bold text-foreground mb-2 flex items-center gap-1.5">
                <Info className="h-3.5 w-3.5 text-app-blue" />
                Fotó információk
              </p>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
                <div>
                  <span className="text-[10px] uppercase font-semibold text-foreground/70 block">Dátum</span>
                  {new Date(selectedPhoto.createdAt).toLocaleDateString("hu-HU", {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
                <div>
                  <span className="text-[10px] uppercase font-semibold text-foreground/70 block">Formátum</span>
                  {selectedPhoto.mimeType || "image/jpeg"}
                </div>
                {selectedPhoto.metadata?.location && (
                  <div className="col-span-2">
                    <span className="text-[10px] uppercase font-semibold text-foreground/70 block">Helyszín</span>
                    {selectedPhoto.metadata.location}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Törlés megerősítő párbeszédablak */}
          {deleteConfirm && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur">
              <div className="w-full max-w-xs rounded-2xl bg-card p-4 text-center border border-border text-foreground shadow-2xl">
                <Trash2 className="h-8 w-8 text-rose-500 mx-auto mb-2" />
                <p className="text-sm font-bold text-foreground">Biztosan törlöd ezt a képet?</p>
                <p className="text-xs text-muted-foreground mt-1">
                  A fotó véglegesen eltávolításra kerül az adatbázisból és a telefonodról.
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    onClick={() => setDeleteConfirm(false)}
                    className="flex-1 rounded-xl bg-muted py-2 text-xs font-semibold text-foreground hover:bg-muted/80"
                  >
                    Mégse
                  </button>
                  <button
                    onClick={handleDelete}
                    className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Törlés
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Alsó műveleti sáv */}
          <div className="flex items-center justify-around border-t border-white/10 bg-black/70 px-4 py-2.5 backdrop-blur">
            <button
              onClick={() => handleShareInstaSnap(selectedPhoto)}
              className="flex flex-col items-center gap-1 text-[10px] text-white/70 hover:text-white"
            >
              <Share2 className="h-4 w-4 text-app-sky" />
              <span>InstaSnap</span>
            </button>
            <button
              onClick={() => handleSetWallpaper(selectedPhoto.url)}
              className="flex flex-col items-center gap-1 text-[10px] text-white/70 hover:text-white"
            >
              <Layers className="h-4 w-4 text-app-orange" />
              <span>Háttérkép</span>
            </button>
          </div>
        </div>
      ) : (
        /* 2. Galéria Grid & Fülek */
        <div className="flex-1 flex flex-col overflow-hidden px-4 pb-4">
          {/* Kategória és Kedvencek szűrő */}
          <div className="my-2 flex gap-1.5">
            <button
              onClick={() => setFilter("all")}
              className={`flex-1 rounded-xl py-1.5 text-xs font-semibold transition-all ${
                filter === "all"
                  ? "bg-foreground text-background shadow-sm"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              Összes fotó ({photos.length})
            </button>
            <button
              onClick={() => setFilter("favourites")}
              className={`flex-1 rounded-xl py-1.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                filter === "favourites"
                  ? "bg-rose-500 text-white shadow-sm"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              <Heart className="h-3.5 w-3.5 fill-current" />
              Kedvencek ({photos.filter((p) => p.isFavourite).length})
            </button>
          </div>

          {/* Fotó Grid */}
          <div className="flex-1 overflow-y-auto">
            {displayedPhotos.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center text-muted-foreground px-4">
                <Camera className="h-10 w-10 text-muted-foreground/50 mb-2" />
                <p className="text-xs font-semibold text-foreground">
                  {filter === "favourites" ? "Nincsenek kedvenc fotók" : "A Galéria még üres"}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  {filter === "favourites"
                    ? "Jelölj meg fotókat a szív ikonnal a kedvencekhez adáshoz!"
                    : "Kattints a Kamera ikonra a telefonon és készíts új fotót a játéktérben."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 pb-6">
                {displayedPhotos.map((photo, index) => (
                  <div
                    key={photo.id || index}
                    onClick={() => setSelectedPhotoIndex(index)}
                    className="group relative aspect-square cursor-pointer overflow-hidden rounded-xl bg-muted transition-transform active:scale-95"
                  >
                    <img
                      src={photo.url}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                    {photo.isFavourite && (
                      <div className="absolute top-1 right-1 rounded-full bg-black/60 p-1 backdrop-blur">
                        <Heart className="h-2.5 w-2.5 fill-rose-500 text-rose-500" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </AppScreen>
  );
}
