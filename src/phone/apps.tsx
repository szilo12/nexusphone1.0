import type { ComponentType } from "react";
import {
  Phone,
  MessageCircle,
  MapPin,
  Briefcase,
  Warehouse,
  Camera,
  Images,
  Siren,
  Newspaper,
  NotebookPen,
  Calendar,
  Wallet,
  Settings,
  Blocks,
  Music,
  Flame,
  Calculator,
  AlarmClock,
  type LucideIcon,
} from "lucide-react";
import type { TranslationKey } from "./i18n/dictionaries";
import { PHONE_CONFIG } from "./config";
import { CallsApp } from "@/components/phone/apps/CallsApp";
import { MessagesApp } from "@/components/phone/apps/MessagesApp";
import { CameraApp } from "@/components/phone/apps/CameraApp";
import { GalleryApp } from "@/components/phone/apps/GalleryApp";
import { SettingsApp } from "@/components/phone/apps/SettingsApp";
import { BankApp } from "@/components/phone/apps/BankApp";
import { TemplateApp } from "@/components/phone/apps/TemplateApp";
import { GarageApp } from "@/components/phone/apps/GarageApp";
import { MapsApp } from "@/components/phone/apps/MapsApp";
import { SosApp } from "@/components/phone/apps/SosApp";
import { JobsApp } from "@/components/phone/apps/JobsApp";
import { WalletApp } from "@/components/phone/apps/WalletApp";
import { NotesApp } from "@/components/phone/apps/NotesApp";
import { NewsApp } from "@/components/phone/apps/NewsApp";
import { CalendarApp } from "@/components/phone/apps/CalendarApp";
import { NexusStoreApp } from "@/components/phone/apps/NexusStoreApp";
import { MusicApp } from "@/components/phone/apps/MusicApp";
import { InstaSnapApp } from "@/components/phone/apps/InstaSnapApp";
import { MatchApp } from "@/components/phone/apps/MatchApp";
import { CalculatorApp } from "@/components/phone/apps/CalculatorApp";
import { ClockApp } from "@/components/phone/apps/ClockApp";
import { NexusStoreLogo } from "@/components/phone/NexusStoreLogo";
import { NexusBankLogo } from "@/components/phone/NexusBankLogo";
import { InstaSnapLogo } from "@/components/phone/InstaSnapLogo";

/**
 * MODULÁRIS ALKALMAZÁS-REGISZTER
 * Új app hozzáadása: adj egy új objektumot a PHONE_APPS tömbhöz.
 * Eltávolítás: töröld / kommenteld ki a sort. Semmi mást nem kell módosítani.
 * A FiveM oldalon ugyanez a lista a `fivem/nexus-phone/config.lua` fájlban van.
 */
export type AppScreenProps = { onBack: () => void };

export type PhoneApp = {
  id: string;
  /** i18n kulcs a névhez */
  labelKey: TranslationKey;
  icon: LucideIcon | ComponentType<{ className?: string }>;
  /** modern ikon csempe (gradiens, design tokenekből) */
  tile: string;
  iconClass?: string;
  /** app képernyő komponens */
  screen?: ComponentType<AppScreenProps>;
  /** külön buildelt app URL-je (iframe) */
  externalUrl?: string;
  /** framework jogosultság: melyik jobhoz tartozik (opcionális) */
  job?: string;
};

const ink = "text-primary-foreground";

export const PHONE_APPS: PhoneApp[] = [
  { id: "phone", labelKey: "calls", icon: Phone, tile: "bg-gradient-to-br from-app-green to-app-sky", iconClass: ink, screen: CallsApp },
  { id: "messages", labelKey: "messages", icon: MessageCircle, tile: "bg-gradient-to-br from-app-blue to-app-sky", iconClass: ink, screen: MessagesApp },
  { id: "maps", labelKey: "maps", icon: MapPin, tile: "bg-gradient-to-br from-app-green to-app-ink", iconClass: ink, screen: MapsApp },
  { id: "bank", labelKey: "bank", icon: NexusBankLogo, tile: "nexus-bank-app-tile", iconClass: "text-white", screen: BankApp },
  { id: "jobs", labelKey: "jobs", icon: Briefcase, tile: "bg-gradient-to-br from-app-orange to-app-red", iconClass: ink, screen: JobsApp },
  { id: "garage", labelKey: "garage", icon: Warehouse, tile: "bg-gradient-to-br from-app-ink to-muted-foreground", iconClass: ink, screen: GarageApp },
  { id: "camera", labelKey: "camera", icon: Camera, tile: "bg-gradient-to-br from-app-ink to-app-blue", iconClass: ink, screen: CameraApp },
  { id: "gallery", labelKey: "gallery", icon: Images, tile: "bg-gradient-to-br from-app-sky to-app-orange", iconClass: ink, screen: GalleryApp },
  { id: "sos", labelKey: "sos", icon: Siren, tile: "bg-gradient-to-br from-app-red to-app-orange", iconClass: ink, screen: SosApp },
  { id: "news", labelKey: "news", icon: Newspaper, tile: "bg-gradient-to-br from-app-sky to-app-blue", iconClass: ink, screen: NewsApp },
  { id: "instasnap", labelKey: "instasnap", icon: InstaSnapLogo, tile: "instasnap-app-tile", iconClass: "text-white", screen: InstaSnapApp },
  { id: "match", labelKey: "match", icon: Flame, tile: "bg-gradient-to-br from-rose-500 via-pink-500 to-orange-400", iconClass: ink, screen: MatchApp },
  { id: "calendar", labelKey: "calendar", icon: Calendar, tile: "bg-gradient-to-br from-white to-slate-100", iconClass: "text-app-red", screen: CalendarApp },
  { id: "calculator", labelKey: "calculator", icon: Calculator, tile: "bg-gradient-to-br from-slate-900 via-slate-700 to-orange-500", iconClass: "text-white", screen: CalculatorApp },
  { id: "clock", labelKey: "clock", icon: AlarmClock, tile: "bg-gradient-to-br from-indigo-950 via-slate-900 to-orange-500", iconClass: "text-white", screen: ClockApp },
  { id: "notes", labelKey: "notes", icon: NotebookPen, tile: "bg-gradient-to-br from-amber-300 to-yellow-500", iconClass: "text-amber-950", screen: NotesApp },
  { id: "music", labelKey: "music", icon: Music, tile: "bg-gradient-to-br from-app-red to-app-ink", iconClass: ink, screen: MusicApp },
  { id: "wallet", labelKey: "wallet", icon: Wallet, tile: "bg-gradient-to-br from-app-ink to-app-green", iconClass: ink, screen: WalletApp },
  { id: "template", labelKey: "templateApp", icon: Blocks, tile: "bg-gradient-to-br from-app-orange to-app-blue", iconClass: ink, screen: TemplateApp },
  { id: "nexusstore", labelKey: "nexusStore", icon: NexusStoreLogo, tile: "nexus-store-app-tile", iconClass: "text-white", screen: NexusStoreApp },
  { id: "settings", labelKey: "settings", icon: Settings, tile: "bg-gradient-to-br from-muted-foreground to-app-ink", iconClass: ink, screen: SettingsApp },
];

/** a dokk tartalma a configból jön (PHONE_CONFIG.dockApps) */
export const DOCK_APPS: PhoneApp[] = PHONE_CONFIG.dockApps
  .map((id) => PHONE_APPS.find((a) => a.id === id))
  .filter((a): a is PhoneApp => Boolean(a));

export function getApp(id: string): PhoneApp | undefined {
  return PHONE_APPS.find((a) => a.id === id) ?? DOCK_APPS.find((a) => a.id === id);
}

/** 4 ikon / sor, 3 sor / oldal */
export const APPS_PER_PAGE = 12;

export function paginate(apps: PhoneApp[], perPage = APPS_PER_PAGE) {
  const pages: PhoneApp[][] = [];
  for (let i = 0; i < apps.length; i += perPage) pages.push(apps.slice(i, i + perPage));
  return pages.length ? pages : [[]];
}
