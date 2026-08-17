import { createContext, useCallback, useContext, useEffect, useState, type ReactNode, type Dispatch, type SetStateAction } from "react";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { useNotificationsStore } from "./notificationsStore";
import { useBankStore } from "./bankStore";
import { useAccountStore } from "./accountStore";
import { usePhoneCoreStore } from "./phoneCoreStore";

export type BusinessCategory =
  | "restaurant"
  | "casino"
  | "mechanic"
  | "police"
  | "ems"
  | "nightclub"
  | "dealership"
  | "realestate";

export interface InstaSnapUser {
  id: string;
  username: string;
  handle: string;
  name: string;
  avatar: string;
  bio: string;
  verified: boolean; // Blue checkmark
  isBusiness: boolean; // Gold badge
  businessCategory?: BusinessCategory;
  businessHours?: string;
  businessLocation?: { name: string; x: number; y: number };
  phone?: string;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  isFollowing?: boolean;
  profileComplete?: boolean;
  anonymousMode?: boolean;
}

export type StoryFilter = "normal" | "vintage" | "cyber" | "warm" | "neon" | "noir" | "sunset";

export interface InstaSnapStory {
  id: string;
  userId: string;
  ownerId?: string;
  anonymous?: boolean;
  author: InstaSnapUser;
  mediaUrl: string;
  mediaType: "image" | "video";
  filter: StoryFilter;
  caption?: string;
  location?: string;
  createdAt: number;
  expiresAt: number;
  viewsCount: number;
  likesCount: number;
  repliesCount: number;
  sharesCount: number;
  isLiked?: boolean;
  isViewed?: boolean;
}

export interface InstaSnapComment {
  id: string;
  author: InstaSnapUser;
  text: string;
  timestamp: string;
  likesCount: number;
  isLiked?: boolean;
}

export interface InstaSnapPost {
  id: string;
  author: InstaSnapUser;
  ownerId?: string;
  anonymous?: boolean;
  mediaType: "image" | "carousel" | "reel" | "video";
  mediaUrls: string[];
  coverUrl?: string;
  caption: string;
  tags: string[];
  taggedPeople?: InstaSnapUser[];
  postTemplate?: "standard" | "advertisement";
  isAdvertisement?: boolean;
  advertisement?: {
    headline?: string;
    description?: string;
    sponsorLabel?: string;
  };
  location?: { name: string; x?: number; y?: number };
  timestamp: string;
  likesCount: number;
  isLiked: boolean;
  commentsCount: number;
  comments: InstaSnapComment[];
  isSaved: boolean;
  savesCount: number;
  sharesCount: number;
  audioTitle?: string;
  audioArtist?: string;
  businessAction?: {
    type: "gps" | "call" | "menu" | "promo";
    label: string;
    deal?: string;
    coords?: { x: number; y: number };
    phone?: string;
  };
}

export interface LiveChatMessage {
  id: string;
  user: InstaSnapUser;
  text: string;
  timestamp: string;
  isTip?: boolean;
  tipAmount?: number;
  tipGift?: string;
}

export interface InstaSnapLive {
  id: string;
  streamer: InstaSnapUser;
  title: string;
  category: string;
  viewersCount: number;
  isLive: boolean;
  chatMessages: LiveChatMessage[];
  totalTips: number;
  startedAt: string;
  isTest?: boolean;
  streamPreviewUrl?: string;
}

export interface LiveWalletTransaction {
  id: string;
  amount: number;
  type: "topup" | "gift_sent" | "gift_received";
  description: string;
  counterparty?: string;
  timestamp: string;
}

export interface LiveWalletSummary {
  totalSent: number;
  totalReceived: number;
  totalToppedUp: number;
}

export interface InstaSnapNotification {
  id: string;
  type: "like" | "comment" | "follow" | "tip" | "story_reply" | "live_started";
  actor: InstaSnapUser;
  text: string;
  postId?: string;
  timestamp: string;
  unread: boolean;
  tipAmount?: number;
}

// Preset Verified & Business Accounts
export const VERIFIED_ACCOUNTS: Record<string, InstaSnapUser> = {
  me: {
    id: "user_me",
    username: "alex_vane",
    handle: "@alex_vane",
    name: "Alex Vane",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80",
    bio: "🏎️ Los Santos Street Racer | 📸 City Explorer | Nexus VIP",
    verified: true,
    isBusiness: false,
    followersCount: 1420,
    followingCount: 380,
    postsCount: 12,
  },
  diamond_casino: {
    id: "biz_casino",
    username: "diamondcasino_ls",
    handle: "@diamondcasino_ls",
    name: "The Diamond Casino & Resort",
    avatar: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=400&auto=format&fit=crop&q=80",
    bio: "✨ Los Santos legexkluzívabb luxuskaszinója. VIP asztalok, tetőtéri medencebár & heti Lucky Wheel szuperautó!",
    verified: true,
    isBusiness: true,
    businessCategory: "casino",
    businessHours: "0-24 Nyitva",
    businessLocation: { name: "Vinewood Park Drive, East Los Santos", x: 924.5, y: 47.1 },
    phone: "555-CASINO",
    followersCount: 89400,
    followingCount: 42,
    postsCount: 148,
    isFollowing: true,
  },
  burgershot: {
    id: "biz_burgershot",
    username: "burgershot_official",
    handle: "@burgershot_official",
    name: "Burger Shot LS",
    avatar: "https://images.unsplash.com/photo-1586190848861-99aa4a171e90?w=400&auto=format&fit=crop&q=80",
    bio: "🍔 'Bleeder Burger', extra sajtos Heart Stopper menü! Gyors drive-thru és frissítő shake-ek.",
    verified: true,
    isBusiness: true,
    businessCategory: "restaurant",
    businessHours: "08:00 - 02:00",
    businessLocation: { name: "Vespucci Blvd / San Andreas Ave", x: -1187.2, y: -884.3 },
    phone: "555-BURGER",
    followersCount: 52100,
    followingCount: 15,
    postsCount: 84,
    isFollowing: true,
  },
  bennys: {
    id: "biz_bennys",
    username: "bennys_customs",
    handle: "@bennys_customs",
    name: "Benny's Original Motorworks",
    avatar: "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?w=400&auto=format&fit=crop&q=80",
    bio: "🔧 Lowrider hidraulika, széles karosszéria készletek, egyedi motortuning & neon fényezés!",
    verified: true,
    isBusiness: true,
    businessCategory: "mechanic",
    businessHours: "10:00 - 22:00",
    businessLocation: { name: "Olympic Freeway, Strawberry", x: -205.4, y: -1303.1 },
    phone: "555-BENNYS",
    followersCount: 67300,
    followingCount: 88,
    postsCount: 210,
    isFollowing: true,
  },
  lspd: {
    id: "biz_lspd",
    username: "lspd_official",
    handle: "@lspd_official",
    name: "Los Santos Police Department",
    avatar: "https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=400&auto=format&fit=crop&q=80",
    bio: "🛡️ To Protect and to Serve. Rendőrségi toborzás nyitva! Vészhelyzet esetén hívd a 911-et.",
    verified: true,
    isBusiness: true,
    businessCategory: "police",
    businessHours: "0-24 Szolgálat",
    businessLocation: { name: "Mission Row Police Station", x: 428.2, y: -984.6 },
    phone: "911",
    followersCount: 114000,
    followingCount: 10,
    postsCount: 320,
    isFollowing: true,
  },
  galaxy_club: {
    id: "biz_galaxy",
    username: "galaxy_nightclub",
    handle: "@galaxy_nightclub",
    name: "Galaxy Nightclub LS",
    avatar: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=400&auto=format&fit=crop&q=80",
    bio: "🎧 A város legforróbb elektronikus zenei klubja! Nemzetközi DJ-k, VIP páholyok, prémium italok.",
    verified: true,
    isBusiness: true,
    businessCategory: "nightclub",
    businessHours: "21:00 - 06:00",
    businessLocation: { name: "Downtown Vinewood", x: 372.1, y: 252.4 },
    phone: "555-GALAXY",
    followersCount: 43200,
    followingCount: 65,
    postsCount: 95,
  },
  eva_stream: {
    id: "user_eva",
    username: "eva_rider",
    handle: "@eva_rider",
    name: "Eva Rostova",
    avatar: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&auto=format&fit=crop&q=80",
    bio: "🏍️ Ducati & Superbike lover | 🔴 Élő stream minden este | Los Santos Vibe",
    verified: true,
    isBusiness: false,
    followersCount: 38900,
    followingCount: 210,
    postsCount: 47,
    isFollowing: true,
  },
};

const INITIAL_STORIES: InstaSnapStory[] = [
  {
    id: "story_1",
    userId: "biz_casino",
    author: VERIFIED_ACCOUNTS.diamond_casino,
    mediaUrl: "https://images.unsplash.com/photo-1511193311914-0346f16efe90?w=800&auto=format&fit=crop&q=80",
    mediaType: "image",
    filter: "warm",
    caption: "🎰 Ma este 2x esély a Lucky Wheel keréken! Nyerj egy Truffade Nero szuperautót!",
    location: "The Diamond Casino",
    createdAt: Date.now() - 3600 * 1000 * 2,
    expiresAt: Date.now() + 3600 * 1000 * 22,
    viewsCount: 4230,
    likesCount: 318,
    repliesCount: 24,
    sharesCount: 17,
    isLiked: false,
    isViewed: false,
  },
  {
    id: "story_2",
    userId: "user_eva",
    author: VERIFIED_ACCOUNTS.eva_stream,
    mediaUrl: "https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=800&auto=format&fit=crop&q=80",
    mediaType: "image",
    filter: "cyber",
    caption: "🏍️ Éjszakai gurulás a Great Ocean Highway-en! Csatlakozzatok az élő streamhez!",
    location: "Pacific Bluffs Highway",
    createdAt: Date.now() - 3600 * 1000 * 4,
    expiresAt: Date.now() + 3600 * 1000 * 20,
    viewsCount: 2890,
    likesCount: 205,
    repliesCount: 18,
    sharesCount: 12,
    isLiked: true,
    isViewed: false,
  },
  {
    id: "story_3",
    userId: "biz_burgershot",
    author: VERIFIED_ACCOUNTS.burgershot,
    mediaUrl: "https://images.unsplash.com/photo-1550547660-d9450f859349?w=800&auto=format&fit=crop&q=80",
    mediaType: "image",
    filter: "vintage",
    caption: "🔥 Új Mega Cheesy Bleeder burger érkezett! Kérj hozzá extra burgonyát!",
    location: "Burger Shot Vespucci",
    createdAt: Date.now() - 3600 * 1000 * 7,
    expiresAt: Date.now() + 3600 * 1000 * 17,
    viewsCount: 1540,
    likesCount: 96,
    repliesCount: 7,
    sharesCount: 5,
    isLiked: false,
    isViewed: false,
  },
  {
    id: "story_4",
    userId: "biz_bennys",
    author: VERIFIED_ACCOUNTS.bennys,
    mediaUrl: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&auto=format&fit=crop&q=80",
    mediaType: "image",
    filter: "neon",
    caption: "⚡ Frissen elkészült Porsche 911 GT3 RS widebody szett! Vélemények?",
    location: "Benny's Garage",
    createdAt: Date.now() - 3600 * 1000 * 11,
    expiresAt: Date.now() + 3600 * 1000 * 13,
    viewsCount: 3100,
    likesCount: 244,
    repliesCount: 31,
    sharesCount: 21,
    isLiked: false,
    isViewed: false,
  },
];

const INITIAL_POSTS: InstaSnapPost[] = [
  {
    id: "post_1",
    author: VERIFIED_ACCOUNTS.diamond_casino,
    mediaType: "image",
    mediaUrls: [
      "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=800&auto=format&fit=crop&q=80",
    ],
    caption: "🏆 A Diamond Casino bemutatja az e heti Lucky Wheel pódiumautót! Próbálj szerencsét minden nap ingyenes pörgetéssel a főteremben! ✨🥂",
    tags: ["#DiamondCasino", "#LosSantosVIP", "#LuxuryLifestyle", "#Supercar"],
    location: { name: "The Diamond Casino & Resort", x: 924.5, y: 47.1 },
    timestamp: "1 órája",
    likesCount: 1420,
    isLiked: false,
    commentsCount: 38,
    isSaved: false,
    savesCount: 142,
    sharesCount: 56,
    businessAction: {
      type: "gps",
      label: "📍 Navigáció a Kaszinóhoz (GPS)",
      deal: "Ingyenes VIP belépő a hétvégén!",
      coords: { x: 924.5, y: 47.1 },
    },
    comments: [
      {
        id: "c_1",
        author: VERIFIED_ACCOUNTS.eva_stream,
        text: "Ma este ott leszek a tetőtéri bárban! 🍸🔥",
        timestamp: "45p",
        likesCount: 14,
        isLiked: true,
      },
      {
        id: "c_2",
        author: VERIFIED_ACCOUNTS.bennys,
        text: "Ha megnyeritek, hozzátok el Bennyhez a tuningért! 🛠️",
        timestamp: "30p",
        likesCount: 28,
        isLiked: false,
      },
    ],
  },
  {
    id: "post_2",
    author: VERIFIED_ACCOUNTS.eva_stream,
    mediaType: "reel",
    mediaUrls: [
      "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&auto=format&fit=crop&q=80",
    ],
    caption: "Esti drift edzés a Vinewood Hills kanyarjaiban! 🔥🏎️ Semmi sem fogható ehhez a hangulathoz.",
    tags: ["#DriftLife", "#VinewoodHills", "#JDM", "#NightDrive"],
    location: { name: "Vinewood Hills Observatory", x: -425.2, y: 1120.4 },
    timestamp: "3 órája",
    likesCount: 2850,
    isLiked: true,
    commentsCount: 64,
    isSaved: true,
    savesCount: 310,
    sharesCount: 180,
    audioTitle: "Nightcall (Synthwave Remix)",
    audioArtist: "Kavinsky",
    comments: [
      {
        id: "c_3",
        author: VERIFIED_ACCOUNTS.me,
        text: "Brutális ívek voltak! Következőre jövök én is! 🏁",
        timestamp: "2 órája",
        likesCount: 9,
        isLiked: false,
      },
    ],
  },
  {
    id: "post_3",
    author: VERIFIED_ACCOUNTS.burgershot,
    mediaType: "image",
    mediaUrls: [
      "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=800&auto=format&fit=crop&q=80",
    ],
    caption: "🍔 Éhes vagy szolgálat vagy meló után? A Vespucci Burger Shotban most minden Heart Stopper menühöz AJÁNDÉK eper shake jár! 🥤🍟",
    tags: ["#BurgerShot", "#FoodPornLS", "#BleederBurger"],
    location: { name: "Burger Shot Vespucci", x: -1187.2, y: -884.3 },
    timestamp: "5 órája",
    likesCount: 890,
    isLiked: false,
    commentsCount: 19,
    isSaved: false,
    savesCount: 65,
    sharesCount: 24,
    businessAction: {
      type: "gps",
      label: "🍔 Útvonal a Burger Shothoz",
      deal: "Ajándék Shake minden menühöz!",
      coords: { x: -1187.2, y: -884.3 },
      phone: "555-BURGER",
    },
    comments: [],
  },
  {
    id: "post_4",
    author: VERIFIED_ACCOUNTS.lspd,
    mediaType: "image",
    mediaUrls: [
      "https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=800&auto=format&fit=crop&q=80",
    ],
    caption: "🚨 BIZTONSÁGI FELHÍVÁS: Fokozott közúti ellenőrzések a hétvégén a Del Perro Freeway mentén. Kérjük a sofőröket, tartsák be a sebességhatárokat! A LSPD toborzóirodája pedig várja az új kadétokat.",
    tags: ["#LSPD", "#SafetyFirst", "#LosSantosPolice", "#ProtectAndServe"],
    location: { name: "Mission Row Police Dept.", x: 428.2, y: -984.6 },
    timestamp: "8 órája",
    likesCount: 1650,
    isLiked: false,
    commentsCount: 52,
    isSaved: false,
    savesCount: 84,
    sharesCount: 120,
    businessAction: {
      type: "call",
      label: "📞 Segélyhívás (911)",
      phone: "911",
    },
    comments: [],
  },
];

const INITIAL_LIVES: InstaSnapLive[] = [
  {
    id: "live_1",
    streamer: VERIFIED_ACCOUNTS.eva_stream,
    title: "🔴 Éjszakai Szuperautó Vadászat & Találkozó a reptéren! | TIPPEK / DONATE BEKAPCSOLVA 💸",
    category: "Autós Találkozó & RP",
    viewersCount: 428,
    isLive: true,
    totalTips: 8500,
    startedAt: "25 perce",
    chatMessages: [
      {
        id: "lm_1",
        user: VERIFIED_ACCOUNTS.diamond_casino,
        text: "Aki a legszebb géppel jön, VIP pezsgőt kap a kaszinóban! 🍾",
        timestamp: "21:40",
      },
      {
        id: "lm_2",
        user: VERIFIED_ACCOUNTS.bennys,
        text: "Küldtem egy $500-as Nitro borravalót! 🔥",
        timestamp: "21:42",
        isTip: true,
        tipAmount: 500,
        tipGift: "🚀 Super Nitro",
      },
      {
        id: "lm_3",
        user: VERIFIED_ACCOUNTS.me,
        text: "Már látom a konvojt a hídon! 😍",
        timestamp: "21:43",
      },
    ],
  },
];

export const DARK_INSTA_USER: InstaSnapUser = {
  id: "instasnap_dark",
  username: "dark",
  handle: "@dark",
  name: "Dark",
  avatar: "",
  bio: "Névtelen InstaSnap-bejegyzés",
  verified: false,
  isBusiness: false,
  followersCount: 0,
  followingCount: 0,
  postsCount: 0,
  isFollowing: false,
  profileComplete: true,
  anonymousMode: true,
};

export const EMPTY_INSTA_USER: InstaSnapUser = {
  id: "local_unconfigured",
  username: "",
  handle: "",
  name: "InstaSnap profil",
  avatar: "",
  bio: "",
  verified: false,
  isBusiness: false,
  followersCount: 0,
  followingCount: 0,
  postsCount: 0,
  isFollowing: false,
  profileComplete: false,
  anonymousMode: false,
};

const INSTA_SYSTEM_USER: InstaSnapUser = {
  ...EMPTY_INSTA_USER,
  id: "instasnap_system",
  username: "instasnap",
  handle: "@instasnap",
  name: "InstaSnap",
  profileComplete: true,
};

const LEGACY_TEST_ACCOUNT_IDS = new Set(["user_me", "biz_casino", "biz_burgershot", "biz_bennys", "faction_lspd", "user_eva"]);

interface InstaSnapContextType {
  currentUser: InstaSnapUser;
  setCurrentUser: Dispatch<SetStateAction<InstaSnapUser>>;
  posts: InstaSnapPost[];
  stories: InstaSnapStory[];
  lives: InstaSnapLive[];
  notifications: InstaSnapNotification[];
  users: InstaSnapUser[];
  hashtags: string[];
  walletBalance: number;
  liveBankBalance: number;
  bankProviderName: string;
  walletTransactions: LiveWalletTransaction[];
  walletSummary: LiveWalletSummary;
  verifiedBusinesses: InstaSnapUser[];
  activeStoryIndex: number | null;
  activeStoryAuthorId: string | null;
  activeLiveId: string | null;
  
  // Actions
  toggleLikePost: (postId: string) => void;
  toggleSavePost: (postId: string) => void;
  sharePost: (postId: string) => void;
  saveHashtag: (tag: string) => void;
  saveProfile: (profile: {
    username: string;
    name: string;
    avatar: string;
    bio: string;
    isBusiness?: boolean;
    anonymousMode?: boolean;
  }) => void;
  addComment: (postId: string, text: string) => void;
  createPost: (params: {
    caption: string;
    mediaUrl: string;
    mediaUrls?: string[];
    mediaType?: "image" | "reel";
    tags?: string[];
    taggedUserIds?: string[];
    locationName?: string;
    isBusinessPromo?: boolean;
    promoDeal?: string;
    postTemplate?: "standard" | "advertisement";
    advertisement?: {
      headline?: string;
      description?: string;
      sponsorLabel?: string;
    };
    businessAction?: InstaSnapPost["businessAction"];
  }) => void;
  createStory: (params: {
    mediaUrl: string;
    caption?: string;
    filter?: StoryFilter;
    location?: string;
  }) => void;
  likeStory: (storyId: string) => void;
  replyStory: (storyId: string, message: string) => void;
  shareStory: (storyId: string) => void;
  openStoryViewer: (authorId: string) => void;
  closeStoryViewer: () => void;
  joinLive: (liveId: string) => void;
  leaveLive: () => void;
  sendLiveComment: (liveId: string, text: string) => void;
  sendLiveTip: (liveId: string, amount: number, giftName: string) => Promise<boolean>;
  topUpLiveWallet: (amount: number) => Promise<boolean>;
  startOwnLive: (title: string, category: string) => void;
  endOwnLive: () => void;
  toggleFollowUser: (userId: string) => void;
  setGpsLocation: (name: string, x?: number, y?: number) => void;
}

const InstaSnapContext = createContext<InstaSnapContextType | null>(null);

export function InstaSnapProvider({ children }: { children: ReactNode }) {
  const fiveM = isFiveMEnv();
  const [currentUser, setCurrentUser] = useState<InstaSnapUser>(() => {
    if (fiveM) return EMPTY_INSTA_USER;
    const saved = localStorage.getItem("nexus_instasnap_user");
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as InstaSnapUser;
        if (parsed?.id && parsed.id !== "user_me") return parsed;
      } catch {}
    }
    return EMPTY_INSTA_USER;
  });

  const [posts, setPosts] = useState<InstaSnapPost[]>(() => {
    if (fiveM) return [];
    const saved = localStorage.getItem("nexus_instasnap_posts");
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as InstaSnapPost[];
        return parsed.filter((post) => !LEGACY_TEST_ACCOUNT_IDS.has(post.author.id));
      } catch {}
    }
    return [];
  });

  const [stories, setStories] = useState<InstaSnapStory[]>(() => {
    if (fiveM) return [];
    const saved = localStorage.getItem("nexus_instasnap_stories");
    if (saved) {
      try {
        const parsed: InstaSnapStory[] = JSON.parse(saved);
        // Filter out expired stories (> 24 hours)
        const now = Date.now();
        return parsed.filter((story) => story.expiresAt > now && !LEGACY_TEST_ACCOUNT_IDS.has(story.author.id));
      } catch {}
    }
    return [];
  });

  const [lives, setLives] = useState<InstaSnapLive[]>([]);
  const [users, setUsers] = useState<InstaSnapUser[]>([]);
  const [hashtags, setHashtags] = useState<string[]>([
    "#LosSantos", "#InstaSnap", "#CarMeet", "#NightDrive", "#CasinoVIP", "#Roleplay", "#LSPD",
  ]);
  const [notifications, setNotifications] = useState<InstaSnapNotification[]>([]);
  const [activeStoryAuthorId, setActiveStoryAuthorId] = useState<string | null>(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [activeLiveId, setActiveLiveId] = useState<string | null>(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [liveBankBalance, setLiveBankBalance] = useState(0);
  const [bankProviderName, setBankProviderName] = useState("Bankszámla");
  const [walletTransactions, setWalletTransactions] = useState<LiveWalletTransaction[]>([]);
  const [walletSummary, setWalletSummary] = useState<LiveWalletSummary>({ totalSent: 0, totalReceived: 0, totalToppedUp: 0 });

  const { addNotification } = useNotificationsStore();
  const { bankAccount, transferMoney } = useBankStore();
  const { activeAccount } = useAccountStore();
  const { activeDeviceId, activePhoneId } = usePhoneCoreStore();

  useEffect(() => {
    if (!fiveM) setLiveBankBalance(bankAccount);
  }, [bankAccount, fiveM]);

  // Sync active Nexus Account with InstaSnap current user
  useEffect(() => {
    if (activeAccount) {
      setCurrentUser((prev) => ({
        ...prev,
        id: activeAccount.id,
        username: activeAccount.username,
        handle: `@${activeAccount.username}`,
        name: activeAccount.displayName,
        avatar: activeAccount.avatarUrl,
        bio: activeAccount.bio || prev.bio,
        verified: !!activeAccount.verified,
        isBusiness: !!activeAccount.isBusiness,
        postsCount: activeAccount.postsCount ?? prev.postsCount,
        followersCount: activeAccount.followersCount ?? prev.followersCount,
        followingCount: activeAccount.followingCount ?? prev.followingCount,
      }));
    }
  }, [activeAccount]);

  const requestFeed = useCallback((
    profile: InstaSnapUser = currentUser,
    context?: { deviceId?: string | null; phoneId?: string | null },
  ) => {
    if (!fiveM) return;
    void fetchNui("instasnap_getPosts", {
      profile,
      deviceId: context?.deviceId ?? activeDeviceId,
      phoneId: context?.phoneId ?? activePhoneId,
    });
  }, [activeDeviceId, activePhoneId, currentUser, fiveM]);

  useEffect(() => {
    if (!fiveM || !activeAccount) return;
    requestFeed({
      ...currentUser,
      id: activeAccount.id,
      username: activeAccount.username,
      handle: `@${activeAccount.username}`,
      name: activeAccount.displayName,
      avatar: activeAccount.avatarUrl,
      bio: activeAccount.bio || currentUser.bio,
      verified: !!activeAccount.verified,
      isBusiness: !!activeAccount.isBusiness,
    });
    // A szerver a stabil phoneId-t használja; az account változásakor csak a publikus profilt szinkronizáljuk.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAccount, fiveM]);

  // A FiveM szerver válasza az adatbázisból felépített, telefonhoz kötött állapot.
  useNuiEvent<{
    posts?: InstaSnapPost[];
    stories?: InstaSnapStory[];
    lives?: InstaSnapLive[];
    users?: InstaSnapUser[];
    hashtags?: string[];
    currentUser?: InstaSnapUser;
    walletBalance?: number;
    bankBalance?: number;
    bankProvider?: string;
    walletTransactions?: LiveWalletTransaction[];
    walletSummary?: LiveWalletSummary;
    deviceId?: string;
    phoneId?: string;
  }>("instasnap:feed", (payload) => {
    if (payload?.deviceId && payload.deviceId !== activeDeviceId) return;
    if (payload?.phoneId && payload.phoneId !== activePhoneId) return;
    setPosts(Array.isArray(payload?.posts) ? payload.posts : []);
    setStories(Array.isArray(payload?.stories) ? payload.stories.map((story) => ({
      ...story,
      likesCount: Number(story.likesCount || 0),
      repliesCount: Number(story.repliesCount || 0),
      sharesCount: Number(story.sharesCount || 0),
    })) : []);
    setLives(Array.isArray(payload?.lives) ? payload.lives : []);
    setWalletBalance(Math.max(0, Number(payload?.walletBalance || 0)));
    setLiveBankBalance(Math.max(0, Number(payload?.bankBalance || 0)));
    if (payload?.bankProvider) setBankProviderName(payload.bankProvider);
    setWalletTransactions(Array.isArray(payload?.walletTransactions) ? payload.walletTransactions : []);
    setWalletSummary({
      totalSent: Math.max(0, Number(payload?.walletSummary?.totalSent || 0)),
      totalReceived: Math.max(0, Number(payload?.walletSummary?.totalReceived || 0)),
      totalToppedUp: Math.max(0, Number(payload?.walletSummary?.totalToppedUp || 0)),
    });
    if (Array.isArray(payload?.users)) setUsers(payload.users);
    if (Array.isArray(payload?.hashtags) && payload.hashtags.length > 0) setHashtags(payload.hashtags);
    if (payload?.currentUser) setCurrentUser(payload.currentUser);
  });

  useNuiEvent("instasnap:changed", () => requestFeed());
  useNuiEvent<{ deviceId?: string; phoneId?: string }>("phone:deviceReady", (payload) => {
    if (!fiveM) return;
    setCurrentUser(EMPTY_INSTA_USER);
    setPosts([]);
    setStories([]);
    setLives([]);
    setUsers([]);
    setNotifications([]);
    setActiveStoryAuthorId(null);
    setActiveStoryIndex(null);
    setActiveLiveId(null);
    setWalletBalance(0);
    setLiveBankBalance(0);
    setBankProviderName("Bankszámla");
    setWalletTransactions([]);
    setWalletSummary({ totalSent: 0, totalReceived: 0, totalToppedUp: 0 });
    requestFeed(EMPTY_INSTA_USER, payload);
  });
  useNuiEvent("phone:deviceClosed", () => {
    if (!fiveM) return;
    setCurrentUser(EMPTY_INSTA_USER);
    setPosts([]);
    setStories([]);
    setLives([]);
    setUsers([]);
    setNotifications([]);
    setActiveStoryAuthorId(null);
    setActiveStoryIndex(null);
    setActiveLiveId(null);
    setWalletBalance(0);
    setLiveBankBalance(0);
    setWalletTransactions([]);
    setWalletSummary({ totalSent: 0, totalReceived: 0, totalToppedUp: 0 });
  });

  useNuiEvent<{ message?: string }>("instasnap:error", (payload) => {
    addNotification({
      id: `instasnap_error_${Date.now()}`,
      appId: "instasnap",
      title: "InstaSnap hiba",
      body: payload?.message || "Az InstaSnap művelet nem sikerült.",
      time: "Most",
    });
  });

  useNuiEvent<{ success?: boolean; message?: string; balance?: number; bankBalance?: number; bankProvider?: string }>("instasnap:walletResult", (payload) => {
    if (typeof payload?.balance === "number") setWalletBalance(Math.max(0, payload.balance));
    if (typeof payload?.bankBalance === "number") setLiveBankBalance(Math.max(0, payload.bankBalance));
    if (payload?.bankProvider) setBankProviderName(payload.bankProvider);
    if (payload?.success) requestFeed();
    addNotification({
      id: `instasnap_wallet_${Date.now()}`,
      appId: "instasnap",
      title: payload?.success ? "InstaSnap Live" : "Sikertelen művelet",
      body: payload?.message || (payload?.success ? "Az egyenleg frissült." : "A művelet nem sikerült."),
      time: "Most",
    });
  });

  useNuiEvent<InstaSnapPost>("instasnap_newPost", (post) => {
    if (post) {
      setPosts((prev) => [post, ...prev.filter((p) => p.id !== post.id)]);
    }
  });

  useNuiEvent<InstaSnapStory>("instasnap_newStory", (story) => {
    if (story) {
      setStories((prev) => [story, ...prev.filter((s) => s.id !== story.id)]);
    }
  });

  // Persist user & posts
  useEffect(() => {
    if (fiveM) return;
    localStorage.setItem("nexus_instasnap_user", JSON.stringify(currentUser));
  }, [currentUser, fiveM]);

  useEffect(() => {
    if (fiveM) return;
    localStorage.setItem("nexus_instasnap_posts", JSON.stringify(posts));
  }, [posts, fiveM]);

  useEffect(() => {
    if (fiveM) return;
    localStorage.setItem("nexus_instasnap_stories", JSON.stringify(stories));
  }, [stories, fiveM]);

  const verifiedBusinesses = users.filter((a) => a.isBusiness);

  // Like a post
  const toggleLikePost = useCallback((postId: string) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const willLike = !p.isLiked;
        return {
          ...p,
          isLiked: willLike,
          likesCount: willLike ? p.likesCount + 1 : Math.max(0, p.likesCount - 1),
        };
      })
    );

    if (isFiveMEnv()) {
      fetchNui("instasnap_likePost", { postId, profile: currentUser });
    }
  }, [currentUser]);

  // Bookmark / Save
  const toggleSavePost = useCallback((postId: string) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const willSave = !p.isSaved;
        return {
          ...p,
          isSaved: willSave,
          savesCount: willSave ? p.savesCount + 1 : Math.max(0, p.savesCount - 1),
        };
      })
    );

    if (isFiveMEnv()) {
      fetchNui("instasnap_toggleSave", { postId, profile: currentUser });
    }
  }, [currentUser]);

  const sharePost = useCallback((postId: string) => {
    setPosts((prev) => prev.map((post) => (
      post.id === postId ? { ...post, sharesCount: post.sharesCount + 1 } : post
    )));
    if (isFiveMEnv()) {
      fetchNui("instasnap_sharePost", { postId, profile: currentUser });
    }
  }, [currentUser]);

  const saveHashtag = useCallback((value: string) => {
    const clean = value.trim().replace(/\s+/g, "").replace(/^#+/, "");
    if (!clean) return;
    const tag = `#${clean}`;
    setHashtags((previous) => previous.includes(tag) ? previous : [tag, ...previous]);
    if (isFiveMEnv()) {
      fetchNui("instasnap_saveHashtag", { tag, profile: currentUser });
    }
  }, [currentUser]);

  const saveProfile = useCallback((profile: {
    username: string;
    name: string;
    avatar: string;
    bio: string;
    isBusiness?: boolean;
    anonymousMode?: boolean;
  }) => {
    const username = profile.username.trim().replace(/^@+/, "").replace(/\s+/g, "_");
    const nextUser: InstaSnapUser = {
      ...currentUser,
      ...profile,
      username,
      handle: `@${username}`,
      profileComplete: true,
      anonymousMode: Boolean(profile.anonymousMode),
    };
    setCurrentUser(nextUser);
    setUsers((previous) => [nextUser, ...previous.filter((user) => user.id !== nextUser.id)]);
    if (isFiveMEnv()) {
      fetchNui("instasnap_saveProfile", { ...profile, username, profile: currentUser });
    }
  }, [currentUser]);

  // Add a comment
  const addComment = useCallback(
    (postId: string, text: string) => {
      if (!text.trim()) return;
      const newComment: InstaSnapComment = {
        id: `c_${Date.now()}`,
        author: currentUser,
        text: text.trim(),
        timestamp: "Most",
        likesCount: 0,
        isLiked: false,
      };

      setPosts((prev) =>
        prev.map((p) => {
          if (p.id !== postId) return p;
          return {
            ...p,
            commentsCount: p.commentsCount + 1,
            comments: [...p.comments, newComment],
          };
        })
      );

      if (isFiveMEnv()) {
        fetchNui("instasnap_addComment", { postId, text, profile: currentUser });
      }
    },
    [currentUser]
  );

  // Create a new feed or reel post
  const createPost = useCallback(
    (params: {
      caption: string;
      mediaUrl: string;
      mediaUrls?: string[];
      mediaType?: "image" | "reel";
      tags?: string[];
      taggedUserIds?: string[];
      locationName?: string;
      isBusinessPromo?: boolean;
      promoDeal?: string;
      postTemplate?: "standard" | "advertisement";
      advertisement?: {
        headline?: string;
        description?: string;
        sponsorLabel?: string;
      };
      businessAction?: InstaSnapPost["businessAction"];
    }) => {
      const mediaUrls = params.mediaUrls?.length ? params.mediaUrls : [params.mediaUrl];
      const taggedPeople = users.filter((user) => params.taggedUserIds?.includes(user.id));
      const newPost: InstaSnapPost = {
        id: `post_${Date.now()}`,
        author: currentUser.anonymousMode ? DARK_INSTA_USER : currentUser,
        ownerId: currentUser.id,
        anonymous: Boolean(currentUser.anonymousMode),
        mediaType: mediaUrls.length > 1 ? "carousel" : params.mediaType || "image",
        mediaUrls,
        caption: params.caption,
        tags: params.tags || ["#LosSantos", "#InstaSnap"],
        taggedPeople,
        postTemplate: params.postTemplate || (params.isBusinessPromo ? "advertisement" : "standard"),
        isAdvertisement: params.postTemplate === "advertisement" || params.isBusinessPromo,
        advertisement: params.advertisement,
        location: params.locationName ? { name: params.locationName } : undefined,
        timestamp: "Épp most",
        likesCount: 0,
        isLiked: false,
        commentsCount: 0,
        comments: [],
        isSaved: false,
        savesCount: 0,
        sharesCount: 0,
        audioTitle: params.mediaType === "reel" ? "Original Sound - " + currentUser.username : undefined,
        businessAction: params.businessAction || (params.isBusinessPromo
          ? {
              type: "promo",
              label: "⭐ Kiemelt Ajánlat",
              deal: params.promoDeal || "Különleges akció a profilunkon!",
            }
          : undefined),
      };

      setPosts((prev) => [newPost, ...prev]);
      setCurrentUser((u) => ({ ...u, postsCount: u.postsCount + 1 }));

      addNotification({
        id: `notif_post_${Date.now()}`,
        appId: "instasnap",
        title: "InstaSnap",
        body: "A bejegyzésed sikeresen közzétéve a hírfolyamban!",
        time: "Most",
      });

      if (isFiveMEnv()) {
        fetchNui("instasnap_createPost", {
          ...params,
          mediaUrls,
          anonymous: Boolean(currentUser.anonymousMode),
          profile: currentUser,
        });
      }
    },
    [currentUser, addNotification, users]
  );

  // Create a 24-hour Story
  const createStory = useCallback(
    (params: {
      mediaUrl: string;
      caption?: string;
      filter?: StoryFilter;
      location?: string;
    }) => {
      const now = Date.now();
      const newStory: InstaSnapStory = {
        id: `story_${now}`,
        userId: currentUser.anonymousMode ? DARK_INSTA_USER.id : currentUser.id,
        ownerId: currentUser.id,
        anonymous: Boolean(currentUser.anonymousMode),
        author: currentUser.anonymousMode ? DARK_INSTA_USER : currentUser,
        mediaUrl: params.mediaUrl,
        mediaType: "image",
        filter: params.filter || "normal",
        caption: params.caption,
        location: params.location,
        createdAt: now,
        expiresAt: now + 24 * 3600 * 1000, // 24 hours expiry
        viewsCount: 1,
        likesCount: 0,
        repliesCount: 0,
        sharesCount: 0,
        isLiked: false,
        isViewed: true,
      };

      setStories((prev) => [newStory, ...prev]);

      addNotification({
        id: `notif_story_${now}`,
        appId: "instasnap",
        title: "InstaSnap Sztori",
        body: "A 24 órás történeted elérhető a követőid számára!",
        time: "Most",
      });

      if (isFiveMEnv()) {
        fetchNui("instasnap_postStory", { ...newStory, profile: currentUser });
      }
    },
    [currentUser, addNotification]
  );

  // Like a story
  const likeStory = useCallback((storyId: string) => {
    setStories((prev) =>
      prev.map((s) => {
        if (s.id !== storyId) return s;
        const willLike = !s.isLiked;
        return {
          ...s,
          isLiked: willLike,
          likesCount: Math.max(0, (s.likesCount || 0) + (willLike ? 1 : -1)),
        };
      })
    );
    if (isFiveMEnv()) {
      fetchNui("instasnap_likeStory", { storyId, profile: currentUser });
    }
  }, [currentUser]);

  const replyStory = useCallback((storyId: string, message: string) => {
    const clean = message.trim();
    if (!clean) return;
    setStories((previous) => previous.map((story) => (
      story.id === storyId
        ? { ...story, repliesCount: (story.repliesCount || 0) + 1 }
        : story
    )));
    if (isFiveMEnv()) {
      void fetchNui("instasnap_replyStory", { storyId, message: clean, profile: currentUser });
    }
  }, [currentUser]);

  const shareStory = useCallback((storyId: string) => {
    setStories((previous) => previous.map((story) => (
      story.id === storyId
        ? { ...story, sharesCount: (story.sharesCount || 0) + 1 }
        : story
    )));
    if (isFiveMEnv()) {
      void fetchNui("instasnap_shareStory", { storyId, profile: currentUser });
    }
    addNotification({
      id: `instasnap_story_share_${Date.now()}`,
      appId: "instasnap",
      title: "InstaSnap sztori",
      body: "A sztorit megosztottad.",
      time: "Most",
    });
  }, [addNotification, currentUser]);

  // Story Viewer
  const openStoryViewer = useCallback((authorId: string) => {
    setActiveStoryAuthorId(authorId);
    setActiveStoryIndex(0);
    // Mark as viewed
    setStories((prev) =>
      prev.map((s) => (s.userId === authorId ? { ...s, isViewed: true } : s))
    );
    if (isFiveMEnv()) {
      stories
        .filter((story) => story.userId === authorId && !story.isViewed)
        .forEach((story) => fetchNui("instasnap_viewStory", { storyId: story.id, profile: currentUser }));
    }
  }, [currentUser, stories]);

  const closeStoryViewer = useCallback(() => {
    setActiveStoryAuthorId(null);
    setActiveStoryIndex(null);
  }, []);

  // Live Stream
  const joinLive = useCallback((liveId: string) => {
    setActiveLiveId(liveId);
    setLives((prev) =>
      prev.map((l) => (l.id === liveId ? { ...l, viewersCount: l.viewersCount + 1 } : l))
    );
    if (isFiveMEnv()) {
      fetchNui("instasnap_joinLive", { liveId, profile: currentUser });
    }
  }, [currentUser]);

  const leaveLive = useCallback(() => {
    if (activeLiveId) {
      setLives((prev) =>
        prev.map((l) =>
          l.id === activeLiveId ? { ...l, viewersCount: Math.max(1, l.viewersCount - 1) } : l
        )
      );
    }
    setActiveLiveId(null);
  }, [activeLiveId]);

  const sendLiveComment = useCallback(
    (liveId: string, text: string) => {
      if (!text.trim()) return;
      const msg: LiveChatMessage = {
        id: `lmsg_${Date.now()}`,
        user: currentUser,
        text: text.trim(),
        timestamp: "Most",
      };

      setLives((prev) =>
        prev.map((l) => {
          if (l.id !== liveId) return l;
          return {
            ...l,
            chatMessages: [...l.chatMessages, msg],
          };
        })
      );

      if (isFiveMEnv()) {
        fetchNui("instasnap_sendLiveComment", { liveId, message: text, profile: currentUser });
      }
    },
    [currentUser]
  );

  // Send a Tip / Donation in Live Stream
  const sendLiveTip = useCallback(
    async (liveId: string, amount: number, giftName: string): Promise<boolean> => {
      if (walletBalance < amount) {
        return false;
      }

      setWalletBalance((previous) => Math.max(0, previous - amount));

      const tipMsg: LiveChatMessage = {
        id: `tip_${Date.now()}`,
        user: currentUser,
        text: `Küldött egy ${giftName} ajándékot!`,
        timestamp: "Most",
        isTip: true,
        tipAmount: amount,
        tipGift: giftName,
      };

      setWalletTransactions((previous) => [{
        id: `wallet_${tipMsg.id}`,
        amount: -amount,
        type: "gift_sent",
        description: giftName,
        counterparty: lives.find((live) => live.id === liveId)?.streamer.username,
        timestamp: "Most",
      }, ...previous].slice(0, 30));
      setWalletSummary((previous) => ({ ...previous, totalSent: previous.totalSent + amount }));

      setLives((prev) =>
        prev.map((l) => {
          if (l.id !== liveId) return l;
          return {
            ...l,
            totalTips: l.totalTips + amount,
            chatMessages: [...l.chatMessages, tipMsg],
          };
        })
      );

      addNotification({
        id: `notif_tip_${Date.now()}`,
        appId: "instasnap",
        title: "InstaSnap Live Ajándék",
        body: `Sikeresen elküldtél $${amount.toLocaleString()} borravalót (${giftName})!`,
        time: "Most",
      });

      if (isFiveMEnv()) {
        fetchNui("instasnap_sendTip", { liveId, amount, giftName, messageId: tipMsg.id, profile: currentUser });
      }

      return true;
    },
    [walletBalance, currentUser, addNotification, lives]
  );

  const topUpLiveWallet = useCallback(async (amount: number): Promise<boolean> => {
    const fiveMRuntime = isFiveMEnv();
    const availableBankBalance = fiveMRuntime ? liveBankBalance : bankAccount;
    // FiveM alatt a szerver az autoritás. A kliensoldali egyenleg lehet régebbi,
    // ezért önmagában nem blokkolhatja a valódi banki terhelés megkísérlését.
    if (amount <= 0 || (!fiveMRuntime && availableBankBalance < amount)) {
      addNotification({
        id: `instasnap_topup_error_${Date.now()}`,
        appId: "instasnap",
        title: "Nincs elegendő banki fedezet",
        body: "Válassz kisebb feltöltési összeget, vagy helyezz pénzt a bankszámládra.",
        time: "Most",
      });
      return false;
    }

    if (!fiveMRuntime) {
      const debited = await transferMoney("INSTASNAP-LIVE", amount, "InstaSnap Live egyenleg feltöltés");
      if (!debited) return false;
      setWalletBalance((previous) => previous + amount);
      setWalletTransactions((previous) => [{
        id: `wallet_topup_${Date.now()}`,
        amount,
        type: "topup",
        description: "Live-egyenleg feltöltés",
        timestamp: "Most",
      }, ...previous].slice(0, 30));
      setWalletSummary((previous) => ({ ...previous, totalToppedUp: previous.totalToppedUp + amount }));
      addNotification({
        id: `instasnap_topup_${Date.now()}`,
        appId: "instasnap",
        title: "InstaSnap Live",
        body: `$${amount.toLocaleString()} hozzáadva a Live-egyenleghez.`,
        time: "Most",
      });
      return true;
    }

    await fetchNui("instasnap_topUpWallet", { amount, profile: currentUser });
    return true;
  }, [addNotification, bankAccount, currentUser, liveBankBalance, transferMoney]);

  const startOwnLive = useCallback(
    (title: string, category: string) => {
      const newLive: InstaSnapLive = {
        id: `live_my_${Date.now()}`,
        streamer: currentUser,
        title: title || "🔴 Élő adás a városból!",
        category: category || "Los Santos Hangulat",
        viewersCount: 12,
        isLive: true,
        totalTips: 0,
        startedAt: "Épp most",
        chatMessages: [
          {
            id: `sys_${Date.now()}`,
            user: INSTA_SYSTEM_USER,
            text: "Kérjük tartsátok tiszteletben a közösségi irányelveket!",
            timestamp: "Most",
          },
        ],
      };

      setLives((prev) => [newLive, ...prev]);
      setActiveLiveId(newLive.id);

      addNotification({
        id: `notif_live_${Date.now()}`,
        appId: "instasnap",
        title: "InstaSnap Élő Adás",
        body: "Az élő közvetítésed elindult! A követőid értesítést kaptak.",
        time: "Most",
      });

      if (isFiveMEnv()) {
        fetchNui("instasnap_startLive", { ...newLive, profile: currentUser });
      }
    },
    [currentUser, addNotification]
  );

  const endOwnLive = useCallback(() => {
    if (activeLiveId) {
      if (isFiveMEnv()) {
        fetchNui("instasnap_endLive", { liveId: activeLiveId, profile: currentUser });
      }
      setLives((prev) => prev.filter((l) => l.id !== activeLiveId));
      setActiveLiveId(null);
    }
  }, [activeLiveId, currentUser]);

  // Follow / Unfollow
  const toggleFollowUser = useCallback((userId: string) => {
    const targetUser = users.find((user) => user.id === userId);
    const willFollow = !targetUser?.isFollowing;
    setUsers((prev) => prev.map((user) => {
      if (user.id !== userId) return user;
      return {
        ...user,
        isFollowing: willFollow,
        followersCount: Math.max(0, user.followersCount + (willFollow ? 1 : -1)),
      };
    }));
    setPosts((prev) => prev.map((post) => {
      if (post.author.id !== userId) return post;
      const nextFollowing = !post.author.isFollowing;
      return {
        ...post,
        author: {
          ...post.author,
          isFollowing: nextFollowing,
          followersCount: Math.max(0, post.author.followersCount + (nextFollowing ? 1 : -1)),
        },
      };
    }));
    setCurrentUser((me) => ({
      ...me,
      followingCount: Math.max(0, me.followingCount + (willFollow ? 1 : -1)),
    }));
    if (isFiveMEnv()) {
      fetchNui("instasnap_toggleFollow", { userId, profile: currentUser });
    }
  }, [currentUser, users]);

  // GPS Waypoint Setting
  const setGpsLocation = useCallback((name: string, x?: number, y?: number) => {
    if (isFiveMEnv() && x !== undefined && y !== undefined) {
      fetchNui("setWaypoint", { x, y, label: name });
    }
  }, []);

  return (
    <InstaSnapContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        posts,
        stories,
        lives,
        notifications,
        users,
        hashtags,
        walletBalance,
        liveBankBalance,
        bankProviderName,
        walletTransactions,
        walletSummary,
        verifiedBusinesses,
        activeStoryIndex,
        activeStoryAuthorId,
        activeLiveId,
        toggleLikePost,
        toggleSavePost,
        sharePost,
        saveHashtag,
        saveProfile,
        addComment,
        createPost,
        createStory,
        likeStory,
        replyStory,
        shareStory,
        openStoryViewer,
        closeStoryViewer,
        joinLive,
        leaveLive,
        sendLiveComment,
        sendLiveTip,
        topUpLiveWallet,
        startOwnLive,
        endOwnLive,
        toggleFollowUser,
        setGpsLocation,
      }}
    >
      {children}
    </InstaSnapContext.Provider>
  );
}

export function useInstaSnapStore() {
  const ctx = useContext(InstaSnapContext);
  if (!ctx) throw new Error("useInstaSnapStore must be used inside <InstaSnapProvider>");
  return ctx;
}
