import React, { useState, useMemo, useRef, useEffect, type FormEvent } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  Volume1,
  Plus,
  Trash2,
  Heart,
  Radio,
  ListMusic,
  Disc3,
  Search,
  Speaker,
  Headphones,
  Sparkles,
  Music2,
  Check,
  Flame,
  Layers,
  ChevronLeft,
  Zap,
  SlidersHorizontal,
  Share2,
  RadioTower,
  AudioWaveform,
  Waves,
  MoreHorizontal,
  MoreVertical,
  Menu,
  Airplay,
  Lock,
  Compass,
  ListPlus,
  Clock,
  ExternalLink,
  X,
  Sliders,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { StatusBar } from "../StatusBar";
import { NavigationBar } from "../NavigationBar";
import { useMusicStore, type Track, extractYoutubeId } from "@/phone/stores/musicStore";

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

export function MusicApp({ onBack }: { onBack: () => void }) {
  const {
    playlists,
    currentTrack,
    currentPlaylistId,
    isPlaying,
    playbackPosition,
    duration,
    volume,
    isMuted,
    isSpeaker,
    repeatMode,
    isShuffle,
    playTrack,
    togglePlay,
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
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    toggleFavorite,
    isFavorite,
  } = useMusicStore();

  const [activeTab, setActiveTab] = useState<"now" | "explore" | "playlists" | "queue">("now");
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showNewPlModal, setShowNewPlModal] = useState(false);
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showEqModal, setShowEqModal] = useState(false);
  const [activeEqPreset, setActiveEqPreset] = useState<string>("dolby");

  // Smooth scrubbing states
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubPosition, setScrubPosition] = useState<number | null>(null);
  const [heartPop, setHeartPop] = useState(false);

  // Form states for adding a song
  const [inputUrl, setInputUrl] = useState("");
  const [inputTitle, setInputTitle] = useState("");
  const [inputArtist, setInputArtist] = useState("");
  const [targetPlId, setTargetPlId] = useState<string>(playlists[0]?.id || "");
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState(false);

  // Form state for creating a playlist
  const [newPlName, setNewPlName] = useState("");

  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const selectedPlaylist = useMemo(() => {
    return playlists.find((p) => p.id === selectedPlaylistId) || null;
  }, [playlists, selectedPlaylistId]);

  const allTracks = useMemo(() => {
    const all = playlists.flatMap((p) => p.tracks);
    return Array.from(new Map(all.map((t) => [t.url, t])).values());
  }, [playlists]);

  const filteredExploreTracks = useMemo(() => {
    let result = allTracks;
    if (categoryFilter === "radios") {
      result = result.filter((t) => t.type === "audio" || t.title.toLowerCase().includes("radio"));
    } else if (categoryFilter === "phonk") {
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes("mind") ||
          t.artist?.toLowerCase().includes("phonk") ||
          t.title.toLowerCase().includes("drift") ||
          t.artist?.toLowerCase().includes("kordhell") ||
          t.artist?.toLowerCase().includes("dvrst")
      );
    } else if (categoryFilter === "lofi") {
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes("lofi") ||
          t.title.toLowerCase().includes("chill") ||
          t.title.toLowerCase().includes("vibes")
      );
    } else if (categoryFilter === "synth") {
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes("synth") ||
          t.title.toLowerCase().includes("city") ||
          t.title.toLowerCase().includes("blinding")
      );
    }

    if (!searchQuery.trim()) return result;
    const q = searchQuery.toLowerCase();
    return result.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.artist && t.artist.toLowerCase().includes(q))
    );
  }, [allTracks, searchQuery, categoryFilter]);

  const activeQueueTracks = useMemo(() => {
    if (currentPlaylistId) {
      const pl = playlists.find((p) => p.id === currentPlaylistId);
      if (pl && pl.tracks.length > 0) return pl.tracks;
    }
    return allTracks;
  }, [currentPlaylistId, playlists, allTracks]);

  const handleAddSong = (e: FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess(false);

    const cleanUrl = inputUrl.trim();
    if (!cleanUrl) {
      setFormError("Kérlek adj meg egy érvényes YouTube vagy MP3/Stream linket!");
      return;
    }

    const ytId = extractYoutubeId(cleanUrl);
    const isDirectAudio =
      cleanUrl.endsWith(".mp3") ||
      cleanUrl.includes("radio") ||
      cleanUrl.includes("stream") ||
      cleanUrl.includes("icecast");

    if (!ytId && !isDirectAudio && !cleanUrl.startsWith("http")) {
      setFormError("Érvénytelen URL! Adj meg egy YouTube vagy közvetlen audio linket.");
      return;
    }

    const title = inputTitle.trim() || (ytId ? "YouTube Zene" : "Audio Szám");
    const artist = inputArtist.trim() || (ytId ? "YouTube Előadó" : "Internetes Adás");

    const plId = targetPlId || playlists[0]?.id;
    if (!plId) {
      setFormError("Nincs kiválasztva lejátszási lista!");
      return;
    }

    addTrackToPlaylist(plId, {
      title,
      artist,
      url: cleanUrl,
      videoId: ytId || undefined,
      type: ytId ? "youtube" : "audio",
      cover: ytId
        ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
        : "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=300&auto=format&fit=crop&q=80",
    });

    setInputUrl("");
    setInputTitle("");
    setInputArtist("");
    setFormSuccess(true);
    setTimeout(() => {
      setFormSuccess(false);
      setShowAddModal(false);
    }, 1000);
  };

  const handleCreatePlaylist = (e: FormEvent) => {
    e.preventDefault();
    if (!newPlName.trim()) return;
    const newId = createPlaylist(newPlName.trim());
    setNewPlName("");
    setShowNewPlModal(false);
    setSelectedPlaylistId(newId);
    setActiveTab("playlists");
  };

  // Ultra-smooth progress percentage computation
  const currentPos = isScrubbing && scrubPosition !== null ? scrubPosition : playbackPosition;
  const effectiveDuration = duration > 0 ? duration : 210;
  const progressPercent = Math.min(100, Math.max(0, (currentPos / effectiveDuration) * 100));

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!progressBarRef.current || effectiveDuration <= 0) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const fraction = Math.max(0, Math.min(1, clickX / rect.width));
    const targetSeconds = fraction * effectiveDuration;
    seekTo(targetSeconds);
  };

  const handleHeartClick = () => {
    if (!currentTrack) return;
    setHeartPop(true);
    toggleFavorite(currentTrack);
    setTimeout(() => setHeartPop(false), 500);
  };

  // 32 Frequency spectrum heights with dynamic responsive oscillation
  const [spectrumHeights, setSpectrumHeights] = useState<number[]>([
    2, 4, 3, 5, 8, 12, 18, 26, 32, 28, 36, 24, 30, 22, 16, 20, 25, 34, 28, 20, 15, 18, 12, 8, 5, 4, 3, 2, 2, 2, 2, 2
  ]);

  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      setSpectrumHeights((prev) =>
        prev.map((val, idx) => {
          // Center bars fluctuate higher than side bars
          const distFromCenter = Math.abs(idx - 15) / 16;
          const maxH = Math.max(6, Math.floor(38 * (1 - distFromCenter * 0.75)));
          const minH = Math.max(2, Math.floor(maxH * 0.2));
          return Math.floor(Math.random() * (maxH - minH + 1)) + minH;
        })
      );
    }, 140);
    return () => clearInterval(interval);
  }, [isPlaying]);

  const isCurrentFavorite = currentTrack ? isFavorite(currentTrack) : false;

  return (
    <div id="nexus-music-app" className="relative flex h-full w-full flex-col overflow-hidden bg-[#0a0c16] text-slate-100 select-none font-sans">
      {/* Dynamic Animated Ambient Glow Backgrounds */}
      <motion.div
        animate={{
          scale: isPlaying ? [1, 1.3, 1.1, 1] : 1,
          x: isPlaying ? [0, 20, -15, 0] : 0,
          opacity: isPlaying ? [0.4, 0.65, 0.4] : 0.22,
        }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        className="music-ambient music-ambient-orange pointer-events-none absolute -top-28 -left-20 h-96 w-96 rounded-full"
        style={{
          backgroundImage: `radial-gradient(circle, #f97316 0%, #ec4899 60%, transparent 100%)`,
        }}
      />
      <motion.div
        animate={{
          scale: isPlaying ? [1, 1.35, 1] : 1,
          x: isPlaying ? [0, -30, 0] : 0,
          opacity: isPlaying ? [0.35, 0.6, 0.35] : 0.18,
        }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        className="music-ambient music-ambient-blue pointer-events-none absolute top-1/3 -right-24 h-96 w-96 rounded-full"
        style={{
          backgroundImage: `radial-gradient(circle, #8b5cf6 0%, #3b82f6 70%, transparent 100%)`,
        }}
      />
      <motion.div
        animate={{
          scale: isPlaying ? [1, 1.25, 1] : 1,
          opacity: isPlaying ? [0.3, 0.5, 0.3] : 0.15,
        }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        className="music-ambient music-ambient-purple pointer-events-none absolute -bottom-16 left-1/4 h-80 w-80 rounded-full"
        style={{
          backgroundImage: `radial-gradient(circle, #ec4899 0%, #a855f7 60%, transparent 100%)`,
        }}
      />

      {/* Top Phone Status Bar */}
      <div className="relative z-30">
        <StatusBar />
      </div>

      {/* Header matching exact screenshot */}
      <div className="relative z-30 flex items-center justify-between px-4 pt-1 pb-2">
        <div className="flex items-center gap-3">
          <motion.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#181c2f]/90 border border-white/10 text-white/90 shadow-md hover:bg-white/15 transition-all"
            title="Vissza a kezdőképernyőre"
          >
            <ChevronLeft className="h-5 w-5" />
          </motion.button>

          <div>
            <h1 className="text-base font-extrabold tracking-tight text-white flex items-center gap-1.5 leading-none">
              <span>Nexus</span>
              <span className="bg-gradient-to-r from-red-500 via-rose-500 to-orange-400 bg-clip-text text-transparent font-black">
                Music
              </span>
            </h1>
            <p className="text-[10px] text-white/50 font-medium tracking-wide mt-0.5">
              Lossless Audio • Dolby Atmos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <motion.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() => {
              toggleSpeaker();
            }}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${
              isSpeaker
                ? "bg-orange-500/30 text-orange-300 border border-orange-500/60 shadow-[0_0_12px_rgba(249,115,22,0.4)]"
                : "bg-[#181c2f]/80 border border-white/10 text-white/70 hover:text-white"
            }`}
            title="Airplay / FiveM 3D Hangszóró"
          >
            <Airplay className="h-4 w-4" />
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.92 }}
            type="button"
            onClick={() => setShowOptionsMenu(!showOptionsMenu)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#181c2f]/80 border border-white/10 text-white/70 hover:text-white transition-all"
            title="További lehetőségek"
          >
            <MoreVertical className="h-4 w-4" />
          </motion.button>
        </div>
      </div>

      {/* Options Dropdown Menu */}
      <AnimatePresence>
        {showOptionsMenu && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
            className="absolute top-20 right-4 z-50 w-56 rounded-2xl bg-[#141829]/95 backdrop-blur-2xl border border-white/15 p-2 shadow-2xl space-y-1"
          >
            <button
              type="button"
              onClick={() => {
                setShowOptionsMenu(false);
                setShowAddModal(true);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-semibold text-white/90 hover:bg-white/10 rounded-xl transition-colors"
            >
              <ListPlus className="h-4 w-4 text-orange-400" />
              <span>Egyedi zene / Link hozzáadása</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowOptionsMenu(false);
                setShowEqModal(true);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-semibold text-white/90 hover:bg-white/10 rounded-xl transition-colors"
            >
              <Sliders className="h-4 w-4 text-purple-400" />
              <span>Equalizer & Dolby Profil</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowOptionsMenu(false);
                toggleSpeaker();
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-semibold text-white/90 hover:bg-white/10 rounded-xl transition-colors"
            >
              <Speaker className="h-4 w-4 text-cyan-400" />
              <span>{isSpeaker ? "Váltás Privát módra" : "Váltás 3D Hangszóróra"}</span>
            </button>
            <div className="h-px bg-white/10 my-1" />
            <button
              type="button"
              onClick={() => {
                setShowOptionsMenu(false);
                setShowNewPlModal(true);
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-semibold text-white/90 hover:bg-white/10 rounded-xl transition-colors"
            >
              <Plus className="h-4 w-4 text-pink-400" />
              <span>Új Lejátszási Lista</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modern Capsule Tabs Pill Bar */}
      <div className="relative z-20 px-4 py-1.5">
        <div className="flex items-center justify-between p-1 rounded-full bg-[#121629]/90 border border-white/10 backdrop-blur-xl shadow-inner">
          <button
            type="button"
            onClick={() => {
              setSelectedPlaylistId(null);
              setActiveTab("now");
            }}
            className={`relative flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold transition-all ${
              activeTab === "now" && !selectedPlaylistId
                ? "bg-gradient-to-r from-purple-600 via-pink-500 to-orange-500 text-white shadow-[0_0_15px_rgba(236,72,153,0.45)]"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Waves className="h-3.5 w-3.5" />
            <span>Most szól</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedPlaylistId(null);
              setActiveTab("explore");
            }}
            className={`relative flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold transition-all ${
              activeTab === "explore"
                ? "bg-gradient-to-r from-purple-600 via-pink-500 to-orange-500 text-white shadow-[0_0_15px_rgba(236,72,153,0.45)]"
                : "text-white/60 hover:text-white"
            }`}
          >
            <AudioWaveform className="h-3.5 w-3.5 opacity-80" />
            <span>Felfedezés</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("playlists");
            }}
            className={`relative flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold transition-all ${
              activeTab === "playlists" || selectedPlaylistId
                ? "bg-gradient-to-r from-purple-600 via-pink-500 to-orange-500 text-white shadow-[0_0_15px_rgba(236,72,153,0.45)]"
                : "text-white/60 hover:text-white"
            }`}
          >
            <ListMusic className="h-3.5 w-3.5" />
            <span>Listák</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectedPlaylistId(null);
              setActiveTab("queue");
            }}
            className={`relative flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold transition-all ${
              activeTab === "queue"
                ? "bg-gradient-to-r from-purple-600 via-pink-500 to-orange-500 text-white shadow-[0_0_15px_rgba(236,72,153,0.45)]"
                : "text-white/60 hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>Válogatás</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 pb-4 pt-1 scrollbar-none flex flex-col justify-between">
        {/* ================= TAB 1: NOW PLAYING (EXACT SCREENSHOT MATCH) ================= */}
        {activeTab === "now" && !selectedPlaylistId && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25 }}
            className="flex flex-col flex-1 justify-between gap-3 min-h-0"
          >
            {/* Album Artwork with Multi-Color Neon Glowing Rim */}
            <div className="relative mx-auto w-full max-w-[340px] aspect-square rounded-[28px] p-[2.5px] bg-gradient-to-tr from-cyan-400 via-pink-500 to-orange-500 shadow-[0_0_30px_rgba(236,72,153,0.35),0_0_60px_rgba(59,130,246,0.2)]">
              <div className="relative h-full w-full rounded-[26px] overflow-hidden bg-[#111424] flex items-center justify-center">
                {currentTrack?.cover ? (
                  <motion.img
                    src={currentTrack.cover}
                    alt={currentTrack.title}
                    referrerPolicy="no-referrer"
                    animate={isPlaying ? { scale: [1, 1.03, 1] } : { scale: 1 }}
                    transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-purple-900/60 via-slate-900 to-rose-900 text-white">
                    <Music2 className="h-20 w-20 opacity-30 mb-2" />
                    <span className="text-xs font-semibold text-white/50">Nexus Lossless Player</span>
                  </div>
                )}

                {/* Subtle vignette over image */}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/40" />

                {/* Top Badges */}
                <div className="absolute top-3.5 inset-x-3.5 flex items-center justify-between pointer-events-none">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-black/65 backdrop-blur-md px-3 py-1 text-[10px] font-bold text-white border border-white/10 shadow-lg">
                    <span className="flex h-2 w-2 rounded-full bg-red-500 animate-pulse" />
                    <span>
                      {currentTrack?.type === "youtube" ? "YouTube Lossless" : "Nexus Lossless"}
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 rounded-full bg-black/65 backdrop-blur-md px-3 py-1 text-[10px] font-bold text-white border border-white/10 shadow-lg">
                    <Zap className="h-3 w-3 text-orange-400 fill-orange-400" />
                    <span>{isPlaying ? "Lejátszás aktív" : "Készenlét"}</span>
                  </div>
                </div>

                {/* Bottom Right Floating Heart Icon Button */}
                <motion.button
                  whileHover={{ scale: 1.12 }}
                  whileTap={{ scale: 0.88 }}
                  type="button"
                  onClick={handleHeartClick}
                  className={`absolute bottom-3.5 right-3.5 flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-xl border transition-all shadow-xl ${
                    isCurrentFavorite
                      ? "bg-purple-600/90 border-purple-400 text-pink-300 shadow-[0_0_15px_rgba(236,72,153,0.6)]"
                      : "bg-[#181c2e]/90 border-white/20 text-white/80 hover:text-white"
                  }`}
                  title="Kedvencekhez adás"
                >
                  <motion.div
                    animate={heartPop ? { scale: [1, 1.4, 1] } : { scale: 1 }}
                    transition={{ duration: 0.3 }}
                  >
                    <Heart
                      className={`h-5 w-5 ${
                        isCurrentFavorite ? "fill-pink-400 text-pink-400" : "text-white/90"
                      }`}
                    />
                  </motion.div>
                </motion.button>
              </div>
            </div>

            {/* Song Title, Artist & Options */}
            <div className="flex items-center justify-between px-1">
              <div className="min-w-0 flex-1 pr-2">
                <h2 className="text-xl font-extrabold text-white tracking-tight truncate">
                  {currentTrack?.title || "Blinding Lights"}
                </h2>
                <p className="text-sm font-medium text-slate-400 truncate mt-0.5">
                  {currentTrack?.artist || "The Weeknd"}
                </p>
              </div>

              <motion.button
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={() => setShowOptionsMenu(!showOptionsMenu)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#181c2f]/80 border border-white/10 text-white/70 hover:text-white transition-all shadow-sm"
              >
                <MoreHorizontal className="h-5 w-5" />
              </motion.button>
            </div>

            {/* Progress Slider Bar */}
            <div className="space-y-1.5 px-1">
              <div
                ref={progressBarRef}
                onClick={handleProgressClick}
                onMouseDown={() => setIsScrubbing(true)}
                onMouseUp={() => {
                  if (isScrubbing && scrubPosition !== null) {
                    seekTo(scrubPosition);
                  }
                  setIsScrubbing(false);
                  setScrubPosition(null);
                }}
                className="group relative h-4 w-full flex items-center cursor-pointer"
              >
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden relative">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-purple-500 via-pink-500 to-orange-500 shadow-[0_0_12px_rgba(249,115,22,0.6)]"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                {/* Scrubber Knob Thumb */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 -ml-2 h-4 w-4 rounded-full bg-white border-2 border-pink-400 shadow-[0_0_10px_rgba(236,72,153,0.9)] transition-transform group-hover:scale-125"
                  style={{ left: `${progressPercent}%` }}
                />
              </div>

              <div className="flex justify-between text-xs font-semibold text-slate-400 px-0.5">
                <span>{formatTime(currentPos)}</span>
                <span>{formatTime(effectiveDuration)}</span>
              </div>
            </div>

            {/* Audio Waveform / Spectrum Visualizer */}
            <div className="flex items-center justify-center gap-[3.5px] h-9 px-2">
              {spectrumHeights.map((h, i) => {
                const isEdge = i <= 3 || i >= 28;
                return isEdge ? (
                  <div
                    key={i}
                    className="h-1.5 w-1.5 rounded-full bg-purple-400/40"
                  />
                ) : (
                  <motion.div
                    key={i}
                    animate={{ height: `${h}px` }}
                    transition={{ type: "spring", stiffness: 350, damping: 20 }}
                    className="w-1.5 rounded-full bg-gradient-to-t from-purple-600 via-pink-500 to-orange-400 shadow-[0_0_6px_rgba(236,72,153,0.3)]"
                    style={{ minHeight: "3px" }}
                  />
                );
              })}
            </div>

            {/* Player Transport Controls */}
            <div className="flex items-center justify-between px-3 py-1">
              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={toggleShuffle}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition-all ${
                  isShuffle
                    ? "bg-orange-500/25 border border-orange-500/60 text-orange-400 shadow-[0_0_12px_rgba(249,115,22,0.4)]"
                    : "bg-[#181c2e]/90 border border-white/10 text-white/70 hover:text-white"
                }`}
                title="Véletlenszerű lejátszás"
              >
                <Shuffle className="h-4 w-4" />
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={prevTrack}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1b2035] border border-white/15 text-white hover:bg-white/20 transition-all shadow-md"
                title="Előző szám"
              >
                <SkipBack className="h-5 w-5 fill-current" />
              </motion.button>

              {/* Big Glowing Play/Pause Center Button */}
              <motion.button
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={togglePlay}
                className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-purple-600 via-pink-500 to-orange-500 text-white shadow-[0_0_25px_rgba(249,115,22,0.65),0_0_50px_rgba(236,72,153,0.4)] transition-all"
                title={isPlaying ? "Szüneteltetés" : "Lejátszás"}
              >
                {isPlaying ? (
                  <Pause className="h-7 w-7 fill-current" />
                ) : (
                  <Play className="h-7 w-7 fill-current translate-x-0.5" />
                )}
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={nextTrack}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1b2035] border border-white/15 text-white hover:bg-white/20 transition-all shadow-md"
                title="Következő szám"
              >
                <SkipForward className="h-5 w-5 fill-current" />
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={toggleRepeat}
                className={`flex h-11 w-11 items-center justify-center rounded-full transition-all ${
                  repeatMode !== "off"
                    ? "bg-orange-500/25 border border-orange-500/60 text-orange-400 shadow-[0_0_12px_rgba(249,115,22,0.4)]"
                    : "bg-[#181c2e]/90 border border-white/10 text-white/70 hover:text-white"
                }`}
                title={`Ismétlés: ${
                  repeatMode === "one" ? "Egy szám" : repeatMode === "all" ? "Összes szám" : "Ki"
                }`}
              >
                {repeatMode === "one" ? (
                  <Repeat1 className="h-4 w-4" />
                ) : (
                  <Repeat className="h-4 w-4" />
                )}
              </motion.button>
            </div>

            {/* Bottom Card: Volume Slider & Sound Output Mode */}
            <div className="rounded-2xl bg-[#131627]/90 border border-white/10 p-3.5 space-y-3 backdrop-blur-xl shadow-xl">
              {/* Volume Row */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={toggleMute}
                  className="text-white/70 hover:text-white transition-colors"
                  title="Némítás"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-4 w-4 text-red-400" />
                  ) : volume < 50 ? (
                    <Volume1 className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-slate-300" />
                  )}
                </button>

                <div className="relative flex-1 flex items-center h-4">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="w-full h-1.5 rounded-full bg-white/10 accent-pink-500 appearance-none cursor-pointer"
                  />
                </div>

                <span className="text-xs font-bold text-slate-400 min-w-[34px] text-right">
                  {isMuted ? "0%" : `${volume}%`}
                </span>
              </div>

              {/* Mode Selector Row matching screenshot */}
              <div className="flex items-center justify-between pt-1 border-t border-white/5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-600/30 border border-purple-500/40 text-purple-300 shadow-[0_0_10px_rgba(168,85,247,0.3)]">
                    {isSpeaker ? <Speaker className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white leading-tight">
                      {isSpeaker ? "3D Térhangzás (Kihangosító)" : "Privát Mód (Fülhallgató)"}
                    </h3>
                    <p className="text-[10px] text-white/50">
                      {isSpeaker
                        ? "Mindenki hallja a közeledben (FiveM)"
                        : "Csak te hallod a telefonon"}
                    </p>
                  </div>
                </div>

                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={toggleSpeaker}
                  className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition-all shadow-sm"
                >
                  Váltás
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}

        {/* ================= TAB 2: EXPLORE (FELFEDEZÉS) ================= */}
        {activeTab === "explore" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {/* Search Bar */}
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Keress dalt, előadót vagy műfajt..."
                className="w-full rounded-2xl bg-[#131627]/90 border border-white/10 py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-white/40 focus:border-pink-500/60 focus:outline-none backdrop-blur-xl shadow-lg"
              />
            </div>

            {/* Quick Filter Pills */}
            <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              {[
                { id: "all", label: "Összes", icon: Sparkles },
                { id: "radios", label: "Rádióadók", icon: Radio },
                { id: "phonk", label: "Phonk & Drift", icon: Flame },
                { id: "synth", label: "Synthwave", icon: Disc3 },
                { id: "lofi", label: "Lofi Beats", icon: Music2 },
              ].map((cat) => {
                const Icon = cat.icon;
                const isSelected = categoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                      isSelected
                        ? "bg-gradient-to-r from-purple-600 via-pink-500 to-orange-500 text-white shadow-md shadow-pink-500/30"
                        : "bg-[#141829] border border-white/10 text-white/70 hover:bg-white/10"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom URL Import Banner */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-orange-600/30 via-pink-600/30 to-purple-600/30 border border-white/15 p-4 shadow-xl">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 rounded-md bg-black/40 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                  <Sparkles className="h-3 w-3" /> Egyedi Zenék & Linkek
                </span>
                <h3 className="text-sm font-extrabold text-white">Játszd le saját zenéidet!</h3>
                <p className="text-[11px] text-white/75">
                  Bármilyen YouTube videó vagy közvetlen audio stream URL lejátszása.
                </p>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-slate-900 shadow-md hover:bg-white/90 transition-all"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Új Zene Hozzáadása</span>
                </motion.button>
              </div>
            </div>

            {/* Track Listing */}
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white/60 px-1">
                Elérhető Számok ({filteredExploreTracks.length})
              </h3>
              <div className="space-y-1.5">
                {filteredExploreTracks.map((track) => {
                  const isCur = currentTrack?.url === track.url;
                  const isFav = isFavorite(track);

                  return (
                    <motion.div
                      key={track.url}
                      whileHover={{ scale: 1.01 }}
                      className={`flex items-center justify-between rounded-2xl p-2.5 transition-all ${
                        isCur
                          ? "bg-purple-950/40 border border-pink-500/50 shadow-[0_0_15px_rgba(236,72,153,0.25)]"
                          : "bg-[#131627]/80 border border-white/5 hover:bg-white/10"
                      }`}
                    >
                      <div
                        onClick={() => {
                          playTrack(track);
                          setActiveTab("now");
                        }}
                        className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="relative h-11 w-11 rounded-xl overflow-hidden bg-black/40 flex-shrink-0 border border-white/10">
                          {track.cover ? (
                            <img
                              src={track.cover}
                              alt={track.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-white/40">
                              <Music2 className="h-5 w-5" />
                            </div>
                          )}
                          {isCur && isPlaying && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                              <Waves className="h-5 w-5 text-pink-400 animate-pulse" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-bold truncate ${
                              isCur ? "text-pink-300 font-extrabold" : "text-white"
                            }`}
                          >
                            {track.title}
                          </p>
                          <p className="text-[10px] text-white/50 truncate">
                            {track.artist || "Nexus Zene"}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleFavorite(track)}
                          className="p-2 text-white/50 hover:text-pink-400 transition-colors"
                        >
                          <Heart
                            className={`h-4 w-4 ${
                              isFav ? "fill-pink-400 text-pink-400" : "text-white/40"
                            }`}
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (isCur) {
                              togglePlay();
                            } else {
                              playTrack(track);
                              setActiveTab("now");
                            }
                          }}
                          className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${
                            isCur && isPlaying
                              ? "bg-gradient-to-r from-pink-500 to-orange-500 text-white shadow-md shadow-pink-500/40"
                              : "bg-white/10 text-white hover:bg-white/20"
                          }`}
                        >
                          {isCur && isPlaying ? (
                            <Pause className="h-3.5 w-3.5 fill-current" />
                          ) : (
                            <Play className="h-3.5 w-3.5 fill-current translate-x-0.5" />
                          )}
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* ================= TAB 3: PLAYLISTS (LISTÁK) ================= */}
        {(activeTab === "playlists" || selectedPlaylistId) && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {selectedPlaylist ? (
              /* Single Playlist View */
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setSelectedPlaylistId(null)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-pink-400 hover:text-pink-300 transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Vissza a listákhoz</span>
                </button>

                <div className="flex items-center gap-3.5 rounded-2xl bg-[#131627]/90 border border-white/10 p-3.5 backdrop-blur-xl shadow-xl">
                  <div className="h-16 w-16 rounded-xl overflow-hidden bg-black/40 flex-shrink-0 border border-white/10 shadow-lg">
                    {selectedPlaylist.cover ? (
                      <img
                        src={selectedPlaylist.cover}
                        alt={selectedPlaylist.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-white/40">
                        <ListMusic className="h-6 w-6" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-extrabold text-white truncate">
                      {selectedPlaylist.name}
                    </h3>
                    <p className="text-xs text-white/50">{selectedPlaylist.tracks.length} zeneszám</p>
                    <div className="mt-2 flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedPlaylist.tracks.length > 0) {
                            playTrack(selectedPlaylist.tracks[0], selectedPlaylist.id);
                            setActiveTab("now");
                          }
                        }}
                        disabled={selectedPlaylist.tracks.length === 0}
                        className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-pink-500 to-orange-500 px-3.5 py-1 text-xs font-bold text-white shadow-md hover:brightness-110 disabled:opacity-50"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Lejátszás</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTargetPlId(selectedPlaylist.id);
                          setShowAddModal(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/20"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Hozzáadás</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {selectedPlaylist.tracks.map((track) => {
                    const isCur = currentTrack?.url === track.url;
                    return (
                      <div
                        key={track.id}
                        className={`flex items-center justify-between rounded-xl p-2.5 ${
                          isCur
                            ? "bg-purple-950/40 border border-pink-500/50"
                            : "bg-[#131627]/60 border border-white/5 hover:bg-white/10"
                        }`}
                      >
                        <div
                          onClick={() => {
                            playTrack(track, selectedPlaylist.id);
                            setActiveTab("now");
                          }}
                          className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="h-10 w-10 rounded-lg overflow-hidden bg-black/40 flex-shrink-0">
                            {track.cover ? (
                              <img
                                src={track.cover}
                                alt={track.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-white/40">
                                <Music2 className="h-4 w-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-xs font-bold truncate ${
                                isCur ? "text-pink-300 font-extrabold" : "text-white"
                              }`}
                            >
                              {track.title}
                            </p>
                            <p className="text-[10px] text-white/50 truncate">
                              {track.artist || "Nexus Zene"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => removeTrackFromPlaylist(selectedPlaylist.id, track.id)}
                            className="p-2 text-white/40 hover:text-red-400 transition-colors"
                            title="Törlés a listából"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* All Playlists Grid */
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-white/60">
                    Lejátszási Listák ({playlists.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowNewPlModal(true)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-pink-400 hover:text-pink-300"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Új lista</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {playlists.map((pl) => (
                    <motion.div
                      key={pl.id}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => setSelectedPlaylistId(pl.id)}
                      className="group cursor-pointer rounded-2xl bg-[#131627]/90 border border-white/10 p-3 backdrop-blur-xl shadow-lg transition-all hover:border-pink-500/50"
                    >
                      <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-black/40 mb-2.5 border border-white/5">
                        {pl.cover ? (
                          <img
                            src={pl.cover}
                            alt={pl.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-white/30">
                            <ListMusic className="h-8 w-8" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-80" />
                        <span className="absolute bottom-2 left-2 text-[10px] font-bold text-white bg-black/50 px-2 py-0.5 rounded-md backdrop-blur-md">
                          {pl.tracks.length} szám
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-white truncate">{pl.name}</h4>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* ================= TAB 4: QUEUE (VÁLOGATÁS / VÁRÓLISTA) ================= */}
        {activeTab === "queue" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-3"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-white/60">
                Aktuális Várólista ({activeQueueTracks.length})
              </h3>
              <span className="text-[10px] text-pink-400 font-semibold">Folyamatos Lejátszás</span>
            </div>

            <div className="space-y-1.5">
              {activeQueueTracks.map((track, idx) => {
                const isCur = currentTrack?.url === track.url;
                return (
                  <div
                    key={`${track.url}-${idx}`}
                    onClick={() => playTrack(track)}
                    className={`flex items-center justify-between rounded-xl p-2.5 cursor-pointer transition-all ${
                      isCur
                        ? "bg-purple-950/40 border border-pink-500/50 shadow-[0_0_12px_rgba(236,72,153,0.3)]"
                        : "bg-[#131627]/70 border border-white/5 hover:bg-white/10"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-xs font-bold text-white/40 w-4 text-center">
                        {idx + 1}
                      </span>
                      <div className="h-9 w-9 rounded-lg overflow-hidden bg-black/40 flex-shrink-0">
                        {track.cover ? (
                          <img
                            src={track.cover}
                            alt={track.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-white/30">
                            <Music2 className="h-4 w-4" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs font-bold truncate ${
                            isCur ? "text-pink-300 font-extrabold" : "text-white"
                          }`}
                        >
                          {track.title}
                        </p>
                        <p className="text-[10px] text-white/50 truncate">
                          {track.artist || "Nexus Zene"}
                        </p>
                      </div>
                    </div>

                    {isCur && isPlaying && (
                      <Waves className="h-4 w-4 text-pink-400 animate-pulse" />
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </div>

      {/* MODAL 1: ADD CUSTOM SONG */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm rounded-3xl bg-[#131627] border border-white/15 p-5 shadow-2xl space-y-4 text-slate-100"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                  <Plus className="h-4 w-4 text-pink-400" />
                  <span>Új Zene Hozzáadása</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-full p-1.5 text-white/50 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleAddSong} className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-white/70 block mb-1">
                    YouTube vagy Audio / Rádió Stream URL *
                  </label>
                  <input
                    type="text"
                    value={inputUrl}
                    onChange={(e) => setInputUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=... vagy .mp3 link"
                    className="w-full rounded-xl bg-black/50 border border-white/10 px-3 py-2 text-xs text-white focus:border-pink-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-white/70 block mb-1">
                    Szám Címe (Opcionális)
                  </label>
                  <input
                    type="text"
                    value={inputTitle}
                    onChange={(e) => setInputTitle(e.target.value)}
                    placeholder="Pl. The Weeknd - Blinding Lights"
                    className="w-full rounded-xl bg-black/50 border border-white/10 px-3 py-2 text-xs text-white focus:border-pink-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-white/70 block mb-1">
                    Előadó (Opcionális)
                  </label>
                  <input
                    type="text"
                    value={inputArtist}
                    onChange={(e) => setInputArtist(e.target.value)}
                    placeholder="Pl. The Weeknd"
                    className="w-full rounded-xl bg-black/50 border border-white/10 px-3 py-2 text-xs text-white focus:border-pink-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-white/70 block mb-1">
                    Cél Lejátszási Lista
                  </label>
                  <select
                    value={targetPlId}
                    onChange={(e) => setTargetPlId(e.target.value)}
                    className="w-full rounded-xl bg-black/50 border border-white/10 px-3 py-2 text-xs text-white focus:border-pink-500 focus:outline-none"
                  >
                    {playlists.map((pl) => (
                      <option key={pl.id} value={pl.id} className="bg-slate-900 text-white">
                        {pl.name}
                      </option>
                    ))}
                  </select>
                </div>

                {formError && (
                  <p className="text-xs text-red-400 bg-red-950/40 p-2 rounded-lg border border-red-800/50">
                    {formError}
                  </p>
                )}

                {formSuccess && (
                  <p className="text-xs text-emerald-400 bg-emerald-950/40 p-2 rounded-lg border border-emerald-800/50">
                    ✓ Zene sikeresen hozzáadva!
                  </p>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="flex-1 rounded-xl bg-white/10 py-2 text-xs font-bold text-white hover:bg-white/20"
                  >
                    Mégse
                  </button>
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110"
                  >
                    Hozzáadás
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 2: CREATE PLAYLIST */}
      <AnimatePresence>
        {showNewPlModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm rounded-3xl bg-[#131627] border border-white/15 p-5 shadow-2xl space-y-4 text-slate-100"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                  <ListMusic className="h-4 w-4 text-pink-400" />
                  <span>Új Lejátszási Lista</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNewPlModal(false)}
                  className="rounded-full p-1.5 text-white/50 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleCreatePlaylist} className="space-y-3">
                <div>
                  <label className="text-[11px] font-bold text-white/70 block mb-1">
                    Lista Neve *
                  </label>
                  <input
                    type="text"
                    value={newPlName}
                    onChange={(e) => setNewPlName(e.target.value)}
                    placeholder="Pl. Los Santos Éjszakai Furikázás"
                    className="w-full rounded-xl bg-black/50 border border-white/10 px-3 py-2 text-xs text-white focus:border-pink-500 focus:outline-none"
                    required
                    autoFocus
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowNewPlModal(false)}
                    className="flex-1 rounded-xl bg-white/10 py-2 text-xs font-bold text-white hover:bg-white/20"
                  >
                    Mégse
                  </button>
                  <button
                    type="submit"
                    className="flex-1 rounded-xl bg-gradient-to-r from-pink-500 to-orange-500 py-2 text-xs font-bold text-white shadow-lg hover:brightness-110"
                  >
                    Létrehozás
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* MODAL 3: EQUALIZER & AUDIO PROFILE */}
      <AnimatePresence>
        {showEqModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm rounded-3xl bg-[#131627] border border-white/15 p-5 shadow-2xl space-y-4 text-slate-100"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                  <Sliders className="h-4 w-4 text-purple-400" />
                  <span>Equalizer & Dolby Atmos</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowEqModal(false)}
                  className="rounded-full p-1.5 text-white/50 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-2.5">
                {[
                  { id: "dolby", name: "Dolby Atmos Cinema", desc: "Többirányú 3D térhangzás és dinamikus mélyek" },
                  { id: "bass", name: "Bass Boost & Phonk", desc: "Kiemelt szub-basszus és feszes ritmusok" },
                  { id: "vocal", name: "Vocal Clarity", desc: "Tiszta énekhangok podcastokhoz és rádiókhoz" },
                  { id: "flat", name: "Studio Lossless Flat", desc: "Professzionális, semleges referencia profil" },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setActiveEqPreset(preset.id)}
                    className={`flex w-full items-start justify-between rounded-xl p-3 text-left transition-all ${
                      activeEqPreset === preset.id
                        ? "bg-purple-950/60 border border-purple-500 text-white shadow-[0_0_15px_rgba(168,85,247,0.3)]"
                        : "bg-black/40 border border-white/5 text-white/70 hover:bg-white/10"
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-white">{preset.name}</p>
                      <p className="text-[10px] text-white/50">{preset.desc}</p>
                    </div>
                    {activeEqPreset === preset.id && (
                      <Check className="h-4 w-4 text-pink-400 mt-0.5" />
                    )}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setShowEqModal(false)}
                className="w-full rounded-xl bg-gradient-to-r from-purple-600 to-pink-500 py-2 text-xs font-bold text-white shadow-lg"
              >
                Beállítások Mentése
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Phone Bottom Navigation Bar (Back, Home, App Switcher) */}
      <NavigationBar onBack={onBack} />
    </div>
  );
}
