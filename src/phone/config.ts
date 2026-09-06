/**
 * KÖZPONTI TELEFON KONFIGURÁCIÓ
 * Ez a UI oldali párja a `fivem/nexus-phone/config.lua` fájlnak.
 * FiveM alatt a Lua config felülírja ezeket (NUI `setConfig` üzenet).
 */
import type { Locale } from "./i18n/dictionaries";

export type PhoneConfig = {
  /** alap nyelv: 'hu' | 'en' */
  locale: Locale;
  /** engedélyezett nyelvek a beállításokban */
  availableLocales: Locale[];
  /** alapértelmezett keret */
  defaultFrame: string;
  allowFrameChange: boolean;
  /** zárolt képernyő induláskor */
  lockOnOpen: boolean;
  /** PIN kód a feloldáshoz (4 számjegy) */
  pin: string;
  /** sötét mód alapból */
  darkMode: boolean;
  /** engedélyezett app id-k (üres = mind) */
  enabledApps: string[];
  /**
   * Gyárilag telepített alkalmazások az ELSŐ telefonindításkor.
   * Bátran vegyél fel / törölj innen id-ket.
   * Lehetséges id-k: phone, messages, camera, settings, nexusstore, bank,
   * wallet, jobs, garage, maps, sos, news, calendar, calculator, clock, notes, music, match, template
   */
  defaultApps: string[];
  /** dokk (alsó sáv) appjai — max 4 */
  dockApps: string[];
  /** ha a beállítás varázsló ki van hagyva, ez lesz a tulajdonos neve */
  defaultOwnerName: string;
  /** Zárt telefonnál megjelenő, részleges értesítés- és hívás-előnézet. */
  hiddenPeek: HiddenPhonePeekConfig;
};

export type HiddenPhonePeekConfig = {
  enabled: boolean;
  showNotifications: boolean;
  /** Normál értesítés láthatósága ezredmásodpercben. */
  notificationDurationMs: number;
  showIncomingCalls: boolean;
  /** 0 = a bejövő hívás végéig látható. */
  incomingCallDurationMs: number;
  allowCallActions: boolean;
};

export const DEFAULT_HIDDEN_PEEK_CONFIG: HiddenPhonePeekConfig = {
  enabled: true,
  showNotifications: true,
  notificationDurationMs: 3000,
  showIncomingCalls: true,
  incomingCallDurationMs: 0,
  allowCallActions: true,
};

export const PHONE_CONFIG: PhoneConfig = {
  locale: "hu",
  availableLocales: ["hu", "en", "de", "es", "fr", "it", "pl", "pt", "ro", "ru", "tr", "cs", "sk"],
  defaultFrame: "samsung-s25",
  allowFrameChange: true,
  lockOnOpen: true,
  pin: "1234",
  darkMode: false,
  enabledApps: [],
  defaultApps: [
    "phone",
    "messages",
    "camera",
    "settings",
    "nexusstore",
    "bank",
    "wallet",
    "maps",
    "calendar",
    "calculator",
    "clock",
    "notes",
    "news",
    "music",
    "match",
    "sos",
  ],
  dockApps: ["phone", "messages", "camera", "settings"],
  defaultOwnerName: "",
  hiddenPeek: DEFAULT_HIDDEN_PEEK_CONFIG,
};
