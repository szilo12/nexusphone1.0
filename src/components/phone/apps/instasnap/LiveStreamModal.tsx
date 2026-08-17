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

type GiftAnimationKind = "pop" | "launch" | "celebrate" | "crystal" | "drive";

const TIP_GIFTS = [
  { id: "coffee", name: "☕ Kávé", price: 50, icon: Coffee, color: "from-amber-600 to-orange-500", glow: "rgba(245,158,11,.65)", animation: "pop" as GiftAnimationKind },
  { id: "nitro", name: "🚀 Super Nitro", price: 250, icon: Flame, color: "from-orange-500 to-red-600", glow: "rgba(249,115,22,.7)", animation: "launch" as GiftAnimationKind },
  { id: "vip_drink", name: "🍸 VIP Pezsgő", price: 500, icon: Sparkles, color: "from-purple-500 to-pink-500", glow: "rgba(236,72,153,.72)", animation: "celebrate" as GiftAnimationKind },
  { id: "diamond", name: "💎 Diamond Crown", price: 1000, icon: Diamond, color: "from-cyan-400 to-blue-600", glow: "rgba(34,211,238,.75)", animation: "crystal" as GiftAnimationKind },
  { id: "supercar", name: "🏎️ Hypercar Donáció", price: 5000, icon: Car, color: "from-yellow-400 to-amber-600", glow: "rgba(250,204,21,.8)", animation: "drive" as GiftAnimationKind },
];

type TipGift = (typeof TIP_GIFTS)[number];

function MovingGiftAnimation({ gift, sender, onDone }: { gift: TipGift; sender: string; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, gift.animation === "drive" ? 4200 : 3300);
    return () => clearTimeout(timer);
    // The animation lifetime is tied to its kind; the parent callback is intentionally not a timer dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gift.animation]);

  const GiftIcon = gift.icon;
  const drive = gift.animation === "drive";
  const launch = gift.animation === "launch";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="pointer-events-none absolute inset-0 z-[55] overflow-hidden"
    >
      <motion.div
        initial={{ opacity: 0, scale: .35 }}
        animate={{ opacity: [.1, .55, .25], scale: [0.35, 1.35, 1.8] }}
        transition={{ duration: 2.8, ease: "easeOut" }}
        className="absolute left-1/2 top-[43%] h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{ background: gift.glow }}
      />

      {Array.from({ length: drive ? 22 : 16 }).map((_, index) => {
        const angle = (Math.PI * 2 * index) / (drive ? 22 : 16);
        const distance = 70 + (index % 5) * 18;
        return (
          <motion.span
            key={index}
            initial={{ opacity: 0, x: 0, y: 0, scale: 0 }}
            animate={{
              opacity: [0, 1, 0],
              x: Math.cos(angle) * distance,
              y: Math.sin(angle) * distance,
              scale: [0, 1.2, 0],
              rotate: index * 54,
            }}
            transition={{ duration: 2.2, delay: .25 + index * .035, ease: "easeOut" }}
            className={`absolute left-1/2 top-[43%] h-2 w-2 ${index % 3 === 0 ? "rounded-sm bg-yellow-300" : index % 3 === 1 ? "rounded-full bg-pink-400" : "rotate-45 rounded-sm bg-cyan-300"}`}
          />
        );
      })}

      {drive && (
        <>
          {[0, 1, 2, 3].map((line) => (
            <motion.div key={line} initial={{ x: -320, opacity: 0 }} animate={{ x: 360, opacity: [0, .9, 0] }} transition={{ duration: 1.35, delay: .35 + line * .08, ease: "easeIn" }} className="absolute left-0 h-0.5 w-40 bg-gradient-to-r from-transparent via-yellow-300 to-white blur-[1px]" style={{ top: `${48 + line * 3}%` }} />
          ))}
        </>
      )}

      <motion.div
        initial={drive ? { x: -300, y: 20, scale: .5, opacity: 0 } : launch ? { y: 220, scale: .45, opacity: 0 } : { scale: 0, rotate: -35, opacity: 0 }}
        animate={drive
          ? { x: [-300, 0, 0, 320], y: [20, 0, 0, -12], scale: [.5, 1.25, 1.25, .75], opacity: [0, 1, 1, 0] }
          : launch
            ? { y: [220, 0, -12, -260], scale: [.45, 1.35, 1.2, .55], rotate: [0, -8, 8, 0], opacity: [0, 1, 1, 0] }
            : { scale: [0, 1.45, 1.1, 1.2], rotate: [-35, 10, -4, 0], opacity: [0, 1, 1, 0] }}
        transition={{ duration: drive ? 3.7 : 2.8, times: drive || launch ? [0, .28, .72, 1] : [0, .35, .75, 1], ease: "easeInOut" }}
        className="absolute left-1/2 top-[43%] flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[34px] border border-white/30 bg-black/25 backdrop-blur-xl"
        style={{ boxShadow: `0 0 55px ${gift.glow}, inset 0 0 28px ${gift.glow}` }}
      >
        <motion.div animate={{ rotate: gift.animation === "crystal" ? [0, 360] : [0, -8, 8, 0], scale: [1, 1.12, 1] }} transition={{ duration: gift.animation === "crystal" ? 2.2 : .65, repeat: gift.animation === "crystal" ? Infinity : 3, ease: "easeInOut" }}>
          <GiftIcon className="h-16 w-16 text-white drop-shadow-[0_0_18px_rgba(255,255,255,.9)]" strokeWidth={1.5} />
        </motion.div>
      </motion.div>

      <motion.div initial={{ opacity: 0, y: 20, scale: .9 }} animate={{ opacity: [0, 1, 1, 0], y: [20, 0, 0, -8], scale: [.9, 1, 1, .96] }} transition={{ duration: 3.1, times: [0, .18, .82, 1] }} className="absolute left-6 right-6 top-[62%] text-center">
        <p className="text-lg font-black text-white drop-shadow-[0_2px_12px_rgba(0,0,0,.8)]">{gift.name}</p>
        <p className="mt-1 text-[11px] font-bold text-white/80"><span className="text-pink-300">{sender}</span> ajándékot küldött</p>
        <div className="mx-auto mt-2 w-fit rounded-full border border-yellow-300/30 bg-black/35 px-3 py-1 text-[10px] font-black text-yellow-200 backdrop-blur-md">${gift.price.toLocaleString()}</div>
      </motion.div>
    </motion.div>
  );
}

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
    bankProviderName,
    topUpLiveWallet,
  } = useInstaSnapStore();

  const activeLive: InstaSnapLive | undefined = lives.find((l) => l.id === activeLiveId);
  const [commentText, setCommentText] = useState("");
  const [showGiftSheet, setShowGiftSheet] = useState(false);
  const [sentGiftCount, setSentGiftCount] = useState(0);
  const [showTopUp, setShowTopUp] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState(1000);
  const [topUpPending, setTopUpPending] = useState(false);
  const [floatingHearts, setFloatingHearts] = useState<{ id: number; x: number; color: string }[]>([]);
  const [recentTipAlert, setRecentTipAlert] = useState<{ user: string; amount: number; gift: string } | null>(null);
  const [activeGiftAnimation, setActiveGiftAnimation] = useState<{ id: string; gift: TipGift; sender: string } | null>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const lastAnimatedTipId = useRef<string | null>(null);

  // Auto scroll chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [activeLive?.chatMessages]);

  useEffect(() => {
    const existingTips = activeLive?.chatMessages.filter((message) => message.isTip) || [];
    lastAnimatedTipId.current = existingTips.at(-1)?.id || null;
  }, [activeLive?.id]);

  useEffect(() => {
    const tips = activeLive?.chatMessages.filter((message) => message.isTip) || [];
    const newestTip = tips.at(-1);
    if (!newestTip || newestTip.id === lastAnimatedTipId.current) return;
    lastAnimatedTipId.current = newestTip.id;
    const gift = TIP_GIFTS.find((candidate) => candidate.name === newestTip.tipGift)
      || TIP_GIFTS.find((candidate) => newestTip.tipGift?.includes(candidate.name.replace(/^\S+\s/, "")))
      || TIP_GIFTS[0];
    const sender = newestTip.user.name || newestTip.user.username;
    setActiveGiftAnimation({ id: newestTip.id, gift, sender });
    setRecentTipAlert({ user: sender, amount: newestTip.tipAmount || gift.price, gift: newestTip.tipGift || gift.name });
    const alertTimer = setTimeout(() => setRecentTipAlert(null), 3500);
    return () => clearTimeout(alertTimer);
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
      // Az ajandekvalaszto nyitva marad, igy ugyanabban a Live-ban
      // egymas utan tobb ajandek is elkuldheto ujranyitas nelkul.
      setSentGiftCount((previous) => previous + 1);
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
        {/* Stream preview. Test lives use a dedicated broadcast scene; regular
            lives keep the streamer's avatar as a graceful fallback. */}
        <div className="absolute inset-0 bg-gradient-to-b from-indigo-950 via-slate-900 to-black overflow-hidden">
          <motion.img
            src={activeLive.streamPreviewUrl || activeLive.streamer.avatar}
            alt="Élő közvetítés előnézete"
            referrerPolicy="no-referrer"
            initial={{ scale: 1.04, x: "0%" }}
            animate={{ scale: [1.04, 1.11, 1.06], x: ["0%", "-1.8%", "1%"] }}
            transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
            className={`absolute inset-0 h-full w-full object-cover ${activeLive.isTest ? "opacity-80" : "opacity-35 blur-sm"}`}
          />

          <motion.div
            animate={{
              scale: [1, 1.15, 1],
              rotate: [0, 4, 0],
              opacity: [0.35, 0.55, 0.35],
            }}
            transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-1/4 -left-1/4 w-[150%] h-[150%] bg-[radial-gradient(circle,rgba(236,72,153,0.35)_0%,rgba(99,102,241,0.25)_40%,transparent_70%)]"
          />

          {/* Vignette */}
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-black/70" />
          {activeLive.isTest && <div className="absolute inset-0 opacity-[.07] [background-image:repeating-linear-gradient(0deg,transparent,transparent_3px,white_4px)]" />}
        </div>

        <AnimatePresence>
          {activeGiftAnimation && (
            <motion.div key={activeGiftAnimation.id} className="contents">
              <MovingGiftAnimation
                gift={activeGiftAnimation.gift}
                sender={activeGiftAnimation.sender}
                onDone={() => setActiveGiftAnimation(null)}
              />
            </motion.div>
          )}
        </AnimatePresence>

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
              {activeLive.isTest && <p className="mt-0.5 text-[8px] font-black uppercase tracking-[.14em] text-cyan-300">Interaktív próbastúdió</p>}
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
          {activeLive.isTest && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute left-3 top-3 z-20 max-w-[210px] rounded-2xl border border-cyan-300/25 bg-black/45 px-3 py-2 backdrop-blur-xl"
            >
              <p className="flex items-center gap-1.5 text-[9px] font-black uppercase tracking-wider text-cyan-200"><Radio className="h-3 w-3 animate-pulse" /> Tesztközvetítés fut</p>
              <p className="mt-1 text-[9px] leading-relaxed text-white/70">A chat, a szívek, az egyenlegfeltöltés és minden ajándékanimáció valódi Live-folyamaton tesztelhető.</p>
            </motion.div>
          )}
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
                {msg.user.avatar ? (
                  <img
                    src={msg.user.avatar}
                    alt={msg.user.name}
                    referrerPolicy="no-referrer"
                    className="h-5 w-5 rounded-full object-cover shrink-0 mt-0.5 border border-white/20"
                  />
                ) : (
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/20 bg-gradient-to-br from-pink-500 to-violet-600 text-[8px] font-black">I</span>
                )}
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
            onClick={() => {
              setSentGiftCount(0);
              setShowGiftSheet(true);
            }}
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

              {sentGiftCount > 0 && (
                <motion.div
                  key={sentGiftCount}
                  initial={{ opacity: 0, y: -6, scale: .96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  className="mb-2.5 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-[9px] font-bold text-emerald-200"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Elküldve: {sentGiftCount} ajándék — választhatsz újra
                </motion.div>
              )}

              {/* Gift Grid */}
              <div className="grid grid-cols-3 gap-2 mb-2">
                {TIP_GIFTS.map((g) => (
                  <motion.button
                    key={g.id}
                    type="button"
                    onClick={() => handleSendTip(g)}
                    whileTap={{ scale: .92 }}
                    whileHover={{ y: -3 }}
                    className={`relative p-2.5 rounded-2xl border flex flex-col items-center gap-1 transition-all active:scale-95 group text-center ${walletBalance >= g.price ? "bg-white/10 hover:bg-white/20 border-white/10" : "bg-white/[0.04] border-white/5 opacity-65"}`}
                  >
                    <motion.div
                      animate={g.animation === "drive" ? { x: [-2, 2, -2] } : g.animation === "crystal" ? { rotate: [0, 8, -8, 0] } : { y: [0, -2, 0] }}
                      transition={{ duration: g.animation === "drive" ? .32 : 1.8, repeat: Infinity, ease: "easeInOut" }}
                      className={`h-9 w-9 rounded-full bg-gradient-to-tr ${g.color} flex items-center justify-center text-white shadow-md group-hover:scale-110 transition-transform`}
                      style={{ boxShadow: `0 0 16px ${g.glow}` }}
                    >
                      <g.icon className="h-4 w-4" />
                    </motion.div>
                    <span className="text-[11px] font-bold text-white truncate max-w-full">
                      {g.name}
                    </span>
                    <span className="text-[10px] font-extrabold text-yellow-400">
                      ${g.price}
                    </span>
                  </motion.button>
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
                      <span className="text-[10px] text-white/50"><span className="block font-bold text-white/75">{bankProviderName}</span>Elérhető bankszámla</span>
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
                      disabled={topUpPending}
                      onClick={handleTopUp}
                      className="mt-auto h-11 rounded-2xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-violet-600 text-white text-xs font-black shadow-lg shadow-pink-500/20 disabled:opacity-40 disabled:cursor-not-allowed active:scale-[0.98] transition-all"
                    >
                      {topUpPending ? "Feltöltés folyamatban…" : `$${topUpAmount.toLocaleString()} feltöltése`}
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
