import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  AtSign,
  Camera,
  Check,
  Images,
  Link2,
  MapPin,
  Megaphone,
  Plus,
  Sliders,
  Trash2,
  X,
} from "lucide-react";
import { useInstaSnapStore, type StoryFilter } from "@/phone/stores/instasnapStore";
import { useGalleryStore } from "@/phone/stores/galleryStore";
import { isFiveMEnv } from "@/lib/nui";
import { ModernSwitch } from "./ModernSwitch";
import { InstaSnapCameraCapture } from "./InstaSnapCameraCapture";

const DEMO_PHOTOS = [
  "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=800&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&auto=format&fit=crop&q=80",
];

const FILTERS: { id: StoryFilter; label: string; className: string }[] = [
  { id: "normal", label: "Normál", className: "" },
  { id: "warm", label: "Glow", className: "sepia-[.2] saturate-[1.3] brightness-[1.05]" },
  { id: "cyber", label: "Cyber", className: "hue-rotate-[180deg] contrast-[1.25] saturate-[1.4]" },
  { id: "vintage", label: "Retro", className: "sepia-[.35] contrast-[1.1] brightness-[.95]" },
  { id: "neon", label: "Neon", className: "contrast-[1.3] saturate-[1.6] brightness-[1.1]" },
  { id: "sunset", label: "Sunset", className: "hue-rotate-[-20deg] saturate-[1.5]" },
  { id: "noir", label: "Noir", className: "grayscale contrast-[1.4] brightness-[.9]" },
];

const LOCATIONS = [
  "Vinewood Hills Observatory",
  "The Diamond Casino & Resort",
  "Legion Square, Downtown",
  "Vespucci Beach Boardwalk",
  "Los Santos International Airport",
  "Sandy Shores Airfield",
  "Benny's Original Motorworks",
  "Mission Row Police Precinct",
];

type ActionType = "promo" | "gps" | "call" | "menu";

export function CreatePostModal({ onClose, initialMediaUrl }: { onClose: () => void; initialMediaUrl?: string }) {
  const { createPost, createStory, users, currentUser, hashtags, saveHashtag } = useInstaSnapStore();
  const { photos } = useGalleryStore();
  const [mode, setMode] = useState<"post" | "reel" | "story">("post");
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [selectedImages, setSelectedImages] = useState<string[]>(initialMediaUrl ? [initialMediaUrl] : []);
  const [urlInput, setUrlInput] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<StoryFilter>("normal");
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [taggedUserIds, setTaggedUserIds] = useState<string[]>([]);
  const [advertisement, setAdvertisement] = useState(false);
  const [adHeadline, setAdHeadline] = useState("");
  const [adDescription, setAdDescription] = useState("");
  const [promoText, setPromoText] = useState("");
  const [actionType, setActionType] = useState<ActionType>("promo");
  const [actionLabel, setActionLabel] = useState("Ajánlat megnyitása");
  const [actionValue, setActionValue] = useState("");

  const galleryUrls = photos.map((photo) => photo.url).filter(Boolean);
  const availablePhotos = galleryUrls.length > 0 ? galleryUrls : (isFiveMEnv() ? [] : DEMO_PHOTOS);
  const previewUrl = selectedImages[0] || "";
  const filterClass = FILTERS.find((filter) => filter.id === selectedFilter)?.className || "";

  const togglePhoto = (url: string) => {
    setSelectedImages((previous) => {
      if (mode !== "post") return previous.includes(url) ? [] : [url];
      if (previous.includes(url)) return previous.filter((item) => item !== url);
      return previous.length >= 5 ? previous : [...previous, url];
    });
  };

  const addUrl = () => {
    const url = urlInput.trim();
    if (!/^https?:\/\//i.test(url)) return;
    setSelectedImages((previous) => mode === "post" ? Array.from(new Set([...previous, url])).slice(0, 5) : [url]);
    setUrlInput("");
  };

  const addTag = () => {
    const clean = tagInput.trim().replace(/\s+/g, "").replace(/^#+/, "");
    if (!clean) return;
    const tag = `#${clean}`;
    setSelectedTags((previous) => previous.includes(tag) ? previous : [...previous, tag]);
    saveHashtag(tag);
    setTagInput("");
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!previewUrl) {
      setGalleryOpen(true);
      return;
    }
    if (mode === "story") {
      createStory({ mediaUrl: previewUrl, caption: caption.trim() || undefined, filter: selectedFilter, location: location || undefined });
    } else {
      const coords = actionValue.split(",").map((value) => Number(value.trim()));
      const validCoords = coords.length === 2 && coords.every(Number.isFinite);
      createPost({
        caption: caption.trim(),
        mediaUrl: previewUrl,
        mediaUrls: selectedImages,
        mediaType: mode === "reel" ? "reel" : "image",
        tags: selectedTags,
        taggedUserIds,
        locationName: location || undefined,
        isBusinessPromo: advertisement,
        promoDeal: promoText.trim() || undefined,
        postTemplate: advertisement ? "advertisement" : "standard",
        advertisement: advertisement ? {
          headline: adHeadline.trim() || undefined,
          description: adDescription.trim() || undefined,
          sponsorLabel: "Hirdetés",
        } : undefined,
        businessAction: advertisement ? {
          type: actionType,
          label: actionLabel.trim() || "Részletek",
          deal: promoText.trim() || adDescription.trim() || undefined,
          phone: actionType === "call" ? actionValue.trim() || undefined : undefined,
          coords: actionType === "gps" && validCoords ? { x: coords[0], y: coords[1] } : undefined,
        } : undefined,
      });
    }
    onClose();
  };

  return (
    <motion.form initial={{ opacity: 0, scale: .97 }} animate={{ opacity: 1, scale: 1 }} onSubmit={handleSubmit} className="absolute inset-0 z-50 flex flex-col overflow-hidden bg-slate-950 text-white select-none">
      <header className="flex items-center justify-between border-b border-white/10 bg-slate-900/95 p-3">
        <button type="button" onClick={onClose} className="rounded-full bg-white/5 p-1.5 text-white/70"><X className="h-4 w-4" /></button>
        <span className="bg-gradient-to-r from-pink-500 to-purple-400 bg-clip-text text-xs font-black uppercase tracking-wider text-transparent">Új tartalom</span>
        <button type="submit" disabled={!previewUrl} className="flex items-center gap-1 rounded-full bg-gradient-to-r from-pink-600 to-purple-600 px-3 py-1 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-35"><Check className="h-3.5 w-3.5" /> Közzététel</button>
      </header>

      <div className="flex items-center justify-center gap-1 border-b border-white/5 bg-slate-900/50 p-2">
        {([['post', 'Bejegyzés'], ['reel', 'Reels'], ['story', '24h Sztori']] as const).map(([value, label]) => (
          <button key={value} type="button" onClick={() => { setMode(value); if (value !== 'post') setSelectedImages((items) => items.slice(0, 1)); }} className={`rounded-full px-3 py-1 text-[10px] font-bold ${mode === value ? 'bg-gradient-to-r from-pink-500 to-purple-500' : 'text-white/55'}`}>{label}</button>
        ))}
      </div>

      <main className="flex-1 space-y-3.5 overflow-y-auto p-3 pb-8 scrollbar-none">
        {currentUser.anonymousMode && (
          <div className="flex items-center gap-2 rounded-2xl border border-purple-400/30 bg-gradient-to-r from-slate-950 to-purple-950/70 p-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-500/15"><AtSign className="h-4 w-4 text-purple-300" /></span>
            <div><p className="text-[11px] font-black text-purple-200">Dark mód aktív</p><p className="text-[9px] text-white/45">Ez a tartalom név és profilkép nélkül jelenik meg.</p></div>
          </div>
        )}
        {!previewUrl ? (
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setCameraOpen(true)} className="group flex h-48 flex-col items-center justify-center rounded-[24px] border border-pink-400/35 bg-gradient-to-br from-pink-500/15 via-purple-500/10 to-slate-900 transition hover:border-pink-400/75">
              <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-purple-600 shadow-[0_0_24px_rgba(236,72,153,.35)]"><Camera className="h-7 w-7" /></span>
              <span className="text-sm font-black">Kamera</span>
              <span className="mt-1 px-2 text-center text-[9px] text-white/45">Élő InstaSnap effektekkel</span>
            </button>
            <button type="button" onClick={() => setGalleryOpen(true)} className="group flex h-48 flex-col items-center justify-center rounded-[24px] border border-dashed border-white/15 bg-white/[.035] transition hover:border-pink-400/55">
              <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10"><Images className="h-7 w-7" /></span>
              <span className="text-sm font-black">Galéria</span>
              <span className="mt-1 px-2 text-center text-[9px] text-white/45">Meglévő képek kiválasztása</span>
            </button>
          </div>
        ) : (
          <section className="overflow-hidden rounded-[24px] border border-white/10 bg-slate-900">
            <div className="relative h-52">
              <img src={previewUrl} alt="Előnézet" className={`h-full w-full object-cover ${filterClass}`} />
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 to-transparent p-3 pt-10">
                <div className="flex gap-1.5"><button type="button" onClick={() => setCameraOpen(true)} className="rounded-full bg-gradient-to-r from-pink-500/80 to-purple-600/80 px-3 py-1 text-[10px] font-bold backdrop-blur-md">Új fotó</button><button type="button" onClick={() => setGalleryOpen(true)} className="rounded-full bg-white/15 px-3 py-1 text-[10px] font-bold backdrop-blur-md">Galéria</button></div>
                <button type="button" onClick={() => setSelectedImages([])} className="rounded-full bg-red-500/80 p-1.5"><Trash2 className="h-3.5 w-3.5" /></button>
              </div>
              {selectedImages.length > 1 && <span className="absolute right-3 top-3 rounded-full bg-black/65 px-2 py-1 text-[10px] font-bold">{selectedImages.length} fájl</span>}
            </div>
            {selectedImages.length > 1 && <div className="flex gap-1 overflow-x-auto p-2 scrollbar-none">{selectedImages.map((url, index) => <img key={url} src={url} alt="" className={`h-10 w-10 shrink-0 rounded-lg object-cover ${index === 0 ? 'ring-2 ring-pink-500' : 'opacity-60'}`} />)}</div>}
          </section>
        )}

        {previewUrl && (
          <section>
            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-white/65"><Sliders className="h-3.5 w-3.5 text-pink-400" /> Megjelenés</div>
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">{FILTERS.map((filter) => <button key={filter.id} type="button" onClick={() => setSelectedFilter(filter.id)} className={`shrink-0 rounded-xl border p-1 ${selectedFilter === filter.id ? 'border-pink-500 bg-pink-500/15' : 'border-white/5 bg-white/5 opacity-65'}`}><img src={previewUrl} alt="" className={`h-10 w-10 rounded-lg object-cover ${filter.className}`} /><span className="mt-1 block text-[9px]">{filter.label}</span></button>)}</div>
          </section>
        )}

        <section>
          <p className="mb-1 text-[11px] font-bold text-white/65">Leírás</p>
          <textarea value={caption} onChange={(event) => setCaption(event.target.value)} rows={3} placeholder="Írj valamit a bejegyzéshez..." className="w-full resize-none rounded-2xl border border-white/10 bg-white/5 p-3 text-xs outline-none focus:border-pink-500" />
        </section>

        {mode !== 'story' && (
          <section>
            <p className="mb-1.5 text-[11px] font-bold text-white/65">Hashtagek</p>
            <div className="flex flex-wrap gap-1">{hashtags.slice(0, 16).map((tag) => <button key={tag} type="button" onClick={() => setSelectedTags((items) => items.includes(tag) ? items.filter((item) => item !== tag) : [...items, tag])} className={`rounded-full border px-2 py-0.5 text-[10px] ${selectedTags.includes(tag) ? 'border-pink-400/50 bg-pink-500/25 text-pink-200' : 'border-white/5 bg-white/5 text-white/60'}`}>{tag}</button>)}</div>
            <div className="mt-2 flex gap-1.5">
              <div className="relative min-w-0 flex-1"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-pink-400">#</span><input value={tagInput} onChange={(event) => setTagInput(event.target.value.replace(/#/g, ''))} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addTag(); } }} placeholder="új_hashtag" className="h-9 w-full rounded-xl border border-white/10 bg-white/5 pl-7 pr-3 text-xs outline-none focus:border-pink-500" /></div>
              <button type="button" onClick={addTag} className="rounded-xl bg-pink-600 px-3 text-[10px] font-bold">Mentés</button>
            </div>
          </section>
        )}

        {mode !== 'story' && users.some((user) => user.id !== currentUser.id && user.id !== 'instasnap_dark') && (
          <section>
            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold text-white/65"><AtSign className="h-3.5 w-3.5 text-purple-400" /> Emberek megjelölése</div>
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">{users.filter((user) => user.id !== currentUser.id && user.id !== 'instasnap_dark').map((user) => <button key={user.id} type="button" onClick={() => setTaggedUserIds((ids) => ids.includes(user.id) ? ids.filter((id) => id !== user.id) : [...ids, user.id])} className={`flex min-w-[76px] shrink-0 flex-col items-center gap-1 rounded-xl border p-2 ${taggedUserIds.includes(user.id) ? 'border-purple-400 bg-purple-500/15' : 'border-white/10 bg-white/5'}`}><img src={user.avatar} alt="" className="h-8 w-8 rounded-full object-cover" /><span className="max-w-[66px] truncate text-[9px] font-bold">@{user.username}</span></button>)}</div>
          </section>
        )}

        <section>
          <div className="mb-1 flex items-center gap-1 text-[11px] font-bold text-white/65"><MapPin className="h-3.5 w-3.5 text-cyan-400" /> Helyszín</div>
          <select value={location} onChange={(event) => setLocation(event.target.value)} className="h-9 w-full rounded-xl border border-white/10 bg-slate-900 px-3 text-xs outline-none"><option value="">Nincs helyszín</option>{LOCATIONS.map((item) => <option key={item}>{item}</option>)}</select>
        </section>

        {mode !== 'story' && (
          <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-3">
            <div className="flex items-center justify-between"><div className="flex items-center gap-2"><Megaphone className="h-4 w-4 text-amber-400" /><div><p className="text-xs font-bold">Hirdetés sablon</p><p className="text-[10px] text-white/45">Ajánlat és műveletgomb</p></div></div><ModernSwitch checked={advertisement} onCheckedChange={setAdvertisement} accent="amber" label="Hirdetés sablon" /></div>
            {advertisement && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mt-2 space-y-2 border-t border-white/10 pt-2"><input value={adHeadline} onChange={(event) => setAdHeadline(event.target.value)} placeholder="Hirdetés címe" className="h-8 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-xs outline-none" /><textarea value={adDescription} onChange={(event) => setAdDescription(event.target.value)} rows={2} placeholder="Rövid leírás" className="w-full resize-none rounded-xl border border-white/10 bg-white/5 p-2.5 text-xs outline-none" /><input value={promoText} onChange={(event) => setPromoText(event.target.value)} placeholder="Ajánlat" className="h-8 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-xs outline-none" /><div className="grid grid-cols-2 gap-2"><select value={actionType} onChange={(event) => setActionType(event.target.value as ActionType)} className="h-8 rounded-xl border border-white/10 bg-slate-900 px-2 text-[10px]"><option value="promo">Ajánlat</option><option value="gps">GPS</option><option value="call">Hívás</option><option value="menu">Részletek</option></select><input value={actionLabel} onChange={(event) => setActionLabel(event.target.value)} placeholder="Gomb felirata" className="h-8 rounded-xl border border-white/10 bg-white/5 px-2 text-[10px]" /></div>{(actionType === 'gps' || actionType === 'call') && <div className="flex items-center gap-1.5"><Link2 className="h-3.5 w-3.5 text-pink-400" /><input value={actionValue} onChange={(event) => setActionValue(event.target.value)} placeholder={actionType === 'gps' ? 'x, y koordináta' : 'Telefonszám'} className="h-8 min-w-0 flex-1 rounded-xl border border-white/10 bg-white/5 px-2 text-[10px]" /></div>}</motion.div>}
          </section>
        )}
      </main>

      {cameraOpen && (
        <InstaSnapCameraCapture
          onClose={() => setCameraOpen(false)}
          onCapture={(url) => {
            setSelectedImages((previous) => mode === "post" ? [url, ...previous.filter((item) => item !== url)].slice(0, 5) : [url]);
            setSelectedFilter("normal");
            setCameraOpen(false);
          }}
        />
      )}

      <AnimatePresence>
        {galleryOpen && (
          <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 28, stiffness: 300 }} className="absolute inset-0 z-20 flex flex-col bg-slate-950">
            <header className="flex items-center justify-between border-b border-white/10 bg-slate-900/95 p-3"><button type="button" onClick={() => setGalleryOpen(false)} className="rounded-full bg-white/5 p-2"><ArrowLeft className="h-4 w-4" /></button><div className="text-center"><p className="text-xs font-black">Galéria</p><p className="text-[9px] text-white/40">{mode === 'post' ? 'Legfeljebb 5 fájl' : 'Egy fájl választható'}</p></div><span className="rounded-full bg-pink-500/15 px-2 py-1 text-[10px] font-bold text-pink-300">{selectedImages.length} kiválasztva</span></header>
            <div className="flex-1 overflow-y-auto p-3 scrollbar-none">
              {availablePhotos.length === 0 ? <div className="flex h-full flex-col items-center justify-center text-center"><span className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/5"><Images className="h-8 w-8 text-white/30" /></span><p className="text-sm font-bold">A galéria még üres</p><p className="mt-1 max-w-[220px] text-[10px] text-white/40">Készíts egy képet a Kamera alkalmazással, majd itt kiválaszthatod.</p></div> : <div className="grid grid-cols-3 gap-1.5">{availablePhotos.map((url) => { const index = selectedImages.indexOf(url); return <button key={url} type="button" onClick={() => togglePhoto(url)} className={`relative aspect-square overflow-hidden rounded-xl border-2 ${index >= 0 ? 'border-pink-500' : 'border-transparent'}`}><img src={url} alt="" className="h-full w-full object-cover" />{index >= 0 && <span className="absolute right-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-pink-600 px-1 text-[9px] font-black">{index + 1}</span>}</button>; })}</div>}
              <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-3"><p className="mb-2 text-[10px] font-bold text-white/60">Kép hozzáadása hivatkozásból</p><div className="flex gap-1.5"><input value={urlInput} onChange={(event) => setUrlInput(event.target.value)} placeholder="https://..." className="h-9 min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-900 px-3 text-xs outline-none" /><button type="button" onClick={addUrl} className="rounded-xl bg-white/10 px-3 text-[10px] font-bold">Hozzáad</button></div></div>
            </div>
            <footer className="border-t border-white/10 bg-slate-900/95 p-3"><button type="button" disabled={selectedImages.length === 0} onClick={() => setGalleryOpen(false)} className="flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-600 to-purple-600 text-xs font-black disabled:opacity-35"><Check className="h-4 w-4" /> {selectedImages.length || ''} fájl hozzáadása</button></footer>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.form>
  );
}
