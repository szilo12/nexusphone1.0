import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  PlusSquare,
  Radio,
  Compass,
  Film,
  User,
  Home,
  MapPin,
  CheckCircle2,
  Sparkles,
  Send,
  Camera,
  Navigation,
  Phone,
  Grid,
  Award,
  Sliders,
  ChevronLeft,
  Users,
  LogOut,
  Key,
  RefreshCw,
  Settings,
  ShieldCheck,
  UserPlus,
  EyeOff,
  UserRoundPen,
  WalletCards,
  ArrowUpRight,
  CircleDollarSign,
  ImageOff,
} from "lucide-react";
import { StatusBar } from "../StatusBar";
import { NavigationBar } from "../NavigationBar";
import {
  useInstaSnapStore,
  type InstaSnapPost,
  type InstaSnapUser,
} from "@/phone/stores/instasnapStore";
import { StoryViewerModal } from "./instasnap/StoryViewerModal";
import { LiveStreamModal } from "./instasnap/LiveStreamModal";
import { CreatePostModal } from "./instasnap/CreatePostModal";
import { BusinessDirectoryTab } from "./instasnap/BusinessDirectoryTab";
import { ReelsTab } from "./instasnap/ReelsTab";
import { useCallsStore } from "@/phone/stores/callsStore";
import { useNotificationsStore } from "@/phone/stores/notificationsStore";
import { useAccountStore } from "@/phone/stores/accountStore";
import { NexusAuthModal } from "../NexusAuthModal";
import { usePhone } from "@/phone/store";
import { ProfileEditorModal } from "./instasnap/ProfileEditorModal";
import { LiveWalletModal } from "./instasnap/LiveWalletModal";

type TabType = "feed" | "reels" | "business" | "profile";

export function InstaSnapApp({ onBack }: { onBack: () => void }) {
  const {
    currentUser,
    posts,
    stories,
    lives,
    activeStoryAuthorId,
    activeLiveId,
    toggleLikePost,
    toggleSavePost,
    sharePost,
    addComment,
    openStoryViewer,
    joinLive,
    startOwnLive,
    toggleFollowUser,
    setGpsLocation,
    walletBalance,
    liveBankBalance,
    bankProviderName,
    walletSummary,
  } = useInstaSnapStore();

  const { startCall } = useCallsStore();
  const { appPayload } = usePhone();
  const { addNotification } = useNotificationsStore();
  const {
    activeAccount,
    savedAccounts,
    openAuthModal,
    logoutAccount,
    selectSavedAccount,
  } = useAccountStore();

  const [activeTab, setActiveTab] = useState<TabType>("feed");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  const [showWallet, setShowWallet] = useState(false);
  const [showLivePrompt, setShowLivePrompt] = useState(false);
  const [liveTitle, setLiveTitle] = useState("");
  const [liveCategory, setLiveCategory] = useState("Los Santos Élet");
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState("");
  const [doubleTapHeartPostId, setDoubleTapHeartPostId] = useState<string | null>(null);
  const [gpsSuccessId, setGpsSuccessId] = useState<string | null>(null);
  const [mediaIndexes, setMediaIndexes] = useState<Record<string, number>>({});

  useEffect(() => {
    if (typeof appPayload?.prefillMediaUrl === "string" && appPayload.prefillMediaUrl) {
      setShowCreateModal(true);
    }
  }, [appPayload?.prefillMediaUrl]);

  useEffect(() => {
    if (currentUser.profileComplete === false) setShowProfileEditor(true);
  }, [currentUser.profileComplete]);

  // Filter unique story authors
  const storyAuthors = Array.from(new Set(stories.map((s) => s.userId))).map((userId) => {
    const authorStories = stories.filter((s) => s.userId === userId);
    return {
      userId,
      author: authorStories[0].author,
      hasUnviewed: authorStories.some((s) => !s.isViewed),
      count: authorStories.length,
    };
  });

  const handleDoubleTapPost = (postId: string) => {
    const post = posts.find((p) => p.id === postId);
    if (post && !post.isLiked) {
      toggleLikePost(postId);
    }
    setDoubleTapHeartPostId(postId);
    setTimeout(() => setDoubleTapHeartPostId(null), 700);
  };

  const handleSendPostComment = (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    addComment(postId, commentInput.trim());
    setCommentInput("");
    setActiveCommentPostId(null);
  };

  const handleBusinessAction = (post: InstaSnapPost) => {
    if (!post.businessAction) return;

    if (post.businessAction.type === "gps" && post.businessAction.coords) {
      setGpsLocation(
        post.location?.name || post.author.name,
        post.businessAction.coords.x,
        post.businessAction.coords.y
      );
      setGpsSuccessId(post.id);
      addNotification({
        id: `notif_gps_${Date.now()}`,
        appId: "instasnap",
        title: "GPS Útpont Beállítva",
        body: `${post.author.name} helyszíne sikeresen kitűzve a térképen!`,
        time: "Most",
      });
      setTimeout(() => setGpsSuccessId(null), 3000);
    } else if (post.businessAction.phone) {
      startCall(post.businessAction.phone, post.author.name);
    } else {
      addNotification({
        id: `notif_ad_${Date.now()}`,
        appId: "instasnap",
        title: post.advertisement?.headline || post.businessAction.label,
        body: post.businessAction.deal || post.advertisement?.description || "A hirdetés részletei megnyitva.",
        time: "Most",
      });
    }
  };

  const handleSharePost = (post: InstaSnapPost) => {
    sharePost(post.id);
    addNotification({
      id: `notif_share_${Date.now()}`,
      appId: "instasnap",
      title: "Bejegyzés megosztva",
      body: `${post.author.username} tartalmát megosztottad.`,
      time: "Most",
    });
  };

  const handleStartLiveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser.profileComplete) {
      setShowLivePrompt(false);
      setShowProfileEditor(true);
      addNotification({
        id: `instasnap_profile_required_${Date.now()}`,
        appId: "instasnap",
        title: "Előbb hozd létre a profilodat",
        body: "Élő adás indításához profilnév és profilkép szükséges.",
        time: "Most",
      });
      return;
    }
    startOwnLive(liveTitle.trim() || "🔴 Élő stream a városból!", liveCategory);
    setShowLivePrompt(false);
    setLiveTitle("");
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-slate-950 text-white font-sans select-none overflow-hidden">
      {/* Phone Status Bar */}
      <StatusBar />

      {/* App Top Navigation Bar (Feed Header) */}
      {activeTab !== "reels" && (
        <div className="relative z-20 px-3.5 pt-2 pb-2 bg-slate-950/95 border-b border-white/10 flex items-center justify-between backdrop-blur-md">
          {/* Back & Logo */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-all active:scale-95"
              title="Vissza"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {/* InstaSnap Gradient Logo */}
            <div className="flex items-center gap-1.5">
              <span className="text-base font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-pink-500 to-purple-500">
                InstaSnap
              </span>
              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-gradient-to-r from-pink-500/20 to-purple-500/20 text-pink-300 font-extrabold border border-pink-500/30">
                FiveM RP
              </span>
            </div>
          </div>

          {/* Quick Header Actions (Go Live & New Post) */}
          <div className="flex items-center gap-1.5">
            {/* Go Live Button */}
            <motion.button
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={() => setShowLivePrompt(true)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-red-600 to-pink-600 text-white text-[11px] font-bold shadow-[0_0_12px_rgba(239,68,68,0.5)] active:scale-95 transition-all"
              title="Élő adás indítása"
            >
              <Radio className="h-3 w-3 animate-pulse" />
              <span>Élő</span>
            </motion.button>

            {/* Create Post Button */}
            <motion.button
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white transition-all active:scale-95"
              title="Új poszt vagy sztori"
            >
              <PlusSquare className="h-4 w-4" />
            </motion.button>
          </div>
        </div>
      )}

      {/* Main Tab Content View */}
      <div className="relative flex-1 flex flex-col overflow-hidden">
        {/* TAB 1: FEED */}
        {activeTab === "feed" && (
          <div className="flex-1 overflow-y-auto instasnap-scrollbar">
            {/* 24-Hour Stories Carousel */}
            <div className="py-2.5 px-3 border-b border-white/10 bg-slate-900/40">
              <div className="flex items-center gap-3 overflow-x-auto pb-1 scrollbar-none">
                {/* My Story Add / View Button */}
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <div
                    onClick={() => setShowCreateModal(true)}
                    className="relative h-14 w-14 rounded-full p-[2px] bg-white/20 cursor-pointer active:scale-95 transition-transform"
                  >
                    {currentUser.avatar ? (
                      <img
                        src={currentUser.avatar}
                        alt={currentUser.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full rounded-full object-cover border-2 border-slate-950"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center rounded-full border-2 border-slate-950 bg-slate-900"><User className="h-5 w-5 text-white/25" /></span>
                    )}
                    <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full bg-pink-500 text-white border-2 border-slate-950 flex items-center justify-center font-bold text-[10px]">
                      +
                    </div>
                  </div>
                  <span className="text-[10px] font-medium text-white/80 max-w-[56px] truncate text-center">
                    Saját sztori
                  </span>
                </div>

                {/* Active Live Streams Pin in Carousel */}
                {lives.filter((l) => l.isLive).map((live) => (
                  <div
                    key={live.id}
                    onClick={() => joinLive(live.id)}
                    className="flex flex-col items-center gap-1 shrink-0 cursor-pointer active:scale-95 transition-transform"
                  >
                    <div className="relative h-14 w-14 rounded-full p-[2px] bg-gradient-to-tr from-red-500 to-pink-500 shadow-[0_0_12px_rgba(239,68,68,0.6)]">
                      <img
                        src={live.streamer.avatar}
                        alt=""
                        className="h-full w-full rounded-full object-cover border-2 border-slate-950"
                      />
                      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-red-600 text-[8px] font-black text-white uppercase tracking-wider animate-pulse">
                        {live.isTest ? "TESZT" : "LIVE"}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-red-400 max-w-[56px] truncate text-center">
                      {live.isTest ? "Próba Live" : live.streamer.username}
                    </span>
                  </div>
                ))}

                {/* Other Stories */}
                {storyAuthors.map((sa) => (
                  <div
                    key={sa.userId}
                    onClick={() => openStoryViewer(sa.userId)}
                    className="flex flex-col items-center gap-1 shrink-0 cursor-pointer active:scale-95 transition-transform"
                  >
                    <div
                      className={`relative h-14 w-14 rounded-full p-[2px] ${
                        sa.hasUnviewed
                          ? "bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 shadow-[0_0_12px_rgba(236,72,153,0.4)]"
                          : "bg-white/20"
                      }`}
                    >
                      {sa.author.id === "instasnap_dark" ? (
                        <span className="flex h-full w-full items-center justify-center rounded-full border-2 border-slate-950 bg-slate-950"><EyeOff className="h-5 w-5 text-purple-300" /></span>
                      ) : (
                        <img
                          src={sa.author.avatar}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-full w-full rounded-full object-cover border-2 border-slate-950"
                        />
                      )}
                    </div>
                    <span className="text-[10px] font-medium text-white/90 max-w-[56px] truncate text-center">
                      {sa.author.username}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Posts Feed */}
            <div className="divide-y divide-white/10 pb-16">
              {posts.length === 0 && (
                <div className="mx-3 mt-5 flex min-h-56 flex-col items-center justify-center rounded-[26px] border border-dashed border-white/10 bg-gradient-to-b from-white/[.035] to-transparent p-6 text-center">
                  <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500/20 to-violet-500/20 text-pink-300"><Camera className="h-6 w-6" /></div>
                  <h3 className="text-sm font-black">Még üres a hírfolyam</h3>
                  <p className="mt-1 max-w-[220px] text-[10px] leading-relaxed text-white/40">Itt valódi játékosok bejegyzései jelennek meg. Hozd létre az első saját tartalmadat.</p>
                  <button type="button" onClick={() => setShowCreateModal(true)} className="mt-4 rounded-full bg-gradient-to-r from-pink-500 to-violet-600 px-4 py-2 text-[10px] font-black shadow-lg shadow-pink-500/15">Első bejegyzés létrehozása</button>
                </div>
              )}
              {posts.map((post) => {
                const isDoubleTap = doubleTapHeartPostId === post.id;
                const isGpsActive = gpsSuccessId === post.id;

                return (
                  <article key={post.id} className="pt-3 pb-4 bg-slate-950">
                    {/* Post Header */}
                    <div className="px-3.5 pb-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div
                          onClick={() => {
                            if (stories.some((s) => s.userId === post.author.id)) {
                              openStoryViewer(post.author.id);
                            }
                          }}
                          className="relative h-9 w-9 rounded-full p-[1.5px] bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 cursor-pointer"
                        >
                          {post.anonymous ? (
                            <span className="flex h-full w-full items-center justify-center rounded-full border border-purple-400/30 bg-slate-950">
                              <EyeOff className="h-4 w-4 text-purple-300" />
                            </span>
                          ) : (
                            <img
                              src={post.author.avatar}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="h-full w-full rounded-full object-cover border border-black"
                            />
                          )}
                        </div>

                        <div>
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-bold text-white">
                              {post.author.name}
                            </span>
                            {post.author.verified && (
                              <CheckCircle2
                                className={`h-3 w-3 ${
                                  post.author.isBusiness
                                    ? "text-amber-400 fill-amber-400/20"
                                    : "text-sky-400 fill-sky-400/20"
                                }`}
                              />
                            )}
                            {post.isAdvertisement && (
                              <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-amber-300">
                                Hirdetés
                              </span>
                            )}
                            {post.anonymous && (
                              <span className="rounded-full border border-purple-400/30 bg-purple-500/10 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wide text-purple-300">
                                Dark
                              </span>
                            )}
                          </div>
                          {post.location && (
                            <div className="flex items-center gap-0.5 text-[10px] text-white/60">
                              <MapPin className="h-2.5 w-2.5 text-pink-400" />
                              <span className="truncate max-w-[150px]">
                                {post.location.name}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {!post.anonymous && post.author.id !== currentUser.id && (
                          <button
                            type="button"
                            onClick={() => toggleFollowUser(post.author.id)}
                            className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              post.author.isFollowing
                                ? "border border-white/15 bg-white/5 text-white/60"
                                : "bg-pink-600 text-white"
                            }`}
                          >
                            {post.author.isFollowing ? "Követed" : "Követés"}
                          </button>
                        )}
                        <span className="text-[10px] text-white/50">{post.timestamp}</span>
                      </div>
                    </div>

                    {/* Post Media (Image / Carousel) */}
                    <div
                      onDoubleClick={() => handleDoubleTapPost(post.id)}
                      className="relative w-full aspect-square bg-slate-900 overflow-hidden flex items-center justify-center cursor-pointer"
                    >
                      <img
                        src={post.mediaUrls[mediaIndexes[post.id] || 0] || post.mediaUrls[0]}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />

                      {/* Double Tap Heart Pop */}
                      <AnimatePresence>
                        {isDoubleTap && (
                          <motion.div
                            initial={{ scale: 0, opacity: 0.9 }}
                            animate={{ scale: [0, 1.3, 1], opacity: 1 }}
                            exit={{ scale: 1.5, opacity: 0 }}
                            transition={{ duration: 0.5 }}
                            className="absolute z-30 pointer-events-none"
                          >
                            <Heart className="h-24 w-24 text-pink-500 fill-pink-500 drop-shadow-[0_0_25px_rgba(236,72,153,0.9)]" />
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {post.mediaType === "reel" && (
                        <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-[10px] font-bold text-white flex items-center gap-1">
                          <Film className="h-3 w-3 text-pink-400" />
                          <span>Reels</span>
                        </div>
                      )}
                      {post.mediaUrls.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setMediaIndexes((previous) => ({
                                ...previous,
                                [post.id]: ((previous[post.id] || 0) - 1 + post.mediaUrls.length) % post.mediaUrls.length,
                              }));
                            }}
                            className="absolute left-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white"
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setMediaIndexes((previous) => ({
                                ...previous,
                                [post.id]: ((previous[post.id] || 0) + 1) % post.mediaUrls.length,
                              }));
                            }}
                            className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white"
                          >
                            ›
                          </button>
                          <span className="absolute right-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[9px] font-bold">
                            {(mediaIndexes[post.id] || 0) + 1}/{post.mediaUrls.length}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Action Bar (Like, Comment, Share, Bookmark) */}
                    <div className="px-3.5 pt-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <motion.button
                          whileTap={{ scale: 0.8 }}
                          type="button"
                          onClick={() => toggleLikePost(post.id)}
                          className="text-white hover:text-pink-400 transition-colors"
                        >
                          <Heart
                            className={`h-5 w-5 ${
                              post.isLiked
                                ? "fill-pink-500 text-pink-500 scale-110"
                                : "text-white"
                            }`}
                          />
                        </motion.button>

                        <button
                          type="button"
                          onClick={() =>
                            setActiveCommentPostId(
                              activeCommentPostId === post.id ? null : post.id
                            )
                          }
                          className="text-white hover:text-pink-400 transition-colors"
                        >
                          <MessageCircle className="h-5 w-5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleSharePost(post)}
                          className="text-white hover:text-pink-400 transition-colors"
                        >
                          <Share2 className="h-5 w-5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleSavePost(post.id)}
                        className="text-white hover:text-amber-400 transition-colors"
                      >
                        <Bookmark
                          className={`h-5 w-5 ${
                            post.isSaved ? "fill-amber-400 text-amber-400" : "text-white"
                          }`}
                        />
                      </button>
                    </div>

                    {/* Likes Counter & Caption */}
                    <div className="px-3.5 pt-1.5 space-y-1">
                      <p className="text-xs font-bold text-white">
                        {post.likesCount.toLocaleString()} kedvelés
                      </p>

                      <p className="text-xs text-white/90 leading-snug">
                        <span className="font-bold text-white mr-1.5">
                          {post.author.username}
                        </span>
                        {post.caption}
                      </p>

                      {post.taggedPeople && post.taggedPeople.length > 0 && (
                        <p className="flex items-center gap-1 text-[10px] text-white/55">
                          <Users className="h-3 w-3 text-purple-400" />
                          <span>Megjelölve: {post.taggedPeople.map((user) => `@${user.username}`).join(", ")}</span>
                        </p>
                      )}

                      {post.isAdvertisement && (post.advertisement?.headline || post.advertisement?.description) && (
                        <div className="mt-2 rounded-xl border border-pink-400/20 bg-pink-500/5 p-2">
                          {post.advertisement.headline && <p className="text-[11px] font-black text-white">{post.advertisement.headline}</p>}
                          {post.advertisement.description && <p className="mt-0.5 text-[10px] leading-snug text-white/65">{post.advertisement.description}</p>}
                        </div>
                      )}

                      {/* Hashtags */}
                      {post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {post.tags.map((tag) => (
                            <span
                              key={tag}
                              className="text-[11px] font-semibold text-pink-400 hover:underline cursor-pointer"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Business Promotion Call-to-Action Card */}
                      {post.businessAction && (
                        <div className="mt-2 p-2 rounded-2xl bg-gradient-to-r from-amber-500/15 via-pink-500/15 to-purple-500/15 border border-amber-400/30 flex items-center justify-between">
                          <div className="min-w-0 pr-2">
                            <span className="text-[10px] font-extrabold text-amber-300 uppercase tracking-wider block">
                              ⭐ Kiemelt Frakció / Üzlet
                            </span>
                            <span className="text-xs font-bold text-white truncate block">
                              {post.businessAction.deal || post.businessAction.label}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleBusinessAction(post)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all active:scale-95 shadow-md flex items-center gap-1 ${
                              isGpsActive
                                ? "bg-emerald-500 text-white"
                                : "bg-gradient-to-r from-pink-600 to-purple-600 text-white hover:brightness-110"
                            }`}
                          >
                            {post.businessAction.type === "call" ? <Phone className="h-3.5 w-3.5" /> : <Navigation className="h-3.5 w-3.5" />}
                            <span>
                              {isGpsActive ? "GPS Kész! ✓" : post.businessAction.label}
                            </span>
                          </button>
                        </div>
                      )}

                      {/* Comments Preview & Toggle */}
                      {post.comments.length > 0 && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setActiveCommentPostId(
                                activeCommentPostId === post.id ? null : post.id
                              )
                            }
                            className="text-[11px] text-white/50 hover:text-white"
                          >
                            Összes hozzászólás megtekintése ({post.comments.length})...
                          </button>
                          <div className="mt-1 space-y-0.5">
                            {post.comments.slice(-2).map((c) => (
                              <p key={c.id} className="text-[11px] text-white/80">
                                <span className="font-bold text-white mr-1">
                                  {c.author.username}
                                </span>
                                {c.text}
                              </p>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Interactive Add Comment Form */}
                      {activeCommentPostId === post.id && (
                        <form
                          onSubmit={(e) => handleSendPostComment(e, post.id)}
                          className="pt-2 flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={commentInput}
                            onChange={(e) => setCommentInput(e.target.value)}
                            placeholder="Írj egy hozzászólást..."
                            className="flex-1 h-8 px-3 rounded-full bg-white/10 border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-pink-500"
                          />
                          <button
                            type="submit"
                            className="h-8 px-3 rounded-full bg-pink-600 text-white text-xs font-bold active:scale-95"
                          >
                            <Send className="h-3 w-3" />
                          </button>
                        </form>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: REELS (TikTok Clip Player) */}
        {activeTab === "reels" && <ReelsTab />}

        {/* TAB 3: BUSINESS DIRECTORY (Official Verified Factions) */}
        {activeTab === "business" && <BusinessDirectoryTab />}

        {/* TAB 4: PROFILE */}
        {activeTab === "profile" && (
          <div className="flex-1 overflow-y-auto p-3.5 space-y-4 instasnap-scrollbar pb-16">
            {/* Detailed profile identity card */}
            <section className="overflow-hidden rounded-[26px] border border-white/10 bg-white/[.035] shadow-2xl">
              <div className="relative h-20 bg-gradient-to-br from-pink-600 via-fuchsia-600 to-violet-800">
                <motion.div animate={{ x: [-20, 150], rotate: [0, 180] }} transition={{ duration: 10, repeat: Infinity, repeatType: "mirror" }} className="absolute -top-12 h-32 w-32 rounded-full bg-white/10 blur-xl" />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(255,255,255,.22),transparent_38%)]" />
                <button type="button" onClick={() => setShowProfileEditor(true)} className="absolute right-3 top-3 flex items-center gap-1 rounded-full border border-white/20 bg-black/20 px-2.5 py-1 text-[9px] font-bold backdrop-blur-md transition hover:bg-black/30">
                  <UserRoundPen className="h-3 w-3" /> Szerkesztés
                </button>
              </div>

              <div className="relative px-3 pb-3">
                <div className="-mt-9 flex items-end justify-between">
                  <div className="h-[74px] w-[74px] rounded-[25px] bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 p-[3px] shadow-xl">
                    {currentUser.avatar ? (
                      <img src={currentUser.avatar} alt={currentUser.name} referrerPolicy="no-referrer" className="h-full w-full rounded-[22px] border-2 border-slate-950 bg-slate-900 object-cover" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center rounded-[22px] border-2 border-slate-950 bg-slate-900"><User className="h-7 w-7 text-white/25" /></span>
                    )}
                  </div>
                  <div className="mb-1 flex items-center gap-1.5">
                    {currentUser.anonymousMode && <span className="rounded-full border border-purple-400/20 bg-purple-500/10 px-2 py-1 text-[8px] font-black text-purple-300"><EyeOff className="mr-1 inline h-2.5 w-2.5" />DARK</span>}
                    {currentUser.isBusiness && <span className="rounded-full border border-amber-400/20 bg-amber-500/10 px-2 py-1 text-[8px] font-black text-amber-300">ÜZLETI</span>}
                  </div>
                </div>

                <div className="mt-2">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-sm font-black text-white">{currentUser.profileComplete ? currentUser.name : "Profil létrehozása"}</h2>
                    {currentUser.verified && <CheckCircle2 className="h-3.5 w-3.5 fill-sky-400/20 text-sky-400" />}
                  </div>
                  <p className="text-[10px] font-medium text-pink-300">{currentUser.handle || "Válassz egyedi felhasználónevet"}</p>
                  <p className="mt-1.5 text-[10px] leading-relaxed text-white/65">{currentUser.bio || "Adj meg profilképet és bemutatkozást, hogy mások felismerjenek az InstaSnapen."}</p>
                </div>

                <div className="mt-3 grid grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/5 bg-black/15 py-2 text-center">
                  <div><p className="text-sm font-black">{currentUser.postsCount}</p><p className="text-[8px] uppercase tracking-wide text-white/35">Bejegyzés</p></div>
                  <div><p className="text-sm font-black">{currentUser.followersCount}</p><p className="text-[8px] uppercase tracking-wide text-white/35">Követő</p></div>
                  <div><p className="text-sm font-black">{currentUser.followingCount}</p><p className="text-[8px] uppercase tracking-wide text-white/35">Követve</p></div>
                </div>
              </div>
            </section>

            {/* Live wallet overview */}
            <button
              type="button"
              onClick={() => setShowWallet(true)}
              className="group relative w-full overflow-hidden rounded-[24px] border border-pink-400/20 bg-gradient-to-br from-slate-900 via-fuchsia-950/65 to-violet-950/80 p-3.5 text-left shadow-xl transition active:scale-[.985]"
            >
              <div className="pointer-events-none absolute -right-7 -top-8 h-28 w-28 rounded-full bg-pink-500/20 blur-2xl transition group-hover:bg-pink-500/30" />
              <div className="relative flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[.16em] text-pink-200/65"><WalletCards className="h-3.5 w-3.5" /> Live pénztárca</div>
                  <p className="mt-1 text-2xl font-black tracking-tight">${walletBalance.toLocaleString()}</p>
                  <p className="mt-0.5 text-[9px] text-white/40">{bankProviderName}: ${liveBankBalance.toLocaleString()}</p>
                </div>
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-violet-600 text-white shadow-lg shadow-pink-500/20"><ArrowUpRight className="h-4 w-4" /></span>
              </div>
              <div className="relative mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-white/5 px-2.5 py-2"><p className="text-[8px] text-white/35">Kapott ajándék</p><p className="text-[10px] font-black text-emerald-300">+${walletSummary.totalReceived.toLocaleString()}</p></div>
                <div className="rounded-xl bg-white/5 px-2.5 py-2"><p className="text-[8px] text-white/35">Elküldött ajándék</p><p className="text-[10px] font-black text-pink-300">-${walletSummary.totalSent.toLocaleString()}</p></div>
              </div>
              <div className="relative mt-2 flex items-center justify-between border-t border-white/5 pt-2 text-[9px] font-bold text-pink-200"><span className="flex items-center gap-1"><CircleDollarSign className="h-3 w-3" /> Feltöltés és előzmények</span><span>Megnyitás →</span></div>
            </button>

            {/* Nexus Fiók SSO Management Section */}
            <div className="p-3 rounded-2xl bg-gradient-to-r from-blue-950/40 via-purple-950/30 to-slate-900/60 border border-blue-500/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-6 w-6 rounded-lg bg-blue-600 flex items-center justify-center font-black text-[10px] text-white">
                    N
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white flex items-center gap-1">
                      <span>Nexus Fiók SSO</span>
                      <ShieldCheck className="h-3 w-3 text-emerald-400" />
                    </h4>
                    <p className="text-[10px] text-white/50">
                      {activeAccount ? `@${activeAccount.username} (${activeAccount.email})` : "Nincs bejelentkezve"}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openAuthModal("InstaSnap")}
                  className="px-2.5 py-1 rounded-xl bg-blue-600/30 hover:bg-blue-600/50 border border-blue-500/40 text-[11px] font-bold text-blue-200 flex items-center gap-1 active:scale-95 transition-all"
                >
                  <Users className="h-3 w-3" />
                  <span>Fiókváltás / Új</span>
                </button>
              </div>

              {savedAccounts.length > 1 && (
                <div className="pt-1 border-t border-white/5 flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
                  <span className="text-[9px] text-white/40 uppercase font-bold shrink-0">Váltás:</span>
                  {savedAccounts.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => selectSavedAccount(acc.id)}
                      className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 transition-all ${
                        activeAccount?.id === acc.id
                          ? "bg-blue-500 text-white font-bold"
                          : "bg-white/10 hover:bg-white/20 text-white/70"
                      }`}
                    >
                      <img src={acc.avatarUrl} alt="" className="h-3.5 w-3.5 rounded-full object-cover" />
                      <span>{acc.displayName}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Profile Action Buttons */}
            <button
              type="button"
              onClick={() => setShowProfileEditor(true)}
              className="flex w-full items-center justify-between rounded-2xl border border-pink-400/20 bg-gradient-to-r from-pink-500/10 to-purple-500/10 p-3 text-left"
            >
              <div className="flex items-center gap-2">
                <UserRoundPen className="h-4 w-4 text-pink-400" />
                <div>
                  <p className="text-xs font-black">InstaSnap-profil szerkesztése</p>
                  <p className="text-[9px] text-white/45">Név, profilkép, bemutatkozás és Dark mód</p>
                </div>
              </div>
              {currentUser.anonymousMode && <span className="rounded-full bg-purple-500/20 px-2 py-1 text-[9px] font-black text-purple-300">DARK AKTÍV</span>}
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="py-2 px-3 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs font-bold shadow-md hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <PlusSquare className="h-3.5 w-3.5" />
                <span>Új Poszt / Sztori</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLivePrompt(true)}
                className="py-2 px-3 rounded-xl bg-red-600/90 hover:bg-red-600 text-white text-xs font-bold shadow-md active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <Radio className="h-3.5 w-3.5 animate-pulse" />
                <span>Élő Adás Indítása</span>
              </button>
            </div>

            {/* Personal Posts Grid */}
            <div className="pt-2 border-t border-white/10">
              <div className="flex items-center gap-1 text-xs font-bold text-white mb-2">
                <Grid className="h-3.5 w-3.5 text-pink-400" />
                <span>Saját Bejegyzéseim</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {posts.filter((post) => post.ownerId === currentUser.id || (!post.ownerId && post.author.id === currentUser.id)).slice(0, 6).map((p) => (
                  <div
                    key={p.id}
                    className="aspect-square rounded-xl overflow-hidden bg-slate-900 border border-white/10 relative group"
                  >
                    <img src={p.mediaUrls[0]} alt="" className="h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 text-[10px] font-bold text-white transition-opacity">
                      <div className="flex items-center gap-0.5">
                        <Heart className="h-3 w-3 fill-current" />
                        <span>{p.likesCount}</span>
                      </div>
                    </div>
                  </div>
                ))}
                {posts.filter((post) => post.ownerId === currentUser.id || (!post.ownerId && post.author.id === currentUser.id)).length === 0 && (
                  <div className="col-span-3 flex h-28 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[.02] text-center">
                    <ImageOff className="mb-2 h-7 w-7 text-white/15" />
                    <p className="text-[10px] font-bold text-white/55">Még nincs saját bejegyzésed</p>
                    <button type="button" onClick={() => setShowCreateModal(true)} className="mt-1 text-[9px] font-bold text-pink-400">Első bejegyzés létrehozása</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* In-App Bottom Navigation Bar */}
      <div className="relative z-20 px-4 py-2 bg-slate-950/95 border-t border-white/10 flex items-center justify-around backdrop-blur-md">
        {/* Feed Tab */}
        <button
          type="button"
          onClick={() => setActiveTab("feed")}
          className={`flex flex-col items-center gap-0.5 py-1 transition-all ${
            activeTab === "feed" ? "text-pink-400 scale-105 font-bold" : "text-white/50 hover:text-white"
          }`}
        >
          <Home className="h-5 w-5" />
          <span className="text-[9px]">Főoldal</span>
        </button>

        {/* Reels Tab */}
        <button
          type="button"
          onClick={() => setActiveTab("reels")}
          className={`flex flex-col items-center gap-0.5 py-1 transition-all ${
            activeTab === "reels" ? "text-pink-400 scale-105 font-bold" : "text-white/50 hover:text-white"
          }`}
        >
          <Film className="h-5 w-5" />
          <span className="text-[9px]">Reels</span>
        </button>

        {/* Business Directory Tab */}
        <button
          type="button"
          onClick={() => setActiveTab("business")}
          className={`flex flex-col items-center gap-0.5 py-1 transition-all ${
            activeTab === "business" ? "text-amber-400 scale-105 font-bold" : "text-white/50 hover:text-white"
          }`}
        >
          <Award className="h-5 w-5" />
          <span className="text-[9px]">Frakciók</span>
        </button>

        {/* Profile Tab */}
        <button
          type="button"
          onClick={() => setActiveTab("profile")}
          className={`flex flex-col items-center gap-0.5 py-1 transition-all ${
            activeTab === "profile" ? "text-pink-400 scale-105 font-bold" : "text-white/50 hover:text-white"
          }`}
        >
          <User className="h-5 w-5" />
          <span className="text-[9px]">Profil</span>
        </button>
      </div>

      {/* Phone Bottom Native Navigation Bar (Back, Home, Task Switcher) */}
      <NavigationBar onBack={onBack} />

      {/* Modals & Overlays */}
      {/* 1. Fullscreen Story Viewer */}
      {activeStoryAuthorId && <StoryViewerModal />}

      {/* 2. Fullscreen Live Stream */}
      {activeLiveId && <LiveStreamModal />}

      {/* 3. Create Post / Story Modal */}
      {showCreateModal && (
        <CreatePostModal
          onClose={() => setShowCreateModal(false)}
          initialMediaUrl={typeof appPayload?.prefillMediaUrl === "string" ? appPayload.prefillMediaUrl : undefined}
        />
      )}

      {showProfileEditor && <ProfileEditorModal onClose={() => setShowProfileEditor(false)} />}
      <AnimatePresence>
        {showWallet && <LiveWalletModal onClose={() => setShowWallet(false)} />}
      </AnimatePresence>

      {/* 4. Start Live Stream Prompt */}
      <AnimatePresence>
        {showLivePrompt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              className="w-full max-w-xs rounded-3xl bg-slate-900 border border-white/20 p-4 shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-red-600 flex items-center justify-center text-white animate-pulse">
                    <Radio className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-white">Élő Adás Indítása</h3>
                    <p className="text-[10px] text-white/60">InstaSnap Live Stream</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLivePrompt(false)}
                  className="p-1 text-white/50 hover:text-white"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleStartLiveSubmit} className="space-y-2.5">
                <div>
                  <label className="text-[11px] font-bold text-white/70 block mb-1">
                    Adás címe:
                  </label>
                  <input
                    type="text"
                    value={liveTitle}
                    onChange={(e) => setLiveTitle(e.target.value)}
                    placeholder="Pl.: Drift és autós találkozó a kaszinónál!"
                    className="w-full h-8 px-2.5 rounded-xl bg-white/10 border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-red-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-white/70 block mb-1">
                    Kategória:
                  </label>
                  <select
                    value={liveCategory}
                    onChange={(e) => setLiveCategory(e.target.value)}
                    className="w-full h-8 px-2 rounded-xl bg-slate-800 border border-white/10 text-xs text-white focus:outline-none focus:border-red-500"
                  >
                    <option value="Autós Találkozó & Tuning">🏎️ Autós Találkozó & Tuning</option>
                    <option value="Klub & Zene & Buli">🎧 Klub & Zene & Buli</option>
                    <option value="Rendvédelem & Járőr">🛡️ Rendvédelem & Járőr</option>
                    <option value="Kaszinó & High Roller">🎰 Kaszinó & High Roller</option>
                    <option value="Beszélgetős & Vibe">💬 Beszélgetős & Vibe</option>
                  </select>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full py-2 rounded-xl bg-gradient-to-r from-red-600 via-pink-600 to-purple-600 text-white text-xs font-bold shadow-[0_0_15px_rgba(239,68,68,0.5)] active:scale-95 transition-all"
                  >
                    🔴 Élő Közvetítés Indítása
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* 5. Nexus SSO Unified Auth Modal */}
      <NexusAuthModal appName="InstaSnap" />
    </div>
  );
}
