import { PHONE_CONFIG } from "./config";

export const setupStorageKey = (phoneNumber: string) => `nexus-phone:setup:${phoneNumber}`;

/**
 * A telefon aktív feloldó PIN kódja: amit a beállítás varázslóban megadtak,
 * ha nincs ilyen, akkor a config alapértelmezése.
 */
export function readActivePin(phoneNumber: string): string {
  if (typeof window === "undefined") return PHONE_CONFIG.pin;
  try {
    const stored = window.localStorage.getItem("lb-phone-pin");
    if (stored && stored.length >= 4) return stored;
    const raw = window.localStorage.getItem(setupStorageKey(phoneNumber));
    if (!raw) return PHONE_CONFIG.pin;
    const parsed = JSON.parse(raw) as { pin?: unknown };
    if (typeof parsed.pin === "string" && parsed.pin.length >= 4) return parsed.pin;
  } catch {
    /* nem elérhető tároló */
  }
  return PHONE_CONFIG.pin;
}
