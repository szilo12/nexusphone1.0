/**
 * TÖBBNYELVŰSÉG — a nyelvek külön fájlban, könnyen bővíthető.
 * Mind a 13 nyelv statikusan importálva van a villámgyors és hibamentes betöltéshez.
 */
import { hu } from "./hu";
import { en } from "./en";
import { de } from "./de";
import { es } from "./es";
import { fr } from "./fr";
import { it } from "./it";
import { pl } from "./pl";
import { pt } from "./pt";
import { ro } from "./ro";
import { ru } from "./ru";
import { tr } from "./tr";
import { cs } from "./cs";
import { sk } from "./sk";

export type TranslationKey = keyof typeof hu;
export type Dictionary = Record<string, string>;
export type Locale = string;

export const DEFAULT_DICTIONARIES: Record<string, Dictionary> = {
  hu,
  en,
  de,
  es,
  fr,
  it,
  pl,
  pt,
  ro,
  ru,
  tr,
  cs,
  sk,
};

export const DEFAULT_LOCALE_LABELS: Record<string, string> = {
  hu: "Magyar",
  en: "English",
  de: "Deutsch",
  es: "Español",
  fr: "Français",
  it: "Italiano",
  pl: "Polski",
  pt: "Português",
  ro: "Română",
  ru: "Русский",
  tr: "Türkçe",
  cs: "Čeština",
  sk: "Slovenčina",
};

export const LOCALE_LABELS: Record<string, string> = { ...DEFAULT_LOCALE_LABELS };

export const DICTIONARIES: Record<string, Dictionary> = { ...DEFAULT_DICTIONARIES };

