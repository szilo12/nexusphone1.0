import { useState } from "react";
import { Newspaper, Flame, Clock, Eye, Share2, Search, Tag, ThumbsUp, MessageSquare, ChevronRight, ArrowLeft } from "lucide-react";
import { AppScreen } from "../AppScreen";
import { useSettingsStore } from "@/phone/stores/settingsStore";
import { useNotificationsStore } from "@/phone/stores/notificationsStore";

interface NewsArticle {
  id: string;
  title: string;
  category: "breaking" | "crime" | "economy" | "events" | "lifestyle";
  categoryLabel: string;
  time: string;
  author: string;
  views: number;
  likes: number;
  image: string;
  summary: string;
  content: string[];
}

const SEED_NEWS: NewsArticle[] = [
  {
    id: "news-1",
    title: "Új csúcsforgalmi intézkedések lépnek életbe Los Santos belvárosában",
    category: "breaking",
    categoryLabel: "Rendkívüli Hír",
    time: "10 perce",
    author: "Weazel News • Kovács Viktor",
    views: 1420,
    likes: 86,
    image: "https://images.unsplash.com/photo-1519501025264-65ba15a82390?w=600&auto=format&fit=crop&q=80",
    summary: "A Városháza és az LSPD közös sajtótájékoztatóján bejelentették az új forgalomirányítási és parkolási szabályokat.",
    content: [
      "A Városháza közlekedési osztálya és az LSPD közös döntése alapján mától kiemelt sebesség- és parkolási ellenőrzésekre kell számítani a Legion Square és Pillbox Hill környékén.",
      "Az intézkedés célja a belvárosi dugók felszámolása és a mentőszolgálat gyorsabb vonulási útvonalának biztosítása.",
      "A szabálytalanul parkoló járműveket az illetékes vontatószolgálat azonnal a központi telepre szállítja.",
    ],
  },
  {
    id: "news-2",
    title: "Rekordforgalmat zárt a hétvégi Car Meet a kikötőben",
    category: "events",
    categoryLabel: "Események",
    time: "2 órája",
    author: "AutoNex Magazin",
    views: 3890,
    likes: 312,
    image: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=600&auto=format&fit=crop&q=80",
    summary: "Több mint 150 egyedi sport- és tunningautó gyűlt össze a dél-los santosi dokkoknál.",
    content: [
      "A tegnap esti Los Santos Car Meet a vártnál is nagyobb sikert aratott. A helyi tuningműhelyek bemutatták legújabb projektjeiket, és zenei fellépők szórakoztatták a közönséget.",
      "A szervezők elmondása szerint a jövő hónapban még nagyobb szabású találkozóra és gyorsulási versenyre készülnek zárt pályán.",
    ],
  },
  {
    id: "news-3",
    title: "Maze Bank gazdasági jelentés: Növekedésben a helyi kisvállalkozások",
    category: "economy",
    categoryLabel: "Gazdaság",
    time: "5 órája",
    author: "Financial Daily",
    views: 920,
    likes: 45,
    image: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=600&auto=format&fit=crop&q=80",
    summary: "A Maze Bank negyedéves jelentése szerint dinamikusan bővülnek a logisztikai és kézműves vállalkozások.",
    content: [
      "A városi gazdaság stabil növekedést mutat: a fuvarozási engedélyek és a vendéglátóipari bejelentések száma 18%-kal nőtt az előző negyedévhez képest.",
      "A bank kedvező feltételű kisvállalati hitelek indítását tervezi a közeljövőben.",
    ],
  },
  {
    id: "news-4",
    title: "Megnyílt az új modern sürgősségi klinika Pillbox Hillen",
    category: "lifestyle",
    categoryLabel: "Egészségügy",
    time: "Tegnap",
    author: "City Health Report",
    views: 2150,
    likes: 180,
    image: "https://images.unsplash.com/photo-1586773860418-d37222d8fce3?w=600&auto=format&fit=crop&q=80",
    summary: "Csúcskategóriás diagnosztikai eszközökkel és helikopter-leszállóval bővült a városi kórház.",
    content: [
      "Az új klinikai szárny átadásával a mentők reakcióideje jelentősen csökken, a sürgősségi ellátás pedig éjjel-nappal a legmagasabb színvonalon fogadja a rászorulókat.",
    ],
  },
];

export function NewsApp({ onBack }: { onBack: () => void }) {
  const { t } = useSettingsStore();
  const { notify } = useNotificationsStore();
  const [selectedArticle, setSelectedArticle] = useState<NewsArticle | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [likedArticles, setLikedArticles] = useState<Record<string, boolean>>({});

  const toggleLike = (id: string) => {
    setLikedArticles((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleShare = (article: NewsArticle) => {
    notify({
      appId: "news",
      title: "Hír megosztva",
      body: `"${article.title}" hivatkozása vágólapra másolva.`,
      tile: "bg-gradient-to-br from-sky-500 to-blue-600",
    });
  };

  const filteredNews = SEED_NEWS.filter((item) => {
    const matchesCat = activeCategory === "all" || item.category === activeCategory;
    const matchesSearch =
      item.title.toLowerCase().includes(search.toLowerCase()) ||
      item.summary.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesSearch;
  });

  if (selectedArticle) {
    const isLiked = Boolean(likedArticles[selectedArticle.id]);
    return (
      <AppScreen title={t("news") || "Hírek"} onBack={() => setSelectedArticle(null)}>
        <div className="flex-1 overflow-y-auto pb-8">
          <div className="relative h-48 w-full overflow-hidden bg-slate-900">
            <img
              src={selectedArticle.image}
              alt={selectedArticle.title}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
            <button
              type="button"
              onClick={() => setSelectedArticle(null)}
              className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <span className="absolute bottom-3 left-4 rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow">
              {selectedArticle.categoryLabel}
            </span>
          </div>

          <div className="px-4 pt-4 space-y-3">
            <h1 className="text-[17px] font-bold leading-tight text-foreground">
              {selectedArticle.title}
            </h1>

            <div className="flex items-center justify-between border-b border-border pb-3 text-[11px] text-muted-foreground">
              <span className="font-semibold text-foreground">{selectedArticle.author}</span>
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" /> {selectedArticle.time}
              </span>
            </div>

            <p className="text-[13px] font-semibold leading-relaxed text-foreground bg-muted/50 p-3 rounded-2xl border border-border/50">
              {selectedArticle.summary}
            </p>

            <div className="space-y-3 text-[12.5px] leading-relaxed text-muted-foreground pt-1">
              {selectedArticle.content.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>

            {/* Interaction Footer */}
            <div className="flex items-center justify-between border-t border-border pt-4 mt-6">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleLike(selectedArticle.id)}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold transition-colors ${
                    isLiked
                      ? "bg-red-500/15 text-red-500"
                      : "bg-muted text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <ThumbsUp className={`h-3.5 w-3.5 ${isLiked ? "fill-current" : ""}`} />
                  <span>{selectedArticle.likes + (isLiked ? 1 : 0)}</span>
                </button>
                <div className="flex items-center gap-1 text-[11px] text-muted-foreground px-2">
                  <Eye className="h-3.5 w-3.5" />
                  <span>{selectedArticle.views}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleShare(selectedArticle)}
                className="flex items-center gap-1.5 rounded-full bg-app-blue/15 px-3 py-1.5 text-[12px] font-semibold text-app-blue hover:bg-app-blue/25 transition-colors"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Megosztás</span>
              </button>
            </div>
          </div>
        </div>
      </AppScreen>
    );
  }

  return (
    <AppScreen title={t("news") || "Hírek"} onBack={onBack}>
      <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-4">
        {/* Breaking News Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-red-600 via-rose-600 to-orange-600 p-4 text-white shadow-lg">
          <div className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-white/90">
            <Flame className="h-3.5 w-3.5 fill-white animate-pulse" />
            <span>Weazel News Live</span>
          </div>
          <h2 className="mt-1 text-[15px] font-bold leading-tight">
            Los Santos City Newsfeed
          </h2>
          <p className="mt-1 text-[11px] text-white/85 line-clamp-2">
            Valós idejű helyi hírek, bűnügyi összefoglalók, gazdasági elemzések és események.
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Keresés a hírekben..."
            className="w-full rounded-2xl bg-card pl-10 pr-3 py-2 text-[12.5px] text-foreground border border-border focus:outline-none focus:ring-1 focus:ring-red-500"
          />
        </div>

        {/* Categories Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 text-[11px]">
          {[
            { id: "all", label: "Összes" },
            { id: "breaking", label: "Rendkívüli" },
            { id: "crime", label: "Biztonság" },
            { id: "economy", label: "Gazdaság" },
            { id: "events", label: "Események" },
          ].map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`rounded-full px-3 py-1 font-semibold whitespace-nowrap transition-colors ${
                activeCategory === cat.id
                  ? "bg-red-600 text-white shadow-sm"
                  : "bg-muted text-muted-foreground hover:text-foreground"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Articles List */}
        <div className="space-y-3">
          {filteredNews.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-[12px]">
              <Newspaper className="h-8 w-8 mx-auto mb-2 opacity-30" />
              <p>Nincs találat a keresési feltételekre.</p>
            </div>
          ) : (
            filteredNews.map((article) => (
              <button
                key={article.id}
                type="button"
                onClick={() => setSelectedArticle(article)}
                className="group w-full text-left overflow-hidden rounded-2xl border border-border bg-card shadow-sm hover:border-red-500/50 transition-all"
              >
                <div className="relative h-28 w-full overflow-hidden bg-slate-900">
                  <img
                    src={article.image}
                    alt={article.title}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                  <span className="absolute bottom-2 left-2.5 rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-bold uppercase text-white shadow">
                    {article.categoryLabel}
                  </span>
                  <span className="absolute bottom-2 right-2.5 text-[10px] text-white/90 font-medium">
                    {article.time}
                  </span>
                </div>
                <div className="p-3">
                  <h3 className="text-[13.5px] font-bold leading-snug text-foreground line-clamp-2">
                    {article.title}
                  </h3>
                  <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2">
                    {article.summary}
                  </p>
                  <div className="mt-2.5 flex items-center justify-between text-[10px] text-muted-foreground border-t border-border/50 pt-2">
                    <span className="font-semibold">{article.author}</span>
                    <div className="flex items-center gap-2">
                      <span className="flex items-center gap-1">
                        <ThumbsUp className="h-2.5 w-2.5" /> {article.likes}
                      </span>
                      <span className="flex items-center gap-1">
                        <Eye className="h-2.5 w-2.5" /> {article.views}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </AppScreen>
  );
}
