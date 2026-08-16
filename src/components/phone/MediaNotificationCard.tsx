import React, { useState, useEffect, useRef } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Heart,
  Music2,
  Speaker,
  Headphones,
  Sparkles,
  Zap,
  Shuffle,
  Volume2,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useMusicStore } from "@/phone/stores/musicStore";

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

interface MediaNotificationCardProps {
  variant?: "notification" | "lockscreen";
  onOpenMusic?: () => void;
  className?: string;
}

export function MediaNotificationCard({
  variant = "notification",
  onOpenMusic,
  className = "",
}: MediaNotificationCardProps) {
  const {
    currentTrack,
    isPlaying,
    isMediaActive,
    playbackPosition,
    duration,
    isSpeaker,
    isShuffle,
    togglePlay,
    stopPlayback,
    nextTrack,
    prevTrack,
    seekTo,
    toggleFavorite,
    isFavorite,
    toggleSpeaker,
    toggleShuffle,
  } = useMusicStore();

  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubPosition, setScrubPosition] = useState<number | null>(null);
  const [heartPop, setHeartPop] = useState(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  // Equalizer spectrum bars
  const [spectrumHeights, setSpectrumHeights] = useState<number[]>([
    4, 8, 14, 20, 12, 18, 22, 16, 10, 18, 24, 15, 8, 5,
  ]);

  useEffect(() => {
    if (!isPlaying) {
      setSpectrumHeights([4, 6, 8, 10, 6, 9, 11, 8, 5, 8, 10, 7, 5, 4]);
      return;
    }
    const interval = setInterval(() => {
      setSpectrumHeights(
        Array.from({ length: 14 }, (_, i) => {
          const base = 6 + Math.sin(Date.now() / 200 + i * 0.6) * 6;
          const randomFactor = Math.random() * 12;
          return Math.max(3, Math.min(24, Math.round(base + randomFactor)));
        })
      );
    }, 120);
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Don't show media card if there is no active music session
  if (!isMediaActive || !currentTrack) return null;

  const isCurrentFav = isFavorite(currentTrack);
  const effectiveDuration = duration > 0 ? duration : 210;
  const currentPos = isScrubbing && scrubPosition !== null ? scrubPosition : playbackPosition;
  const progressPercent = Math.min(
    100,
    Math.max(0, (currentPos / (effectiveDuration || 1)) * 100)
  );

  const handleHeartClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite(currentTrack);
    setHeartPop(true);
    setTimeout(() => setHeartPop(false), 350);
  };

  const handleDismiss = (e: React.MouseEvent) => {
    e.stopPropagation();
    stopPlayback();
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!progressBarRef.current) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, clickX / rect.width));
    const targetSeconds = Math.round(percentage * effectiveDuration);
    seekTo(targetSeconds);
  };

  const isLock = variant === "lockscreen";

  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.95, height: 0, marginBottom: 0 }}
      transition={{ duration: 0.22 }}
      onClick={onOpenMusic}
      className={`relative overflow-hidden rounded-3xl transition-all cursor-pointer select-none group border ${
        isLock
          ? "bg-slate-950/75 hover:bg-slate-950/85 border-white/20 shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-2xl"
          : "bg-slate-900/90 hover:bg-slate-900/95 border-white/15 shadow-xl backdrop-blur-xl"
      } p-3.5 ${className}`}
    >
      {/* Subtle ambient gradient glow background */}
      <div className="absolute -top-10 -right-10 h-32 w-32 rounded-full bg-purple-500/20 blur-2xl pointer-events-none" />
      <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-pink-500/20 blur-2xl pointer-events-none" />

      {/* Top Header Label */}
      <div className="relative z-10 flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-tr from-purple-500 to-pink-500 shadow-sm text-white">
            <Music2 className="h-3 w-3" />
          </div>
          <span className="text-[11px] font-bold text-white tracking-wide uppercase">
            Nexus Zene
          </span>
          <span className="text-[10px] font-semibold text-pink-400/90 bg-pink-500/15 border border-pink-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
            <Sparkles className="h-2.5 w-2.5" />
            Lossless
          </span>
        </div>

        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          {/* Spatial Speaker / Private Toggle */}
          <button
            type="button"
            onClick={toggleSpeaker}
            title={isSpeaker ? "3D Térhangzás aktív" : "Fülhallgató / Privát mód"}
            className={`flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border transition-all active:scale-95 ${
              isSpeaker
                ? "bg-purple-600/30 border-purple-400/40 text-purple-200"
                : "bg-white/10 border-white/10 text-white/70 hover:text-white"
            }`}
          >
            {isSpeaker ? (
              <>
                <Speaker className="h-3 w-3 text-purple-300" />
                <span>3D Audio</span>
              </>
            ) : (
              <>
                <Headphones className="h-3 w-3 text-pink-300" />
                <span>Privát</span>
              </>
            )}
          </button>

          {/* Close / Dismiss Notification button (Stops Music & Clears Notification) */}
          <button
            type="button"
            onClick={handleDismiss}
            title="Zene leállítása és értesítés törlése"
            className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white/60 hover:text-white hover:bg-red-500/70 border border-white/10 transition-all active:scale-90"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Main Track & Controls Row */}
      <div className="relative z-10 flex items-center gap-3">
        {/* Cover Art with Neon Ring & Play Pulse */}
        <div className="relative h-14 w-14 shrink-0 rounded-2xl p-[1.5px] bg-gradient-to-tr from-cyan-400 via-pink-500 to-orange-500 shadow-[0_0_15px_rgba(236,72,153,0.3)] overflow-hidden">
          <div className="relative h-full w-full rounded-[14px] overflow-hidden bg-slate-950 flex items-center justify-center">
            {currentTrack.cover ? (
              <motion.img
                src={currentTrack.cover}
                alt={currentTrack.title}
                referrerPolicy="no-referrer"
                animate={isPlaying ? { scale: [1, 1.06, 1] } : { scale: 1 }}
                transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
                className="h-full w-full object-cover"
              />
            ) : (
              <Music2 className="h-7 w-7 text-white/60" />
            )}

            {isPlaying && (
              <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                <span className="h-2 w-2 rounded-full bg-pink-500 animate-ping" />
              </div>
            )}
          </div>
        </div>

        {/* Title, Artist & Live Spectrum */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1">
            <p className="text-[13px] font-bold text-white truncate leading-tight">
              {currentTrack.title}
            </p>
            {/* Heart Button */}
            <motion.button
              whileTap={{ scale: 0.8 }}
              type="button"
              onClick={handleHeartClick}
              className="p-1 text-white/70 hover:text-pink-400 transition-colors shrink-0"
            >
              <Heart
                className={`h-4 w-4 transition-all ${
                  isCurrentFav ? "fill-pink-500 text-pink-500 scale-110" : "text-white/60"
                }`}
              />
            </motion.button>
          </div>

          <p className="text-[11px] font-medium text-white/70 truncate mt-0.5">
            {currentTrack.artist || "Előadó"}
          </p>

          {/* Equalizer Spectrum Mini Bars */}
          <div className="flex items-center gap-[2px] h-3.5 mt-1">
            {spectrumHeights.map((h, i) => (
              <motion.div
                key={i}
                animate={{ height: `${Math.max(2, h * 0.45)}px` }}
                transition={{ type: "spring", stiffness: 350, damping: 20 }}
                className={`w-[2.5px] rounded-full ${
                  isPlaying
                    ? "bg-gradient-to-t from-pink-500 to-purple-400"
                    : "bg-white/20"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Progress Bar */}
      <div className="relative z-10 mt-2.5 px-0.5" onClick={(e) => e.stopPropagation()}>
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
          className="group relative h-3.5 w-full flex items-center cursor-pointer"
        >
          <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden relative">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-500 via-pink-500 to-orange-400 shadow-[0_0_8px_rgba(236,72,153,0.7)]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Thumb dot */}
          <div
            className="absolute top-1/2 -translate-y-1/2 -ml-1.5 h-3 w-3 rounded-full bg-white border border-pink-400 shadow-[0_0_8px_rgba(236,72,153,0.9)] transition-transform group-hover:scale-125"
            style={{ left: `${progressPercent}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[10px] font-semibold text-white/60 -mt-0.5">
          <span>{formatTime(currentPos)}</span>
          <span>{formatTime(effectiveDuration)}</span>
        </div>
      </div>

      {/* Media Controller Buttons */}
      <div
        className="relative z-10 flex items-center justify-between mt-1 px-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Shuffle Button */}
        <motion.button
          whileTap={{ scale: 0.85 }}
          type="button"
          onClick={toggleShuffle}
          className={`p-1.5 rounded-full transition-colors ${
            isShuffle ? "text-purple-400 bg-purple-500/20" : "text-white/50 hover:text-white"
          }`}
          title="Véletlenszerű lejátszás"
        >
          <Shuffle className="h-3.5 w-3.5" />
        </motion.button>

        {/* Previous Track */}
        <motion.button
          whileTap={{ scale: 0.85 }}
          type="button"
          onClick={prevTrack}
          className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-all"
          title="Előző szám"
        >
          <SkipBack className="h-4 w-4 fill-current" />
        </motion.button>

        {/* Big Glow Play / Pause Button */}
        <motion.button
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.92 }}
          type="button"
          onClick={togglePlay}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-r from-purple-600 via-pink-600 to-orange-500 text-white shadow-[0_0_20px_rgba(236,72,153,0.6)] active:scale-95 transition-all"
          title={isPlaying ? "Szünet" : "Lejátszás"}
        >
          {isPlaying ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="h-5 w-5 fill-current translate-x-0.5" />
          )}
        </motion.button>

        {/* Next Track */}
        <motion.button
          whileTap={{ scale: 0.85 }}
          type="button"
          onClick={nextTrack}
          className="flex h-8 w-8 items-center justify-center rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-all"
          title="Következő szám"
        >
          <SkipForward className="h-4 w-4 fill-current" />
        </motion.button>

        {/* Lossless Indicator / Open App shortcut */}
        <button
          type="button"
          onClick={onOpenMusic}
          className="p-1.5 text-white/50 hover:text-pink-300 transition-colors"
          title="Megnyitás a Zene alkalmazásban"
        >
          <Zap className="h-3.5 w-3.5 text-amber-400 fill-amber-400/80" />
        </button>
      </div>
    </motion.div>
  );
}
