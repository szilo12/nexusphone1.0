import React, { useEffect, useState } from "react";
import {
  Sun,
  MapPin,
  BadgeCheck,
  Clock,
  Mic,
  Camera,
  Sparkles,
  RotateCw,
  X,
  Plus,
  Trash2,
  Settings,
  Info,
} from "lucide-react";
import logo from "@/assets/nexus-logo.png";
import type { WidgetType } from "@/phone/stores/appsStore";
import { useSetupStore, useSettingsStore } from "@/phone/store";

interface WidgetProps {
  widgetType: WidgetType;
  isEditing?: boolean;
  onRemove?: () => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

function GoogleLogo({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function ClockWidgetComponent({ isEditing, onRemove }: { isEditing?: boolean; onRemove?: () => void }) {
  const [now, setNow] = useState(new Date());
  const { locale, t } = useSettingsStore();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const localeMap: Record<string, string> = {
    hu: "hu-HU",
    en: "en-US",
    de: "de-DE",
    es: "es-ES",
    fr: "fr-FR",
    it: "it-IT",
    pl: "pl-PL",
    pt: "pt-PT",
    ro: "ro-RO",
    ru: "ru-RU",
    tr: "tr-TR",
    cs: "cs-CZ",
    sk: "sk-SK",
  };
  const intlLocale = localeMap[locale] || "en-US";

  const timeStr = now.toLocaleTimeString(intlLocale, { hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString(intlLocale, { weekday: "long", month: "short", day: "numeric" });

  return (
    <div className="relative w-full select-none my-1">
      {isEditing && (
        <>
          <div className="absolute -inset-1 z-10 pointer-events-none rounded-[24px] border-2 border-white/80 shadow-[0_0_15px_rgba(255,255,255,0.4)] animate-pulse" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove?.();
            }}
            className="absolute -top-2 -left-2 z-30 flex h-6 w-6 items-center justify-center rounded-full bg-app-red text-white shadow-md ring-2 ring-background hover:scale-110 active:scale-95 transition-transform cursor-pointer"
            title={t("remove") || "Remove"}
          >
            <X className="h-3.5 w-3.5 stroke-[3]" />
          </button>
        </>
      )}

      <div className="flex items-center justify-between px-4 py-3 rounded-2xl bg-black/30 backdrop-blur-md text-white drop-shadow-md border border-white/10">
        <div>
          <h2 className="text-[36px] font-light leading-none tracking-tight text-white drop-shadow-lg">
            {timeStr}
          </h2>
          <p className="mt-1 text-[12px] font-medium text-white/80 capitalize drop-shadow">
            {dateStr}
          </p>
        </div>
        <Clock className="h-8 w-8 text-white/60 shrink-0" />
      </div>
    </div>
  );
}

export function WeatherWidgetComponent({ isEditing, onRemove }: { isEditing?: boolean; onRemove?: () => void }) {
  const [timeStr, setTimeStr] = useState("11:45");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const { locale, t } = useSettingsStore();

  const localeMap: Record<string, string> = {
    hu: "hu-HU",
    en: "en-US",
    de: "de-DE",
    es: "es-ES",
    fr: "fr-FR",
    it: "it-IT",
    pl: "pl-PL",
    pt: "pt-PT",
    ro: "ro-RO",
    ru: "ru-RU",
    tr: "tr-TR",
    cs: "cs-CZ",
    sk: "sk-SK",
  };
  const intlLocale = localeMap[locale] || "en-US";

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString(intlLocale, { hour: "2-digit", minute: "2-digit" }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [intlLocale]);

  const handleRefresh = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 800);
  };

  return (
    <div className="relative w-full select-none my-1">
      {isEditing && (
        <>
          <div className="absolute -inset-1 z-10 pointer-events-none rounded-[24px] border-2 border-white/80 shadow-[0_0_15px_rgba(255,255,255,0.4)] animate-pulse" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove?.();
            }}
            className="absolute -top-2 -left-2 z-30 flex h-6 w-6 items-center justify-center rounded-full bg-app-red text-white shadow-md ring-2 ring-background hover:scale-110 active:scale-95 transition-transform cursor-pointer"
            title={t("remove") || "Remove"}
          >
            <X className="h-3.5 w-3.5 stroke-[3]" />
          </button>
        </>
      )}

      {/* Weather Widget Canvas Content */}
      <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-transparent text-white drop-shadow-md min-h-[68px]">
        {/* Left: Sun + Temp */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center">
            <div className="h-9 w-9 rounded-full bg-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.8)]" />
          </div>
          <span className="text-[38px] font-light leading-none tracking-tight text-white drop-shadow-lg">
            26°
          </span>
        </div>

        {/* Right: Location + Time + Refresh */}
        <div className="flex flex-col items-end text-right leading-tight text-white drop-shadow">
          <div className="flex items-center gap-1 text-[13px] font-medium text-white/95">
            <MapPin className="h-3.5 w-3.5 text-white/80" />
            <span>Los Santos</span>
          </div>
          <div className="mt-1 flex items-center gap-1.5 text-[12px] text-white/80">
            <span>{timeStr}</span>
            <button
              type="button"
              onClick={handleRefresh}
              className={`hover:text-white transition-transform ${isRefreshing ? "animate-spin" : ""}`}
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CitizenWidgetComponent({ isEditing, onRemove }: { isEditing?: boolean; onRemove?: () => void }) {
  const { owner } = useSetupStore();
  const { t } = useSettingsStore();

  return (
    <div className="relative w-full select-none my-1">
      {isEditing && (
        <>
          <div className="absolute -inset-1 z-10 pointer-events-none rounded-[24px] border-2 border-white/80 shadow-[0_0_15px_rgba(255,255,255,0.4)] animate-pulse" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove?.();
            }}
            className="absolute -top-2 -left-2 z-30 flex h-6 w-6 items-center justify-center rounded-full bg-app-red text-white shadow-md ring-2 ring-background hover:scale-110 active:scale-95 transition-transform cursor-pointer"
            title={t("remove") || "Remove"}
          >
            <X className="h-3.5 w-3.5 stroke-[3]" />
          </button>
        </>
      )}

      <div className="flex items-center justify-between rounded-2xl bg-black/30 backdrop-blur-md px-4 py-2.5 text-white border border-white/10 shadow-lg">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Nexus Logo" className="h-9 w-9 drop-shadow" />
          <div>
            <div className="flex items-center gap-1.5">
              <h3 className="text-[14px] font-extrabold tracking-tight">NEXUS STATE RP</h3>
              <BadgeCheck className="h-4 w-4 text-app-blue" />
            </div>
            <p className="text-[11px] font-medium text-white/80">
              {t("welcomeCitizen", { name: owner || t("citizen") || "Citizen" }) || `Welcome, ${owner || "Citizen"}! Have a nice day!`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SearchWidgetComponent({
  isEditing,
  onRemove,
  searchQuery,
  onSearchChange,
}: {
  isEditing?: boolean;
  onRemove?: () => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}) {
  const { t } = useSettingsStore();

  return (
    <div className="relative w-full select-none my-1">
      {isEditing && (
        <>
          <div className="absolute -inset-1 z-10 pointer-events-none rounded-[32px] border-2 border-white/80 shadow-[0_0_15px_rgba(255,255,255,0.4)] animate-pulse" />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRemove?.();
            }}
            className="absolute -top-2 -left-2 z-30 flex h-6 w-6 items-center justify-center rounded-full bg-app-red text-white shadow-md ring-2 ring-background hover:scale-110 active:scale-95 transition-transform cursor-pointer"
            title={t("remove") || "Remove"}
          >
            <X className="h-3.5 w-3.5 stroke-[3]" />
          </button>
        </>
      )}

      {/* Google Search Bar Pill */}
      <div className="flex items-center gap-3 rounded-full bg-slate-100/95 px-4 py-2.5 shadow-lg backdrop-blur-md text-slate-800">
        <GoogleLogo className="h-5 w-5 shrink-0" />
        <input
          type="text"
          value={searchQuery || ""}
          onChange={(e) => onSearchChange?.(e.target.value)}
          placeholder=""
          className="flex-1 bg-transparent text-[14px] text-slate-900 focus:outline-none placeholder:text-slate-400 font-normal"
          onPointerDown={(e) => e.stopPropagation()}
        />
        <div className="flex items-center gap-3.5 shrink-0 text-slate-700">
          <Sparkles className="h-4 w-4 text-amber-500 fill-amber-400" />
          <Mic className="h-4 w-4 text-slate-700" />
          <Camera className="h-4 w-4 text-slate-700" />
        </div>
      </div>
    </div>
  );
}

export function WidgetRenderer({
  widgetType,
  isEditing,
  onRemove,
  searchQuery,
  onSearchChange,
}: WidgetProps) {
  switch (widgetType) {
    case "clock":
      return <ClockWidgetComponent isEditing={isEditing} onRemove={onRemove} />;
    case "weather":
      return <WeatherWidgetComponent isEditing={isEditing} onRemove={onRemove} />;
    case "citizen":
      return <CitizenWidgetComponent isEditing={isEditing} onRemove={onRemove} />;
    case "search":
      return (
        <SearchWidgetComponent
          isEditing={isEditing}
          onRemove={onRemove}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
        />
      );
    default:
      return null;
  }
}
