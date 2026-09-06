import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Search,
  Star,
  Download,
  Trash2,
  ShieldCheck,
  BadgeCheck,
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

const textForListing = (
  t: (key: string, params?: Record<string, string | number>) => string,
  listing: StoreListing,
) => ({
  name: t(`app_${listing.id}_name`) !== `app_${listing.id}_name` ? t(`app_${listing.id}_name`) : listing.name,
  tagline:
    t(`app_${listing.id}_tagline`) !== `app_${listing.id}_tagline`
      ? t(`app_${listing.id}_tagline`)
      : listing.tagline,
  description:
    t(`app_${listing.id}_desc`) !== `app_${listing.id}_desc`
      ? t(`app_${listing.id}_desc`)
      : listing.description,
});

function AppTile({ id, size = "md" }: { id: string; size?: "sm" | "md" | "lg" }) {
  const app = getApp(id);
  const Icon = app?.icon ?? NexusStoreLogo;
  const box =
    size === "lg"
      ? "h-16 w-16 rounded-[22px]"
      : size === "sm"
        ? "h-10 w-10 rounded-[14px]"
        : "h-12 w-12 rounded-[18px]";
  const glyph = size === "lg" ? "h-8 w-8" : size === "sm" ? "h-5 w-5" : "h-6 w-6";
  return (
    <div
      className={`flex items-center justify-center ${box} ${app?.tile ?? "bg-gradient-to-br from-app-blue to-app-ink"} shrink-0 shadow-[0_14px_32px_rgba(15,23,42,0.18)]`}
    >
      <Icon className={`${glyph} ${app?.iconClass ?? "text-primary-foreground"}`} />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[22px] bg-white/85 px-3.5 py-3 text-center ring-1 ring-slate-200/70">
      <p className="text-[15px] font-black text-slate-950">{value}</p>
      <p className="mt-1 text-[10px] font-medium text-slate-500">{label}</p>
    </div>
  );
}

function ProgressButton({ pct }: { pct: number }) {
  return (
    <div className="w-[104px] rounded-full bg-slate-100/90 px-3 py-2 ring-1 ring-slate-200">
      <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-gradient-to-r from-app-blue to-app-sky transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-center text-[10px] font-bold text-slate-500">{pct}%</p>
    </div>
  );
}

function ActionButton({ listing }: { listing: StoreListing }) {
  const { isInstalled, progress, startDownload } = useInstallStore();
  const { openApp } = usePhoneCoreStore();
  const { t } = useSettingsStore();
  const pct = progress[listing.id];

  if (pct !== undefined) return <ProgressButton pct={pct} />;

  if (isInstalled(listing.id)) {
    return (
      <button
        type="button"
        onClick={() => openApp(listing.id)}
        className="inline-flex items-center justify-center rounded-full bg-slate-950 px-4 py-2 text-[12px] font-black text-white shadow-[0_10px_24px_rgba(15,23,42,0.15)] transition active:scale-95"
      >
        {t("openApp") || "Megnyitás"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => startDownload(listing.id)}
      className="inline-flex items-center justify-center rounded-full bg-emerald-500 px-4 py-2 text-[12px] font-black text-white shadow-[0_10px_24px_rgba(16,185,129,0.25)] transition active:scale-95"
    >
      <Download className="mr-1.5 h-3.5 w-3.5" />
      {t("installApp") || "Telepítés"}
    </button>
  );
}

function ListRow({ listing, onOpen }: { listing: StoreListing; onOpen: () => void; key?: React.Key }) {
  const { isInstalled } = useInstallStore();
  const { t } = useSettingsStore();
  const copy = textForListing(t, listing);

  return (
    <div className="rounded-[26px] bg-white/92 p-3.5 shadow-[0_14px_38px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/80">
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 text-left">
        <AppTile id={listing.id} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[14px] font-black text-slate-950">{copy.name}</p>
            {listing.featured ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-app-blue/10 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.14em] text-app-blue">
                <Sparkles className="h-3 w-3" />
                {t("featuredApps") || "Kiemelt"}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">{copy.tagline}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 font-semibold text-slate-600">
              <Star className="h-3 w-3 fill-app-orange text-app-orange" />
              {listing.rating.toFixed(1)}
            </span>
            <span>{listing.size} MB</span>
            <span>•</span>
            <span>{listing.downloads}</span>
            {isInstalled(listing.id) ? (
              <span className="rounded-full bg-emerald-50 px-2 py-1 font-bold text-emerald-700">{t("installed") || "Telepítve"}</span>
            ) : null}
          </div>
        </div>
      </button>
      <div className="mt-3 flex items-center justify-between gap-2">
        <p className="text-[10px] font-medium text-slate-500">{listing.developer}</p>
        <ActionButton listing={listing} />
      </div>
    </div>
  );
}

function FeaturedCard({ listing, onOpen }: { listing: StoreListing; onOpen: () => void }) {
  const { t } = useSettingsStore();
  const copy = textForListing(t, listing);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-[208px] shrink-0 overflow-hidden rounded-[30px] bg-white/92 text-left shadow-[0_18px_48px_rgba(15,23,42,0.10)] ring-1 ring-slate-200/80"
    >
      <div className="h-24 bg-gradient-to-br from-app-blue via-app-sky to-emerald-300 p-4">
        <div className="flex items-start justify-between">
          <AppTile id={listing.id} size="sm" />
          <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-white backdrop-blur-sm">
            Featured
          </span>
        </div>
      </div>
      <div className="p-3.5">
        <p className="truncate text-[14px] font-black text-slate-950">{copy.name}</p>
        <p className="mt-1 h-8 overflow-hidden text-[11px] leading-4 text-slate-500">{copy.tagline}</p>
        <div className="mt-3 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">
            <Star className="h-3 w-3 fill-app-orange text-app-orange" />
            {listing.rating.toFixed(1)}
          </span>
          <span className="text-[10px] font-semibold text-slate-500">{listing.downloads}</span>
        </div>
      </div>
    </button>
  );
}

function DetailView({ listing, onClose }: { listing: StoreListing; onClose: () => void }) {
  const { isInstalled, isCore, uninstallApp, getAccount, loginToApp, logoutFromApp } = useInstallStore();
  const { activeAccount, openAuthModal } = useAccountStore();
  const { t } = useSettingsStore();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const account = getAccount(listing.id);
  const installed = isInstalled(listing.id);
  const copy = textForListing(t, listing);
  const categoryLabel =
    t(`cat_${listing.category}`) !== `cat_${listing.category}`
      ? t(`cat_${listing.category}`)
      : STORE_CATEGORY_LABELS[listing.category] || listing.category;

  return (
    <div className="flex-1 overflow-y-auto px-4 pb-8">
      <div className="rounded-[34px] bg-gradient-to-br from-slate-950 via-app-blue to-app-sky p-4 text-white shadow-[0_24px_60px_rgba(15,23,42,0.18)]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <AppTile id={listing.id} size="lg" />
            <div className="pt-1">
              <p className="text-[20px] font-black leading-tight">{copy.name}</p>
              <p className="mt-1 flex items-center gap-1 text-[12px] font-semibold text-white/85">
                {listing.developer}
                <BadgeCheck className="h-3.5 w-3.5" />
              </p>
              <p className="mt-2 max-w-[180px] text-[11px] leading-4 text-white/75">{copy.tagline}</p>
            </div>
          </div>
          <span className="rounded-full bg-white/14 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.16em] text-white/85 backdrop-blur-sm">
            {categoryLabel}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <ActionButton listing={listing} />
          {installed && !isCore(listing.id) ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center justify-center rounded-full border border-white/25 bg-white/10 px-4 py-2 text-[12px] font-black text-white backdrop-blur-sm transition active:scale-95"
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              {t("uninstallApp") || "Eltávolítás"}
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <Metric label={t("rating") || "Értékelés"} value={`${listing.rating.toFixed(1)} ★`} />
        <Metric label={t("size") || "Méret"} value={`${listing.size} MB`} />
        <Metric label={t("downloads") || "Letöltés"} value={listing.downloads} />
      </div>

      <div className="mt-4 rounded-[28px] bg-white/92 p-4 shadow-[0_14px_38px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/80">
        <p className="text-[15px] font-black text-slate-950">{t("about") || "Leírás"}</p>
        <p className="mt-2 text-[12px] leading-5 text-slate-600">{copy.description}</p>
        <div className="mt-4 flex items-center gap-2 rounded-[20px] bg-slate-50 px-3 py-3 ring-1 ring-slate-200">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <p className="text-[11px] leading-4 text-slate-500">
            {t("version") || "Verzió"} {listing.version} • {t("verifiedDeveloper") || "Ellenőrzött fejlesztő"}
          </p>
        </div>
      </div>

      {listing.requiresLogin && installed ? (
        <div className="mt-4 rounded-[28px] bg-white/92 p-4 shadow-[0_14px_38px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-[15px] font-black text-slate-950">{t("storeAccount") || "Nexus Fiók SSO"}</p>
              <p className="mt-1 text-[11px] text-slate-500">{t("storeAccountDesc") || "Az alkalmazás a telefonhoz menti a bejelentkezést."}</p>
            </div>
            <span className="rounded-full bg-app-blue/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-app-blue">
              SSO
            </span>
          </div>

          {account ? (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-[20px] bg-slate-50 p-3 ring-1 ring-slate-200">
              <div className="min-w-0">
                <p className="flex items-center gap-1 truncate text-[13px] font-black text-slate-900">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  {account.username}
                </p>
                <p className="mt-1 text-[10px] text-slate-500">{t("loggedInAs") || "Bejelentkezve"}: {new Date(account.loggedInAt).toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal(copy.name)}
                  className="rounded-full bg-app-blue/10 px-3 py-1.5 text-[11px] font-bold text-app-blue transition active:scale-95"
                >
                  {t("switchAccount") || "Váltás"}
                </button>
                <button
                  type="button"
                  onClick={() => logoutFromApp(listing.id)}
                  className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-bold text-app-red transition active:scale-95"
                >
                  <LogOut className="mr-1 h-3 w-3" />
                  {t("logout") || "Kilépés"}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              {activeAccount ? (
                <div className="flex items-center justify-between gap-2 rounded-[20px] bg-app-blue/8 p-3 ring-1 ring-app-blue/20">
                  <div className="flex min-w-0 items-center gap-2">
                    <img src={activeAccount.avatarUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-black text-slate-900">{activeAccount.displayName}</p>
                      <p className="truncate text-[10px] text-slate-500">@{activeAccount.username}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => loginToApp(listing.id, activeAccount.username)}
                    className="rounded-full bg-app-blue px-3 py-1.5 text-[11px] font-black text-white transition active:scale-95"
                  >
                    {t("login") || "Belépés"}
                  </button>
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => openAuthModal(copy.name)}
                className="flex w-full items-center justify-center gap-1.5 rounded-[18px] bg-gradient-to-r from-app-blue to-app-indigo px-4 py-3 text-[12px] font-black text-white shadow-[0_14px_32px_rgba(59,130,246,0.26)] transition active:scale-95"
              >
                <Users className="h-3.5 w-3.5" />
                {t("loginWithNexus") || "Bejelentkezés Nexus Fiókkal"}
              </button>
            </div>
          )}
        </div>
      ) : null}

      <ConfirmUninstall
        open={confirmDelete}
        name={copy.name}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          uninstallApp(listing.id);
          setConfirmDelete(false);
          onClose();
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
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-[70] flex items-center justify-center bg-slate-950/40 p-6 backdrop-blur-sm"
          onClick={onCancel}
        >
          <motion.div
            initial={{ scale: 0.92, y: 22 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-[30px] bg-white p-5 shadow-[0_24px_60px_rgba(15,23,42,0.20)]"
          >
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-red-50">
              <Trash2 className="h-6 w-6 text-app-red" />
            </div>
            <h3 className="text-center text-[17px] font-black text-slate-950">{t("confirmDeleteTitle") || "Biztosan törlöd?"}</h3>
            <p className="mt-1.5 text-center text-[12px] leading-5 text-slate-500">
              {t("confirmDeleteDesc", { name }) || `A(z) ${name} alkalmazás törlődik erről a telefonról.`}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 rounded-full bg-slate-100 py-2.5 text-[13px] font-bold text-slate-700 transition active:scale-95"
              >
                {t("cancel") || "Mégse"}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="flex-1 rounded-full bg-app-red py-2.5 text-[13px] font-black text-white transition active:scale-95"
              >
                {t("delete") || "Törlés"}
              </button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function NexusStoreApp({ onBack }: { onBack: () => void }) {
  const { isInstalled, progress } = useInstallStore();
  const { activeAccount, openAuthModal } = useAccountStore();
  const { t } = useSettingsStore();
  const { clearAppBadge } = usePhone();
  const { appPayload } = usePhoneCoreStore();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<StoreCategory | "all">("all");
  const [detailId, setDetailId] = useState<string | null>(null);

  useEffect(() => {
    clearAppBadge("nexusstore");
    clearAppBadge("template");
  }, [clearAppBadge]);

  useEffect(() => {
    if (appPayload && typeof appPayload.detailId === "string") {
      setDetailId(appPayload.detailId);
    }
  }, [appPayload]);

  const listings = useMemo(() => {
    const q = query.trim().toLowerCase();
    return STORE_LISTINGS.filter((listing) => {
      const copy = textForListing(t, listing);
      return (
        (category === "all" || listing.category === category) &&
        (!q ||
          copy.name.toLowerCase().includes(q) ||
          copy.tagline.toLowerCase().includes(q) ||
          listing.developer.toLowerCase().includes(q) ||
          listing.id.toLowerCase().includes(q))
      );
    }).sort((a, b) => {
      const installedDelta = Number(isInstalled(b.id)) - Number(isInstalled(a.id));
      if (installedDelta !== 0) return installedDelta;
      const featuredDelta = Number(Boolean(b.featured)) - Number(Boolean(a.featured));
      if (featuredDelta !== 0) return featuredDelta;
      return textForListing(t, a).name.localeCompare(textForListing(t, b).name);
    });
  }, [category, isInstalled, query, t]);

  const featured = useMemo(() => STORE_LISTINGS.filter((listing) => listing.featured), []);
  const detail = detailId ? STORE_LISTINGS.find((listing) => listing.id === detailId) ?? null : null;
  const downloadingIds = Object.keys(progress);
  const installedCount = STORE_LISTINGS.filter((listing) => isInstalled(listing.id)).length;
  const storeTitle = detail ? textForListing(t, detail).name : t("nexusStore") || "Nexus Áruház";

  return (
    <AppScreen title={storeTitle} onBack={detail ? () => setDetailId(null) : onBack}>
      {detail ? (
        <DetailView listing={detail} onClose={() => setDetailId(null)} />
      ) : (
        <div className="flex-1 overflow-y-auto px-4 pb-6 text-slate-900">
          <div className="sticky top-0 z-10 -mx-4 bg-slate-100/92 px-4 pb-3 pt-1 backdrop-blur-xl">
            <div className="overflow-hidden rounded-[30px] bg-gradient-to-br from-slate-950 via-app-blue to-app-sky p-4 text-white shadow-[0_22px_55px_rgba(15,23,42,0.18)]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-black uppercase tracking-[0.20em] text-white/75">Nexus Store</p>
                  <p className="mt-1 text-[23px] font-black leading-none">{t("nexusStore") || "Nexus Áruház"}</p>
                  <p className="mt-1 text-[12px] text-white/75">{installedCount} {t("appsInstalledOnPhone") || "alkalmazás telepítve ezen a telefonon"}</p>
                </div>
                <button
                  type="button"
                  onClick={() => openAuthModal("Nexus Áruház")}
                  className="grid h-10 w-10 place-items-center overflow-hidden rounded-full bg-white/12 ring-1 ring-white/15 backdrop-blur-sm transition active:scale-95"
                  title={activeAccount ? activeAccount.displayName : "Nexus Account"}
                >
                  {activeAccount ? (
                    <img src={activeAccount.avatarUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <NexusStoreLogo className="h-5 w-5 text-white" />
                  )}
                </button>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-[20px] bg-white/12 px-3.5 py-3 ring-1 ring-white/15 backdrop-blur-sm">
                <Search className="h-4 w-4 text-white/65" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("searchStore") || "Keresés az áruházban..."}
                  className="flex-1 bg-transparent text-[13px] text-white placeholder:text-white/55 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              {CATEGORIES.map((categoryItem) => {
                const label =
                  categoryItem === "all"
                    ? t("all") || "Összes"
                    : t(`cat_${categoryItem}`) !== `cat_${categoryItem}`
                      ? t(`cat_${categoryItem}`)
                      : STORE_CATEGORY_LABELS[categoryItem] || categoryItem;
                const active = category === categoryItem;
                return (
                  <button
                    key={categoryItem}
                    type="button"
                    onClick={() => setCategory(categoryItem)}
                    className={`shrink-0 rounded-full px-3.5 py-2 text-[11px] font-black transition ${
                      active
                        ? "bg-slate-950 text-white shadow-[0_10px_26px_rgba(15,23,42,0.16)]"
                        : "bg-white text-slate-600 ring-1 ring-slate-200"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {downloadingIds.length > 0 ? (
            <div className="mt-3 rounded-[28px] bg-white/92 p-4 shadow-[0_14px_38px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/80">
              <p className="mb-3 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-app-blue" />
                {t("downloading") || "Letöltés folyamatban"}
              </p>
              <div className="space-y-2.5">
                {downloadingIds.map((id) => {
                  const listing = STORE_LISTINGS.find((entry) => entry.id === id);
                  return listing ? <div key={`download-${id}`}><ListRow listing={listing} onOpen={() => setDetailId(id)} /></div> : null;
                })}
              </div>
            </div>
          ) : null}

          {category === "all" && query.trim().length === 0 ? (
            <section className="mt-4">
              <div className="mb-3 flex items-center justify-between px-1">
                <div>
                  <p className="text-[17px] font-black text-slate-950">{t("featuredApps") || "Kiemelt"}</p>
                  <p className="text-[11px] text-slate-500">Népszerű és ajánlott alkalmazások</p>
                </div>
                <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.14em] text-app-blue ring-1 ring-slate-200">
                  Curated
                </span>
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:none]">
                {featured.map((listing) => (
                  <div key={`featured-${listing.id}`}>
                    <FeaturedCard listing={listing} onOpen={() => setDetailId(listing.id)} />
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="mt-4">
            <div className="mb-3 flex items-center justify-between px-1">
              <div>
                <p className="text-[17px] font-black text-slate-950">
                  {query.trim().length > 0 ? t("searchResults") || "Találatok" : t("recommendedForYou") || "Neked ajánljuk"}
                </p>
                <p className="text-[11px] text-slate-500">
                  {listings.length} {query.trim().length > 0 ? (t("results") || "találat") : (t("apps") || "alkalmazás")}
                </p>
              </div>
              <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-500 ring-1 ring-slate-200">{listings.length}</span>
            </div>

            <div className="space-y-2.5">
              {listings.map((listing) => (
                <div key={listing.id}>
                  <ListRow listing={listing} onOpen={() => setDetailId(listing.id)} />
                </div>
              ))}
            </div>

            {listings.length === 0 ? (
              <div className="mt-10 rounded-[28px] bg-white/92 px-5 py-10 text-center shadow-[0_14px_38px_rgba(15,23,42,0.08)] ring-1 ring-slate-200/80">
                <p className="text-[14px] font-bold text-slate-700">{t("noResults") || "Nincs találat."}</p>
                <p className="mt-1 text-[11px] text-slate-500">Próbálj meg más kulcsszót vagy kategóriát.</p>
              </div>
            ) : null}
          </section>
        </div>
      )}

      <NexusAuthModal appName="Nexus Áruház" />
    </AppScreen>
  );
}
