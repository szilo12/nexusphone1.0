import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Ban,
  BadgeCheck,
  Camera,
  ChevronLeft,
  Flame,
  Heart,
  ImagePlus,
  Loader2,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  RefreshCcw,
  Save,
  Send,
  Settings2,
  Sparkles,
  Star,
  UserRound,
  X,
} from "lucide-react";
import { AppScreen } from "../AppScreen";
import { useGalleryStore, usePhone } from "@/phone/store";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";

type Gender = "male" | "female" | "other";
type InterestedIn = Gender | "everyone";

type OwnProfile = {
  id: string;
  username: string;
  displayName: string;
  age: number;
  gender: Gender;
  interestedIn: InterestedIn;
  bio: string;
  job: string;
  avatar: string;
  photos: string[];
  interests: string[];
  maxDistance: number;
  discoverable: boolean;
  verified?: boolean;
};

type DiscoveryProfile = {
  id: string;
  username: string;
  displayName: string;
  age: number;
  gender: Gender;
  bio: string;
  job: string;
  avatar: string;
  photos: string[];
  interests: string[];
  verified: boolean;
  online: boolean;
  distanceKm?: number | null;
  lastSeen?: number | null;
  commonInterests: string[];
  matchRate: number;
};

type MatchSummary = {
  matchId: string;
  matchedAt?: number;
  partner: DiscoveryProfile;
  lastMessage: string;
  lastMessageAt?: number | null;
  lastMessageMine?: boolean;
  unreadCount: number;
};

type MatchMessage = {
  id: string;
  sender: "me" | "them";
  text: string;
  timestamp: number;
};

type MatchState = {
  profileComplete: boolean;
  profile: OwnProfile | null;
  defaults?: {
    displayName?: string;
    age?: number | null;
    gender?: Gender;
    job?: string;
  };
  discovery: DiscoveryProfile[];
  matches: MatchSummary[];
  stats?: { matches?: number; likesReceived?: number };
  deviceId?: string;
  phoneId?: string;
};

type EditableProfile = {
  username: string;
  displayName: string;
  age: number;
  gender: Gender;
  interestedIn: InterestedIn;
  bio: string;
  photos: string[];
  interests: string[];
  maxDistance: number;
  discoverable: boolean;
};


function usernameFromName(value?: string) {
  const normalized = (value || "nexus_user")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 24);
  return normalized.length >= 3 ? normalized : "nexus_user";
}

const INTERESTS = [
  "Autók",
  "Drift",
  "Zene",
  "Kávé",
  "Buli",
  "Nightlife",
  "Gasztronómia",
  "Fitnesz",
  "Fotózás",
  "Motorok",
  "Utazás",
  "Sport",
  "JDM",
  "Tengerpart",
  "Hegyek",
  "Gamer",
  "Repülés",
  "Divat",
];

const defaultDraft = (defaults?: MatchState["defaults"]): EditableProfile => ({
  username: usernameFromName(defaults?.displayName),
  displayName: defaults?.displayName || "",
  age: defaults?.age || 20,
  gender: defaults?.gender || "other",
  interestedIn: "everyone",
  bio: "",
  photos: [],
  interests: [],
  maxDistance: 15,
  discoverable: true,
});

const profileToDraft = (profile: OwnProfile): EditableProfile => ({
  username: profile.username || "",
  displayName: profile.displayName || "",
  age: profile.age || 20,
  gender: profile.gender || "other",
  interestedIn: profile.interestedIn || "everyone",
  bio: profile.bio || "",
  photos: Array.isArray(profile.photos) ? profile.photos : profile.avatar ? [profile.avatar] : [],
  interests: Array.isArray(profile.interests) ? profile.interests : [],
  maxDistance: profile.maxDistance || 15,
  discoverable: profile.discoverable !== false,
});

function timeLabel(value?: number | null) {
  if (!value) return "";
  const date = new Date(value);
  const now = Date.now();
  const diff = now - date.getTime();
  if (diff < 60_000) return "most";
  if (diff < 3_600_000) return `${Math.max(1, Math.floor(diff / 60_000))} p`;
  if (diff < 86_400_000) return date.toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });
  return date.toLocaleDateString("hu-HU", { month: "short", day: "numeric" });
}

function ProfilePhotoPicker({
  open,
  selected,
  onClose,
  onChange,
}: {
  open: boolean;
  selected: string[];
  onClose: () => void;
  onChange: (photos: string[]) => void;
}) {
  const { photos, fetchPhotos } = useGalleryStore();

  useEffect(() => {
    if (open) void fetchPhotos(1, true);
  }, [open, fetchPhotos]);

  if (!open) return null;

  const imagePhotos = photos.filter((photo) => photo.mediaType !== "video" && Boolean(photo.url));

  const toggle = (url: string) => {
    if (selected.includes(url)) {
      onChange(selected.filter((item) => item !== url));
      return;
    }
    if (selected.length >= 6) return;
    onChange([...selected, url]);
  };

  return (
    <div className="absolute inset-0 z-[120] flex flex-col bg-background">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <button type="button" onClick={onClose} className="rounded-full bg-muted p-2 text-foreground">
          <ChevronLeft className="h-4 w-4" />
        </button>
        <div className="text-center">
          <p className="text-[14px] font-black text-foreground">Profilképek</p>
          <p className="text-[10px] text-muted-foreground">Legfeljebb 6 kép · az első lesz a fő kép</p>
        </div>
        <button type="button" onClick={onClose} className="rounded-full bg-rose-500 px-3 py-1.5 text-[11px] font-bold text-white">
          Kész
        </button>
      </div>

      <div className="grid flex-1 auto-rows-[92px] grid-cols-3 gap-1 overflow-y-auto p-1">
        {imagePhotos.length === 0 ? (
          <div className="col-span-3 grid place-items-center px-8 text-center text-[12px] text-muted-foreground">
            <div>
              <ImagePlus className="mx-auto mb-2 h-8 w-8 opacity-50" />
              Készíts előbb képet a Kamera appban, majd itt válaszd ki profilképnek.
            </div>
          </div>
        ) : (
          imagePhotos.map((photo) => {
            const index = selected.indexOf(photo.url);
            const active = index >= 0;
            return (
              <button key={String(photo.id)} type="button" onClick={() => toggle(photo.url)} className="relative overflow-hidden bg-muted">
                <img src={photo.url} alt="Galéria kép" className="h-full w-full object-cover" />
                {active && (
                  <span className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-rose-500 text-[10px] font-black text-white shadow-lg">
                    {index + 1}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

function ProfileEditor({
  profile,
  defaults,
  saving,
  onSave,
}: {
  profile: OwnProfile | null;
  defaults?: MatchState["defaults"];
  saving: boolean;
  onSave: (draft: EditableProfile) => void;
}) {
  const [draft, setDraft] = useState<EditableProfile>(() => (profile ? profileToDraft(profile) : defaultDraft(defaults)));
  const [galleryOpen, setGalleryOpen] = useState(false);

  useEffect(() => {
    setDraft(profile ? profileToDraft(profile) : defaultDraft(defaults));
  }, [profile, defaults]);

  const toggleInterest = (interest: string) => {
    setDraft((current) => {
      const exists = current.interests.includes(interest);
      const next = exists ? current.interests.filter((item) => item !== interest) : [...current.interests, interest].slice(0, 8);
      return { ...current, interests: next };
    });
  };

  const setPrimary = (url: string) => {
    setDraft((current) => ({ ...current, photos: [url, ...current.photos.filter((item) => item !== url)] }));
  };

  return (
    <div className="relative flex-1 overflow-y-auto bg-background px-4 pb-8 pt-3">
      <ProfilePhotoPicker open={galleryOpen} selected={draft.photos} onClose={() => setGalleryOpen(false)} onChange={(photos) => setDraft((current) => ({ ...current, photos }))} />

      <div className="mb-4 overflow-hidden rounded-[28px] bg-gradient-to-br from-rose-500 via-pink-500 to-orange-400 p-[1px] shadow-xl">
        <div className="rounded-[27px] bg-card/95 p-4 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setGalleryOpen(true)} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-[24px] bg-muted shadow-inner">
              {draft.photos[0] ? <img src={draft.photos[0]} alt="Profil" className="h-full w-full object-cover" /> : <UserRound className="absolute inset-0 m-auto h-8 w-8 text-muted-foreground" />}
              <span className="absolute bottom-1 right-1 grid h-7 w-7 place-items-center rounded-full bg-rose-500 text-white shadow-lg">
                <Camera className="h-3.5 w-3.5" />
              </span>
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[18px] font-black text-foreground">{draft.displayName || "Új Match profil"}</p>
              <p className="truncate text-[11px] font-bold text-rose-500">@{draft.username || "felhasznalonev"}</p>
              <p className="mt-1 text-[10px] text-muted-foreground">A profil a valódi karakteredhez kapcsolódik, de ezeket az adatokat később bármikor módosíthatod.</p>
            </div>
          </div>

          {draft.photos.length > 0 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {draft.photos.map((url, index) => (
                <button key={url} type="button" onClick={() => setPrimary(url)} className={`relative h-14 w-11 shrink-0 overflow-hidden rounded-xl border-2 ${index === 0 ? "border-rose-500" : "border-transparent"}`}>
                  <img src={url} alt="Profil" className="h-full w-full object-cover" />
                  {index === 0 && <span className="absolute bottom-0 inset-x-0 bg-rose-500 py-0.5 text-[7px] font-black text-white">FŐ</span>}
                </button>
              ))}
              <button type="button" onClick={() => setGalleryOpen(true)} className="grid h-14 w-11 shrink-0 place-items-center rounded-xl border border-dashed border-border bg-muted text-muted-foreground">
                <ImagePlus className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-3">
        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <p className="mb-3 text-[12px] font-black uppercase tracking-[0.12em] text-muted-foreground">Profiladatok</p>
          <div className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-[10px] font-bold text-muted-foreground">FELHASZNÁLÓNÉV</span>
              <div className="flex rounded-xl border border-border bg-muted px-3 py-2.5 focus-within:border-rose-500">
                <span className="mr-1 text-[13px] font-bold text-rose-500">@</span>
                <input value={draft.username} onChange={(event) => setDraft((current) => ({ ...current, username: event.target.value.toLowerCase() }))} maxLength={32} placeholder="nexus_user" className="min-w-0 flex-1 bg-transparent text-[13px] font-semibold text-foreground outline-none" />
              </div>
            </label>

            <label className="block">
              <span className="mb-1 block text-[10px] font-bold text-muted-foreground">MEGJELENÍTETT NÉV</span>
              <input value={draft.displayName} onChange={(event) => setDraft((current) => ({ ...current, displayName: event.target.value }))} maxLength={96} className="w-full rounded-xl border border-border bg-muted px-3 py-2.5 text-[13px] font-semibold text-foreground outline-none focus:border-rose-500" />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label>
                <span className="mb-1 block text-[9px] font-bold text-muted-foreground">ÉLETKOR</span>
                <input type="number" min={18} max={80} value={draft.age} onChange={(event) => setDraft((current) => ({ ...current, age: Number(event.target.value) || 18 }))} className="w-full rounded-xl border border-border bg-muted px-2 py-2.5 text-center text-[12px] font-bold text-foreground outline-none focus:border-rose-500" />
              </label>
              <label>
                <span className="mb-1 block text-[9px] font-bold text-muted-foreground">NEM</span>
                <select value={draft.gender} onChange={(event) => setDraft((current) => ({ ...current, gender: event.target.value as Gender }))} className="w-full rounded-xl border border-border bg-muted px-2 py-2.5 text-[11px] font-bold text-foreground outline-none">
                  <option value="male">Férfi</option>
                  <option value="female">Nő</option>
                  <option value="other">Egyéb</option>
                </select>
              </label>
              <label>
                <span className="mb-1 block text-[9px] font-bold text-muted-foreground">KERESEK</span>
                <select value={draft.interestedIn} onChange={(event) => setDraft((current) => ({ ...current, interestedIn: event.target.value as InterestedIn }))} className="w-full rounded-xl border border-border bg-muted px-2 py-2.5 text-[11px] font-bold text-foreground outline-none">
                  <option value="everyone">Mindenkit</option>
                  <option value="female">Nőt</option>
                  <option value="male">Férfit</option>
                  <option value="other">Egyéb</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="mb-1 block text-[10px] font-bold text-muted-foreground">BEMUTATKOZÁS</span>
              <textarea value={draft.bio} onChange={(event) => setDraft((current) => ({ ...current, bio: event.target.value }))} maxLength={600} rows={4} placeholder="Írj pár sort magadról..." className="w-full resize-none rounded-xl border border-border bg-muted px-3 py-2.5 text-[12px] leading-relaxed text-foreground outline-none focus:border-rose-500" />
              <span className="mt-1 block text-right text-[9px] text-muted-foreground">{draft.bio.length}/600</span>
            </label>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[12px] font-black uppercase tracking-[0.12em] text-muted-foreground">Érdeklődés</p>
            <span className="text-[10px] font-bold text-rose-500">{draft.interests.length}/8</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {INTERESTS.map((interest) => {
              const active = draft.interests.includes(interest);
              return (
                <button key={interest} type="button" onClick={() => toggleInterest(interest)} className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition ${active ? "border-rose-500 bg-rose-500 text-white" : "border-border bg-muted text-muted-foreground"}`}>
                  {interest}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[12px] font-black text-foreground">Felfedezhető profil</p>
              <p className="text-[10px] text-muted-foreground">Ha kikapcsolod, mások nem látnak a Matchben.</p>
            </div>
            <button type="button" onClick={() => setDraft((current) => ({ ...current, discoverable: !current.discoverable }))} className={`relative h-7 w-12 rounded-full transition ${draft.discoverable ? "bg-rose-500" : "bg-muted"}`}>
              <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${draft.discoverable ? "left-6" : "left-1"}`} />
            </button>
          </div>

          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-[10px] font-bold text-muted-foreground">
              <span>MAX. TÁVOLSÁG</span>
              <span className="text-foreground">{draft.maxDistance} km</span>
            </div>
            <input type="range" min={1} max={50} value={draft.maxDistance} onChange={(event) => setDraft((current) => ({ ...current, maxDistance: Number(event.target.value) }))} className="w-full accent-rose-500" />
          </div>
        </div>

        <button type="button" disabled={saving} onClick={() => onSave(draft)} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 via-pink-500 to-orange-400 py-3 text-[13px] font-black text-white shadow-lg shadow-rose-500/20 disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? "Mentés..." : "Profil mentése"}
        </button>
      </div>
    </div>
  );
}

function DiscoveryCard({ profile, onPass, onLike, onSuperLike }: { profile: DiscoveryProfile; onPass: () => void; onLike: () => void; onSuperLike: () => void }) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const photos = profile.photos?.length ? profile.photos : [profile.avatar];
  const activePhoto = photos[Math.min(photoIndex, photos.length - 1)] || profile.avatar;

  useEffect(() => setPhotoIndex(0), [profile.id]);

  return (
    <motion.div
      key={profile.id}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={(_, info) => {
        if (info.offset.x > 90) onLike();
        if (info.offset.x < -90) onPass();
      }}
      className="relative mx-auto h-full w-full max-w-[330px] overflow-hidden rounded-[30px] bg-card shadow-2xl"
    >
      <img src={activePhoto} alt={profile.displayName} className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/5 to-black/25" />

      {photos.length > 1 && (
        <div className="absolute inset-x-3 top-3 z-10 flex gap-1">
          {photos.map((_, index) => <span key={index} className={`h-1 flex-1 rounded-full ${index === photoIndex ? "bg-white" : "bg-white/35"}`} />)}
        </div>
      )}
      <button type="button" aria-label="Előző kép" onClick={() => setPhotoIndex((index) => Math.max(0, index - 1))} className="absolute bottom-28 left-0 top-8 z-10 w-1/3" />
      <button type="button" aria-label="Következő kép" onClick={() => setPhotoIndex((index) => Math.min(photos.length - 1, index + 1))} className="absolute bottom-28 right-0 top-8 z-10 w-1/3" />

      <div className="absolute left-4 top-7 z-20 flex items-center gap-1.5">
        {profile.online ? <span className="rounded-full bg-emerald-500/90 px-2.5 py-1 text-[9px] font-black text-white backdrop-blur">● ONLINE</span> : <span className="rounded-full bg-black/40 px-2.5 py-1 text-[9px] font-bold text-white/80 backdrop-blur">{profile.lastSeen ? `${timeLabel(profile.lastSeen)} aktív` : "offline"}</span>}
        <span className="rounded-full bg-black/40 px-2.5 py-1 text-[9px] font-black text-white backdrop-blur">{profile.matchRate}% MATCH</span>
      </div>

      <div className="absolute inset-x-0 bottom-0 p-5 text-white">
        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="truncate text-[25px] font-black tracking-tight">{profile.displayName}, {profile.age}</h2>
              {profile.verified && <BadgeCheck className="h-5 w-5 shrink-0 fill-sky-500 text-white" />}
            </div>
            <p className="text-[11px] font-bold text-white/80">@{profile.username}</p>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-white/80">
          <span>{profile.job}</span>
          {profile.distanceKm != null && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{profile.distanceKm} km</span>}
        </div>

        {profile.bio && <p className="mt-2 line-clamp-3 text-[11.5px] leading-relaxed text-white/90">{profile.bio}</p>}

        <div className="mt-2 flex flex-wrap gap-1">
          {(profile.commonInterests?.length ? profile.commonInterests : profile.interests).slice(0, 5).map((interest) => (
            <span key={interest} className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-bold backdrop-blur">#{interest}</span>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-center gap-4">
          <button type="button" onClick={onPass} className="grid h-12 w-12 place-items-center rounded-full bg-white text-rose-500 shadow-xl active:scale-90"><X className="h-6 w-6" /></button>
          <button type="button" onClick={onSuperLike} className="grid h-10 w-10 place-items-center rounded-full bg-sky-500 text-white shadow-xl active:scale-90"><Star className="h-5 w-5 fill-white" /></button>
          <button type="button" onClick={onLike} className="grid h-12 w-12 place-items-center rounded-full bg-rose-500 text-white shadow-xl shadow-rose-900/30 active:scale-90"><Heart className="h-6 w-6 fill-white" /></button>
        </div>
      </div>
    </motion.div>
  );
}

function ChatView({ summary, messages, loading, onBack, onSend, onUnmatch, onBlock }: { summary: MatchSummary; messages: MatchMessage[]; loading: boolean; onBack: () => void; onSend: (text: string) => void; onUnmatch: () => void; onBlock: () => void }) {
  const [input, setInput] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const partner = summary.partner;

  const send = () => {
    const value = input.trim();
    if (!value) return;
    onSend(value);
    setInput("");
  };

  return (
    <div className="flex h-full flex-col bg-background">
      <div className="relative flex items-center gap-3 border-b border-border bg-card px-3 py-2.5">
        <button type="button" onClick={onBack} className="rounded-full p-2 text-muted-foreground"><ChevronLeft className="h-5 w-5" /></button>
        <div className="relative h-10 w-10 overflow-hidden rounded-full bg-muted">
          <img src={partner.avatar} alt={partner.displayName} className="h-full w-full object-cover" />
          {partner.online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-black text-foreground">{partner.displayName}</p>
          <p className="truncate text-[9px] font-semibold text-muted-foreground">@{partner.username} · {partner.online ? "online" : "offline"}</p>
        </div>
        <button type="button" onClick={() => setMenuOpen((value) => !value)} className="rounded-full p-2 text-muted-foreground"><MoreHorizontal className="h-5 w-5" /></button>
        {menuOpen && (
          <div className="absolute right-3 top-14 z-20 w-40 overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
            <button type="button" onClick={onUnmatch} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[11px] font-bold text-foreground hover:bg-muted"><X className="h-4 w-4" />Match bontása</button>
            <button type="button" onClick={onBlock} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-[11px] font-bold text-rose-500 hover:bg-rose-500/10"><Ban className="h-4 w-4" />Letiltás</button>
          </div>
        )}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        <div className="mx-auto mb-3 max-w-[220px] rounded-2xl bg-rose-500/10 px-3 py-2 text-center text-[9.5px] font-semibold text-rose-500">
          🔥 Match vagytok · csak egymásnak tudtok itt írni
        </div>
        {loading ? (
          <div className="grid h-full place-items-center"><Loader2 className="h-5 w-5 animate-spin text-rose-500" /></div>
        ) : messages.length === 0 ? (
          <div className="grid h-full place-items-center text-center text-[11px] text-muted-foreground">Kezdd el a beszélgetést 👋</div>
        ) : (
          messages.map((message) => (
            <div key={message.id} className={`flex ${message.sender === "me" ? "justify-end" : "justify-start"}`}>
              <div className={`max-w-[78%] rounded-2xl px-3 py-2 text-[11.5px] leading-relaxed shadow-sm ${message.sender === "me" ? "rounded-br-md bg-rose-500 text-white" : "rounded-bl-md border border-border bg-card text-foreground"}`}>
                <p>{message.text}</p>
                <p className={`mt-1 text-right text-[8px] ${message.sender === "me" ? "text-white/70" : "text-muted-foreground"}`}>{timeLabel(message.timestamp)}</p>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="flex items-end gap-2 border-t border-border bg-card p-3">
        <textarea value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); } }} rows={1} maxLength={500} placeholder="Üzenet..." className="max-h-24 min-h-10 flex-1 resize-none rounded-2xl bg-muted px-3 py-2.5 text-[12px] text-foreground outline-none" />
        <button type="button" onClick={send} className="grid h-10 w-10 place-items-center rounded-full bg-rose-500 text-white shadow-lg"><Send className="h-4 w-4" /></button>
      </div>
    </div>
  );
}

export function MatchApp({ onBack }: { onBack: () => void }) {
  const { activeDeviceId, activePhoneId, notify } = usePhone();
  const [state, setState] = useState<MatchState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<"discover" | "matches" | "profile">("discover");
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, MatchMessage[]>>({});
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [latestMatch, setLatestMatch] = useState<DiscoveryProfile | null>(null);

  const context = useMemo(() => ({ deviceId: activeDeviceId, phoneId: activePhoneId }), [activeDeviceId, activePhoneId]);

  const refresh = () => {
    if (!isFiveMEnv()) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void fetchNui("match:getState", context);
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDeviceId, activePhoneId]);

  useNuiEvent<MatchState>("match:state", (payload) => {
    if (payload?.deviceId && payload.deviceId !== activeDeviceId) return;
    if (payload?.phoneId && activePhoneId && payload.phoneId !== activePhoneId) return;
    setState(payload);
    setLoading(false);
  });

  useNuiEvent<{ success?: boolean; username?: string; deviceId?: string; phoneId?: string }>("match:profileSaved", (payload) => {
    if (payload?.deviceId && payload.deviceId !== activeDeviceId) return;
    setSaving(false);
    notify({ appId: "match", title: "Profil elmentve", body: `@${payload?.username || "profil"} frissítve.`, tile: "bg-gradient-to-r from-rose-500 to-pink-500" });
  });

  useNuiEvent<{ matched?: boolean; profile?: DiscoveryProfile; matchId?: string; deviceId?: string }>("match:swipeResult", (payload) => {
    if (payload?.deviceId && payload.deviceId !== activeDeviceId) return;
    if (payload?.matched && payload.profile) setLatestMatch(payload.profile);
  });

  useNuiEvent<{ matchId: string; messages: MatchMessage[]; deviceId?: string }>("match:messages", (payload) => {
    if (payload?.deviceId && payload.deviceId !== activeDeviceId) return;
    setMessages((current) => ({ ...current, [payload.matchId]: payload.messages || [] }));
    setMessagesLoading(false);
  });

  useNuiEvent<{ matchId?: string; message?: MatchMessage }>("match:newMessage", (payload) => {
    if (!payload?.matchId || !payload.message) return;
    setMessages((current) => {
      const existing = current[payload.matchId] || [];
      if (existing.some((message) => message.id === payload.message!.id)) return current;
      return { ...current, [payload.matchId]: [...existing, payload.message!] };
    });
    void fetchNui("match:getState", context);
  });

  useNuiEvent("match:changed", () => {
    void fetchNui("match:getState", context);
  });

  useNuiEvent<{ message?: string; code?: string }>("match:error", (payload) => {
    setSaving(false);
    setLoading(false);
    notify({ appId: "match", title: "Match", body: payload?.message || "Hiba történt.", tile: "bg-rose-600" });
  });

  const saveProfile = (draft: EditableProfile) => {
    setSaving(true);
    void fetchNui("match:saveProfile", { ...context, ...draft, avatar: draft.photos[0] || "" });
  };

  const swipe = (action: "pass" | "like" | "superlike") => {
    const current = state?.discovery?.[0];
    if (!current) return;
    setState((previous) => previous ? { ...previous, discovery: previous.discovery.filter((profile) => profile.id !== current.id) } : previous);
    void fetchNui("match:swipe", { ...context, targetId: current.id, action });
  };

  const openChat = (matchId: string) => {
    setActiveMatchId(matchId);
    setMessagesLoading(true);
    void fetchNui("match:getMessages", { ...context, matchId });
  };

  const activeSummary = state?.matches?.find((match) => match.matchId === activeMatchId) || null;

  if (activeSummary) {
    return (
      <AppScreen title="Nexus Match" onBack={() => setActiveMatchId(null)}>
        <ChatView
          summary={activeSummary}
          messages={messages[activeSummary.matchId] || []}
          loading={messagesLoading}
          onBack={() => setActiveMatchId(null)}
          onSend={(text) => void fetchNui("match:sendMessage", { ...context, matchId: activeSummary.matchId, text })}
          onUnmatch={() => {
            void fetchNui("match:unmatch", { ...context, matchId: activeSummary.matchId });
            setActiveMatchId(null);
          }}
          onBlock={() => {
            void fetchNui("match:block", { ...context, targetId: activeSummary.partner.id });
            setActiveMatchId(null);
          }}
        />
      </AppScreen>
    );
  }

  return (
    <AppScreen title="Nexus Match" onBack={onBack}>
      <div className="relative flex h-full flex-col overflow-hidden bg-background">
        <AnimatePresence>
          {latestMatch && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[100] grid place-items-center bg-black/75 p-5 backdrop-blur-md">
              <motion.div initial={{ scale: 0.8, y: 20 }} animate={{ scale: 1, y: 0 }} className="w-full rounded-[32px] bg-gradient-to-br from-rose-500 via-pink-500 to-orange-400 p-[1px] shadow-2xl">
                <div className="rounded-[31px] bg-slate-950 p-6 text-center text-white">
                  <Sparkles className="mx-auto h-8 w-8 text-amber-300" />
                  <p className="mt-2 text-[27px] font-black italic">IT'S A MATCH!</p>
                  <p className="mt-1 text-[11px] text-white/65">Kölcsönösen kedveltétek egymást.</p>
                  <div className="mx-auto mt-5 h-28 w-28 overflow-hidden rounded-full border-4 border-white shadow-xl"><img src={latestMatch.avatar} alt={latestMatch.displayName} className="h-full w-full object-cover" /></div>
                  <p className="mt-3 text-[17px] font-black">{latestMatch.displayName}, {latestMatch.age}</p>
                  <p className="text-[10px] font-bold text-rose-300">{latestMatch.matchRate}% egyezés</p>
                  <div className="mt-5 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => setLatestMatch(null)} className="rounded-2xl bg-white/10 py-2.5 text-[11px] font-bold">Tovább nézelődöm</button>
                    <button type="button" onClick={() => { setLatestMatch(null); setTab("matches"); }} className="rounded-2xl bg-white py-2.5 text-[11px] font-black text-rose-500">Üzenetek</button>
                  </div>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {loading ? (
          <div className="grid flex-1 place-items-center"><div className="text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-rose-500" /><p className="mt-2 text-[10px] font-semibold text-muted-foreground">Valódi profilok betöltése...</p></div></div>
        ) : !isFiveMEnv() ? (
          <div className="grid flex-1 place-items-center px-8 text-center"><div><Flame className="mx-auto h-10 w-10 text-rose-500" /><p className="mt-3 text-[15px] font-black text-foreground">Nexus Match</p><p className="mt-1 text-[11px] text-muted-foreground">A Match app FiveM szerveren valódi karakter- és MySQL-adatokkal működik. Böngészőben nem generálunk kamu profilokat.</p></div></div>
        ) : !state?.profileComplete ? (
          <ProfileEditor profile={null} defaults={state?.defaults} saving={saving} onSave={saveProfile} />
        ) : (
          <>
            <div className="flex items-center justify-between border-b border-border bg-card px-4 py-2.5">
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-rose-500 to-orange-400 text-white shadow"><Flame className="h-4 w-4 fill-white" /></div>
                <div><p className="text-[13px] font-black text-foreground">Nexus Match</p><p className="text-[9px] font-semibold text-muted-foreground">{state?.stats?.likesReceived || 0} kedvelés · {state?.matches?.length || 0} match</p></div>
              </div>
              <button type="button" onClick={refresh} className="rounded-full bg-muted p-2 text-muted-foreground"><RefreshCcw className="h-4 w-4" /></button>
            </div>

            <div className="flex-1 overflow-hidden">
              {tab === "discover" && (
                <div className="flex h-full flex-col px-3 pb-3 pt-3">
                  {state?.profile?.discoverable === false && (
                    <div className="mb-2 rounded-2xl bg-amber-500/10 px-3 py-2 text-[10px] font-semibold text-amber-600">A profilod jelenleg rejtett. A Profil fülön újra bekapcsolhatod a felfedezhetőséget.</div>
                  )}
                  <div className="min-h-0 flex-1">
                    {state?.discovery?.[0] ? (
                      <DiscoveryCard profile={state.discovery[0]} onPass={() => swipe("pass")} onLike={() => swipe("like")} onSuperLike={() => swipe("superlike")} />
                    ) : (
                      <div className="grid h-full place-items-center px-7 text-center">
                        <div><Flame className="mx-auto h-10 w-10 text-rose-500/40" /><p className="mt-3 text-[15px] font-black text-foreground">Most nincs több profil</p><p className="mt-1 text-[10.5px] text-muted-foreground">Csak valódi, profilt létrehozott karaktereket mutatunk. A korábban kihagyott profilokat visszaállíthatod.</p><button type="button" onClick={() => void fetchNui("match:resetPasses", context)} className="mt-4 rounded-2xl bg-rose-500 px-4 py-2 text-[11px] font-bold text-white">Kihagyások visszaállítása</button></div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {tab === "matches" && (
                <div className="h-full overflow-y-auto p-3">
                  {state?.matches?.length ? (
                    <div className="space-y-2">
                      {state.matches.map((match) => (
                        <button key={match.matchId} type="button" onClick={() => openChat(match.matchId)} className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left shadow-sm active:scale-[0.99]">
                          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-muted"><img src={match.partner.avatar} alt={match.partner.displayName} className="h-full w-full object-cover" />{match.partner.online && <span className="absolute bottom-1 right-1 h-3 w-3 rounded-full border-2 border-card bg-emerald-500" />}</div>
                          <div className="min-w-0 flex-1"><div className="flex items-center gap-1"><p className="truncate text-[13px] font-black text-foreground">{match.partner.displayName}</p>{match.partner.verified && <BadgeCheck className="h-3.5 w-3.5 fill-sky-500 text-white" />}</div><p className={`mt-1 truncate text-[10.5px] ${match.unreadCount > 0 ? "font-bold text-foreground" : "text-muted-foreground"}`}>{match.lastMessageMine ? "Te: " : ""}{match.lastMessage}</p><p className="mt-1 text-[9px] font-semibold text-rose-500">{match.partner.matchRate}% egyezés {match.partner.distanceKm != null ? `· ${match.partner.distanceKm} km` : ""}</p></div>
                          <div className="flex flex-col items-end gap-2">{match.lastMessageAt && <span className="text-[8px] text-muted-foreground">{timeLabel(match.lastMessageAt)}</span>}{match.unreadCount > 0 && <span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">{match.unreadCount}</span>}</div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="grid h-full place-items-center px-8 text-center"><div><Heart className="mx-auto h-10 w-10 text-rose-500/40" /><p className="mt-3 text-[14px] font-black text-foreground">Még nincs matched</p><p className="mt-1 text-[10px] text-muted-foreground">Kölcsönös kedvelés után itt jelenik meg a beszélgetés.</p></div></div>
                  )}
                </div>
              )}

              {tab === "profile" && <ProfileEditor profile={state?.profile || null} defaults={state?.defaults} saving={saving} onSave={saveProfile} />}
            </div>

            <div className="grid grid-cols-3 border-t border-border bg-card px-3 pb-2 pt-2">
              <button type="button" onClick={() => setTab("discover")} className={`flex flex-col items-center gap-1 py-1 text-[9px] font-bold ${tab === "discover" ? "text-rose-500" : "text-muted-foreground"}`}><Flame className={`h-5 w-5 ${tab === "discover" ? "fill-rose-500" : ""}`} />Felfedezés</button>
              <button type="button" onClick={() => setTab("matches")} className={`relative flex flex-col items-center gap-1 py-1 text-[9px] font-bold ${tab === "matches" ? "text-rose-500" : "text-muted-foreground"}`}><MessageCircle className="h-5 w-5" />Matchek{(state?.matches || []).some((match) => match.unreadCount > 0) && <span className="absolute left-[58%] top-0 h-2 w-2 rounded-full bg-rose-500" />}</button>
              <button type="button" onClick={() => setTab("profile")} className={`flex flex-col items-center gap-1 py-1 text-[9px] font-bold ${tab === "profile" ? "text-rose-500" : "text-muted-foreground"}`}><Settings2 className="h-5 w-5" />Profil</button>
            </div>
          </>
        )}
      </div>
    </AppScreen>
  );
}
