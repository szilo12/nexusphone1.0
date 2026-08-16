import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Heart,
  Send,
  MapPin,
  Sparkles,
  Share2,
  CheckCircle2,
  EyeOff,
} from "lucide-react";
import { useInstaSnapStore, type InstaSnapStory, type StoryFilter } from "@/phone/stores/instasnapStore";

const FILTER_CLASSES: Record<StoryFilter, string> = {
  normal: "",
  vintage: "sepia-[0.35] contrast-[1.1] brightness-[0.95] saturate-[1.2]",
  cyber: "hue-rotate-[180deg] contrast-[1.25] saturate-[1.4]",
  warm: "sepia-[0.2] saturate-[1.3] brightness-[1.05]",
  neon: "contrast-[1.3] saturate-[1.6] brightness-[1.1]",
  noir: "grayscale contrast-[1.4] brightness-[0.9]",
  sunset: "hue-rotate-[-20deg] saturate-[1.5] contrast-[1.1]",
};

export function StoryViewerModal() {
  const {
    stories,
    activeStoryAuthorId,
    closeStoryViewer,
    likeStory,
    replyStory,
    shareStory,
  } = useInstaSnapStore();

  const authorStories = stories.filter((s) => s.userId === activeStoryAuthorId);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [showReplySent, setShowReplySent] = useState(false);
  const [showShareSent, setShowShareSent] = useState(false);
  const [heartAnim, setHeartAnim] = useState(false);

  const currentStory: InstaSnapStory | undefined = authorStories[currentIndex];

  // Reset index when author changes
  useEffect(() => {
    setCurrentIndex(0);
    setProgress(0);
  }, [activeStoryAuthorId]);

  // If no stories available for author, safely close
  useEffect(() => {
    if (activeStoryAuthorId && authorStories.length === 0) {
      closeStoryViewer();
    }
  }, [activeStoryAuthorId, authorStories.length, closeStoryViewer]);

  // Auto-progress timer (strictly updates progress number only)
  useEffect(() => {
    if (!currentStory || isPaused) return;

    const DURATION_MS = 5000; // 5 seconds per story
    const INTERVAL_MS = 50;
    const step = (INTERVAL_MS / DURATION_MS) * 100;

    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev + step >= 100) {
          return 100;
        }
        return prev + step;
      });
    }, INTERVAL_MS);

    return () => clearInterval(timer);
  }, [currentStory, isPaused]);

  // Handle advancement when progress hits 100%
  useEffect(() => {
    if (progress >= 100) {
      if (currentIndex < authorStories.length - 1) {
        setCurrentIndex((i) => i + 1);
        setProgress(0);
      } else {
        closeStoryViewer();
      }
    }
  }, [progress, currentIndex, authorStories.length, closeStoryViewer]);

  // Reset progress when index changes
  useEffect(() => {
    setProgress(0);
  }, [currentIndex]);

  if (!currentStory) return null;

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < authorStories.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      closeStoryViewer();
    }
  };

  const handleLike = () => {
    likeStory(currentStory.id);
    setHeartAnim(true);
    setTimeout(() => setHeartAnim(false), 600);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;

    replyStory(currentStory.id, replyText.trim());
    setReplyText("");
    setShowReplySent(true);
    setTimeout(() => setShowReplySent(false), 2000);
  };

  const handleShare = () => {
    shareStory(currentStory.id);
    setShowShareSent(true);
    setTimeout(() => setShowShareSent(false), 1800);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.94 }}
        transition={{ duration: 0.22 }}
        className="absolute inset-0 z-50 flex flex-col bg-black text-white select-none overflow-hidden"
        onMouseDown={() => setIsPaused(true)}
        onMouseUp={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {/* Story Progress Bars */}
        <div className="absolute top-2.5 left-3 right-3 z-30 flex items-center gap-1.5">
          {authorStories.map((s, idx) => (
            <div
              key={s.id}
              className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden backdrop-blur-sm"
            >
              <div
                className="h-full bg-white transition-all ease-linear"
                style={{
                  width:
                    idx < currentIndex
                      ? "100%"
                      : idx === currentIndex
                      ? `${progress}%`
                      : "0%",
                }}
              />
            </div>
          ))}
        </div>

        {/* Top Header */}
        <div className="absolute top-5 left-3 right-3 z-30 flex items-center justify-between mt-1">
          <div className="flex items-center gap-2.5">
            <div className="relative h-9 w-9 rounded-full p-[1.5px] bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600">
              {currentStory.anonymous ? (
                <span className="flex h-full w-full items-center justify-center rounded-full border border-purple-400/30 bg-slate-950"><EyeOff className="h-4 w-4 text-purple-300" /></span>
              ) : (
                <img
                  src={currentStory.author.avatar}
                  alt={currentStory.author.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full rounded-full object-cover border border-black"
                />
              )}
            </div>
            <div>
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-white drop-shadow-md">
                  {currentStory.author.username}
                </span>
                {currentStory.author.verified && (
                  <CheckCircle2
                    className={`h-3 w-3 ${
                      currentStory.author.isBusiness
                        ? "text-amber-400 fill-amber-400/30"
                        : "text-sky-400 fill-sky-400/30"
                    }`}
                  />
                )}
                <span className="text-[10px] text-white/70">· 2ó</span>
              </div>
              {currentStory.location && (
                <div className="flex items-center gap-0.5 text-[10px] text-white/80">
                  <MapPin className="h-2.5 w-2.5 text-pink-400" />
                  <span className="truncate max-w-[140px]">{currentStory.location}</span>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={closeStoryViewer}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white/90 hover:bg-black/60 hover:text-white backdrop-blur-md transition-all active:scale-90"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Story Media Center */}
        <div className="relative flex-1 w-full h-full overflow-hidden flex items-center justify-center bg-zinc-950">
          <img
            src={currentStory.mediaUrl}
            alt="Story"
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover ${FILTER_CLASSES[currentStory.filter] || ""}`}
          />

          {/* Vignette Overlay */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80 pointer-events-none" />

          {/* Left/Right Tap Zones for Navigation */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            className="absolute left-0 top-16 bottom-20 w-1/3 z-20 cursor-pointer"
          />
          <div
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            className="absolute right-0 top-16 bottom-20 w-1/3 z-20 cursor-pointer"
          />

          {/* Big Pop Heart on Like */}
          <AnimatePresence>
            {heartAnim && (
              <motion.div
                initial={{ scale: 0, opacity: 0.8 }}
                animate={{ scale: [0, 1.4, 1], opacity: 1 }}
                exit={{ scale: 1.8, opacity: 0 }}
                transition={{ duration: 0.5 }}
                className="absolute z-40 pointer-events-none"
              >
                <Heart className="h-24 w-24 text-pink-500 fill-pink-500 drop-shadow-[0_0_25px_rgba(236,72,153,0.9)]" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Story Caption / Sticker */}
          {currentStory.caption && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              className="absolute bottom-20 left-4 right-4 z-20 bg-black/60 backdrop-blur-md rounded-2xl p-3 border border-white/10"
            >
              <p className="text-xs font-medium text-white leading-relaxed text-center">
                {currentStory.caption}
              </p>
            </motion.div>
          )}

          {/* Sent Toast */}
          <AnimatePresence>
            {(showReplySent || showShareSent) && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute top-20 z-40 bg-pink-600/90 text-white text-xs px-3.5 py-1.5 rounded-full shadow-lg backdrop-blur-md flex items-center gap-1.5"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{showShareSent ? "Sztori megosztva!" : "Válasz elküldve!"}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Interaction Bar */}
        <div className="relative z-30 p-3 bg-gradient-to-t from-black via-black/90 to-transparent flex items-center gap-2">
          <form onSubmit={handleSendReply} className="flex-1 relative flex items-center">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Válasz ${currentStory.author.username} részére...`}
              className="w-full h-10 pl-3.5 pr-9 rounded-full bg-white/15 border border-white/20 text-xs text-white placeholder-white/50 focus:outline-none focus:border-pink-500 focus:bg-white/20 transition-all"
            />
            {replyText.trim() && (
              <button
                type="submit"
                className="absolute right-2 text-pink-400 hover:text-pink-300 p-1"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </form>

          {/* Heart Like */}
          <motion.button
            whileTap={{ scale: 0.8 }}
            type="button"
            onClick={handleLike}
            className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/15 border border-white/20 text-white hover:bg-white/25 transition-all"
          >
            <Heart
              className={`h-5 w-5 ${
                currentStory.isLiked ? "fill-pink-500 text-pink-500" : "text-white"
              }`}
            />
            {(currentStory.likesCount || 0) > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-pink-500 text-[8px] font-black text-white flex items-center justify-center">
                {currentStory.likesCount}
              </span>
            )}
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.8 }}
            type="button"
            onClick={handleShare}
            className="relative flex h-10 w-10 items-center justify-center rounded-full bg-white/15 border border-white/20 text-white hover:bg-white/25 transition-all"
            title="Sztori megosztása"
          >
            <Share2 className="h-5 w-5" />
            {(currentStory.sharesCount || 0) > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-violet-500 text-[8px] font-black text-white flex items-center justify-center">
                {currentStory.sharesCount}
              </span>
            )}
          </motion.button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
