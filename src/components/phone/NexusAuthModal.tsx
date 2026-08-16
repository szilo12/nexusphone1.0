import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  X,
  User,
  Mail,
  Lock,
  Plus,
  Check,
  ShieldCheck,
  Smartphone,
  ChevronRight,
  ArrowLeft,
  Sparkles,
  Camera,
  Image as ImageIcon,
  Building2,
  Trash2,
  BadgeCheck,
} from "lucide-react";
import { useAccountStore, type NexusAccount } from "@/phone/stores/accountStore";
import { useGalleryStore } from "@/phone/stores/galleryStore";

interface NexusAuthModalProps {
  appName?: string;
  appIconUrl?: string;
  onSuccess?: (account: NexusAccount) => void;
  onCancel?: () => void;
}

export function NexusAuthModal({
  appName = "InstaSnap",
  appIconUrl,
  onSuccess,
  onCancel,
}: NexusAuthModalProps) {
  const {
    activeAccount,
    savedAccounts,
    isAuthModalOpen,
    authModalContext,
    closeAuthModal,
    registerAccount,
    loginAccount,
    selectSavedAccount,
    removeSavedAccount,
  } = useAccountStore();

  const { photos: galleryPhotos } = useGalleryStore();

  const [view, setView] = useState<"picker" | "login" | "register">("picker");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);

  // Register Form State
  const [regName, setRegName] = useState<string>("");
  const [regUsername, setRegUsername] = useState<string>("");
  const [regEmail, setRegEmail] = useState<string>("");
  const [regPassword, setRegPassword] = useState<string>("");
  const [regBio, setRegBio] = useState<string>("");
  const [regAvatar, setRegAvatar] = useState<string>(
    "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&auto=format&fit=crop&q=80"
  );
  const [regIsBusiness, setRegIsBusiness] = useState<boolean>(false);
  const [showGalleryPicker, setShowGalleryPicker] = useState<boolean>(false);

  // Login Form State
  const [loginIdent, setLoginIdent] = useState<string>("");
  const [loginPass, setLoginPass] = useState<string>("");

  if (!isAuthModalOpen) return null;

  const handleClose = () => {
    closeAuthModal();
    if (onCancel) onCancel();
  };

  const handleSelectAccount = (account: NexusAccount) => {
    selectSavedAccount(account.id);
    if (onSuccess) onSuccess(account);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!regUsername.trim()) {
      setErrorMessage("Kérlek add meg a kívánt felhasználónevet!");
      return;
    }

    setLoading(true);
    try {
      const res = await registerAccount({
        username: regUsername.trim(),
        displayName: regName.trim() || regUsername.trim(),
        email: regEmail.trim() || `${regUsername.trim()}@nexus.ls`,
        password: regPassword,
        avatarUrl: regAvatar,
        bio: regBio.trim() || undefined,
        isBusiness: regIsBusiness,
      });

      if (res.success && res.account) {
        if (onSuccess) onSuccess(res.account);
      } else {
        setErrorMessage(res.error || "Hiba történt a regisztráció során!");
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Sikertelen kérés.");
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!loginIdent.trim()) {
      setErrorMessage("Kérlek add meg a felhasználóneved vagy e-mail címed!");
      return;
    }

    setLoading(true);
    try {
      const res = await loginAccount(loginIdent.trim(), loginPass);
      if (res.success && res.account) {
        if (onSuccess) onSuccess(res.account);
      } else {
        setErrorMessage(res.error || "Hibás bejelentkezési adatok!");
      }
    } catch (err: any) {
      setErrorMessage(err.message || "Sikertelen bejelentkezés.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <motion.div
        initial={{ opacity: 0, y: 40, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 40, scale: 0.96 }}
        className="w-full max-h-[92%] flex flex-col bg-slate-900 border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl shadow-2xl text-white overflow-hidden"
      >
        {/* Google / Nexus SSO Header */}
        <div className="px-4 pt-4 pb-3 border-b border-white/10 flex items-center justify-between bg-slate-950/60">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-tr from-blue-600 via-indigo-500 to-pink-500 flex items-center justify-center font-black text-xs text-white shadow-md">
              N
            </div>
            <div>
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-white tracking-wide">Nexus ID</span>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold">
                  SSO
                </span>
              </div>
              <p className="text-[10px] text-white/50">Egyetlen fiók az egész telefonhoz</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-full text-white/60 hover:text-white hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-4 overflow-y-auto max-h-[480px] scrollbar-none space-y-4">
          {errorMessage && (
            <div className="p-2.5 rounded-xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-medium">
              {errorMessage}
            </div>
          )}

          {/* VIEW 1: GOOGLE ONE-TAP ACCOUNT PICKER */}
          {view === "picker" && (
            <div className="space-y-4">
              <div className="text-center space-y-1">
                <h3 className="text-sm font-bold text-white">Bejelentkezés Nexus Fiókkal</h3>
                <p className="text-xs text-white/60">
                  Válassz fiókot a folytatáshoz a következőben:{" "}
                  <span className="font-semibold text-pink-400">{appName}</span>
                </p>
              </div>

              {/* Saved Accounts List */}
              <div className="space-y-2">
                {savedAccounts.map((account) => {
                  const isCurrent = activeAccount?.id === account.id;
                  return (
                    <div
                      key={account.id}
                      onClick={() => handleSelectAccount(account)}
                      className={`group relative flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer ${
                        isCurrent
                          ? "bg-blue-600/20 border-blue-500/60 shadow-[0_0_15px_rgba(59,130,246,0.2)]"
                          : "bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative h-10 w-10 rounded-full overflow-hidden border border-white/20 shrink-0">
                          <img
                            src={account.avatarUrl}
                            alt={account.displayName}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                          {account.verified && (
                            <div className="absolute bottom-0 right-0 p-0.5 rounded-full bg-blue-500 text-white">
                              <BadgeCheck className="h-2.5 w-2.5" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-bold text-white truncate">
                              {account.displayName}
                            </p>
                            {isCurrent && (
                              <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-blue-500/30 text-blue-300 font-bold">
                                Aktív
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-white/60 truncate">
                            @{account.username} · {account.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {savedAccounts.length > 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeSavedAccount(account.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1.5 text-white/40 hover:text-red-400 transition-opacity"
                            title="Fiók eltávolítása a telefonról"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <ChevronRight className="h-4 w-4 text-white/40 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Actions: Use Another Account or Register New */}
              <div className="pt-2 border-t border-white/10 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage("");
                    setView("register");
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 text-white text-xs font-bold shadow-md hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  <Plus className="h-4 w-4" />
                  <span>Új Nexus Fiók Létrehozása</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage("");
                    setView("login");
                  }}
                  className="w-full py-2 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white text-xs font-semibold active:scale-95 transition-all flex items-center justify-center gap-1.5"
                >
                  <User className="h-3.5 w-3.5" />
                  <span>Bejelentkezés más adatokkal</span>
                </button>
              </div>
            </div>
          )}

          {/* VIEW 2: REGISTER NEW ACCOUNT */}
          {view === "register" && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div className="flex items-center gap-2 pb-1 border-b border-white/10">
                <button
                  type="button"
                  onClick={() => setView("picker")}
                  className="p-1 rounded-full text-white/60 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <h3 className="text-xs font-bold text-white">Új Nexus Fiók Regisztráció</h3>
                  <p className="text-[10px] text-white/50">Minden telefonos funkcióhoz használható</p>
                </div>
              </div>

              {/* Avatar Picker & Preview */}
              <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/5 border border-white/10">
                <div className="relative h-14 w-14 rounded-full overflow-hidden border-2 border-pink-500 shrink-0">
                  <img
                    src={regAvatar}
                    alt="Avatar Preview"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex-1 space-y-1.5">
                  <p className="text-[11px] font-bold text-white">Profilkép kiválasztása:</p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowGalleryPicker((v) => !v)}
                      className="px-2.5 py-1 rounded-lg bg-pink-600/30 hover:bg-pink-600/50 border border-pink-500/40 text-[10px] font-bold text-pink-200 flex items-center gap-1"
                    >
                      <ImageIcon className="h-3 w-3" />
                      <span>Galéria / Játék fotók ({galleryPhotos.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const seeds = ["ls_driver", "cop_pro", "vip_rich", "drift_king", "biker_girl"];
                        const randomSeed = seeds[Math.floor(Math.random() * seeds.length)];
                        setRegAvatar(`https://api.dicebear.com/7.x/bottts/svg?seed=${randomSeed}_${Date.now()}`);
                      }}
                      className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-medium text-white/80 flex items-center gap-1"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Véletlen</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Gallery Photos Modal Picker Dropdown */}
              {showGalleryPicker && (
                <div className="p-2 rounded-xl bg-slate-950 border border-pink-500/30 space-y-1.5">
                  <p className="text-[10px] font-semibold text-white/70">
                    Kattints egy galéria fotóra a profilképhez:
                  </p>
                  <div className="grid grid-cols-4 gap-1.5 max-h-28 overflow-y-auto scrollbar-none">
                    {galleryPhotos.map((photo, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setRegAvatar(photo);
                          setShowGalleryPicker(false);
                        }}
                        className="h-12 rounded-lg overflow-hidden border border-white/20 hover:border-pink-500 active:scale-95 transition-all"
                      >
                        <img src={photo} alt="" className="h-full w-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Name & Username Inputs */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-white/70 block mb-1">Teljes Név:</label>
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="pl. Kovács Péter"
                    className="w-full h-8 px-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-white/70 block mb-1">Felhasználónév (@):</label>
                  <input
                    type="text"
                    required
                    value={regUsername}
                    onChange={(e) => setRegUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ""))}
                    placeholder="pl. johndoe"
                    className="w-full h-8 px-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              {/* Email & Password Inputs */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-bold text-white/70 block mb-1">E-mail cím:</label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder={regUsername ? `${regUsername}@nexus.ls` : "nev@nexus.ls"}
                    className="w-full h-8 px-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-pink-500"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-white/70 block mb-1">Jelszó / PIN:</label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-8 px-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-pink-500"
                  />
                </div>
              </div>

              {/* Bio Description */}
              <div>
                <label className="text-[10px] font-bold text-white/70 block mb-1">Bemutatkozás / Bio:</label>
                <input
                  type="text"
                  value={regBio}
                  onChange={(e) => setRegBio(e.target.value)}
                  placeholder="Írj pár szót magadról vagy az autódról..."
                  className="w-full h-8 px-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-pink-500"
                />
              </div>

              {/* Is Business / Faction Checkbox */}
              <label className="flex items-center gap-2 p-2 rounded-xl bg-white/5 border border-white/10 cursor-pointer">
                <input
                  type="checkbox"
                  checked={regIsBusiness}
                  onChange={(e) => setRegIsBusiness(e.target.checked)}
                  className="rounded text-pink-600 focus:ring-0"
                />
                <div className="flex items-center gap-1.5 text-xs text-white/90">
                  <Building2 className="h-3.5 w-3.5 text-yellow-400" />
                  <span>Hivatalos Frakció vagy Vállalkozás fiók</span>
                </div>
              </label>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading || !regUsername.trim()}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs font-bold shadow-md hover:brightness-110 disabled:opacity-50 active:scale-95 transition-all"
              >
                {loading ? "Fiók létrehozása..." : "✨ Fiók Létrehozása & Belépés"}
              </button>
            </form>
          )}

          {/* VIEW 3: LOGIN FORM */}
          {view === "login" && (
            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div className="flex items-center gap-2 pb-1 border-b border-white/10">
                <button
                  type="button"
                  onClick={() => setView("picker")}
                  className="p-1 rounded-full text-white/60 hover:text-white"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div>
                  <h3 className="text-xs font-bold text-white">Bejelentkezés</h3>
                  <p className="text-[10px] text-white/50">Add meg a Nexus fiókod adatait</p>
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold text-white/70 block mb-1">
                  Felhasználónév vagy E-mail cím:
                </label>
                <input
                  type="text"
                  required
                  value={loginIdent}
                  onChange={(e) => setLoginIdent(e.target.value)}
                  placeholder="felhasználónév vagy e-mail-cím"
                  className="w-full h-8 px-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-pink-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold text-white/70 block mb-1">Jelszó (opcionális):</label>
                <input
                  type="password"
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-8 px-2.5 rounded-xl bg-white/10 border border-white/15 text-xs text-white placeholder-white/40 focus:outline-none focus:border-pink-500"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !loginIdent.trim()}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-xs font-bold shadow-md hover:brightness-110 disabled:opacity-50 active:scale-95 transition-all"
              >
                {loading ? "Bejelentkezés..." : "Bejelentkezés"}
              </button>
            </form>
          )}
        </div>

        {/* Footer Security Badge */}
        <div className="p-2.5 bg-slate-950/80 border-t border-white/5 text-center flex items-center justify-center gap-1.5 text-[10px] text-white/40">
          <ShieldCheck className="h-3 w-3 text-emerald-400" />
          <span>Biztonságos Nexus SSO & FiveM szinkronizáció</span>
        </div>
      </motion.div>
    </div>
  );
}
