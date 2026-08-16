import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Heart,
  MessageCircle,
  Share2,
  Gift,
  Music,
  ChevronUp,
  ChevronDown,
  CheckCircle2,
  Send,
  X,
  Sparkles,
} from "lucide-react";
import { useInstaSnapStore, type InstaSnapPost } from "@/phone/stores/instasnapStore";
import { useBankStore } from "@/phone/stores/bankStore";

export function ReelsTab() {
  const { posts, toggleLikePost, addComment, currentUser } = useInstaSnapStore();
  const { balance, transfer } = useBankStore();

  const reelPosts = posts.filter((p) => p.mediaType === "reel" || p.mediaType === "video" || p.tags.includes("#DriftLife") || p.id === "post_2" || p.id === "post_1");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState("");
  const [doubleTapHeart, setDoubleTapHeart] = useState(false);
  const [tipSuccess, setTipSuccess] = useState(false);

  const currentReel = reelPosts[currentIndex] || posts[0];

  const handleNext = () => {
    if (currentIndex < reelPosts.length - 1) {
      setCurrentIndex((i) => i + 1);
    } else {
      setCurrentIndex(0);
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
    } else {
      setCurrentIndex(reelPosts.length - 1);
    }
  };

  const handleDoubleTap = () => {
    if (!currentReel.isLiked) {
      toggleLikePost(currentReel.id);
    }
    setDoubleTapHeart(true);
    setTimeout(() => setDoubleTapHeart(false), 700);
  };

  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    addComment(currentReel.id, commentText.trim());
    setCommentText("");
  };

  const handleTip = () => {
    if (balance < 100) {
      alert("Nincs elegendő pénz a számládon! ($100 szükséges)");
      return;
    }
    transfer("0000-REELS", 100, `Reels borravaló (@${currentReel.author.username})`);
    setTipSuccess(true);
    setTimeout(() => setTipSuccess(false), 2500);
  };

  if (!currentReel) return null;

  return (
    <div className="relative flex-1 w-full h-full overflow-hidden bg-black text-white select-none">
      {/* Reel Media (Image / Video Loop simulation) */}
      <div
        onDoubleClick={handleDoubleTap}
        className="relative w-full h-full flex items-center justify-center overflow-hidden cursor-pointer"
      >
        <img
          src={currentReel.mediaUrls[0]}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />

        {/* Ambient Dark Gradient Overlays */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/85 pointer-events-none" />

        {/* Big Heart animation on double tap */}
        <AnimatePresence>
          {doubleTapHeart && (
            <motion.div
              initial={{ scale: 0, opacity: 0.9 }}
              animate={{ scale: [0, 1.3, 1], opacity: 1 }}
              exit={{ scale: 1.5, opacity: 0 }}
              transition={{ duration: 0.5 }}
              className="absolute z-30 pointer-events-none"
            >
              <Heart className="h-28 w-28 text-pink-500 fill-pink-500 drop-shadow-[0_0_30px_rgba(236,72,153,0.9)]" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tip Success Alert */}
        <AnimatePresence>
          {tipSuccess && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="absolute top-16 z-40 px-4 py-2 rounded-full bg-gradient-to-r from-yellow-500 to-pink-500 text-white text-xs font-bold shadow-2xl backdrop-blur-md flex items-center gap-1.5"
            >
              <Sparkles className="h-4 w-4 text-yellow-200 animate-spin" />
              <span>$100 Borravaló sikeresen elküldve a készítőnek!</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Up / Down Reel Navigation Arrows */}
      <div className="absolute top-3 right-3 z-30 flex items-center gap-1">
        <button
          type="button"
          onClick={handlePrev}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-white/80 hover:bg-black/60 hover:text-white backdrop-blur-md transition-all active:scale-90"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleNext}
          className="flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-white/80 hover:bg-black/60 hover:text-white backdrop-blur-md transition-all active:scale-90"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>

      {/* Right Side Actions Bar */}
      <div className="absolute right-3 bottom-14 z-30 flex flex-col items-center gap-3.5">
        {/* Author Avatar with Follow Plus */}
        <div className="relative">
          <div className="h-10 w-10 rounded-full p-[1.5px] bg-gradient-to-tr from-pink-500 to-purple-600 shadow-md">
            <img
              src={currentReel.author.avatar}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full rounded-full object-cover border border-black"
            />
          </div>
        </div>

        {/* Like Button */}
        <motion.button
          whileTap={{ scale: 0.75 }}
          type="button"
          onClick={() => toggleLikePost(currentReel.id)}
          className="flex flex-col items-center gap-0.5 group"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/40 backdrop-blur-md group-hover:bg-black/60 transition-all">
            <Heart
              className={`h-5 w-5 transition-all ${
                currentReel.isLiked
                  ? "text-pink-500 fill-pink-500 scale-110"
                  : "text-white"
              }`}
            />
          </div>
          <span className="text-[10px] font-bold text-white drop-shadow">
            {currentReel.likesCount}
          </span>
        </motion.button>

        {/* Comment Button */}
        <button
          type="button"
          onClick={() => setShowComments(true)}
          className="flex flex-col items-center gap-0.5 group"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/40 backdrop-blur-md group-hover:bg-black/60 transition-all">
            <MessageCircle className="h-5 w-5 text-white" />
          </div>
          <span className="text-[10px] font-bold text-white drop-shadow">
            {currentReel.commentsCount}
          </span>
        </button>

        {/* Tip / Donate to Creator */}
        <motion.button
          whileTap={{ scale: 0.8 }}
          type="button"
          onClick={handleTip}
          className="flex flex-col items-center gap-0.5 group"
          title="Borravaló küldése a készítőnek ($100)"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-yellow-500 to-amber-600 text-white shadow-lg group-hover:scale-110 transition-all">
            <Gift className="h-4 w-4" />
          </div>
          <span className="text-[10px] font-extrabold text-yellow-300 drop-shadow">
            $100
          </span>
        </motion.button>

        {/* Spinning Music Vinyl */}
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 5, repeat: Infinity, ease: "linear" }}
          className="h-9 w-9 rounded-full bg-slate-900 border-2 border-white/40 p-1 flex items-center justify-center shadow-lg"
        >
          <div className="h-4 w-4 rounded-full bg-pink-500 flex items-center justify-center">
            <Music className="h-2.5 w-2.5 text-white" />
          </div>
        </motion.div>
      </div>

      {/* Bottom Info Overlay */}
      <div className="absolute left-3 right-16 bottom-3 z-20 space-y-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-white drop-shadow-md">
            {currentReel.author.name}
          </span>
          <span className="text-[11px] text-white/70">
            {currentReel.author.handle}
          </span>
          {currentReel.author.verified && (
            <CheckCircle2
              className={`h-3 w-3 ${
                currentReel.author.isBusiness
                  ? "text-amber-400 fill-amber-400/20"
                  : "text-sky-400 fill-sky-400/20"
              }`}
            />
          )}
        </div>

        <p className="text-xs text-white/90 leading-snug line-clamp-2 drop-shadow">
          {currentReel.caption}
        </p>

        {/* Audio Track marquee */}
        <div className="flex items-center gap-1.5 text-[10px] text-white/80 font-medium">
          <Music className="h-3 w-3 text-pink-400 shrink-0" />
          <span className="truncate max-w-[170px]">
            {currentReel.audioTitle || "Original Audio"} · {currentReel.audioArtist || currentReel.author.username}
          </span>
        </div>
      </div>

      {/* Comments Drawer */}
      <AnimatePresence>
        {showComments && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="absolute inset-x-0 bottom-0 z-40 h-[60%] bg-slate-900/95 border-t border-white/20 rounded-t-3xl p-3 flex flex-col shadow-2xl backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="text-xs font-bold text-white">
                Hozzászólások ({currentReel.comments.length})
              </span>
              <button
                type="button"
                onClick={() => setShowComments(false)}
                className="p-1 text-white/60 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Comment List */}
            <div className="flex-1 overflow-y-auto py-2 space-y-2.5 scrollbar-none">
              {currentReel.comments.length === 0 ? (
                <p className="text-center text-xs text-white/40 pt-6">
                  Még nincsenek hozzászólások. Légy te az első!
                </p>
              ) : (
                currentReel.comments.map((c) => (
                  <div key={c.id} className="flex items-start gap-2 text-xs">
                    <img
                      src={c.author.avatar}
                      alt=""
                      className="h-6 w-6 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <span className="font-bold text-white text-[11px]">
                          {c.author.username}
                        </span>
                        <span className="text-[10px] text-white/40">{c.timestamp}</span>
                      </div>
                      <p className="text-[11px] text-white/80 leading-tight mt-0.5">
                        {c.text}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Add Comment Input */}
            <form onSubmit={handleSendComment} className="pt-2 flex items-center gap-2">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Hozzászólás hozzáadása..."
                className="flex-1 h-9 px-3.5 rounded-full bg-white/10 border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-pink-500"
              />
              <button
                type="submit"
                className="h-9 px-3 rounded-full bg-pink-600 text-white text-xs font-bold active:scale-95"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
