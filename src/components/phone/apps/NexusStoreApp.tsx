import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  Star,
  Download,
  Trash2,
  ChevronLeft,
  ShieldCheck,
  BadgeCheck,
  LogIn,
  LogOut,
  CheckCircle2,
  Loader2,
  Users,
  Sparkles,
} from "lucide-react";
import { AppScreen } from "../AppScreen";
import { NexusStoreLogo } from "../NexusStoreLogo";
import { getApp } from "@/phone/apps";
import {
  STORE_LISTINGS,
  STORE_CATEGORY_LABELS,
  type StoreCategory,
  type StoreListing,
} from "@/phone/storeCatalog";
import { useInstallStore } from "@/phone/stores/installStore";
import { usePhoneCoreStore } from "@/phone/stores/phoneCoreStore";
import { useSettingsStore } from "@/phone/stores/settingsStore";
import { useAccountStore } from "@/phone/stores/accountStore";
import { NexusAuthModal } from "../NexusAuthModal";
import { usePhone } from "@/phone/store";

const CATEGORIES: (StoreCategory | "all")[] = [
  "all",
  "essentials",
  "finance",
  "work",
  "lifestyle",
  "tools",
];

function AppTile({ id, size = "md" }: { id: string; size?: "sm" | "md" | "lg" }) {
  const app = getApp(id);
  const Icon = app?.icon ?? NexusStoreLogo;
  const box = size === "lg" ? "h-16 w-16 rounded-[20px]" : size === "sm" ? "h-10 w-10 rounded-xl" : "h-12 w-12 rounded-2xl";
  const glyph = size === "lg" ? "h-8 w-8" : size === "sm" ? "h-5 w-5" : "h-6 w-6";
  return (
    <div className={`flex items-center justify-center ${box} ${app?.tile ?? "bg-gradient-to-br from-app-blue to-app-ink"} shadow-[var(--shadow-icon)] shrink-0`}>
      <Icon className={`${glyph} text-primary-foreground`} />
    </div>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-muted-foreground">
      {rating.toFixed(1)}
      <Star className="h-3 w-3 fill-app-orange text-app-orange" />
    </span>
  );
}

function ActionButton({ listing }: { listing: StoreListing }) {
  const { isInstalled, progress, startDownload } = useInstallStore();
  const { openApp } = usePhoneCoreStore();
  const { t } = useSettingsStore();
  const pct = progress[listing.id];

  if (pct !== undefined) {
    return (
      <div className="w-24">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-app-blue transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-1 text-center text-[10px] font-semibold text-muted-foreground">{pct}%</p>
      </div>
    );
  }

  if (isInstalled(listing.id)) {
    return (
      <button
        type="button"
        onClick={() => openApp(listing.id)}
        className="rounded-full bg-app-blue px-4 py-1.5 text-[12px] font-bold text-primary-foreground shadow active:scale-95 transition-transform"
      >
        {t("openApp") || "Megnyitás"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => startDownload(listing.id)}
      className="rounded-full bg-app-green px-4 py-1.5 text-[12px] font-bold text-primary-foreground shadow active:scale-95 transition-transform"
    >
      {t("installApp") || "Telepítés"}
    </button>
  );
}

function ListRow({ listing, onOpen }: { listing: StoreListing; onOpen: () => void; key?: React.Key }) {
  const { t } = useSettingsStore();
  const displayName = t(`app_${listing.id}_name`) !== `app_${listing.id}_name` ? t(`app_${listing.id}_name`) : listing.name;
  const displayTagline = t(`app_${listing.id}_tagline`) !== `app_${listing.id}_tagline` ? t(`app_${listing.id}_tagline`) : listing.tagline;

  return (
    <div className="flex items-center gap-3 py-2.5">
      <button type="button" onClick={onOpen} className="flex flex-1 items-center gap-3 text-left min-w-0">
        <AppTile id={listing.id} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold text-foreground">{displayName}</p>
          <p className="truncate text-[11px] text-muted-foreground">{displayTagline}</p>
          <div className="mt-0.5 flex items-center gap-2">
            <Stars rating={listing.rating} />
            <span className="text-[10px] text-muted-foreground">{listing.size} MB</span>
          </div>
        </div>
      </button>
      <ActionButton listing={listing} />
    </div>
  );
}

function DetailView({ listing, onBack }: { listing: StoreListing; onBack: () => void }) {
  const { isInstalled, isCore, uninstallApp, getAccount, loginToApp, logoutFromApp } = useInstallStore();
  const { activeAccount, openAuthModal } = useAccountStore();
  const { t } = useSettingsStore();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const account = getAccount(listing.id);
  const installed = isInstalled(listing.id);

  const displayName = t(`app_${listing.id}_name`) !== `app_${listing.id}_name` ? t(`app_${listing.id}_name`) : listing.name;
  const displayDesc = t(`app_${listing.id}_desc`) !== `app_${listing.id}_desc` ? t(`app_${listing.id}_desc`) : listing.description;
  const catLabel = t(`cat_${listing.category}`) !== `cat_${listing.category}` ? t(`cat_${listing.category}`) : (STORE_CATEGORY_LABELS[listing.category] || listing.category);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="relative h-32 bg-gradient-to-br from-app-blue/25 via-app-sky/15 to-transparent">
        <button
          type="button"
          onClick={onBack}
          className="absolute left-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-card/90 shadow"
        >
          <ChevronLeft className="h-4 w-4 text-foreground" />
        </button>
      </div>

      <div className="-mt-10 px-4">
        <div className="flex items-end gap-3">
          <AppTile id={listing.id} size="lg" />
          <div className="pb-1">
            <h2 className="text-[19px] font-bold leading-tight text-foreground">{displayName}</h2>
            <p className="flex items-center gap-1 text-[12px] font-semibold text-app-blue">
              {listing.developer}
              <BadgeCheck className="h-3.5 w-3.5" />
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between">
          <ActionButton listing={listing} />
          {installed && !isCore(listing.id) && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="flex items-center gap-1.5 rounded-full border border-border px-3.5 py-1.5 text-[12px] font-semibold text-app-red active:scale-95 transition-transform"
            >
              <Trash2 className="h-3.5 w-3.5" /> {t("uninstallApp") || "Eltávolítás"}
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-3 divide-x divide-border rounded-2xl border border-border bg-card py-3 text-center">
          <div>
            <p className="text-[13px] font-bold text-foreground">{listing.rating.toFixed(1)} ★</p>
            <p className="text-[10px] text-muted-foreground">{t("rating") || "Értékelés"}</p>
          </div>
          <div>
            <p className="text-[13px] font-bold text-foreground">{listing.size} MB</p>
            <p className="text-[10px] text-muted-foreground">{t("size") || "Méret"}</p>
          </div>
          <div>
            <p className="text-[13px] font-bold text-foreground">{listing.downloads}</p>
            <p className="text-[10px] text-muted-foreground">{t("downloads") || "Letöltés"}</p>
          </div>
        </div>

        <p className="mt-4 text-[13px] leading-relaxed text-muted-foreground">{displayDesc}</p>

        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-border bg-card px-3.5 py-3">
          <ShieldCheck className="h-4 w-4 shrink-0 text-app-green" />
          <p className="text-[11px] text-muted-foreground">
            {t("version") || "Verzió"} {listing.version} · {t("category") || "Kategória"}: {catLabel} · {t("verifiedDeveloper") || "Ellenőrzött fejlesztő"}
          </p>
        </div>

        {listing.requiresLogin && installed && (
          <div className="mt-4 rounded-2xl border border-border bg-card p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-bold text-foreground flex items-center gap-1.5">
                <span>{t("storeAccount") || "Nexus Fiók SSO"}</span>
                <ShieldCheck className="h-3.5 w-3.5 text-app-green" />
              </p>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-app-blue/10 text-app-blue font-bold">
                Google-stílusú SSO
              </span>
            </div>

            {account ? (
              <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-muted/60">
                <div className="min-w-0">
                  <p className="flex items-center gap-1 truncate text-[13px] font-semibold text-foreground">
                    <CheckCircle2 className="h-3.5 w-3.5 text-app-green" /> {account.username}
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    {t("loggedInAs") || "Bejelentkezve"}: {new Date(account.loggedInAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openAuthModal(displayName)}
                    className="px-2.5 py-1 rounded-full bg-app-blue/15 text-[11px] font-semibold text-app-blue hover:bg-app-blue/25"
                  >
                    Váltás
                  </button>
                  <button
                    type="button"
                    onClick={() => logoutFromApp(listing.id)}
                    className="flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-app-red"
                  >
                    <LogOut className="h-3 w-3" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {activeAccount ? (
                  <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-app-blue/10 border border-app-blue/20">
                    <div className="flex items-center gap-2 min-w-0">
                      <img src={activeAccount.avatarUrl} alt="" className="h-7 w-7 rounded-full object-cover" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-foreground truncate">{activeAccount.displayName}</p>
                        <p className="text-[10px] text-muted-foreground truncate">@{activeAccount.username}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => loginToApp(listing.id, activeAccount.username)}
                      className="rounded-full bg-app-blue px-3 py-1.5 text-[11px] font-bold text-primary-foreground shadow active:scale-95 transition-transform"
                    >
                      Belépés ezzel
                    </button>
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={() => openAuthModal(displayName)}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-app-blue to-app-indigo py-2 text-[12px] font-bold text-primary-foreground shadow active:scale-95 transition-transform"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Bejelentkezés Nexus Fiókkal / Új fiók</span>
                </button>
              </div>
            )}

            <p className="text-[10px] text-muted-foreground">
              {t("storeAccountDesc") || "A bejelentkezés ehhez a telefonhoz mentődik, újraindítás után is megmarad."}
            </p>
          </div>
        )}

        <div className="h-8" />
      </div>

      <ConfirmUninstall
        open={confirmDelete}
        name={displayName}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          uninstallApp(listing.id);
          setConfirmDelete(false);
          onBack();
        }}
      />
    </div>
  );
}

export function ConfirmUninstall({
  open,
  name,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  name: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useSettingsStore();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-[70] flex items-center justify-center bg-background/70 backdrop-blur-sm p-6"
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.9, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-3xl border border-border bg-card p-5 shadow-2xl"
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-app-red/15">
              <Trash2 className="h-6 w-6 text-app-red" />
            </div>
            <h3 className="text-center text-[16px] font-bold text-foreground">{t("confirmDeleteTitle") || "Biztosan törlöd?"}</h3>
            <p className="mt-1.5 text-center text-[12px] leading-relaxed text-muted-foreground">
              {t("confirmDeleteDesc", { name }) || `A(z) ${name} alkalmazás törlődik erről a telefonról.`}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 rounded-full border border-border py-2.5 text-[13px] font-semibold text-foreground active:scale-95 transition-transform"
              >
                {t("cancel") || "Mégse"}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="flex-1 rounded-full bg-app-red py-2.5 text-[13px] font-bold text-primary-foreground active:scale-95 transition-transform"
              >
                {t("delete") || "Törlés"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function NexusStoreApp({ onBack }: { onBack: () => void }) {
  const { isInstalled, progress } = useInstallStore();
  const { activeAccount, openAuthModal } = useAccountStore();
  const { t } = useSettingsStore();
  const { clearAppBadge } = usePhone();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<StoreCategory | "all">("all");
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    clearAppBadge("nexusstore");
    clearAppBadge("template");
  }, [clearAppBadge]);

  const listings = useMemo(
    () =>
      STORE_LISTINGS.filter(
        (l) =>
          (category === "all" || l.category === category) &&
          (l.name.toLowerCase().includes(query.toLowerCase()) ||
            l.tagline.toLowerCase().includes(query.toLowerCase()))
      ),
    [query, category]
  );

  const featured = STORE_LISTINGS.filter((l) => l.featured);
  const detail = detailId ? STORE_LISTINGS.find((l) => l.id === detailId) : null;
  const downloading = Object.keys(progress);

  return (
    <AppScreen title={t("nexusStore") || "Nexus Áruház"} onBack={onBack}>
      {detail ? (
        <DetailView listing={detail} onBack={() => setDetailId(null)} />
      ) : (
        <div className="flex-1 overflow-y-auto px-4 pb-6">
          <div className="sticky top-0 z-10 -mx-4 bg-background/90 px-4 pb-2 pt-1 backdrop-blur">
            <div className="flex items-center gap-2 rounded-2xl bg-muted px-3.5 py-2">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("searchStore") || "Keresés az áruházban..."}
                className="flex-1 bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
              {/* Google-like Account Picker Button */}
              <button
                type="button"
                onClick={() => openAuthModal("Nexus Áruház")}
                className="flex h-7 w-7 items-center justify-center rounded-full overflow-hidden border border-border bg-card/80 hover:ring-2 hover:ring-app-blue/50 active:scale-95 transition-all"
                title={activeAccount ? `Nexus Fiók: ${activeAccount.displayName}` : "Bejelentkezés Nexus Fiókkal"}
              >
                {activeAccount ? (
                  <img src={activeAccount.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <NexusStoreLogo className="h-4 w-4 text-app-blue" />
                )}
              </button>
            </div>
            <div className="mt-2 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
              {CATEGORIES.map((c) => {
                const label = c === "all" ? (t("all") || "Összes") : (t(`cat_${c}`) !== `cat_${c}` ? t(`cat_${c}`) : (STORE_CATEGORY_LABELS[c] || c));
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c)}
                    className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                      category === c
                        ? "bg-app-blue text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {downloading.length > 0 && (
            <div className="mt-3 rounded-2xl border border-border bg-card p-3">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-app-blue" /> {t("downloading") || "Letöltés folyamatban"}
              </p>
              {downloading.map((id) => {
                const l = STORE_LISTINGS.find((x) => x.id === id);
                if (!l) return null;
                return <ListRow key={`dl-${id}`} listing={l} onOpen={() => setDetailId(id)} />;
              })}
            </div>
          )}

          {category === "all" && !query && (
            <div className="mt-3">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {t("featuredApps") || "Kiemelt"}
              </p>
              <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none]">
                {featured.map((l) => {
                  const displayName = t(`app_${l.id}_name`) !== `app_${l.id}_name` ? t(`app_${l.id}_name`) : l.name;
                  const displayTagline = t(`app_${l.id}_tagline`) !== `app_${l.id}_tagline` ? t(`app_${l.id}_tagline`) : l.tagline;
                  return (
                    <button
                      key={`f-${l.id}`}
                      type="button"
                      onClick={() => setDetailId(l.id)}
                      className="w-[190px] shrink-0 overflow-hidden rounded-3xl border border-border bg-card text-left shadow-[var(--shadow-icon)]"
                    >
                      <div className="h-20 bg-gradient-to-br from-app-blue/30 via-app-sky/20 to-app-green/20" />
                      <div className="flex items-center gap-2 p-3">
                        <AppTile id={l.id} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-semibold text-foreground">{displayName}</p>
                          <p className="truncate text-[10px] text-muted-foreground">{displayTagline}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-3">
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {query ? (t("searchResults") || "Találatok") : (t("recommendedForYou") || "Neked ajánljuk")}
            </p>
            <div className="divide-y divide-border">
              {listings.map((l) => (
                <ListRow key={l.id} listing={l} onOpen={() => setDetailId(l.id)} />
              ))}
            </div>
            {listings.length === 0 && (
              <p className="mt-10 text-center text-[13px] text-muted-foreground">{t("noResults") || "Nincs találat."}</p>
            )}
          </div>

          <div className="mt-5 rounded-2xl border border-border bg-card px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Download className="h-3.5 w-3.5 text-app-blue" />
              {STORE_LISTINGS.filter((l) => isInstalled(l.id)).length} {t("appsInstalledOnPhone") || "alkalmazás telepítve ezen a telefonon"}
            </p>
          </div>
        </div>
      )}

      {/* Nexus SSO Auth Modal */}
      <NexusAuthModal appName="Nexus Áruház" />
    </AppScreen>
  );
}
