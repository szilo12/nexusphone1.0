import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { usePhoneCoreStore } from "./phoneCoreStore";
import { useLiveActivitiesStore } from "./liveActivitiesStore";

export type TrackType = "youtube" | "audio" | "stream";

export type Track = {
  id: string;
  title: string;
  artist?: string;
  url: string;
  videoId?: string;
  type?: TrackType;
  cover?: string;
  duration?: number;
};

export type Playlist = {
  id: string;
  name: string;
  cover?: string;
  tracks: Track[];
};

export type RepeatMode = "off" | "all" | "one";

export function extractYoutubeId(url: string): string | null {
  if (!url) return null;
  const clean = url.trim();
  if (/^[\w-]{11}$/.test(clean)) return clean;
  const match = clean.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/))([\w-]{11})/i);
  return match?.[1] || null;
}

export const PRESET_PLAYLISTS: Playlist[] = [
  {
    id: "pl-los-santos-radio",
    name: "Los Santos Rádiók & Klasszikusok",
    cover: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&auto=format&fit=crop&q=80",
    tracks: [
      {
        id: "ls-1",
        title: "Nightwave Plaza Synthwave",
        artist: "Plaza Radio Stream",
        url: "https://radio.plaza.one/mp3",
        type: "audio",
        cover: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=300&auto=format&fit=crop&q=80",
      },
      {
        id: "ls-2",
        title: "Midnight City",
        artist: "M83",
        url: "https://www.youtube.com/watch?v=dX3k_QDnzHE",
        videoId: "dX3k_QDnzHE",
        type: "youtube",
        cover: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&auto=format&fit=crop&q=80",
      },
      {
        id: "ls-3",
        title: "Blinding Lights",
        artist: "The Weeknd",
        url: "https://www.youtube.com/watch?v=4NRXx6U8ABQ",
        videoId: "4NRXx6U8ABQ",
        type: "youtube",
        cover: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=300&auto=format&fit=crop&q=80",
      },
      {
        id: "ls-4",
        title: "Radio Ga Ga",
        artist: "Queen",
        url: "https://www.youtube.com/watch?v=azdwsXLmrHE",
        videoId: "azdwsXLmrHE",
        type: "youtube",
        cover: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300&auto=format&fit=crop&q=80",
      },
      {
        id: "ls-5",
        title: "SomaFM Groove Salad",
        artist: "Ambient / Chillout Radio",
        url: "https://ice1.somafm.com/groovesalad-128-mp3",
        type: "audio",
        cover: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=300&auto=format&fit=crop&q=80",
      },
    ],
  },
  {
    id: "pl-lofi-chill",
    name: "Lofi & Chill Beats",
    cover: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=300&auto=format&fit=crop&q=80",
    tracks: [
      {
        id: "lofi-1",
        title: "Lofi Hip Hop Radio - Beats to Relax/Study to",
        artist: "Lofi Girl",
        url: "https://www.youtube.com/watch?v=jfKfPfyJRdk",
        videoId: "jfKfPfyJRdk",
        type: "youtube",
        cover: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=300&auto=format&fit=crop&q=80",
      },
      {
        id: "lofi-2",
        title: "Coffee Shop Vibes",
        artist: "Chillhop Music",
        url: "https://www.youtube.com/watch?v=lTRiuFIWV54",
        videoId: "lTRiuFIWV54",
        type: "youtube",
        cover: "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=300&auto=format&fit=crop&q=80",
      },
      {
        id: "lofi-3",
        title: "Synthwave Radio - Chill synth / Retro beats",
        artist: "Lofi & Synth",
        url: "https://www.youtube.com/watch?v=4xDzrJKXOOY",
        videoId: "4xDzrJKXOOY",
        type: "youtube",
        cover: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=300&auto=format&fit=crop&q=80",
      },
    ],
  },
  {
    id: "pl-drift-phonk",
    name: "Phonk & Drift Night",
    cover: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=300&auto=format&fit=crop&q=80",
    tracks: [
      {
        id: "phonk-1",
        title: "Murder In My Mind",
        artist: "KORDHELL",
        url: "https://www.youtube.com/watch?v=w-sQRS-Mun8",
        videoId: "w-sQRS-Mun8",
        type: "youtube",
        cover: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=300&auto=format&fit=crop&q=80",
      },
      {
        id: "phonk-2",
        title: "Close Eyes",
        artist: "DVRST",
        url: "https://www.youtube.com/watch?v=1-xGerv5FOk",
        videoId: "1-xGerv5FOk",
        type: "youtube",
        cover: "https://images.unsplash.com/photo-1511919884226-fd3cad34687c?w=300&auto=format&fit=crop&q=80",
      },
      {
        id: "phonk-3",
        title: "METAMORPHOSIS",
        artist: "INTERWORLD",
        url: "https://www.youtube.com/watch?v=r_G_m3o2Fp8",
        videoId: "r_G_m3o2Fp8",
        type: "youtube",
        cover: "https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?w=300&auto=format&fit=crop&q=80",
      },
    ],
  },
  {
    id: "pl-favorites",
    name: "Kedvencek",
    cover: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=300&auto=format&fit=crop&q=80",
    tracks: [],
  },
];

interface MusicContextType {
  playlists: Playlist[];
  currentTrack: Track | null;
  currentPlaylistId: string | null;
  isPlaying: boolean;
  isMediaActive: boolean;
  playbackPosition: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isSpeaker: boolean;
  repeatMode: RepeatMode;
  isShuffle: boolean;

  playTrack: (track: Track, playlistId?: string) => void;
  togglePlay: () => void;
  pause: () => void;
  resume: () => void;
  stopPlayback: () => void;
  dismissMediaNotification: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleSpeaker: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  createPlaylist: (name: string) => string;
  deletePlaylist: (playlistId: string) => void;
  renamePlaylist: (playlistId: string, name: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Omit<Track, "id">) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;
  toggleFavorite: (track: Track) => void;
  isFavorite: (track: Track) => boolean;
}

const MusicContext = createContext<MusicContextType | null>(null);

export function MusicProvider({ children }: { children: React.ReactNode }) {
  const { phoneNumber, activeDeviceId, activePhoneId } = usePhoneCoreStore();
  const { upsertActivity, removeActivity } = useLiveActivitiesStore();
  const [playlists, setPlaylists] = useState<Playlist[]>(() => {
    try {
      const saved = localStorage.getItem("nexus_music_library");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return PRESET_PLAYLISTS;
  });

  const defaultTrack = PRESET_PLAYLISTS[0]?.tracks[2] || PRESET_PLAYLISTS[0]?.tracks[0] || null;
  const [currentTrack, setCurrentTrack] = useState<Track | null>(defaultTrack);
  const [currentPlaylistId, setCurrentPlaylistId] = useState<string | null>(PRESET_PLAYLISTS[0]?.id || null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMediaActive, setIsMediaActive] = useState<boolean>(false);
  const [playbackPosition, setPlaybackPosition] = useState<number>(34);
  const [duration, setDuration] = useState<number>(210);
  const [volume, setVolumeState] = useState<number>(75);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isSpeaker, setIsSpeaker] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>("all");
  const [isShuffle, setIsShuffle] = useState<boolean>(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const readyRef = useRef<boolean>(false);

  // FiveM sync on mount / phone change
  useEffect(() => {
    if (isFiveMEnv()) {
      // Telefoncsere/reset előtt a tényleges lejátszókat is állítsuk le.
      // Pusztán a React state nullázása mellett a korábbi audio tovább szólhatott.
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current.removeAttribute("src");
        audioRef.current.load();
      }
      if (ytIframeRef.current?.contentWindow) {
        try {
          ytIframeRef.current.contentWindow.postMessage(
            JSON.stringify({ event: "command", func: "stopVideo", args: [] }),
            "*"
          );
        } catch {
          // A régi iframe reset közben már megszűnhetett.
        }
      }
      fetchNui("musicStop", {});
      readyRef.current = false;
      setIsPlaying(false);
      setIsMediaActive(false);
      setCurrentTrack(defaultTrack);
      setCurrentPlaylistId(PRESET_PLAYLISTS[0]?.id || null);
      setPlaybackPosition(0);
      setPlaylists(PRESET_PLAYLISTS);
      fetchNui("getMusicLibrary", { phoneNumber, deviceId: activeDeviceId, phoneId: activePhoneId });
    }
  }, [phoneNumber, activeDeviceId, activePhoneId]);

  // FiveM incoming message handler
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.action === "setMusicLibrary") {
        const payload = event.data.payload || {};
        if (payload.deviceId && payload.deviceId !== activeDeviceId) return;
        if (payload.phoneId && activePhoneId && payload.phoneId !== activePhoneId) return;
        const incoming = payload.playlists;
        setPlaylists(Array.isArray(incoming) && incoming.length > 0 ? incoming : PRESET_PLAYLISTS);
        readyRef.current = true;
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [activeDeviceId, activePhoneId]);

  useEffect(() => {
    if (!isMediaActive || !currentTrack) {
      removeActivity("music-primary");
      return;
    }

    upsertActivity({
      id: "music-primary",
      type: "music",
      title: currentTrack.title,
      subtitle: currentTrack.artist,
      status: isPlaying ? "playing" : "paused",
      progress: duration > 0 ? Math.max(0, Math.min(1, playbackPosition / duration)) : null,
      payload: {
        artist: currentTrack.artist,
        cover: currentTrack.cover,
        playlistId: currentPlaylistId,
        openApp: "music",
      },
    });
  }, [isMediaActive, currentTrack, isPlaying, playbackPosition, duration, currentPlaylistId, upsertActivity, removeActivity]);

  // Save changes locally and to FiveM
  useEffect(() => {
    try {
      localStorage.setItem("nexus_music_library", JSON.stringify(playlists));
    } catch {
      // ignore
    }
    if (isFiveMEnv()) {
      if (!readyRef.current) return;
      const timer = window.setTimeout(() => {
        fetchNui("saveMusicLibrary", {
          playlists,
          deviceId: activeDeviceId,
          phoneId: activePhoneId,
        });
      }, 300);
      return () => window.clearTimeout(timer);
    }
  }, [playlists, activeDeviceId, activePhoneId]);

  // Sync spatial / NUI sound changes to FiveM
  useEffect(() => {
    if (isFiveMEnv()) {
      fetchNui("musicSpeaker", {
        isSpeaker,
        volume: isMuted ? 0 : volume,
        position: playbackPosition,
      });
    }
    // A váltás pillanatának pozícióját küldjük; a folyamatos progress nem
    // indíthatja újra másodpercenként a térbeli lejátszást.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSpeaker]);

  useEffect(() => {
    if (isFiveMEnv() && isSpeaker) {
      fetchNui("musicVolume", { volume: isMuted ? 0 : volume });
    }
  }, [isSpeaker, volume, isMuted]);

  // Handle direct HTML5 audio element
  useEffect(() => {
    if (!audioRef.current) return;
    const audio = audioRef.current;

    const onTimeUpdate = () => {
      setPlaybackPosition(audio.currentTime || 0);
    };
    const onLoadedMetadata = () => {
      setDuration(audio.duration || 0);
    };
    const onEnded = () => {
      handleTrackEnded();
    };
    const onError = () => {
      // gracefully handle audio error
    };

    audio.addEventListener("timeupdate", onTimeUpdate);
    audio.addEventListener("loadedmetadata", onLoadedMetadata);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("error", onError);

    return () => {
      audio.removeEventListener("timeupdate", onTimeUpdate);
      audio.removeEventListener("loadedmetadata", onLoadedMetadata);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("error", onError);
    };
  });

  // Keep volume synced to HTML5 Audio & YouTube Iframe
  useEffect(() => {
    const effectiveVol = isMuted ? 0 : volume;
    if (audioRef.current) {
      audioRef.current.volume = effectiveVol / 100;
    }
    if (ytIframeRef.current?.contentWindow) {
      try {
        ytIframeRef.current.contentWindow.postMessage(
          JSON.stringify({
            event: "command",
            func: isMuted ? "mute" : "unMute",
            args: [],
          }),
          "*"
        );
        ytIframeRef.current.contentWindow.postMessage(
          JSON.stringify({
            event: "command",
            func: "setVolume",
            args: [effectiveVol],
          }),
          "*"
        );
      } catch {
        // ignore
      }
    }
  }, [volume, isMuted]);

  // YouTube fake progress timer when playing
  useEffect(() => {
    if (!isPlaying || currentTrack?.type !== "youtube") return;
    const interval = setInterval(() => {
      setPlaybackPosition((prev) => {
        const next = prev + 1;
        if (duration > 0 && next >= duration) {
          handleTrackEnded();
          return 0;
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, currentTrack, duration]);

  const sendYtCommand = useCallback((func: string, args: unknown[] = []) => {
    if (ytIframeRef.current?.contentWindow) {
      try {
        ytIframeRef.current.contentWindow.postMessage(
          JSON.stringify({ event: "command", func, args }),
          "*"
        );
      } catch {
        // ignore
      }
    }
  }, []);

  const playTrack = useCallback(
    (track: Track, playlistId?: string) => {
      const vid = extractYoutubeId(track.url) || track.videoId;
      const trackType: TrackType = vid ? "youtube" : track.type || "audio";

      const preparedTrack: Track = {
        ...track,
        videoId: vid || undefined,
        type: trackType,
        cover:
          track.cover ||
          (vid
            ? `https://img.youtube.com/vi/${vid}/hqdefault.jpg`
            : "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&auto=format&fit=crop&q=80"),
      };

      setCurrentTrack(preparedTrack);
      if (playlistId) setCurrentPlaylistId(playlistId);
      setPlaybackPosition(0);
      setDuration(track.duration || (trackType === "youtube" ? 210 : 180));
      setIsMediaActive(true);
      setIsPlaying(true);

      if (trackType === "audio") {
        if (audioRef.current) {
          audioRef.current.src = preparedTrack.url;
          audioRef.current.play().catch(() => {
            // browser autoplay policy guard
          });
        }
        sendYtCommand("pauseVideo");
      } else if (trackType === "youtube") {
        if (audioRef.current) {
          audioRef.current.pause();
        }
        sendYtCommand("playVideo");
      }

      if (isFiveMEnv()) {
        fetchNui("musicPlay", {
          track: preparedTrack,
          isSpeaker,
          volume: isMuted ? 0 : volume,
          position: 0,
        });
      }
    },
    [isFiveMEnv, isSpeaker, isMuted, volume, sendYtCommand]
  );

  const pause = useCallback(() => {
    setIsPlaying(false);
    if (currentTrack?.type === "audio" && audioRef.current) {
      audioRef.current.pause();
    } else if (currentTrack?.type === "youtube") {
      sendYtCommand("pauseVideo");
    }
    if (isFiveMEnv()) {
      fetchNui("musicPause", {});
    }
  }, [currentTrack, sendYtCommand]);

  const resume = useCallback(() => {
    if (!currentTrack) return;
    setIsMediaActive(true);
    setIsPlaying(true);
    if (currentTrack.type === "audio" && audioRef.current) {
      audioRef.current.play().catch(() => {});
    } else if (currentTrack.type === "youtube") {
      sendYtCommand("playVideo");
    }
    if (isFiveMEnv()) {
      fetchNui("musicResume", {});
    }
  }, [currentTrack, sendYtCommand]);

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    setIsMediaActive(false);
    if (currentTrack?.type === "audio" && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    } else if (currentTrack?.type === "youtube") {
      sendYtCommand("pauseVideo");
    }
    if (isFiveMEnv()) {
      fetchNui("musicStop", {});
    }
  }, [currentTrack, sendYtCommand]);

  const dismissMediaNotification = useCallback(() => {
    stopPlayback();
  }, [stopPlayback]);

  const togglePlay = useCallback(() => {
    if (isPlaying) pause();
    else resume();
  }, [isPlaying, pause, resume]);

  const getActivePlaylistTracks = useCallback((): Track[] => {
    if (currentPlaylistId) {
      const pl = playlists.find((p) => p.id === currentPlaylistId);
      if (pl && pl.tracks.length > 0) return pl.tracks;
    }
    // fallback: flat list of all tracks or preset
    const all = playlists.flatMap((p) => p.tracks);
    return all.length > 0 ? all : PRESET_PLAYLISTS[0].tracks;
  }, [currentPlaylistId, playlists]);

  const nextTrack = useCallback(() => {
    const tracks = getActivePlaylistTracks();
    if (!tracks.length) return;

    if (repeatMode === "one" && currentTrack) {
      playTrack(currentTrack, currentPlaylistId || undefined);
      return;
    }

    if (isShuffle && tracks.length > 1) {
      const remaining = tracks.filter((t) => t.id !== currentTrack?.id);
      const random = remaining[Math.floor(Math.random() * remaining.length)];
      playTrack(random, currentPlaylistId || undefined);
      return;
    }

    const currentIndex = currentTrack
      ? tracks.findIndex((t) => t.id === currentTrack.id)
      : -1;
    const nextIndex = (currentIndex + 1) % tracks.length;
    playTrack(tracks[nextIndex], currentPlaylistId || undefined);
  }, [getActivePlaylistTracks, repeatMode, currentTrack, isShuffle, playTrack, currentPlaylistId]);

  const prevTrack = useCallback(() => {
    const tracks = getActivePlaylistTracks();
    if (!tracks.length) return;

    if (playbackPosition > 5 && currentTrack) {
      seekTo(0);
      return;
    }

    const currentIndex = currentTrack
      ? tracks.findIndex((t) => t.id === currentTrack.id)
      : -1;
    const prevIndex = (currentIndex - 1 + tracks.length) % tracks.length;
    playTrack(tracks[prevIndex], currentPlaylistId || undefined);
  }, [getActivePlaylistTracks, playbackPosition, currentTrack, playTrack, currentPlaylistId]);

  const handleTrackEnded = useCallback(() => {
    if (repeatMode === "off") {
      const tracks = getActivePlaylistTracks();
      const currentIndex = currentTrack
        ? tracks.findIndex((t) => t.id === currentTrack.id)
        : -1;
      if (currentIndex < tracks.length - 1) {
        nextTrack();
      } else {
        setIsPlaying(false);
      }
    } else {
      nextTrack();
    }
  }, [repeatMode, getActivePlaylistTracks, currentTrack, nextTrack]);

  const seekTo = useCallback(
    (seconds: number) => {
      setPlaybackPosition(seconds);
      if (currentTrack?.type === "audio" && audioRef.current) {
        audioRef.current.currentTime = seconds;
      } else if (currentTrack?.type === "youtube") {
        sendYtCommand("seekTo", [seconds, true]);
      }
      if (isFiveMEnv() && isSpeaker) {
        fetchNui("musicSeek", { position: seconds });
      }
    },
    [currentTrack, sendYtCommand, isSpeaker]
  );

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(100, vol));
    setVolumeState(clamped);
    if (clamped > 0 && isMuted) setIsMuted(false);
  }, [isMuted]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const toggleSpeaker = useCallback(() => {
    setIsSpeaker((prev) => !prev);
  }, []);

  const toggleShuffle = useCallback(() => {
    setIsShuffle((prev) => !prev);
  }, []);

  const toggleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      if (prev === "off") return "all";
      if (prev === "all") return "one";
      return "off";
    });
  }, []);

  const createPlaylist = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return "";
    const newId = `pl-${Date.now()}`;
    const newPl: Playlist = {
      id: newId,
      name: clean,
      cover: "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&auto=format&fit=crop&q=80",
      tracks: [],
    };
    setPlaylists((prev) => [...prev, newPl]);
    return newId;
  }, []);

  const deletePlaylist = useCallback((playlistId: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    setCurrentPlaylistId((prev) => (prev === playlistId ? null : prev));
  }, []);

  const renamePlaylist = useCallback((playlistId: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setPlaylists((prev) =>
      prev.map((p) => (p.id === playlistId ? { ...p, name: clean } : p))
    );
  }, []);

  const addTrackToPlaylist = useCallback(
    (playlistId: string, rawTrack: Omit<Track, "id">) => {
      const vid = extractYoutubeId(rawTrack.url) || rawTrack.videoId;
      const trackType: TrackType = vid ? "youtube" : rawTrack.type || "audio";
      const newTrack: Track = {
        ...rawTrack,
        id: `track-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        videoId: vid || undefined,
        type: trackType,
        cover:
          rawTrack.cover ||
          (vid
            ? `https://img.youtube.com/vi/${vid}/hqdefault.jpg`
            : "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&auto=format&fit=crop&q=80"),
      };

      setPlaylists((prev) =>
        prev.map((p) =>
          p.id === playlistId
            ? {
                ...p,
                tracks: [...p.tracks, newTrack],
                cover: p.cover || newTrack.cover,
              }
            : p
        )
      );
    },
    []
  );

  const removeTrackFromPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setPlaylists((prev) =>
        prev.map((p) =>
          p.id === playlistId
            ? { ...p, tracks: p.tracks.filter((t) => t.id !== trackId) }
            : p
        )
      );
    },
    []
  );

  const isFavorite = useCallback(
    (track: Track) => {
      const favList = playlists.find((p) => p.id === "pl-favorites");
      if (!favList) return false;
      return favList.tracks.some(
        (t) =>
          t.id === track.id ||
          (track.videoId && t.videoId === track.videoId) ||
          t.url === track.url
      );
    },
    [playlists]
  );

  const toggleFavorite = useCallback(
    (track: Track) => {
      const exists = isFavorite(track);
      if (exists) {
        setPlaylists((prev) =>
          prev.map((p) =>
            p.id === "pl-favorites"
              ? {
                  ...p,
                  tracks: p.tracks.filter(
                    (t) =>
                      t.id !== track.id &&
                      (!track.videoId || t.videoId !== track.videoId) &&
                      t.url !== track.url
                  ),
                }
              : p
          )
        );
      } else {
        const vid = extractYoutubeId(track.url) || track.videoId;
        const newTrack: Track = {
          ...track,
          id: `fav-${Date.now()}`,
          videoId: vid || undefined,
          type: vid ? "youtube" : track.type || "audio",
        };
        setPlaylists((prev) => {
          const hasFavList = prev.some((p) => p.id === "pl-favorites");
          if (!hasFavList) {
            return [
              ...prev,
              {
                id: "pl-favorites",
                name: "Kedvencek",
                cover: track.cover,
                tracks: [newTrack],
              },
            ];
          }
          return prev.map((p) =>
            p.id === "pl-favorites"
              ? { ...p, tracks: [newTrack, ...p.tracks] }
              : p
          );
        });
      }
    },
    [isFavorite]
  );

  return (
    <MusicContext.Provider
      value={{
        playlists,
        currentTrack,
        currentPlaylistId,
        isPlaying,
        isMediaActive,
        playbackPosition,
        duration,
        volume,
        isMuted,
        isSpeaker,
        repeatMode,
        isShuffle,
        playTrack,
        togglePlay,
        pause,
        resume,
        stopPlayback,
        dismissMediaNotification,
        nextTrack,
        prevTrack,
        seekTo,
        setVolume,
        toggleMute,
        toggleSpeaker,
        toggleShuffle,
        toggleRepeat,
        createPlaylist,
        deletePlaylist,
        renamePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        toggleFavorite,
        isFavorite,
      }}
    >
      {children}

      {/* Global Background Audio Player */}
      <audio ref={audioRef} preload="auto" className="hidden" />

      {/* Global Background YouTube IFrame for seamless playing across apps */}
      {/* A YouTube iframe csak felhasznaloi Play/Resume utan johet letre.
          A default track onmagaban soha nem indithat el zenet. */}
      {isMediaActive && currentTrack?.videoId && (
        <div className="pointer-events-none fixed -bottom-96 -right-96 h-1 w-1 opacity-0 overflow-hidden">
          <iframe
            ref={ytIframeRef}
            title="NexusPhone Background Player"
            src={`https://www.youtube.com/embed/${currentTrack.videoId}?autoplay=1&enablejsapi=1&playsinline=1&controls=0&origin=${window.location.origin}`}
            allow="autoplay; encrypted-media"
            className="h-10 w-10 border-0"
          />
        </div>
      )}
    </MusicContext.Provider>
  );
}

export function useMusicStore(): MusicContextType {
  const context = useContext(MusicContext);
  if (!context) {
    throw new Error("useMusicStore must be used within a MusicProvider");
  }
  return context;
}
