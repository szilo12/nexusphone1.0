import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  Heart,
  Send,
  Gift,
  Users,
  Radio,
  Sparkles,
  Coffee,
  Flame,
  Diamond,
  Car,
  CheckCircle2,
  WalletCards,
  ArrowUpRight,
  AlertTriangle,
} from "lucide-react";
import { useInstaSnapStore, type InstaSnapLive } from "@/phone/stores/instasnapStore";

const TIP_GIFTS = [
  { id: "coffee", name: "☕ Kávé", price: 50, icon: Coffee, color: "from-amber-600 to-orange-500" },
  { id: "nitro", name: "🚀 Super Nitro", price: 250, icon: Flame, color: "from-orange-500 to-red-600" },
  { id: "vip_drink", name: "🍸 VIP Pezsgő", price: 500, icon: Sparkles, color: "from-purple-500 to-pink-500" },
  { id: "diamond", name: "💎 Diamond Crown", price: 1000, icon: Diamond, color: "from-cyan-400 to-blue-600" },
  { id: "supercar", name: "🏎️ Hypercar Donáció", price: 5000, icon: Car, color: "from-yellow-400 to-amber-600" },
];

export function LiveStreamModal() {
  const {
    lives,
    activeLiveId,
    leaveLive,
    sendLiveComment,
    sendLiveTip,
    currentUser,
    endOwnLive,
    walletBalance,
    liveBankBalance,
    topUpLiveWallet,
  } = useInstaSnapStore();

  const activeLive: InstaSnapLive | undefined = lives.find((l) => l.id === activeLiveId);
  const [commentText, setCommentText] = useState("");
  const [showGiftSheet, setShowGiftSheet] = useState(false);
  const [showTopUp, setShowTopUp] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState(1000);
  const [topUpPending, setTopUpPending] = useState(false);
  const [floatingHearts, setFloatingHearts] = useState<{ id: number; x: number; color: string }[]>([]);
  const [recentTipAlert, setRecentTipAlert] = useState<{ user: string; amount: number; gift: string } | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Auto scroll chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [activeLive?.chatMessages]);

  if (!activeLive) return null;

  const isOwnStream = activeLive.streamer.id === currentUser.id;

  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    sendLiveComment(activeLive.id, commentText.trim());
    setCommentText("");
  };

  const handleTapHeart = () => {
    const newHeart = {
      id: Date.now() + Math.random(),
      x: Math.random() * 40 - 20,
      color: ["#ec4899", "#f43f5e", "#a855f7", "#38bdf8", "#fbbf24"][Math.floor(Math.random() * 5)],
    };
    setFloatingHearts((prev) => [...prev.slice(-15), newHeart]);
  };

  const handleSendTip = async (gift: (typeof TIP_GIFTS)[0]) => {
    if (walletBalance < gift.price) {
      setShowTopUp(true);
      return;
    }
    const ok = await sendLiveTip(activeLive.id, gift.price, gift.name);
    if (ok) {
      setShowGiftSheet(false);
      setRecentTipAlert({
        user: currentUser.name,
        amount: gift.price,
        gift: gift.name,
      });
      setTimeout(() => setRecentTipAlert(null), 3500);
    }
  };

  const handleTopUp = async () => {
    if (topUpPending) return;
    setTopUpPending(true);
    const ok = await topUpLiveWallet(topUpAmount);
    setTopUpPending(false);
    if (ok) setShowTopUp(false);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: "100%" }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: "100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 280 }}
        className="absolute inset-0 z-50 flex flex-col bg-slate-950 text-white select-none overflow-hidden"
      >
        {/* Background Live Simulation with Ambient Video Atmosphere */}
        <div className="absolute inset-0 bg-gradient-to-b from-indigo-950 via-slate-900 to-black overflow-hidden">
          {/* Animated Background Gradients simulating camera stream */}
          <motion.div
            animate={{
              scale: [1, 1.15, 1],
              rotate: [0, 4, 0],
              opacity: [0.35, 0.55, 0.35],
            }}
            transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-1/4 -left-1/4 w-[150%] h-[150%] bg-[radial-gradient(circle,rgba(236,72,153,0.35)_0%,rgba(99,102,241,0.25)_40%,transparent_70%)]"
          />

          {/* Background Streamer Avatar Image stylized */}
          <div className="absolute inset-0 flex items-center justify-center opacity-25 filter blur-lg scale-110">
            <img
              src={activeLive.streamer.avatar}
              alt=""
              className="w-full h-full object-cover"
            />
          </div>

          {/* Vignette */}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/70" />
        </div>

        {/* Top Live Header */}
        <div className="relative z-30 p-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Streamer Avatar & Name */}
            <div className="relative h-10 w-10 rounded-full p-[2px] bg-gradient-to-tr from-pink-500 to-purple-600">
              <img
                src={activeLive.streamer.avatar}
                alt={activeLive.streamer.name}
                referrerPolicy="no-referrer"
                className="h-full w-full rounded-full object-cover border border-black"
              />
              <span className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full bg-red-500 border-2 border-black animate-pulse" />
            </div>

            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white drop-shadow">
                  {activeLive.streamer.username}
                </span>
                {activeLive.streamer.verified && (
                  <CheckCircle2 className="h-3 w-3 text-sky-400 fill-sky-400/20" />
                )}
              </div>
              <p className="text-[10px] text-white/70 max-w-[130px] truncate">
                {activeLive.title}
              </p>
            </div>
          </div>

          {/* LIVE badge & Viewers count */}
          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-600 text-[10px] font-black uppercase tracking-wider text-white shadow-lg animate-pulse">
              <Radio className="h-3 w-3" />
              <span>LIVE</span>
            </div>

            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-md border border-white/10 text-[10px] font-bold text-white/90">
              <Users className="h-3 w-3 text-cyan-400" />
              <span>{activeLive.viewersCount}</span>
            </div>

            {/* Exit / End Stream */}
            <button
              type="button"
              onClick={isOwnStream ? endOwnLive : leaveLive}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-black/50 text-white/80 hover:text-white hover:bg-black/70 backdrop-blur-md transition-all active:scale-90"
              title={isOwnStream ? "Adás befejezése" : "Kilépés"}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tip / Donation Banner Overlay */}
        <AnimatePresence>
          {recentTipAlert && (
            <motion.div
              initial={{ opacity: 0, y: -20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.9 }}
              className="relative z-30 mx-3 my-1 p-2.5 rounded-2xl bg-gradient-to-r from-yellow-500/90 via-pink-600/90 to-purple-600/90 text-white shadow-[0_0_20px_rgba(236,72,153,0.6)] backdrop-blur-md border border-white/30 flex items-center justify-between"
            >
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-white/20 flex items-center justify-center text-lg animate-bounce">
                  🎁
                </div>
                <div>
                  <p className="text-[11px] font-extrabold leading-tight">
                    {recentTipAlert.user} borravalót küldött!
                  </p>
                  <p className="text-[10px] text-white/90">
                    {recentTipAlert.gift} ·{" "}
                    <span className="font-bold text-yellow-200">
                      ${recentTipAlert.amount.toLocaleString()}
                    </span>
                  </p>
                </div>
              </div>
              <Sparkles className="h-5 w-5 text-yellow-300 animate-spin" />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stream Center Space & Floating Hearts */}
        <div
          onClick={handleTapHeart}
          className="relative flex-1 w-full overflow-hidden cursor-pointer"
        >
          {/* Floating Hearts Container */}
          <div className="absolute bottom-16 right-5 pointer-events-none z-30">
            {floatingHearts.map((h) => (
              <motion.div
                key={h.id}
                initial={{ opacity: 1, y: 0, scale: 0.7, x: h.x }}
                animate={{
                  opacity: 0,
                  y: -240,
                  scale: [0.7, 1.4, 1.1],
                  x: h.x + Math.sin(h.id) * 35,
                }}
                transition={{ duration: 2.2, ease: "easeOut" }}
                className="absolute bottom-0"
              >
                <Heart
                  className="h-7 w-7 drop-shadow-md fill-current"
                  style={{ color: h.color }}
                />
              </motion.div>
            ))}
          </div>
        </div>

        {/* Live Chat & Messages Overlay */}
        <div className="relative z-30 px-3 pb-2">
          <div
            ref={chatScrollRef}
            className="max-h-44 overflow-y-auto space-y-1.5 pr-1 instasnap-scrollbar"
          >
            {activeLive.chatMessages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className={`flex items-start gap-1.5 text-xs p-1.5 rounded-xl backdrop-blur-md ${
                  msg.isTip
                    ? "bg-gradient-to-r from-yellow-500/30 to-pink-500/30 border border-yellow-400/40 text-yellow-200"
                    : "bg-black/40 text-white/90 border border-white/5"
                }`}
              >
                <img
                  src={msg.user.avatar}
                  alt={msg.user.name}
                  referrerPolicy="no-referrer"
                  className="h-5 w-5 rounded-full object-cover shrink-0 mt-0.5 border border-white/20"
                />
                <div className="min-w-0">
                  <span className="font-bold text-[11px] text-pink-400 mr-1.5">
                    {msg.user.username}:
                  </span>
                  <span className="text-[11px] text-white/90 leading-snug">
                    {msg.text}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Bottom Action Controls */}
        <div className="relative z-30 p-2.5 bg-gradient-to-t from-black via-black/90 to-transparent flex items-center gap-2">
          {/* Chat Form */}
          <form onSubmit={handleSendComment} className="flex-1 relative flex items-center">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Írj egy kommentet az adásba..."
              className="w-full h-9 pl-3.5 pr-8 rounded-full bg-white/15 border border-white/20 text-xs text-white placeholder-white/50 focus:outline-none focus:border-pink-500 focus:bg-white/20 transition-all"
            />
            {commentText.trim() && (
              <button
                type="submit"
                className="absolute right-2 text-pink-400 hover:text-pink-300 p-1"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            )}
          </form>

          {/* Gift / Tip Drawer Trigger */}
          {!isOwnStream && <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.9 }}
            type="button"
            onClick={() => setShowGiftSheet(true)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-r from-yellow-500 to-pink-500 text-white shadow-[0_0_15px_rgba(236,72,153,0.5)] active:scale-95 transition-all"
            title="Borravaló / Ajándék küldése"
          >
            <Gift className="h-4 w-4" />
          </motion.button>}

          {/* Rapid Heart Button */}
          <motion.button
            whileTap={{ scale: 0.8 }}
            type="button"
            onClick={handleTapHeart}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 border border-white/20 text-pink-400 hover:text-pink-300 hover:bg-white/25 active:scale-90 transition-all"
            title="Szívecske küldése"
          >
            <Heart className="h-4 w-4 fill-current" />
          </motion.button>
        </div>

        {/* Tip / Gift Modal Bottom Sheet */}
        <AnimatePresence>
          {showGiftSheet && (
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="absolute bottom-0 left-0 right-0 z-40 bg-slate-900/95 border-t border-white/20 rounded-t-3xl p-4 shadow-2xl backdrop-blur-2xl"
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Gift className="h-5 w-5 text-yellow-400" />
                  <span className="text-sm font-bold text-white">Élő Borravaló & Ajándékok</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGiftSheet(false)}
                  className="p-1 text-white/60 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-3">
                <div className="p-2.5 rounded-2xl bg-gradient-to-br from-pink-500/15 to-violet-500/10 border border-pink-400/20">
                  <span className="block text-[9px] uppercase tracking-wider text-white/50">Live-egyenleg</span>
                  <span className="font-black text-sm text-pink-300">${walletBalance.toLocaleString()}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTopUp(true)}
                  className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-400/20 text-left hover:bg-emerald-500/15 transition-colors"
                >
                  <span className="block text-[9px] uppercase tracking-wider text-white/50">Feltöltés</span>
                  <span className="flex items-center gap-1 font-bold text-[11px] text-emerald-300"><ArrowUpRight className="h-3 w-3" /> Egyenleg hozzáadása</span>
                </button>
              </div>

              {/* Gift Grid */}
              <div className="grid grid-cols-3 gap-2 mb-2">
                {TIP_GIFTS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleSendTip(g)}
                    className={`relative p-2.5 rounded-2xl border flex flex-col items-center gap-1 transition-all active:scale-95 group text-center ${walletBalance >= g.price ? "bg-white/10 hover:bg-white/20 border-white/10" : "bg-white/[0.04] border-white/5 opacity-65"}`}
                  >
                    <div
                      className={`h-9 w-9 rounded-full bg-gradient-to-tr ${g.color} flex items-center justify-center text-white shadow-md group-hover:scale-110 transition-transform`}
                    >
                      <g.icon className="h-4 w-4" />
                    </div>
                    <span className="text-[11px] font-bold text-white truncate max-w-full">
                      {g.name}
                    </span>
                    <span className="text-[10px] font-extrabold text-yellow-400">
                      ${g.price}
                    </span>
                  </button>
                ))}
              </div>

              <AnimatePresence>
                {showTopUp && (
                  <motion.div
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 18 }}
                    className="absolute inset-0 rounded-t-3xl bg-slate-950/98 backdrop-blur-2xl p-4 flex flex-col"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="flex items-center gap-2 text-white font-black text-sm"><WalletCards className="h-5 w-5 text-pink-400" /> Live-egyenleg feltöltése</div>
                        <p className="text-[10px] text-white/50 mt-1">A kiválasztott összeg a bankszámládról kerül levonásra.</p>
                      </div>
                      <button type="button" onClick={() => setShowTopUp(false)} className="h-8 w-8 rounded-full bg-white/10 flex items-center justify-center text-white/70"><X className="h-4 w-4" /></button>
                    </div>

                    {walletBalance < 500 && (
                      <div className="mb-3 flex items-start gap-2 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-2.5 text-[10px] text-amber-100">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
                        <span>Nincs elég Live-egyenleged az ajándékhoz. Töltsd fel, majd válaszd ki újra az ajándékot.</span>
                      </div>
                    )}

                    <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mb-3 flex items-center justify-between">
                      <span className="text-[10px] text-white/50">Bankszámla</span>
                      <span className="text-sm font-black text-emerald-300">${liveBankBalance.toLocaleString()}</span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 mb-4">
                      {[500, 1000, 2500, 5000, 10000].map((amount) => (
                        <button
                          type="button"
                          key={amount}
                          onClick={() => setTopUpAmount(amount)}
                          className={`h-10 rounded-xl text-[11px] font-black transition-all ${topUpAmount === amount ? "bg-gradient-to-r from-pink-500 to-violet-600 text-white shadow-lg shadow-pink-500/20 ring-1 ring-white/30" : "bg-white/5 text-white/65 border border-white/10 hover:bg-white/10"}`}
                        >
                          ${amount.toLocaleString()}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={topUpPending || liveBankBalance < topUpAmount}
                      onClick={handleTopUp}
                      className="mt-auto h-11 rounded-2xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-violet-600 text-white text-xs font-black shadow-lg shadow-pink-500/20 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition-all"
                    >
                      {topUpPending ? "Feltöltés folyamatban…" : liveBankBalance < topUpAmount ? "Nincs elég banki fedezet" : `$${topUpAmount.toLocaleString()} feltöltése`}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </AnimatePresence>
  );
}
