import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { PHONE_CONFIG } from "../config";
import { DICTIONARIES, type Locale, type TranslationKey } from "../i18n/dictionaries";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";

export type SoundMode = "ring" | "vibrate" | "silent";
export type NotificationPrivacy = "always" | "when_unlocked" | "never";

type SettingsContextType = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  frameId: string;
  setFrameId: (id: string) => void;
  allowFrameChange: boolean;
  setAllowFrameChange: (v: boolean) => void;
  dark: boolean;
  setDark: (v: boolean) => void;
  t: (k: string, vars?: Record<string, string | number>) => string;
  availableLocales: string[];

  // Quick Settings & Privacy
  airplaneMode: boolean;
  setAirplaneMode: (v: boolean) => void;
  dndMode: boolean;
  setDndMode: (v: boolean) => void;
  soundMode: SoundMode;
  setSoundMode: (m: SoundMode) => void;
  brightness: number;
  setBrightness: (b: number) => void;
  backgroundBlur: number;
  setBackgroundBlur: (value: number) => void;
  nexusShare: boolean;
  setNexusShare: (v: boolean) => void;
  notificationPrivacy: NotificationPrivacy;
  setNotificationPrivacy: (p: NotificationPrivacy) => void;

  // LB-Phone Settings Extensions
  wallpaper: string;
  setWallpaper: (url: string) => void;
  lockWallpaper: string;
  setLockWallpaper: (url: string) => void;
  ringtone: string;
  setRingtone: (r: string) => void;
  notificationTone: string;
  setNotificationTone: (t: string) => void;
  ringtoneVolume: number;
  setRingtoneVolume: (v: number) => void;
  notificationVolume: number;
  setNotificationVolume: (v: number) => void;
  phoneScale: number;
  setPhoneScale: (s: number) => void;
  pinCode: string;
  setPinCode: (pin: string) => void;
  streamerMode: boolean;
  setStreamerMode: (v: boolean) => void;
  lockLayout: boolean;
  setLockLayout: (v: boolean) => void;
  openKeybind: string;
  setOpenKeybind: (k: string) => void;
  isFiveMConnected: boolean;
  serverResourceName: string;

  // Connectivity
  wifiEnabled: boolean;
  setWifiEnabled: (v: boolean) => void;
  connectedWifiId: string | null;
  setConnectedWifiId: (id: string | null) => void;
  bluetoothEnabled: boolean;
  setBluetoothEnabled: (v: boolean) => void;
  connectedBluetoothId: string | null;
  setConnectedBluetoothId: (id: string | null) => void;
  mobileDataEnabled: boolean;
  setMobileDataEnabled: (v: boolean) => void;
  hotspotEnabled: boolean;
  setHotspotEnabled: (v: boolean) => void;

  // Sounds & haptics
  vibrationEnabled: boolean;
  setVibrationEnabled: (v: boolean) => void;

  // Display & Brightness
  textSize: number;
  setTextSize: (v: number) => void;
  alwaysOnDisplay: boolean;
  setAlwaysOnDisplay: (v: boolean) => void;
  autoLockTimeout: number;
  setAutoLockTimeout: (v: number) => void;
  accentColor: string;
  setAccentColor: (v: string) => void;
  homeIconStyle: "rounded" | "square";
  setHomeIconStyle: (v: "rounded" | "square") => void;

  // Privacy & Security
  biometricsEnabled: boolean;
  setBiometricsEnabled: (v: boolean) => void;

  // Battery
  batterySaver: boolean;
  setBatterySaver: (v: boolean) => void;
  batteryPercentage: number;

  // Notifications per app
  appNotifications: Record<string, boolean>;
  setAppNotification: (appId: string, enabled: boolean) => void;
};

const SettingsContext = createContext<SettingsContextType | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(PHONE_CONFIG.locale);
  const [loadedLocales, setLoadedLocales] = useState<Record<string, boolean>>({ hu: true, en: true });
  const [frameId, setFrameIdState] = useState(PHONE_CONFIG.defaultFrame);
  const [allowFrameChange, setAllowFrameChange] = useState<boolean>(PHONE_CONFIG.allowFrameChange);
  const [dark, setDarkState] = useState(PHONE_CONFIG.darkMode);

  // Quick Settings
  const [airplaneMode, setAirplaneModeState] = useState(false);
  const [dndMode, setDndModeState] = useState(false);
  const [soundMode, setSoundModeState] = useState<SoundMode>("ring");
  const [brightness, setBrightnessState] = useState(100);
  const [backgroundBlur, setBackgroundBlurState] = useState(0);
  const [nexusShare, setNexusShareState] = useState(false);
  const [notificationPrivacy, setNotificationPrivacyState] = useState<NotificationPrivacy>("when_unlocked");

  // LB-Phone Extended Settings
  const [wallpaper, setWallpaperState] = useState<string>("/assets/city-bg.jpg");
  const [lockWallpaper, setLockWallpaperState] = useState<string>("/assets/city-bg.jpg");
  const [ringtone, setRingtoneState] = useState<string>("Marimba (iOS Classic)");
  const [notificationTone, setNotificationToneState] = useState<string>("Aurora Note");
  const [ringtoneVolume, setRingtoneVolumeState] = useState<number>(80);
  const [notificationVolume, setNotificationVolumeState] = useState<number>(85);
  const [phoneScale, setPhoneScaleState] = useState<number>(100);
  const [pinCode, setPinCodeState] = useState<string>("1234");
  const [streamerMode, setStreamerModeState] = useState<boolean>(false);
  const [lockLayout, setLockLayoutState] = useState<boolean>(false);
  const [openKeybind, setOpenKeybindState] = useState<string>("F8");
  const [isFiveMConnected] = useState<boolean>(isFiveMEnv());
  const [serverResourceName] = useState<string>(
    typeof window !== "undefined" && (window as any).GetParentResourceName
      ? (window as any).GetParentResourceName()
      : "lb-phone-fivem-standalone"
  );

  // Connectivity
  const [wifiEnabled, setWifiEnabledState] = useState<boolean>(true);
  const [connectedWifiId, setConnectedWifiIdState] = useState<string | null>("home-network");
  const [bluetoothEnabled, setBluetoothEnabledState] = useState<boolean>(false);
  const [connectedBluetoothId, setConnectedBluetoothIdState] = useState<string | null>(null);
  const [mobileDataEnabled, setMobileDataEnabledState] = useState<boolean>(true);
  const [hotspotEnabled, setHotspotEnabledState] = useState<boolean>(false);

  // Sounds & haptics
  const [vibrationEnabled, setVibrationEnabledState] = useState<boolean>(true);

  // Display & Brightness
  const [textSize, setTextSizeState] = useState<number>(100);
  const [alwaysOnDisplay, setAlwaysOnDisplayState] = useState<boolean>(false);
  const [autoLockTimeout, setAutoLockTimeoutState] = useState<number>(30);
  const [accentColor, setAccentColorState] = useState<string>("blue");
  const [homeIconStyle, setHomeIconStyleState] = useState<"rounded" | "square">("rounded");

  // Privacy & Security
  const [biometricsEnabled, setBiometricsEnabledState] = useState<boolean>(false);

  // Battery
  const [batterySaver, setBatterySaverState] = useState<boolean>(false);
  const [batteryPercentage] = useState<number>(() => 60 + Math.floor(Math.random() * 40));

  // Per-app notifications
  const [appNotifications, setAppNotificationsState] = useState<Record<string, boolean>>({});
  const [serverSettingsReady, setServerSettingsReady] = useState(false);
  const [serverDeviceContext, setServerDeviceContext] = useState<{
    deviceId: string | null;
    phoneId: string | null;
  }>({ deviceId: null, phoneId: null });

  useEffect(() => {
    const f = localStorage.getItem("nexus-phone-frame");
    if (f) setFrameIdState(f);
    const l = localStorage.getItem("nexus-phone-locale");
    if (l) setLocaleState(l);
    const d = localStorage.getItem("nexus-phone-dark");
    if (d) setDarkState(d === "1");
    const np = localStorage.getItem("nexus-phone-notif-privacy");
    if (np === "always" || np === "when_unlocked" || np === "never") setNotificationPrivacyState(np);

    const wp = localStorage.getItem("lb-phone-wallpaper");
    if (wp) setWallpaperState(wp);
    const lwp = localStorage.getItem("lb-phone-lock-wallpaper");
    if (lwp) setLockWallpaperState(lwp);
    const rt = localStorage.getItem("lb-phone-ringtone");
    if (rt) setRingtoneState(rt);
    const nt = localStorage.getItem("lb-phone-notif-tone");
    if (nt) setNotificationToneState(nt);
    const rv = localStorage.getItem("lb-phone-ring-vol");
    if (rv) setRingtoneVolumeState(Number(rv));
    const nv = localStorage.getItem("lb-phone-notif-vol");
    if (nv) setNotificationVolumeState(Number(nv));
    const ps = localStorage.getItem("lb-phone-scale");
    if (ps) setPhoneScaleState(Number(ps));
    const pin = localStorage.getItem("lb-phone-pin");
    if (pin) setPinCodeState(pin);
    const sm = localStorage.getItem("lb-phone-streamer");
    if (sm) setStreamerModeState(sm === "1");
    const ll = localStorage.getItem("lb-phone-lock-layout");
    if (ll) setLockLayoutState(ll === "1");
    const kb = localStorage.getItem("lb-phone-keybind");
    if (kb) setOpenKeybindState(kb);

    const wifi = localStorage.getItem("lb-phone-wifi");
    if (wifi) setWifiEnabledState(wifi === "1");
    const cwifi = localStorage.getItem("lb-phone-wifi-connected");
    if (cwifi) setConnectedWifiIdState(cwifi === "null" ? null : cwifi);
    const bt = localStorage.getItem("lb-phone-bluetooth");
    if (bt) setBluetoothEnabledState(bt === "1");
    const cbt = localStorage.getItem("lb-phone-bt-connected");
    if (cbt) setConnectedBluetoothIdState(cbt === "null" ? null : cbt);
    const md = localStorage.getItem("lb-phone-mobile-data");
    if (md) setMobileDataEnabledState(md === "1");
    const hs = localStorage.getItem("lb-phone-hotspot");
    if (hs) setHotspotEnabledState(hs === "1");
    const vib = localStorage.getItem("lb-phone-vibration");
    if (vib) setVibrationEnabledState(vib === "1");
    const ts = localStorage.getItem("lb-phone-text-size");
    if (ts) setTextSizeState(Number(ts));
    const aod = localStorage.getItem("lb-phone-aod");
    if (aod) setAlwaysOnDisplayState(aod === "1");
    const alt = localStorage.getItem("lb-phone-auto-lock");
    if (alt) setAutoLockTimeoutState(Number(alt));
    const ac = localStorage.getItem("lb-phone-accent");
    if (ac) setAccentColorState(ac);
    const his = localStorage.getItem("lb-phone-home-icon-style");
    if (his === "rounded" || his === "square") setHomeIconStyleState(his);
    const bio = localStorage.getItem("lb-phone-biometrics");
    if (bio) setBiometricsEnabledState(bio === "1");
    const bs = localStorage.getItem("lb-phone-battery-saver");
    if (bs) setBatterySaverState(bs === "1");
    const an = localStorage.getItem("lb-phone-app-notifications");
    if (an) {
      try {
        setAppNotificationsState(JSON.parse(an));
      } catch {
        // ignore
      }
    }
  }, []);

  const applySettings = useCallback((s: Record<string, any>) => {
    if (!s) return;
    setLocaleState(PHONE_CONFIG.locale);
    setFrameIdState(PHONE_CONFIG.defaultFrame);
    setDarkState(PHONE_CONFIG.darkMode);
    setAirplaneModeState(false);
    setDndModeState(false);
    setSoundModeState("ring");
    setBrightnessState(100);
    setNexusShareState(false);
    setNotificationPrivacyState("when_unlocked");
    setWallpaperState("/assets/city-bg.jpg");
    setLockWallpaperState("/assets/city-bg.jpg");
    setRingtoneState("Marimba (iOS Classic)");
    setNotificationToneState("Aurora Note");
    setRingtoneVolumeState(80);
    setNotificationVolumeState(85);
    setPhoneScaleState(100);
    setPinCodeState("1234");
    setStreamerModeState(false);
    setLockLayoutState(false);
    setOpenKeybindState("F8");
    setWifiEnabledState(true);
    setConnectedWifiIdState("home-network");
    setBluetoothEnabledState(false);
    setConnectedBluetoothIdState(null);
    setMobileDataEnabledState(true);
    setHotspotEnabledState(false);
    setVibrationEnabledState(true);
    setTextSizeState(100);
    setAlwaysOnDisplayState(false);
    setAutoLockTimeoutState(30);
    setAccentColorState("blue");
    setHomeIconStyleState("rounded");
    setBiometricsEnabledState(false);
    setBatterySaverState(false);
    setAppNotificationsState({});
    if (s.locale) setLocaleState(s.locale);
    if (s.frameId) setFrameIdState(s.frameId);
    if (typeof s.dark === "boolean") setDarkState(s.dark);
    if (typeof s.airplaneMode === "boolean") setAirplaneModeState(s.airplaneMode);
    if (typeof s.dndMode === "boolean") setDndModeState(s.dndMode);
    if (s.soundMode) setSoundModeState(s.soundMode);
    if (typeof s.brightness === "number") setBrightnessState(s.brightness);
    if (typeof s.backgroundBlur === "number") setBackgroundBlurState(Math.max(0, Math.min(100, s.backgroundBlur)));
    if (typeof s.nexusShare === "boolean") setNexusShareState(s.nexusShare);
    if (s.notificationPrivacy) setNotificationPrivacyState(s.notificationPrivacy);
    if (s.wallpaper) setWallpaperState(s.wallpaper);
    if (s.lockWallpaper) setLockWallpaperState(s.lockWallpaper);
    if (s.ringtone) setRingtoneState(s.ringtone);
    if (s.notificationTone) setNotificationToneState(s.notificationTone);
    if (typeof s.ringtoneVolume === "number") setRingtoneVolumeState(s.ringtoneVolume);
    if (typeof s.notificationVolume === "number") setNotificationVolumeState(s.notificationVolume);
    if (typeof s.phoneScale === "number") setPhoneScaleState(s.phoneScale);
    if (s.pinCode) setPinCodeState(s.pinCode);
    if (typeof s.streamerMode === "boolean") setStreamerModeState(s.streamerMode);
    if (typeof s.lockLayout === "boolean") setLockLayoutState(s.lockLayout);
    if (s.openKeybind) setOpenKeybindState(s.openKeybind);
    if (typeof s.wifiEnabled === "boolean") setWifiEnabledState(s.wifiEnabled);
    if ("connectedWifiId" in s) setConnectedWifiIdState(s.connectedWifiId);
    if (typeof s.bluetoothEnabled === "boolean") setBluetoothEnabledState(s.bluetoothEnabled);
    if ("connectedBluetoothId" in s) setConnectedBluetoothIdState(s.connectedBluetoothId);
    if (typeof s.mobileDataEnabled === "boolean") setMobileDataEnabledState(s.mobileDataEnabled);
    if (typeof s.hotspotEnabled === "boolean") setHotspotEnabledState(s.hotspotEnabled);
    if (typeof s.vibrationEnabled === "boolean") setVibrationEnabledState(s.vibrationEnabled);
    if (typeof s.textSize === "number") setTextSizeState(s.textSize);
    if (typeof s.alwaysOnDisplay === "boolean") setAlwaysOnDisplayState(s.alwaysOnDisplay);
    if (typeof s.autoLockTimeout === "number") setAutoLockTimeoutState(s.autoLockTimeout);
    if (s.accentColor) setAccentColorState(s.accentColor);
    if (s.homeIconStyle === "rounded" || s.homeIconStyle === "square") setHomeIconStyleState(s.homeIconStyle);
    if (typeof s.biometricsEnabled === "boolean") setBiometricsEnabledState(s.biometricsEnabled);
    if (typeof s.batterySaver === "boolean") setBatterySaverState(s.batterySaver);
    if (s.appNotifications && typeof s.appNotifications === "object") setAppNotificationsState(s.appNotifications);
    setServerSettingsReady(true);
  }, []);

  // NUI Event Listeners
  useNuiEvent<{ deviceId?: string; phoneId?: string }>("phone:deviceReady", (payload) => {
    setServerSettingsReady(false);
    setServerDeviceContext({
      deviceId: typeof payload?.deviceId === "string" ? payload.deviceId : null,
      phoneId: typeof payload?.phoneId === "string" ? payload.phoneId : null,
    });
  });

  useNuiEvent("phone:deviceClosed", () => {
    setServerSettingsReady(false);
    setServerDeviceContext({ deviceId: null, phoneId: null });
  });

  useNuiEvent<Record<string, any>>("hydrateSettings", (s) => {
    if (s) applySettings(s);
  });

  useNuiEvent<Record<string, any>>("setSettings", (s) => {
    if (s) applySettings(s);
  });

  useNuiEvent<Locale>("setLocale", (l) => {
    if (l) setLocaleState(l);
  });

  useEffect(() => {
    if (!isFiveMEnv()) return;
    const hydrate = (event: Event) => {
      const s = (event as CustomEvent<Record<string, any>>).detail || {};
      applySettings(s);
    };
    window.addEventListener("nexus-phone:hydrate-settings", hydrate);
    return () => window.removeEventListener("nexus-phone:hydrate-settings", hydrate);
  }, [applySettings]);

  useEffect(() => {
    if (!isFiveMEnv() || !serverSettingsReady) return;
    const timer = window.setTimeout(() => {
      fetchNui("saveSettings", {
        deviceId: serverDeviceContext.deviceId,
        phoneId: serverDeviceContext.phoneId,
        settings: {
          locale, frameId, dark, airplaneMode, dndMode, soundMode, brightness, backgroundBlur,
          nexusShare, notificationPrivacy, wallpaper, lockWallpaper, ringtone,
          notificationTone, ringtoneVolume, notificationVolume, phoneScale,
          pinCode, streamerMode, lockLayout, openKeybind, wifiEnabled,
          connectedWifiId, bluetoothEnabled, connectedBluetoothId,
          mobileDataEnabled, hotspotEnabled, vibrationEnabled, textSize,
          alwaysOnDisplay, autoLockTimeout, accentColor, homeIconStyle,
          biometricsEnabled, batterySaver, appNotifications,
        },
      });
    }, 200);
    return () => window.clearTimeout(timer);
  }, [serverSettingsReady, serverDeviceContext, locale, frameId, dark, airplaneMode, dndMode, soundMode, brightness, backgroundBlur, nexusShare, notificationPrivacy, wallpaper, lockWallpaper, ringtone, notificationTone, ringtoneVolume, notificationVolume, phoneScale, pinCode, streamerMode, lockLayout, openKeybind, wifiEnabled, connectedWifiId, bluetoothEnabled, connectedBluetoothId, mobileDataEnabled, hotspotEnabled, vibrationEnabled, textSize, alwaysOnDisplay, autoLockTimeout, accentColor, homeIconStyle, biometricsEnabled, batterySaver, appNotifications]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    localStorage.setItem("nexus-phone-locale", l);
  }, []);

  const setFrameId = useCallback((id: string) => {
    setFrameIdState(id);
    localStorage.setItem("nexus-phone-frame", id);
  }, []);

  const setDark = useCallback((v: boolean) => {
    setDarkState(v);
    localStorage.setItem("nexus-phone-dark", v ? "1" : "0");
  }, []);

  const setAirplaneMode = useCallback((v: boolean) => setAirplaneModeState(v), []);
  const setDndMode = useCallback((v: boolean) => setDndModeState(v), []);
  const setSoundMode = useCallback((m: SoundMode) => setSoundModeState(m), []);
  const setBrightness = useCallback((b: number) => setBrightnessState(b), []);
  const setNexusShare = useCallback((v: boolean) => setNexusShareState(v), []);
  const setNotificationPrivacy = useCallback((p: NotificationPrivacy) => {
    setNotificationPrivacyState(p);
    localStorage.setItem("nexus-phone-notif-privacy", p);
  }, []);

  const setWallpaper = useCallback((url: string) => {
    setWallpaperState(url);
    localStorage.setItem("lb-phone-wallpaper", url);
  }, []);

  const setLockWallpaper = useCallback((url: string) => {
    setLockWallpaperState(url);
    localStorage.setItem("lb-phone-lock-wallpaper", url);
  }, []);

  const setRingtone = useCallback((r: string) => {
    setRingtoneState(r);
    localStorage.setItem("lb-phone-ringtone", r);
  }, []);

  const setNotificationTone = useCallback((t: string) => {
    setNotificationToneState(t);
    localStorage.setItem("lb-phone-notif-tone", t);
  }, []);

  const setRingtoneVolume = useCallback((v: number) => {
    setRingtoneVolumeState(v);
    localStorage.setItem("lb-phone-ring-vol", String(v));
  }, []);

  const setNotificationVolume = useCallback((v: number) => {
    setNotificationVolumeState(v);
    localStorage.setItem("lb-phone-notif-vol", String(v));
  }, []);

  const setPhoneScale = useCallback((s: number) => {
    setPhoneScaleState(s);
    localStorage.setItem("lb-phone-scale", String(s));
  }, []);

  const setPinCode = useCallback((pin: string) => {
    setPinCodeState(pin);
    localStorage.setItem("lb-phone-pin", pin);
  }, []);

  const setStreamerMode = useCallback((v: boolean) => {
    setStreamerModeState(v);
    localStorage.setItem("lb-phone-streamer", v ? "1" : "0");
  }, []);

  const setLockLayout = useCallback((v: boolean) => {
    setLockLayoutState(v);
    localStorage.setItem("lb-phone-lock-layout", v ? "1" : "0");
  }, []);

  const setOpenKeybind = useCallback((k: string) => {
    setOpenKeybindState(k);
    localStorage.setItem("lb-phone-keybind", k);
  }, []);

  const setWifiEnabled = useCallback((v: boolean) => {
    setWifiEnabledState(v);
    localStorage.setItem("lb-phone-wifi", v ? "1" : "0");
  }, []);

  const setConnectedWifiId = useCallback((id: string | null) => {
    setConnectedWifiIdState(id);
    localStorage.setItem("lb-phone-wifi-connected", id ?? "null");
  }, []);

  const setBluetoothEnabled = useCallback((v: boolean) => {
    setBluetoothEnabledState(v);
    localStorage.setItem("lb-phone-bluetooth", v ? "1" : "0");
  }, []);

  const setConnectedBluetoothId = useCallback((id: string | null) => {
    setConnectedBluetoothIdState(id);
    localStorage.setItem("lb-phone-bt-connected", id ?? "null");
  }, []);

  const setMobileDataEnabled = useCallback((v: boolean) => {
    setMobileDataEnabledState(v);
    localStorage.setItem("lb-phone-mobile-data", v ? "1" : "0");
  }, []);

  const setHotspotEnabled = useCallback((v: boolean) => {
    setHotspotEnabledState(v);
    localStorage.setItem("lb-phone-hotspot", v ? "1" : "0");
  }, []);

  const setVibrationEnabled = useCallback((v: boolean) => {
    setVibrationEnabledState(v);
    localStorage.setItem("lb-phone-vibration", v ? "1" : "0");
  }, []);

  const setTextSize = useCallback((v: number) => {
    setTextSizeState(v);
    localStorage.setItem("lb-phone-text-size", String(v));
  }, []);

  const setAlwaysOnDisplay = useCallback((v: boolean) => {
    setAlwaysOnDisplayState(v);
    localStorage.setItem("lb-phone-aod", v ? "1" : "0");
  }, []);

  const setAutoLockTimeout = useCallback((v: number) => {
    setAutoLockTimeoutState(v);
    localStorage.setItem("lb-phone-auto-lock", String(v));
  }, []);

  const setAccentColor = useCallback((v: string) => {
    setAccentColorState(v);
    localStorage.setItem("lb-phone-accent", v);
  }, []);

  const setHomeIconStyle = useCallback((v: "rounded" | "square") => {
    setHomeIconStyleState(v);
    localStorage.setItem("lb-phone-home-icon-style", v);
  }, []);

  const setBiometricsEnabled = useCallback((v: boolean) => {
    setBiometricsEnabledState(v);
    localStorage.setItem("lb-phone-biometrics", v ? "1" : "0");
  }, []);

  const setBatterySaver = useCallback((v: boolean) => {
    setBatterySaverState(v);
    localStorage.setItem("lb-phone-battery-saver", v ? "1" : "0");
  }, []);

  const setAppNotification = useCallback((appId: string, enabled: boolean) => {
    setAppNotificationsState((prev) => {
      const next = { ...prev, [appId]: enabled };
      localStorage.setItem("lb-phone-app-notifications", JSON.stringify(next));
      return next;
    });
  }, []);

  useEffect(() => {
    if (DICTIONARIES[locale] && Object.keys(DICTIONARIES[locale]).length > 0) {
      return;
    }
    let isCurrent = true;
    fetch(`/languages/${locale}.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: Record<string, string>) => {
        if (!isCurrent) return;
        DICTIONARIES[locale] = { ...(DICTIONARIES.en || {}), ...data };
        setLoadedLocales((prev) => ({ ...prev, [locale]: true }));
      })
      .catch((err) => {
        console.warn(`[i18n] Failed to load /languages/${locale}.json:`, err);
      });

    return () => {
      isCurrent = false;
    };
  }, [locale]);

  const t = useCallback(
    (k: string, vars?: Record<string, string | number>) => {
      const activeDict = DICTIONARIES[locale] ?? DICTIONARIES.en ?? DICTIONARIES.hu ?? {};
      let text = activeDict[k] ?? (locale !== "en" && DICTIONARIES.en ? DICTIONARIES.en[k] : undefined) ?? (DICTIONARIES.hu ? DICTIONARIES.hu[k] : undefined) ?? k;
      if (vars && typeof text === "string") {
        Object.entries(vars).forEach(([param, val]) => {
          text = text.replace(new RegExp(`\\{${param}\\}`, "g"), String(val));
        });
      }
      return text;
    },
    [locale, loadedLocales],
  );

  return (
    <SettingsContext.Provider
      value={{
        locale,
        setLocale,
        availableLocales: PHONE_CONFIG.availableLocales,
        frameId,
        setFrameId,
        allowFrameChange,
        setAllowFrameChange,
        dark,
        setDark,
        t,
        airplaneMode,
        setAirplaneMode,
        dndMode,
        setDndMode,
        soundMode,
        setSoundMode,
        brightness,
        setBrightness,
        backgroundBlur,
        setBackgroundBlur: setBackgroundBlurState,
        nexusShare,
        setNexusShare,
        notificationPrivacy,
        setNotificationPrivacy,
        wallpaper,
        setWallpaper,
        lockWallpaper,
        setLockWallpaper,
        ringtone,
        setRingtone,
        notificationTone,
        setNotificationTone,
        ringtoneVolume,
        setRingtoneVolume,
        notificationVolume,
        setNotificationVolume,
        phoneScale,
        setPhoneScale,
        pinCode,
        setPinCode,
        streamerMode,
        setStreamerMode,
        lockLayout,
        setLockLayout,
        openKeybind,
        setOpenKeybind,
        isFiveMConnected,
        serverResourceName,
        wifiEnabled,
        setWifiEnabled,
        connectedWifiId,
        setConnectedWifiId,
        bluetoothEnabled,
        setBluetoothEnabled,
        connectedBluetoothId,
        setConnectedBluetoothId,
        mobileDataEnabled,
        setMobileDataEnabled,
        hotspotEnabled,
        setHotspotEnabled,
        vibrationEnabled,
        setVibrationEnabled,
        textSize,
        setTextSize,
        alwaysOnDisplay,
        setAlwaysOnDisplay,
        autoLockTimeout,
        setAutoLockTimeout,
        accentColor,
        setAccentColor,
        homeIconStyle,
        setHomeIconStyle,
        biometricsEnabled,
        setBiometricsEnabled,
        batterySaver,
        setBatterySaver,
        batteryPercentage,
        appNotifications,
        setAppNotification,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettingsStore() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettingsStore must be used inside <SettingsProvider>");
  return ctx;
}
