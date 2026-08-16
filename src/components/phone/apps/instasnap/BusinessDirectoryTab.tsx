import React, { useState } from "react";
import { motion } from "motion/react";
import {
  MapPin,
  Phone,
  CheckCircle2,
  Sparkles,
  ExternalLink,
  Search,
  Filter,
  Navigation,
  Clock,
  Award,
} from "lucide-react";
import {
  useInstaSnapStore,
  type BusinessCategory,
  type InstaSnapUser,
  VERIFIED_ACCOUNTS,
} from "@/phone/stores/instasnapStore";
import { useCallsStore } from "@/phone/stores/callsStore";
import { useNotificationsStore } from "@/phone/stores/notificationsStore";

const CATEGORY_CHIPS: { id: "all" | BusinessCategory; label: string; icon: string }[] = [
  { id: "all", label: "Összes", icon: "⭐" },
  { id: "restaurant", label: "Éttermek & Büfék", icon: "🍔" },
  { id: "casino", label: "Kaszinó & VIP", icon: "🎰" },
  { id: "mechanic", label: "Autószerelő & Tuning", icon: "🔧" },
  { id: "nightclub", label: "Éjszakai Klubok", icon: "🎧" },
  { id: "police", label: "Közbiztonság & 911", icon: "🛡️" },
];

export function BusinessDirectoryTab() {
  const { verifiedBusinesses, setGpsLocation } = useInstaSnapStore();
  const { startCall } = useCallsStore();
  const { addNotification } = useNotificationsStore();

  const [selectedCategory, setSelectedCategory] = useState<"all" | BusinessCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeGpsSuccess, setActiveGpsSuccess] = useState<string | null>(null);

  const filteredBusinesses = verifiedBusinesses.filter((b) => {
    const matchesCategory =
      selectedCategory === "all" || b.businessCategory === selectedCategory;
    const matchesSearch =
      b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.bio.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleSetGps = (b: InstaSnapUser) => {
    if (b.businessLocation) {
      setGpsLocation(b.businessLocation.name, b.businessLocation.x, b.businessLocation.y);
      setActiveGpsSuccess(b.id);
      addNotification({
        id: `notif_gps_${Date.now()}`,
        appId: "instasnap",
        title: "GPS Útpont Kitűzve 📍",
        body: `${b.name} koordinátái elküldve a járműved GPS navigációjába!`,
        time: "Most",
      });
      setTimeout(() => setActiveGpsSuccess(null), 3000);
    }
  };

  const handleCall = (b: InstaSnapUser) => {
    if (b.phone) {
      startCall(b.name, b.phone);
    }
  };

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-950 text-white">
      {/* Search & Header */}
      <div className="p-3 bg-slate-900/90 border-b border-white/10 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Award className="h-4 w-4 text-amber-400" />
            <span className="text-xs font-extrabold uppercase tracking-wider text-white">
              Hivatalos Frakciók & Üzletek
            </span>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold border border-amber-500/30">
            Arany Pipás Profilok
          </span>
        </div>

        {/* Search Bar */}
        <div className="relative flex items-center">
          <Search className="absolute left-3 h-3.5 w-3.5 text-white/40" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Keresés frakciók, éttermek, klubok között..."
            className="w-full h-8 pl-8 pr-3 rounded-full bg-white/10 border border-white/10 text-xs text-white placeholder-white/40 focus:outline-none focus:border-amber-400 transition-all"
          />
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setSelectedCategory(chip.id)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 transition-all ${
                selectedCategory === chip.id
                  ? "bg-gradient-to-r from-amber-500 to-orange-500 text-black shadow-md scale-105"
                  : "bg-white/5 text-white/70 hover:text-white border border-white/5"
              }`}
            >
              <span>{chip.icon}</span>
              <span>{chip.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Business Cards List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 instasnap-scrollbar">
        {filteredBusinesses.map((biz) => {
          const isGpsActive = activeGpsSuccess === biz.id;

          return (
            <motion.div
              key={biz.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl bg-gradient-to-b from-slate-900/90 to-slate-950 border border-amber-500/20 p-3 shadow-xl relative overflow-hidden group hover:border-amber-500/40 transition-all"
            >
              {/* Gold Accent Glow */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-2xl pointer-events-none" />

              {/* Business Header */}
              <div className="flex items-start gap-3 relative z-10">
                {/* Avatar with Gold Ring */}
                <div className="relative h-13 w-13 shrink-0 rounded-2xl p-[1.5px] bg-gradient-to-tr from-amber-400 via-yellow-500 to-orange-500 shadow-[0_0_12px_rgba(245,158,11,0.3)] overflow-hidden">
                  <img
                    src={biz.avatar}
                    alt={biz.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full rounded-[14px] object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-xs font-bold text-white truncate">
                      {biz.name}
                    </h3>
                    <CheckCircle2 className="h-3.5 w-3.5 text-amber-400 fill-amber-400/20 shrink-0" />
                  </div>

                  <p className="text-[10px] text-amber-400 font-semibold">
                    {biz.handle} · {biz.followersCount.toLocaleString()} követő
                  </p>

                  {/* Business Hours Pill */}
                  {biz.businessHours && (
                    <div className="flex items-center gap-1 text-[10px] text-emerald-400 mt-0.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="font-semibold">{biz.businessHours}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Bio Description */}
              <p className="text-[11px] text-white/80 leading-relaxed mt-2 relative z-10">
                {biz.bio}
              </p>

              {/* Location Address */}
              {biz.businessLocation && (
                <div className="flex items-center gap-1 text-[10px] text-white/60 mt-1.5">
                  <MapPin className="h-3 w-3 text-pink-400 shrink-0" />
                  <span className="truncate">{biz.businessLocation.name}</span>
                </div>
              )}

              {/* Action Buttons Row (GPS + Call) */}
              <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-white/10 relative z-10">
                {biz.businessLocation && (
                  <button
                    type="button"
                    onClick={() => handleSetGps(biz)}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all active:scale-95 ${
                      isGpsActive
                        ? "bg-emerald-500 text-white shadow-[0_0_12px_rgba(16,185,129,0.5)]"
                        : "bg-gradient-to-r from-pink-600 to-purple-600 text-white hover:brightness-110 shadow-md"
                    }`}
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>{isGpsActive ? "GPS Beállítva! ✓" : "GPS Útvonal"}</span>
                  </button>
                )}

                {biz.phone && (
                  <button
                    type="button"
                    onClick={() => handleCall(biz)}
                    className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-bold border border-white/10 transition-all active:scale-95"
                  >
                    <Phone className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Hívás ({biz.phone})</span>
                  </button>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
