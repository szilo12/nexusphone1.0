import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { INITIAL_PHOTOS } from "../data";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import type { PhoneMedia, MediaFilter } from "../types";

type GalleryContextType = {
  photos: PhoneMedia[];
  loading: boolean;
  hasMore: boolean;
  page: number;
  filter: MediaFilter;
  setFilter: (f: MediaFilter) => void;
  fetchPhotos: (page?: number, refresh?: boolean) => Promise<void>;
  addPhoto: (photo: PhoneMedia | string) => void;
  deletePhoto: (photoId: number | string) => Promise<boolean>;
  toggleFavourite: (photoId: number | string) => Promise<boolean>;
  setPhotos: (photos: PhoneMedia[] | string[]) => void;
};

const GalleryContext = createContext<GalleryContextType | null>(null);

function normalizeMedia(item: any): PhoneMedia {
  if (typeof item === "string") {
    return {
      id: `p-${Math.random().toString(36).substr(2, 9)}`,
      url: item,
      mediaType: "image",
      isFavourite: false,
      createdAt: Date.now(),
    };
  }
  return {
    id: item.id || `p-${Math.random().toString(36).substr(2, 9)}`,
    url: item.url || item.src || "",
    phoneId: item.phoneId,
    ownerIdentifier: item.ownerIdentifier,
    provider: item.provider,
    providerFileId: item.providerFileId,
    mediaType: item.mediaType || "image",
    mimeType: item.mimeType,
    size: item.size,
    width: item.width,
    height: item.height,
    isFavourite: Boolean(item.isFavourite || item.favourite),
    metadata: item.metadata,
    createdAt: item.createdAt || Date.now(),
  };
}

export function GalleryProvider({ children }: { children: ReactNode }) {
  const [photos, setPhotosState] = useState<PhoneMedia[]>(() =>
    (isFiveMEnv() ? [] : INITIAL_PHOTOS || []).map(normalizeMedia)
  );
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<MediaFilter>("all");
  const [activeDeviceId, setActiveDeviceId] = useState<string | null>(null);

  const isFiveM = isFiveMEnv();

  useNuiEvent<{ deviceId?: string }>("phone:deviceReady", (data) => {
    const nextDeviceId = typeof data?.deviceId === "string" ? data.deviceId : null;
    setActiveDeviceId(nextDeviceId);
    setPhotosState([]);
    setPage(1);
    setHasMore(false);
    setLoading(Boolean(nextDeviceId));
  });

  useNuiEvent("phone:deviceClosed", () => {
    setActiveDeviceId(null);
    setPhotosState([]);
    setPage(1);
    setHasMore(false);
    setLoading(false);
  });

  // NUI Event Handler: Szerverről érkező fotólista beállítása
  useNuiEvent<{ photos: any[]; phoneId?: string; page: number; hasMore: boolean }>("gallery:setPhotos", (data) => {
    if (!data) return;
    if (isFiveM && data.phoneId !== activeDeviceId) return;
    const normalized = (data.photos || []).map(normalizeMedia);
    if (data.page === 1) {
      setPhotosState(normalized);
    } else {
      setPhotosState((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const newItems = normalized.filter((p) => !existingIds.has(p.id));
        return [...prev, ...newItems];
      });
    }
    setPage(data.page || 1);
    setHasMore(Boolean(data.hasMore));
    setLoading(false);
  });

  // NUI Event Handler: Újonnan elkészült fotó azonnali hozzáadása a galériához
  useNuiEvent<any>("gallery:addPhoto", (photoData) => {
    if (!photoData) return;
    const newMedia = normalizeMedia(photoData);
    if (isFiveM && newMedia.phoneId !== activeDeviceId) return;
    setPhotosState((prev) => [newMedia, ...prev.filter((p) => p.id !== newMedia.id)]);
  });

  // NUI Event Handler: Törlés eredménye
  useNuiEvent<{ photoId: string | number; success: boolean }>("gallery:deleteResult", (res) => {
    if (res && res.success) {
      setPhotosState((prev) => prev.filter((p) => p.id !== res.photoId));
    }
  });

  // NUI Event Handler: Kedvenc státusz frissítése
  useNuiEvent<{ photoId: string | number; success: boolean; isFavourite: boolean }>(
    "gallery:favouriteResult",
    (res) => {
      if (res && res.success) {
        setPhotosState((prev) =>
          prev.map((p) => (p.id === res.photoId ? { ...p, isFavourite: res.isFavourite } : p))
        );
      }
    }
  );

  // NUI Event Handler: Kamera fotó mentve
  useNuiEvent<{ success: boolean; photo?: any }>("camera:photoSaved", (res) => {
    if (res && res.success && res.photo) {
      const saved = normalizeMedia(res.photo);
      if (isFiveM && saved.phoneId !== activeDeviceId) return;
      setPhotosState((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)]);
    }
  });

  // Fotók lekérdezése lapozással
  const fetchPhotos = useCallback(
    async (targetPage = 1, refresh = false) => {
      setLoading(true);
      if (isFiveM) {
        if (!activeDeviceId) {
          setLoading(false);
          return;
        }
        await fetchNui("gallery:get", {
          page: targetPage,
          pageSize: 30,
          favourites: filter === "favourites",
        });
      } else {
        // Browser mock delay
        setTimeout(() => {
          setLoading(false);
        }, 150);
      }
    },
    [isFiveM, filter, activeDeviceId]
  );

  // Resource- vagy szerverrestart után mindig az SQL galéria legyen a forrás.
  useEffect(() => {
    if (!isFiveM || !activeDeviceId) return;
    void fetchPhotos(1, true);
  }, [isFiveM, activeDeviceId, filter, fetchPhotos]);

  // Új fotó hozzáadása
  const addPhoto = useCallback(
    (item: PhoneMedia | string) => {
      const normalized = normalizeMedia(item);
      setPhotosState((prev) => [normalized, ...prev]);

      if (isFiveM) {
        fetchNui("addPhoto", { src: normalized.url, media: normalized });
      }
    },
    [isFiveM]
  );

  // Fotó törlése (optimistic + NUI)
  const deletePhoto = useCallback(
    async (photoId: number | string): Promise<boolean> => {
      setPhotosState((prev) => prev.filter((p) => p.id !== photoId));

      if (isFiveM) {
        const res = await fetchNui<{ ok?: boolean; success?: boolean }>("gallery:delete", {
          photoId,
          id: photoId,
        });
        return Boolean(res?.ok || res?.success);
      }
      return true;
    },
    [isFiveM]
  );

  // Fotó kedvenc státuszának váltása
  const toggleFavourite = useCallback(
    async (photoId: number | string): Promise<boolean> => {
      setPhotosState((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, isFavourite: !p.isFavourite } : p))
      );

      if (isFiveM) {
        const res = await fetchNui<{ ok?: boolean; success?: boolean }>("gallery:favourite", {
          photoId,
          id: photoId,
        });
        return Boolean(res?.ok || res?.success);
      }
      return true;
    },
    [isFiveM]
  );

  const setPhotos = useCallback((rawList: PhoneMedia[] | string[]) => {
    setPhotosState((rawList || []).map(normalizeMedia));
  }, []);

  return (
    <GalleryContext.Provider
      value={{
        photos,
        loading,
        hasMore,
        page,
        filter,
        setFilter,
        fetchPhotos,
        addPhoto,
        deletePhoto,
        toggleFavourite,
        setPhotos,
      }}
    >
      {children}
    </GalleryContext.Provider>
  );
}

export function useGalleryStore() {
  const ctx = useContext(GalleryContext);
  if (!ctx) throw new Error("useGalleryStore must be used inside <GalleryProvider>");
  return ctx;
}
