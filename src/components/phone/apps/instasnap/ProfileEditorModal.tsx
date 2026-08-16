import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, EyeOff, ImagePlus, Shield, UserRound, X } from "lucide-react";
import { useInstaSnapStore } from "@/phone/stores/instasnapStore";
import { useGalleryStore } from "@/phone/stores/galleryStore";

export function ProfileEditorModal({ onClose }: { onClose: () => void }) {
  const { currentUser, saveProfile } = useInstaSnapStore();
  const { photos } = useGalleryStore();
  const [username, setUsername] = useState(currentUser.profileComplete ? currentUser.username : "");
  const [name, setName] = useState(currentUser.profileComplete ? currentUser.name : "");
  const [avatar, setAvatar] = useState(currentUser.avatar || "");
  const [bio, setBio] = useState(currentUser.profileComplete ? currentUser.bio : "");
  const [isBusiness, setIsBusiness] = useState(Boolean(currentUser.isBusiness));
  const [anonymousMode, setAnonymousMode] = useState(Boolean(currentUser.anonymousMode));
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState("");
  const canSave = username.trim().length >= 3 && name.trim().length >= 2 && /^https?:\/\//i.test(avatar);

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    saveProfile({
      username: username.replace(/[^a-zA-Z0-9_.]/g, "").slice(0, 42),
      name: name.trim(),
      avatar,
      bio: bio.trim(),
      isBusiness,
      anonymousMode,
    });
    onClose();
  };

  const addAvatarUrl = () => {
    const url = avatarUrl.trim();
    if (!/^https?:\/\//i.test(url)) return;
    setAvatar(url);
    setAvatarUrl("");
    setGalleryOpen(false);
  };

  return (
    <motion.form initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} onSubmit={handleSave} className="absolute inset-0 z-[70] flex flex-col overflow-hidden bg-slate-950 text-white">
      <header className="flex items-center justify-between border-b border-white/10 bg-slate-900/95 p-3">
        <button type="button" onClick={onClose} className="rounded-full bg-white/5 p-2"><X className="h-4 w-4" /></button>
        <div className="text-center"><p className="text-xs font-black">{currentUser.profileComplete ? "Profil szerkesztése" : "InstaSnap-profil létrehozása"}</p><p className="text-[9px] text-white/40">Ez a profil ehhez a telefonhoz tartozik</p></div>
        <button type="submit" disabled={!canSave} className="rounded-full bg-pink-600 p-2 disabled:opacity-30"><Check className="h-4 w-4" /></button>
      </header>

      <main className="flex-1 space-y-4 overflow-y-auto p-4 pb-8 scrollbar-none">
        <section className="flex flex-col items-center">
          <button type="button" onClick={() => setGalleryOpen(true)} className="group relative h-24 w-24 overflow-hidden rounded-[30px] bg-gradient-to-br from-pink-500 to-purple-600 p-[3px] shadow-[0_0_30px_rgba(236,72,153,.25)]">
            <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-[27px] bg-slate-900">
              {avatar ? <img src={avatar} alt="Profilkép" className="h-full w-full object-cover" /> : <UserRound className="h-10 w-10 text-white/25" />}
            </span>
            <span className="absolute inset-x-0 bottom-0 flex h-8 items-center justify-center bg-black/70"><ImagePlus className="h-4 w-4" /></span>
          </button>
          <button type="button" onClick={() => setGalleryOpen(true)} className="mt-2 text-[10px] font-bold text-pink-300">Profilkép kiválasztása a galériából</button>
        </section>

        <section className="space-y-3 rounded-[24px] border border-white/10 bg-white/[.035] p-4">
          <label className="block"><span className="mb-1 block text-[10px] font-bold text-white/50">Felhasználónév</span><div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-black text-pink-400">@</span><input value={username} onChange={(event) => setUsername(event.target.value.replace(/@|\s/g, ""))} placeholder="felhasznalonev" className="h-10 w-full rounded-xl border border-white/10 bg-slate-900 pl-8 pr-3 text-xs outline-none focus:border-pink-500" /></div><span className="mt-1 block text-[9px] text-white/35">Legalább 3 karakter; betű, szám, pont és alsóvonás.</span></label>
          <label className="block"><span className="mb-1 block text-[10px] font-bold text-white/50">Megjelenített név</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="A neved vagy vállalkozásod neve" className="h-10 w-full rounded-xl border border-white/10 bg-slate-900 px-3 text-xs outline-none focus:border-pink-500" /></label>
          <label className="block"><span className="mb-1 block text-[10px] font-bold text-white/50">Bemutatkozás</span><textarea value={bio} onChange={(event) => setBio(event.target.value)} rows={4} maxLength={1000} placeholder="Mesélj magadról..." className="w-full resize-none rounded-xl border border-white/10 bg-slate-900 p-3 text-xs outline-none focus:border-pink-500" /><span className="mt-1 block text-right text-[9px] text-white/30">{bio.length}/1000</span></label>
        </section>

        <section className="space-y-2">
          <label className="flex items-center justify-between rounded-2xl border border-amber-400/15 bg-amber-400/5 p-3"><div className="flex items-center gap-2"><Shield className="h-4 w-4 text-amber-400" /><div><p className="text-xs font-bold">Üzleti profil</p><p className="text-[9px] text-white/40">Hirdetésekhez és vállalkozásokhoz</p></div></div><input type="checkbox" checked={isBusiness} onChange={(event) => setIsBusiness(event.target.checked)} className="h-4 w-4 accent-amber-500" /></label>
          <label className={`flex items-center justify-between rounded-2xl border p-3 transition ${anonymousMode ? "border-purple-400/40 bg-gradient-to-r from-slate-950 to-purple-950/60" : "border-white/10 bg-white/[.035]"}`}><div className="flex items-center gap-2"><EyeOff className="h-4 w-4 text-purple-400" /><div><p className="text-xs font-black">Dark mód</p><p className="text-[9px] text-white/45">A bejegyzéseid név és profilkép nélkül jelennek meg</p></div></div><input type="checkbox" checked={anonymousMode} onChange={(event) => setAnonymousMode(event.target.checked)} className="h-4 w-4 accent-purple-500" /></label>
        </section>

        <button type="submit" disabled={!canSave} className="h-11 w-full rounded-2xl bg-gradient-to-r from-pink-600 to-purple-600 text-xs font-black shadow-[0_0_24px_rgba(236,72,153,.2)] disabled:opacity-30">Profil mentése</button>
      </main>

      <AnimatePresence>
        {galleryOpen && <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} className="absolute inset-0 z-10 flex flex-col bg-slate-950"><header className="flex items-center justify-between border-b border-white/10 p-3"><button type="button" onClick={() => setGalleryOpen(false)} className="rounded-full bg-white/5 p-2"><ArrowLeft className="h-4 w-4" /></button><p className="text-xs font-black">Profilkép kiválasztása</p><span className="w-8" /></header><div className="flex-1 overflow-y-auto p-3 scrollbar-none">{photos.length > 0 ? <div className="grid grid-cols-3 gap-1.5">{photos.map((photo) => <button key={photo.id} type="button" onClick={() => { setAvatar(photo.url); setGalleryOpen(false); }} className="aspect-square overflow-hidden rounded-xl border border-white/10"><img src={photo.url} alt="" className="h-full w-full object-cover" /></button>)}</div> : <div className="flex h-52 flex-col items-center justify-center text-center"><ImagePlus className="mb-2 h-9 w-9 text-white/20" /><p className="text-xs font-bold">A galéria még üres</p><p className="mt-1 text-[9px] text-white/35">Profilképet URL-címmel is hozzáadhatsz.</p></div>}<div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-3"><p className="mb-2 text-[10px] font-bold text-white/50">Profilkép URL</p><div className="flex gap-1.5"><input value={avatarUrl} onChange={(event) => setAvatarUrl(event.target.value)} placeholder="https://..." className="h-9 min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-900 px-3 text-xs outline-none" /><button type="button" onClick={addAvatarUrl} className="rounded-xl bg-pink-600 px-3 text-[10px] font-bold">Használat</button></div></div></div></motion.div>}
      </AnimatePresence>
    </motion.form>
  );
}
