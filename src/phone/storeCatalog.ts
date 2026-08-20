/**
 * NEXUS ÁRUHÁZ katalógus
 * Minden telepíthető alkalmazás metaadata. Az `id` a PHONE_APPS id-jével egyezik.
 * A `core: true` appok gyárilag telepítve vannak és nem törölhetők.
 */
export type StoreCategory = "essentials" | "finance" | "work" | "lifestyle" | "tools";

export type StoreListing = {
  id: string;
  /** áruházi megjelenített név (nem i18n, márkanév) */
  name: string;
  developer: string;
  tagline: string;
  description: string;
  category: StoreCategory;
  /** MB */
  size: number;
  rating: number;
  downloads: string;
  version: string;
  /** bejelentkezést igénylő app (fiók tárolása telefononként) */
  requiresLogin?: boolean;
  core?: boolean;
  featured?: boolean;
};

export const STORE_CATEGORY_LABELS: Record<StoreCategory, string> = {
  essentials: "Alapok",
  finance: "Pénzügy",
  work: "Munka",
  lifestyle: "Életmód",
  tools: "Eszközök",
};

export const STORE_LISTINGS: StoreListing[] = [
  {
    id: "phone",
    name: "Hívások",
    developer: "Nexus Systems",
    tagline: "Rendszer telefonáló",
    description: "A beépített hívásalkalmazás, híváslistával és gyorstárcsázással.",
    category: "essentials",
    size: 24,
    rating: 4.8,
    downloads: "12 M+",
    version: "5.2.0",
    core: true,
  },
  {
    id: "messages",
    name: "Üzenetek",
    developer: "Nexus Systems",
    tagline: "Csevegés és csoportok",
    description: "Gyors üzenetküldés, csoportok, reakciók és képküldés.",
    category: "essentials",
    size: 31,
    rating: 4.7,
    downloads: "12 M+",
    version: "5.2.0",
    core: true,
  },
  {
    id: "camera",
    name: "Kamera",
    developer: "Nexus Systems",
    tagline: "Fotó és galéria",
    description: "Készíts fotókat és oszd meg őket az üzenetekben.",
    category: "essentials",
    size: 44,
    rating: 4.6,
    downloads: "9 M+",
    version: "4.1.3",
    core: true,
  },
  {
    id: "settings",
    name: "Beállítások",
    developer: "Nexus Systems",
    tagline: "Rendszerbeállítások",
    description: "Téma, keret, hangok, tárhely és biztonság egy helyen.",
    category: "essentials",
    size: 18,
    rating: 4.9,
    downloads: "12 M+",
    version: "5.2.0",
    core: true,
  },
  {
    id: "nexusstore",
    name: "Nexus Áruház",
    developer: "Nexus Systems",
    tagline: "Alkalmazások letöltése",
    description: "Tölts le és kezelj alkalmazásokat a telefonodon.",
    category: "essentials",
    size: 22,
    rating: 4.9,
    downloads: "12 M+",
    version: "2.0.0",
    core: true,
  },
  {
    id: "bank",
    name: "Nexus Bank",
    developer: "Nexus Financial",
    tagline: "Számla, utalás, kártya",
    description:
      "Kezeld a bankszámládat a telefonodról: egyenleg, tranzakciók, azonnali utalás és kártyaadatok. Bejelentkezés szükséges.",
    category: "finance",
    size: 68,
    rating: 4.5,
    downloads: "3,2 M+",
    version: "3.4.1",
    requiresLogin: true,
    featured: true,
  },
  {
    id: "wallet",
    name: "Tárca",
    developer: "Nexus Financial",
    tagline: "Igazolványok és kártyák",
    description: "Digitális igazolványok, jogosítvány és fizetőkártyák egy helyen.",
    category: "finance",
    size: 29,
    rating: 4.3,
    downloads: "1,1 M+",
    version: "2.2.0",
    requiresLogin: true,
  },
  {
    id: "jobs",
    name: "Munkák",
    developer: "City Labor",
    tagline: "Melók és műszakok",
    description: "Nézd meg az elérhető munkákat, jelentkezz és kövesd a fizetésed.",
    category: "work",
    size: 41,
    rating: 4.1,
    downloads: "870 E+",
    version: "1.9.4",
    requiresLogin: true,
    featured: true,
  },
  {
    id: "garage",
    name: "Garázs",
    developer: "AutoNex",
    tagline: "Járműveid egy helyen",
    description: "Nézd meg a járműveid állapotát, helyét és hívd ki a szervizt.",
    category: "lifestyle",
    size: 52,
    rating: 4.4,
    downloads: "640 E+",
    version: "2.6.0",
    requiresLogin: true,
  },
  {
    id: "maps",
    name: "Térkép",
    developer: "Nexus Maps",
    tagline: "Navigáció valós időben",
    description: "Útvonaltervezés, mentett helyek és élő navigáció a városban.",
    category: "tools",
    size: 96,
    rating: 4.6,
    downloads: "5,4 M+",
    version: "6.0.2",
    featured: true,
  },
  {
    id: "sos",
    name: "Segélyhívás",
    developer: "City Emergency",
    tagline: "Gyors segélykérés",
    description: "Riaszd a mentőket vagy a rendőrséget a pontos pozícióddal.",
    category: "tools",
    size: 12,
    rating: 4.8,
    downloads: "2,0 M+",
    version: "1.4.0",
  },
  {
    id: "news",
    name: "Hírek",
    developer: "City Press",
    tagline: "Városi hírfolyam",
    description: "Friss hírek, közlemények és események a városból.",
    category: "lifestyle",
    size: 34,
    rating: 4.0,
    downloads: "410 E+",
    version: "3.0.1",
  },
  {
    id: "calendar",
    name: "Naptár",
    developer: "Nexus Systems",
    tagline: "Események és emlékeztetők",
    description: "Tervezd meg a napjaid, állíts be emlékeztetőket.",
    category: "tools",
    size: 21,
    rating: 4.2,
    downloads: "980 E+",
    version: "3.0.0",
    core: true,
  },
  {
    id: "notes",
    name: "Jegyzetek",
    developer: "Nexus Systems",
    tagline: "Jegyzetek, listák és mappák",
    description: "Valódi, telefononként mentett jegyzetfüzet: automatikus mentés, ellenőrzőlisták, mappák, kitűzés és kuka.",
    category: "tools",
    size: 18,
    rating: 4.8,
    downloads: "2,4 M+",
    version: "3.0.0",
    core: true,
  },
  {
    id: "calculator",
    name: "Számológép",
    developer: "Nexus Systems",
    tagline: "Gyors és tudományos számítások",
    description: "Modern számológép előzményekkel, memóriával, százalékszámítással és tudományos funkciókkal.",
    category: "tools",
    size: 9,
    rating: 4.9,
    downloads: "12 M+",
    version: "1.0.0",
    core: true,
  },
  {
    id: "music",
    name: "Zene",
    developer: "WaveNex",
    tagline: "Streamelj bárhol",
    description: "Lejátszási listák, rádió és offline zenehallgatás.",
    category: "lifestyle",
    size: 88,
    rating: 4.5,
    downloads: "3,8 M+",
    version: "4.7.2",
    requiresLogin: true,
  },
  {
    id: "instasnap",
    name: "InstaSnap",
    developer: "SnapNex Media",
    tagline: "Sztorik, Reels & Élő Adás",
    description: "Közösségi média 24 órás sztorikkal, TikTok stílusú Reels videókkal, élő közvetítésekkel és hivatalos frakció profilokkal.",
    category: "lifestyle",
    size: 74,
    rating: 4.9,
    downloads: "8,9 M+",
    version: "6.2.0",
    featured: true,
  },
  {
    id: "match",
    name: "Nexus Match",
    developer: "Nexus Social",
    tagline: "Valódi emberek, valódi matchek",
    description: "Ismerkedj a szerver valódi karaktereivel. Profil, galériaképek, kölcsönös kedvelés, matchek és privát üzenetek MySQL mentéssel.",
    category: "lifestyle",
    size: 48,
    rating: 4.8,
    downloads: "1,6 M+",
    version: "1.0.0",
    featured: true,
    core: true,
  },

  {
    id: "template",
    name: "Fejlesztői sablon",
    developer: "Nexus Dev",
    tagline: "Saját app alapja",
    description: "Sablon alkalmazás fejlesztőknek, saját app gyors indításához.",
    category: "tools",
    size: 8,
    rating: 4.0,
    downloads: "24 E+",
    version: "1.0.0",
  },
];

export const CORE_APP_IDS = STORE_LISTINGS.filter((l) => l.core).map((l) => l.id);

export function getListing(id: string): StoreListing | undefined {
  return STORE_LISTINGS.find((l) => l.id === id);
}
