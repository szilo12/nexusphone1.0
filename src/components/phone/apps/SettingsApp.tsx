import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Smartphone,
  Globe,
  Moon,
  Sun,
  Lock,
  Bell,
  Info,
  Phone,
  Copy,
  Shield,
  Plane,
  Volume2,
  VolumeX,
  Image as ImageIcon,
  Key,
  Server,
  Zap,
  Sliders,
  Code,
  Radio,
  ExternalLink,
  Play,
  Sparkles,
  ChevronRight,
  Wifi,
  Bluetooth,
  BatteryFull,
  BatteryCharging,
  HardDrive,
  Fingerprint,
  Palette,
  User,
  Search,
  Signal,
  RadioTower,
  LayoutGrid,
  Vibrate,
  TextCursorInput,
  TimerReset,
  Wand2,
  ScanFace,
  ShieldCheck,
  FileText,
  Cpu,
  Layers,
} from "lucide-react";
import { PHONE_FRAMES } from "@/phone/frames";
import { FlagIcon } from "@/components/phone/FlagIcon";
import { LOCALE_LABELS, type Locale } from "@/phone/i18n/dictionaries";
import { PHONE_CONFIG } from "@/phone/config";
import { useSettingsStore } from "@/phone/stores/settingsStore";
import { usePhoneCoreStore } from "@/phone/stores/phoneCoreStore";
import { useSetupStore } from "@/phone/stores/setupStore";
import { useNotificationsStore } from "@/phone/stores/notificationsStore";
import { AppScreen } from "../AppScreen";
import { fetchNui } from "@/lib/nui";

// ---------------------------------------------------------------------------
// Static demo data
// ---------------------------------------------------------------------------

const WALLPAPER_PRESETS = [
  { id: "city", name: "Városi Éjszaka", url: "/assets/city-bg.jpg" },
  { id: "neon", name: "Cyber Neon", url: "https://images.unsplash.com/photo-1508739773434-c26b3d09e071?w=800&auto=format&fit=crop&q=80" },
  { id: "sunset", name: "Gradiens Naplemente", url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80" },
  { id: "space", name: "Mély Űr", url: "https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?w=800&auto=format&fit=crop&q=80" },
  { id: "mountain", name: "Hegyvidék", url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&auto=format&fit=crop&q=80" },
];

const RINGTONES = [
  "Marimba (Classic)",
  "Opening (Reflection)",
  "Radar (Digital)",
  "Chime (Soft Bell)",
  "Synth Wave (FiveM)",
  "Retro Phone",
];

const NOTIFICATION_TONES = ["Aurora Note", "Pop Drop", "Bamboo Chime", "Chord Bell", "Nexus Subtle"];

const KEYBINDS = ["F8", "M", "ArrowUp", "F5", "F6"];

const WIFI_NETWORKS = [
  { id: "home-network", name: "Nexus_Home_5G", strength: 4, secured: true },
  { id: "cafe-wifi", name: "LosSantos_Cafe_Free", strength: 3, secured: false },
  { id: "pd-network", name: "LSPD-Secure-Net", strength: 2, secured: true },
  { id: "neighbor", name: "Szomszéd_Wifi_2.4G", strength: 1, secured: true },
];

const BLUETOOTH_DEVICES = [
  { id: "airpods", name: "Nexus Buds Pro" },
  { id: "car", name: "Autó Kihangosító" },
  { id: "speaker", name: "Hordozható Hangszóró" },
];

const NOTIFICATION_APPS = [
  { id: "messages", label: "Üzenetek" },
  { id: "phone", label: "Telefon" },
  { id: "bank", label: "Bank" },
  { id: "jobs", label: "Munkák" },
  { id: "garage", label: "Garázs" },
  { id: "news", label: "Hírek" },
  { id: "calendar", label: "Naptár" },
  { id: "notes", label: "Jegyzetek" },
  { id: "nexusstore", label: "Nexus Áruház" },
];

const ACCENT_COLORS = [
  { id: "blue", label: "Kék", className: "bg-app-blue" },
  { id: "green", label: "Zöld", className: "bg-app-green" },
  { id: "red", label: "Piros", className: "bg-app-red" },
  { id: "orange", label: "Narancs", className: "bg-app-orange" },
  { id: "sky", label: "Égkék", className: "bg-app-sky" },
];

const AUTO_LOCK_OPTIONS = [
  { value: 15, label: "15 másodperc" },
  { value: 30, label: "30 másodperc" },
  { value: 60, label: "1 perc" },
  { value: 300, label: "5 perc" },
  { value: 0, label: "Soha" },
];

const STORAGE_BREAKDOWN = [
  { label: "Fotók & Média", value: 4.2, color: "bg-app-blue" },
  { label: "Alkalmazások", value: 2.6, color: "bg-app-green" },
  { label: "Üzenetek", value: 0.8, color: "bg-app-orange" },
  { label: "Rendszer", value: 1.4, color: "bg-app-red" },
];

// ---------------------------------------------------------------------------
// Reusable UI primitives
// ---------------------------------------------------------------------------

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon?: typeof Globe;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4">
      {title && (
        <p className="mb-1.5 flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {Icon && <Icon className="h-3.5 w-3.5 text-app-blue" />} {title}
        </p>
      )}
      <div className="overflow-hidden rounded-2xl bg-card shadow-[var(--shadow-icon)] border border-border">{children}</div>
    </div>
  );
}

function Row({
  label,
  hint,
  active,
  onClick,
  last,
  children,
  icon,
  tileClassName,
  chevron,
}: {
  key?: React.Key;
  label: string;
  hint?: string;
  active?: boolean;
  onClick?: () => void;
  last?: boolean;
  children?: React.ReactNode;
  icon?: React.ReactNode;
  tileClassName?: string;
  chevron?: boolean;
}) {
  return (
    <div
      onClick={onClick}
      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
        onClick ? "cursor-pointer active:bg-muted" : ""
      } ${last ? "" : "border-b border-border"}`}
    >
      {icon && (
        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-primary-foreground ${tileClassName ?? "bg-app-blue"}`}>
          {icon}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <span className="block text-[14px] font-semibold text-foreground truncate">{label}</span>
        {hint && <span className="block text-[11px] text-muted-foreground mt-0.5">{hint}</span>}
      </div>
      {children}
      {active && <Check className="h-5 w-5 text-app-blue shrink-0" />}
      {chevron && <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />}
    </div>
  );
}

function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onChange(!value);
      }}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${value ? "bg-app-green" : "bg-muted-foreground/30"}`}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 500, damping: 32 }}
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow ${value ? "left-[22px]" : "left-0.5"}`}
      />
    </button>
  );
}

function NavTile({
  icon,
  label,
  hint,
  tileClassName,
  onClick,
  right,
}: {
  icon: React.ReactNode;
  label: string;
  hint?: string;
  tileClassName: string;
  onClick: () => void;
  right?: React.ReactNode;
}) {
  return (
    <Row label={label} hint={hint} onClick={onClick} icon={icon} tileClassName={tileClassName} chevron>
      {right}
    </Row>
  );
}

function SubPage({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
  key?: React.Key;
}) {
  const { t } = useSettingsStore();
  return (
    <motion.div
      key={title}
      initial={{ x: 32, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 32, opacity: 0 }}
      transition={{ type: "spring", stiffness: 340, damping: 32 }}
      className="absolute inset-0 flex flex-col bg-muted"
    >
      <div className="flex items-center gap-2 px-4 pb-2 pt-3 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="flex h-9 items-center gap-1 rounded-full px-2 text-app-blue active:opacity-60"
        >
          <ChevronRight className="h-5 w-5 rotate-180" />
          <span className="text-[15px] font-medium">{t("back") || "Back"}</span>
        </button>
      </div>
      <h2 className="px-4 pb-2 text-[24px] font-bold text-foreground shrink-0">{title}</h2>
      <div className="flex-1 overflow-y-auto px-4 pb-6 space-y-4">{children}</div>
    </motion.div>
  );
}

type Page =
  | "root"
  | "wifi"
  | "bluetooth"
  | "connections"
  | "notifications"
  | "sounds"
  | "display"
  | "wallpaper"
  | "homescreen"
  | "security"
  | "battery"
  | "storage"
  | "language"
  | "frame"
  | "about"
  | "developer";

export function SettingsApp({ onBack }: { onBack: () => void }) {
  const settings = useSettingsStore();
  const { phoneNumber, lock } = usePhoneCoreStore();
  const { owner } = useSetupStore();
  const { notify } = useNotificationsStore();

  const {
    t,
    locale,
    setLocale,
    frameId,
    setFrameId,
    allowFrameChange,
    dark,
    setDark,
    airplaneMode,
    setAirplaneMode,
    dndMode,
    setDndMode,
    soundMode,
    setSoundMode,
    brightness,
    setBrightness,
    backgroundBlur,
    setBackgroundBlur,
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
  } = settings;

  const [page, setPage] = useState<Page>("root");
  const [search, setSearch] = useState("");
  const [selectedWpUrl, setSelectedWpUrl] = useState<string | null>(null);
  const [customWpUrl, setCustomWpUrl] = useState("");
  const [editingPin, setEditingPin] = useState(false);
  const [newPinInput, setNewPinInput] = useState("");
  const [exportCopied, setExportCopied] = useState(false);
  const [testStatus, setTestStatus] = useState<string | null>(null);

  const displayOwner = owner && owner.trim().length > 0 ? owner : "Ismeretlen Tulajdonos";

  const playSoundPreview = (frequency: number = 440, durationMs: number = 300) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequency, ctx.currentTime);
      gain.gain.setValueAtTime((ringtoneVolume / 100) * 0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationMs / 1000);
    } catch {
      // ignore
    }
  };

  const handleTestFiveMTrigger = async (eventName: string) => {
    setTestStatus(`Esemény küldése: ${eventName}...`);
    const res = await fetchNui(eventName, { phone: phoneNumber, time: new Date().toISOString() });
    if (res) {
      setTestStatus(`Válasz érkezett (${eventName}): ${JSON.stringify(res)}`);
    } else {
      setTestStatus(`Esemény elküldve (${eventName}). NUI szimuláció rendben.`);
    }
    setTimeout(() => setTestStatus(null), 4000);
  };

  const applyWallpaper = (target: "home" | "lock" | "both", url: string) => {
    if (target === "home" || target === "both") setWallpaper(url);
    if (target === "lock" || target === "both") setLockWallpaper(url);
    const label = target === "home" ? t("homeScreen") : target === "lock" ? t("lockScreen") : t("homeAndLockScreen");
    notify({
      appId: "settings",
      title: t("wallpaperSetTitle") || "Háttérkép beállítva!",
      body: t("wallpaperSetBody", { screen: label }) || `${label} háttérképe frissítve.`,
      tile: "bg-app-blue",
    });
    setSelectedWpUrl(null);
  };

  const fivemExportSnippet = `-- FiveM Szerver Integráció (server.lua)
exports["${serverResourceName}"]:RegisterServerCallback("phone:getPlayerData", function(source, cb)
    local xPlayer = ESX.GetPlayerFromId(source) -- Vagy QBCore.Functions.GetPlayer(source)
    cb({
        phoneNumber = "${phoneNumber}",
        bankBalance = 150000,
        cash = 2500
    })
end)

RegisterNetEvent("${serverResourceName}:sendSMS", function(targetNumber, message)
    TriggerClientEvent("${serverResourceName}:onReceiveSMS", -1, {
        sender = targetNumber,
        body = message
    })
end)`;

  const rootSections = useMemo(
    () => [
      { id: "wifi", label: t("wifi") || "Wi-Fi", hint: wifiEnabled ? WIFI_NETWORKS.find((n) => n.id === connectedWifiId)?.name ?? (t("on") || "Be") : (t("off") || "Ki") },
      { id: "bluetooth", label: t("bluetooth") || "Bluetooth", hint: bluetoothEnabled ? BLUETOOTH_DEVICES.find((d) => d.id === connectedBluetoothId)?.name ?? (t("on") || "Be") : (t("off") || "Ki") },
      { id: "connections", label: t("connections") || "Mobiladat, Repülő & Hotspot" },
      { id: "notifications", label: t("notifications") || "Értesítések" },
      { id: "sounds", label: t("soundsAndHaptics") || "Hangok és Rezgés" },
      { id: "display", label: t("displayAndBrightness") || "Kijelző és Fényerő" },
      { id: "wallpaper", label: t("wallpaper") || "Háttérkép" },
      { id: "homescreen", label: t("homeScreen") || "Kezdőképernyő" },
      { id: "security", label: t("privacyAndSecurity") || "Adatvédelem és Biztonság" },
      { id: "battery", label: t("battery") || "Akkumulátor" },
      { id: "storage", label: t("storage") || "Tárhely" },
      { id: "language", label: t("language") || "Nyelv" },
      ...(allowFrameChange ? [{ id: "frame", label: t("phoneFrame") || "Készülékkeret" }] : []),
      { id: "developer", label: t("developerSettings") || "Fejlesztői beállítások" },
      { id: "about", label: t("about") || "A telefonról" },
    ],
    [wifiEnabled, connectedWifiId, bluetoothEnabled, connectedBluetoothId, allowFrameChange, t]
  );

  const filteredSections = search.trim()
    ? rootSections.filter((s) => s.label.toLowerCase().includes(search.trim().toLowerCase()))
    : rootSections;

  return (
    <AppScreen title={t("settings")} onBack={onBack}>
      <div className="relative flex-1 min-h-0">
        <AnimatePresence initial={false} mode="popLayout">
          {page === "root" && (
            <motion.div
              key="root"
              initial={{ x: -32, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -32, opacity: 0 }}
              transition={{ type: "spring", stiffness: 340, damping: 32 }}
              className="absolute inset-0 overflow-y-auto px-4 py-3 space-y-4"
            >
              {/* Search */}
              <div className="flex items-center gap-2 rounded-2xl bg-card border border-border px-3 py-2 shadow-[var(--shadow-icon)]">
                <Search className="h-4 w-4 text-muted-foreground shrink-0" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("searchSettings") || "Keresés a beállításokban"}
                  className="w-full bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none"
                />
              </div>

              {/* Owner header card */}
              <button
                type="button"
                onClick={() => setPage("about")}
                className="flex w-full items-center gap-3 rounded-2xl bg-card border border-border p-4 shadow-[var(--shadow-icon)] active:scale-[0.99] transition-transform"
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-app-blue to-app-sky text-primary-foreground">
                  <User className="h-7 w-7" />
                </div>
                <div className="flex-1 min-w-0 text-left">
                  <span className="block text-[17px] font-bold text-foreground truncate">{displayOwner}</span>
                  <span className={`block text-[12px] text-muted-foreground mt-0.5 ${streamerMode ? "blur-sm select-none" : ""}`}>
                    {streamerMode ? "555-****" : phoneNumber}
                  </span>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              </button>

              {!search && (
                <Section icon={Plane} title={t("quickToggles") || "Gyors kapcsolók"}>
                  <Row
                    label={t("airplaneMode") || "Repülőgép Mód"}
                    hint={t("airplaneModeSub") || "Minden hívás és adatkapcsolat kikapcsolása"}
                    icon={<Plane className="h-4 w-4" />}
                    tileClassName="bg-app-orange"
                  >
                    <Toggle value={airplaneMode} onChange={setAirplaneMode} />
                  </Row>
                  <Row
                    label={t("dnd") || "Ne Zavarjanak"}
                    hint={t("dndSub") || "Hangok és rezgés némítása"}
                    icon={<Moon className="h-4 w-4" />}
                    tileClassName="bg-app-ink"
                    last
                  >
                    <Toggle value={dndMode} onChange={setDndMode} />
                  </Row>
                </Section>
              )}

              <Section>
                {filteredSections.map((s, i, arr) => {
                  const icons: Record<string, { icon: React.ReactNode; tile: string }> = {
                    wifi: { icon: <Wifi className="h-4 w-4" />, tile: "bg-app-blue" },
                    bluetooth: { icon: <Bluetooth className="h-4 w-4" />, tile: "bg-app-sky" },
                    connections: { icon: <RadioTower className="h-4 w-4" />, tile: "bg-app-green" },
                    notifications: { icon: <Bell className="h-4 w-4" />, tile: "bg-app-red" },
                    sounds: { icon: <Volume2 className="h-4 w-4" />, tile: "bg-app-orange" },
                    display: { icon: <Sun className="h-4 w-4" />, tile: "bg-app-blue" },
                    wallpaper: { icon: <ImageIcon className="h-4 w-4" />, tile: "bg-app-sky" },
                    homescreen: { icon: <LayoutGrid className="h-4 w-4" />, tile: "bg-app-green" },
                    security: { icon: <Shield className="h-4 w-4" />, tile: "bg-app-ink" },
                    battery: { icon: <BatteryFull className="h-4 w-4" />, tile: "bg-app-green" },
                    storage: { icon: <HardDrive className="h-4 w-4" />, tile: "bg-app-orange" },
                    language: { icon: <Globe className="h-4 w-4" />, tile: "bg-app-blue" },
                    frame: { icon: <Smartphone className="h-4 w-4" />, tile: "bg-app-ink" },
                    developer: { icon: <Code className="h-4 w-4" />, tile: "bg-app-red" },
                    about: { icon: <Info className="h-4 w-4" />, tile: "bg-muted-foreground" },
                  };
                  const cfg = icons[s.id] ?? { icon: <Sliders className="h-4 w-4" />, tile: "bg-app-blue" };
                  return (
                    <Row
                      key={s.id}
                      label={s.label}
                      hint={s.hint}
                      icon={cfg.icon}
                      tileClassName={cfg.tile}
                      onClick={() => setPage(s.id as Page)}
                      last={i === arr.length - 1}
                      chevron
                    />
                  );
                })}
              </Section>
            </motion.div>
          )}

          {page === "wifi" && (
            <SubPage key="wifi" title={t("wifi") || "Wi-Fi"} onBack={() => setPage("root")}>
              <Section>
                <Row label={t("wifi") || "Wi-Fi"} icon={<Wifi className="h-4 w-4" />} tileClassName="bg-app-blue" last>
                  <Toggle value={wifiEnabled} onChange={setWifiEnabled} />
                </Row>
              </Section>
              {wifiEnabled && (
                <Section icon={Signal} title={t("availableNetworks") || "Elérhető hálózatok"}>
                  {WIFI_NETWORKS.map((n, i, arr) => (
                    <Row
                      key={n.id}
                      label={n.name}
                      hint={n.secured ? (t("securedNetwork") || "Titkosított hálózat") : (t("openNetwork") || "Nyílt hálózat")}
                      active={connectedWifiId === n.id}
                      onClick={() => {
                        setConnectedWifiId(n.id);
                        notify({ appId: "settings", title: t("wifiConnected") || "Wi-Fi Csatlakoztatva", body: n.name, tile: "bg-app-blue" });
                      }}
                      last={i === arr.length - 1}
                    >
                      <Signal className="h-4 w-4 text-muted-foreground" />
                    </Row>
                  ))}
                </Section>
              )}
            </SubPage>
          )}

          {page === "bluetooth" && (
            <SubPage key="bluetooth" title={t("bluetooth") || "Bluetooth"} onBack={() => setPage("root")}>
              <Section>
                <Row label={t("bluetooth") || "Bluetooth"} icon={<Bluetooth className="h-4 w-4" />} tileClassName="bg-app-sky" last>
                  <Toggle value={bluetoothEnabled} onChange={setBluetoothEnabled} />
                </Row>
              </Section>
              {bluetoothEnabled && (
                <Section title={t("pairedAndAvailable") || "Párosított és elérhető eszközök"}>
                  {BLUETOOTH_DEVICES.map((d, i, arr) => (
                    <Row
                      key={d.id}
                      label={d.name}
                      hint={connectedBluetoothId === d.id ? (t("connected") || "Csatlakoztatva") : (t("available") || "Elérhető")}
                      active={connectedBluetoothId === d.id}
                      onClick={() =>
                        setConnectedBluetoothId(connectedBluetoothId === d.id ? null : d.id)
                      }
                      last={i === arr.length - 1}
                    />
                  ))}
                </Section>
              )}
            </SubPage>
          )}

          {page === "connections" && (
            <SubPage key="connections" title={t("connections") || "Kapcsolatok"} onBack={() => setPage("root")}>
              <Section icon={RadioTower} title={t("mobileNetwork") || "Mobilhálózat"}>
                <Row label={t("mobileData") || "Mobiladat"} hint={t("mobileDataSub") || "Internet mobil adathálózaton keresztül"} icon={<Signal className="h-4 w-4" />} tileClassName="bg-app-green">
                  <Toggle value={mobileDataEnabled} onChange={setMobileDataEnabled} />
                </Row>
                <Row label={t("hotspot") || "Hotspot megosztás"} hint={t("hotspotSub") || "Internet megosztása más eszközökkel"} icon={<Wifi className="h-4 w-4" />} tileClassName="bg-app-blue" last>
                  <Toggle value={hotspotEnabled} onChange={setHotspotEnabled} />
                </Row>
              </Section>
              <Section icon={Plane} title={t("airplaneMode") || "Repülőgép mód"}>
                <Row label={t("airplaneMode") || "Repülőgép mód"} hint={t("airplaneModeSub") || "Az összes vezeték nélküli kapcsolat letiltása"} icon={<Plane className="h-4 w-4" />} tileClassName="bg-app-orange" last>
                  <Toggle value={airplaneMode} onChange={setAirplaneMode} />
                </Row>
              </Section>
            </SubPage>
          )}

          {page === "notifications" && (
            <SubPage key="notifications" title={t("notifications") || "Értesítések"} onBack={() => setPage("root")}>
              <Section icon={Lock} title={t("lockScreenPrivacy") || "Zárolási képernyő adatvédelem"}>
                <Row
                  label={t("alwaysVisible") || "Mindig Látható"}
                  hint={t("alwaysVisibleSub") || "Lezárt képernyőn is megjelenik a teljes üzenet"}
                  active={notificationPrivacy === "always"}
                  onClick={() => setNotificationPrivacy("always")}
                />
                <Row
                  label={t("hiddenWhenLocked") || "Feloldáskor Rejtett"}
                  hint={t("hiddenWhenLockedSub") || "Lezárt képernyőn a tartalom rejtve marad"}
                  active={notificationPrivacy === "when_unlocked"}
                  onClick={() => setNotificationPrivacy("when_unlocked")}
                />
                <Row
                  label={t("never") || "Soha"}
                  hint={t("neverSub") || "Lezárt képernyőn nem jelennek meg értesítések"}
                  active={notificationPrivacy === "never"}
                  onClick={() => setNotificationPrivacy("never")}
                  last
                />
              </Section>
              <Section icon={Bell} title={t("perAppNotifications") || "Alkalmazásonkénti értesítések"}>
                {NOTIFICATION_APPS.map((a, i, arr) => (
                  <Row key={a.id} label={a.label} last={i === arr.length - 1}>
                    <Toggle
                      value={appNotifications[a.id] ?? true}
                      onChange={(v) => setAppNotification(a.id, v)}
                    />
                  </Row>
                ))}
              </Section>
            </SubPage>
          )}

          {page === "sounds" && (
            <SubPage key="sounds" title={t("soundsAndHaptics") || "Hangok és Rezgés"} onBack={() => setPage("root")}>
              <Section icon={Volume2} title={t("soundMode") || "Hangmód"}>
                <div className="grid grid-cols-3 p-2 gap-2 bg-card">
                  {[
                    { id: "ring", label: t("soundRing") || "Hangos", icon: Volume2 },
                    { id: "vibrate", label: t("soundVibrate") || "Rezgés", icon: Radio },
                    { id: "silent", label: t("soundSilent") || "Néma", icon: VolumeX },
                  ].map((m) => {
                    const Icon = m.icon;
                    const isSel = soundMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSoundMode(m.id as any);
                          playSoundPreview(520, 200);
                        }}
                        className={`flex flex-col items-center justify-center p-3 rounded-xl border text-xs font-bold transition-all ${
                          isSel ? "bg-app-blue text-primary-foreground border-app-blue shadow-md" : "bg-muted/40 border-border hover:bg-muted text-foreground"
                        }`}
                      >
                        <Icon className="h-5 w-5 mb-1" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </Section>

              <Section icon={Vibrate} title={t("vibration") || "Rezgés"}>
                <Row label={t("enableVibration") || "Rezgés engedélyezése"} hint={t("vibrationSub") || "Hívásoknál és értesítéseknél"} last>
                  <Toggle value={vibrationEnabled} onChange={setVibrationEnabled} />
                </Row>
              </Section>

              <Section icon={Sliders} title={t("volume") || "Hangerő"}>
                <div className="p-4 bg-card space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex justify-between items-center text-[13px] font-semibold">
                      <span>{t("ringtoneVolume") || "Csengőhang:"}</span>
                      <span className="text-app-blue font-bold">{ringtoneVolume}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={ringtoneVolume}
                      onChange={(e) => {
                        setRingtoneVolume(Number(e.target.value));
                        playSoundPreview(600, 150);
                      }}
                      className="w-full accent-app-blue cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1.5 pt-2 border-t border-border">
                    <div className="flex justify-between items-center text-[13px] font-semibold">
                      <span>{t("notificationVolume") || "Értesítés:"}</span>
                      <span className="text-app-blue font-bold">{notificationVolume}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={notificationVolume}
                      onChange={(e) => {
                        setNotificationVolume(Number(e.target.value));
                        playSoundPreview(800, 150);
                      }}
                      className="w-full accent-app-blue cursor-pointer"
                    />
                  </div>
                </div>
              </Section>

              <Section icon={Phone} title={t("ringtone") || "Csengőhang"}>
                {RINGTONES.map((rt, idx, arr) => (
                  <Row key={rt} label={rt} active={ringtone === rt} onClick={() => { setRingtone(rt); playSoundPreview(440 + idx * 80, 400); }} last={idx === arr.length - 1}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playSoundPreview(440 + idx * 80, 500);
                      }}
                      className="p-1.5 rounded-lg bg-app-blue/10 text-app-blue hover:bg-app-blue/20 transition-colors"
                    >
                      <Play className="h-3.5 w-3.5" />
                    </button>
                  </Row>
                ))}
              </Section>

              <Section icon={Bell} title={t("notificationSound") || "Üzenet & Értesítés hang"}>
                {NOTIFICATION_TONES.map((nt, idx, arr) => (
                  <Row key={nt} label={nt} active={notificationTone === nt} onClick={() => { setNotificationTone(nt); playSoundPreview(880 + idx * 100, 250); }} last={idx === arr.length - 1}>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        playSoundPreview(880 + idx * 100, 300);
                      }}
                      className="p-1.5 rounded-lg bg-app-blue/10 text-app-blue hover:bg-app-blue/20 transition-colors"
                    >
                      <Play className="h-3.5 w-3.5" />
                    </button>
                  </Row>
                ))}
              </Section>
            </SubPage>
          )}

          {page === "display" && (
            <SubPage key="display" title={t("displayAndBrightness") || "Kijelző és Fényerő"} onBack={() => setPage("root")}>
              <Section icon={Moon} title={t("appearance") || "Megjelenés"}>
                <Row label={t("darkMode")} icon={dark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />} tileClassName="bg-app-ink" last>
                  <Toggle value={dark} onChange={setDark} />
                </Row>
              </Section>

              <Section icon={Sun} title={t("brightness") || "Fényerő"}>
                <div className="p-4 bg-card space-y-2">
                  <div className="flex justify-between items-center text-[13px] font-semibold">
                    <span>{t("brightnessLevel") || "Fényerőszint:"}</span>
                    <span className="text-app-blue font-bold">{brightness}%</span>
                  </div>
                  <input type="range" min="20" max="100" value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-app-blue cursor-pointer" />
                </div>
              </Section>

              <Section icon={Layers} title="Háttér elhomályosítása">
                <div className="p-4 bg-card space-y-2">
                  <div className="flex justify-between items-center text-[13px] font-semibold">
                    <span>Elhomályosítás mértéke</span>
                    <span className="text-app-blue font-bold">{backgroundBlur}%</span>
                  </div>
                  <input type="range" min="0" max="100" step="5" value={backgroundBlur} onChange={(e) => setBackgroundBlur(Number(e.target.value))} className="w-full accent-app-blue cursor-pointer" />
                  <p className="text-[10px] text-muted-foreground">A telefon mögötti játékvilág elmosásának erőssége.</p>
                </div>
              </Section>

              <Section icon={TextCursorInput} title={t("textSize") || "Szövegméret"}>
                <div className="p-4 bg-card space-y-2">
                  <div className="flex justify-between items-center text-[13px] font-semibold">
                    <span>{t("textSize") || "Szövegméret:"}</span>
                    <span className="text-app-blue font-bold">{textSize}%</span>
                  </div>
                  <input type="range" min="80" max="140" step="10" value={textSize} onChange={(e) => setTextSize(Number(e.target.value))} className="w-full accent-app-blue cursor-pointer" />
                </div>
              </Section>

              <Section icon={Zap} title={t("alwaysOnDisplay") || "Mindig aktív kijelző"}>
                <Row label="Always-On Display" hint={t("alwaysOnDisplaySub") || "Óra és értesítések zárolt kijelzőn is"} last>
                  <Toggle value={alwaysOnDisplay} onChange={setAlwaysOnDisplay} />
                </Row>
              </Section>

              <Section icon={TimerReset} title={t("autoLock") || "Automatikus zárolás"}>
                {AUTO_LOCK_OPTIONS.map((opt, i, arr) => (
                  <Row key={opt.value} label={opt.label} active={autoLockTimeout === opt.value} onClick={() => setAutoLockTimeout(opt.value)} last={i === arr.length - 1} />
                ))}
              </Section>

              <Section icon={Smartphone} title={t("displayScaling") || "Kijelző Méretezés"}>
                <div className="p-4 bg-card space-y-3">
                  <div className="flex justify-between items-center text-[13px] font-semibold">
                    <span>{t("phoneScale") || "Telefonskála:"}</span>
                    <span className="text-app-blue font-bold">{phoneScale}%</span>
                  </div>
                  <input type="range" min="70" max="120" step="5" value={phoneScale} onChange={(e) => setPhoneScale(Number(e.target.value))} className="w-full accent-app-blue cursor-pointer" />
                </div>
              </Section>
            </SubPage>
          )}

          {page === "wallpaper" && (
            <SubPage key="wallpaper" title={t("wallpaper") || "Háttérkép"} onBack={() => setPage("root")}>
              <Section icon={ImageIcon} title={t("currentWallpapers") || "Jelenlegi háttérképek"}>
                <div className="p-3 grid grid-cols-2 gap-3 bg-card">
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold text-foreground">{t("homeScreen") || "Kezdőképernyő"}</span>
                    <div className="relative rounded-xl overflow-hidden border-2 border-app-blue aspect-[9/16] max-h-[140px] shadow-sm">
                      <img src={wallpaper || "/assets/city-bg.jpg"} alt="Kezdőképernyő háttér" className="w-full h-full object-cover" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <span className="block text-[11px] font-bold text-foreground">{t("lockScreen") || "Zárolási képernyő"}</span>
                    <div className="relative rounded-xl overflow-hidden border-2 border-app-blue/80 aspect-[9/16] max-h-[140px] shadow-sm">
                      <img src={lockWallpaper || "/assets/city-bg.jpg"} alt="Zárolási képernyő háttér" className="w-full h-full object-cover" />
                    </div>
                  </div>
                </div>
              </Section>

              {selectedWpUrl && (
                <div className="p-3 bg-app-blue/10 border border-app-blue/30 rounded-2xl space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-bold text-app-blue">{t("applySelectedImage") || "Kiválasztott kép alkalmazása:"}</span>
                    <button type="button" onClick={() => setSelectedWpUrl(null)} className="text-[11px] font-semibold text-muted-foreground hover:text-foreground">
                      {t("cancel") || "Mégse"}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <div className="w-12 h-20 rounded-lg overflow-hidden border border-app-blue/40 shrink-0">
                      <img src={selectedWpUrl} alt="Kiválasztva" className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 grid grid-cols-1 gap-1.5">
                      <button type="button" onClick={() => applyWallpaper("home", selectedWpUrl)} className="w-full py-1.5 bg-app-blue text-primary-foreground text-[11px] font-bold rounded-lg active:scale-98 transition-all">
                        {t("forHome") || "Kezdőképernyőnek"}
                      </button>
                      <button type="button" onClick={() => applyWallpaper("lock", selectedWpUrl)} className="w-full py-1.5 bg-app-sky text-primary-foreground text-[11px] font-bold rounded-lg active:scale-98 transition-all">
                        {t("forLock") || "Zárolási képernyőnek"}
                      </button>
                      <button type="button" onClick={() => applyWallpaper("both", selectedWpUrl)} className="w-full py-1.5 bg-app-green text-primary-foreground text-[11px] font-bold rounded-lg active:scale-98 transition-all">
                        {t("forBoth") || "Mindkettőnek"}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <Section icon={ImageIcon} title={t("presetWallpapers") || "Előre beállított háttérképek"}>
                <div className="p-3 grid grid-cols-2 gap-3 bg-card">
                  {WALLPAPER_PRESETS.map((p) => {
                    const isHome = wallpaper === p.url;
                    const isLock = lockWallpaper === p.url;
                    return (
                      <div
                        key={p.id}
                        onClick={() => setSelectedWpUrl(p.url)}
                        className={`relative rounded-xl overflow-hidden border-2 cursor-pointer transition-all aspect-[9/16] max-h-[160px] ${
                          selectedWpUrl === p.url ? "border-app-blue ring-2 ring-app-blue/50" : isHome || isLock ? "border-app-green" : "border-border"
                        }`}
                      >
                        <img src={p.url} alt={p.name} className="w-full h-full object-cover" />
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-2">
                          <p className="text-[11px] font-bold text-primary-foreground leading-tight">{p.name}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Section>

              <Section icon={ExternalLink} title={t("customImageUrl") || "Egyéni kép URL"}>
                <div className="p-4 bg-card space-y-3">
                  <input
                    type="url"
                    placeholder="https://i.imgur.com/...jpg"
                    value={customWpUrl}
                    onChange={(e) => setCustomWpUrl(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-app-blue"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <button type="button" onClick={() => { if (customWpUrl) { applyWallpaper("home", customWpUrl); setCustomWpUrl(""); } }} className="py-2 bg-app-blue text-primary-foreground text-[10px] font-bold rounded-xl active:scale-98 transition-all shadow-sm">
                      {t("forHome") || "Kezdőhöz"}
                    </button>
                    <button type="button" onClick={() => { if (customWpUrl) { applyWallpaper("lock", customWpUrl); setCustomWpUrl(""); } }} className="py-2 bg-app-sky text-primary-foreground text-[10px] font-bold rounded-xl active:scale-98 transition-all shadow-sm">
                      {t("forLock") || "Zároláshoz"}
                    </button>
                    <button type="button" onClick={() => { if (customWpUrl) { applyWallpaper("both", customWpUrl); setCustomWpUrl(""); } }} className="py-2 bg-app-green text-primary-foreground text-[10px] font-bold rounded-xl active:scale-98 transition-all shadow-sm">
                      {t("forBoth") || "Mindkettő"}
                    </button>
                  </div>
                </div>
              </Section>

              <Section icon={Palette} title={t("accentColor") || "Kiemelő szín"}>
                <div className="p-3 flex gap-3 bg-card">
                  {ACCENT_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setAccentColor(c.id)}
                      className={`h-9 w-9 rounded-full ${c.className} flex items-center justify-center border-2 ${
                        accentColor === c.id ? "border-foreground" : "border-transparent"
                      }`}
                    >
                      {accentColor === c.id && <Check className="h-4 w-4 text-primary-foreground" />}
                    </button>
                  ))}
                </div>
              </Section>
            </SubPage>
          )}

          {page === "homescreen" && (
            <SubPage key="homescreen" title={t("homeScreen") || "Kezdőképernyő"} onBack={() => setPage("root")}>
              <Section icon={LayoutGrid} title={t("iconLayout") || "Ikon elrendezés"}>
                <Row label={t("roundedIcons") || "Lekerekített ikonok"} active={homeIconStyle === "rounded"} onClick={() => setHomeIconStyle("rounded")} />
                <Row label={t("squareIcons") || "Szögletes ikonok"} active={homeIconStyle === "square"} onClick={() => setHomeIconStyle("square")} last />
              </Section>
              <Section icon={Lock} title={t("protectHomeScreen") || "Kezdőképernyő védelme"}>
                <Row
                  label={t("lockLayout") || "Elrendezés zárolása"}
                  hint={t("lockLayoutSub") || "Megakadályozza az ikonok és widgetek véletlen áthelyezését vagy törlését"}
                  last
                >
                  <Toggle
                    value={lockLayout}
                    onChange={(v) => {
                      setLockLayout(v);
                      notify({
                        appId: "settings",
                        title: v ? (t("layoutLocked") || "Elrendezés Zárolva 🔒") : (t("layoutUnlocked") || "Elrendezés Feloldva 🔓"),
                        body: v ? (t("layoutLockedBody") || "Nem módosítható, mert a kezdőképernyő elrendezése zárolva van.") : (t("layoutUnlockedBody") || "A kezdőképernyő mostantól szabadon átrendezhető."),
                        tile: "bg-app-blue",
                      });
                    }}
                  />
                </Row>
              </Section>
            </SubPage>
          )}

          {page === "security" && (
            <SubPage key="security" title={t("privacyAndSecurity") || "Adatvédelem és Biztonság"} onBack={() => setPage("root")}>
              <Section icon={Key} title={t("pinCode") || "PIN kód"}>
                <div className="p-4 bg-card space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-semibold text-foreground">{t("currentPin") || "Jelenlegi PIN kód:"}</span>
                    <span className="font-bold text-app-blue bg-app-blue/10 px-2.5 py-1 rounded-lg">{streamerMode ? "****" : pinCode}</span>
                  </div>
                  {!editingPin ? (
                    <button type="button" onClick={() => setEditingPin(true)} className="w-full py-2 rounded-xl bg-app-blue/10 text-app-blue text-xs font-bold hover:bg-app-blue/20 transition-all">
                      {t("changePin") || "PIN kód módosítása"}
                    </button>
                  ) : (
                    <div className="space-y-2 pt-1 border-t border-border">
                      <input
                        type="password"
                        maxLength={4}
                        placeholder={t("newPinPlaceholder") || "Új 4-jegyű PIN"}
                        value={newPinInput}
                        onChange={(e) => setNewPinInput(e.target.value.replace(/\D/g, ""))}
                        className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-app-blue"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (newPinInput.length === 4) {
                              setPinCode(newPinInput);
                              setEditingPin(false);
                              setNewPinInput("");
                              notify({
                                appId: "settings",
                                title: t("pinChanged") || "PIN-kód megváltoztatva",
                                body: t("newPinSaved") || "Az új PIN-kód sikeresen elmentve.",
                                tile: "bg-app-blue",
                              });
                            }
                          }}
                          className="flex-1 py-1.5 bg-app-blue text-primary-foreground text-xs font-bold rounded-lg"
                        >
                          {t("save") || "Mentés"}
                        </button>
                        <button type="button" onClick={() => { setEditingPin(false); setNewPinInput(""); }} className="px-3 py-1.5 bg-muted text-foreground text-xs font-semibold rounded-lg">
                          {t("cancel") || "Mégse"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </Section>

              <Section icon={ScanFace} title={t("biometrics") || "Biometrikus feloldás"}>
                <Row label={t("faceFingerprint") || "Arc / Ujjlenyomat"} hint={t("biometricsSub") || "Feloldás biometrikus azonosítással PIN helyett"} last>
                  <Toggle value={biometricsEnabled} onChange={setBiometricsEnabled} />
                </Row>
              </Section>

              <Section icon={TimerReset} title={t("autoLock") || "Zárolási időzítő"}>
                {AUTO_LOCK_OPTIONS.map((opt, i, arr) => (
                  <Row key={opt.value} label={opt.label} active={autoLockTimeout === opt.value} onClick={() => setAutoLockTimeout(opt.value)} last={i === arr.length - 1} />
                ))}
              </Section>

              <Section icon={ShieldCheck} title={t("other") || "Egyéb"}>
                <Row label={t("streamerMode") || "Streamer mód"} hint={t("streamerModeSub") || "Telefonszám és érzékeny adatok elhomályosítása"} last>
                  <Toggle value={streamerMode} onChange={setStreamerMode} />
                </Row>
              </Section>

              <Section icon={Lock} title={t("lockPhone") || "Azonnali telefonzár"}>
                <Row label={t("lockPhone")} onClick={lock} last chevron />
              </Section>
            </SubPage>
          )}

          {page === "battery" && (
            <SubPage key="battery" title={t("battery") || "Akkumulátor"} onBack={() => setPage("root")}>
              <Section icon={BatteryFull} title={t("batteryLevel") || "Töltöttség"}>
                <div className="p-4 bg-card flex items-center gap-3">
                  <BatteryCharging className="h-8 w-8 text-app-green" />
                  <div className="flex-1">
                    <div className="h-3 w-full rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-app-green" style={{ width: `${batteryPercentage}%` }} />
                    </div>
                  </div>
                  <span className="text-[15px] font-bold text-foreground">{batteryPercentage}%</span>
                </div>
              </Section>
              <Section icon={Zap} title={t("batterySaver") || "Akkumulátorkímélő mód"}>
                <Row label={t("batterySaver") || "Akkumulátorkímélő"} hint={t("batterySaverSub") || "Csökkenti a háttérfolyamatokat és fényerőt"} last>
                  <Toggle value={batterySaver} onChange={setBatterySaver} />
                </Row>
              </Section>
            </SubPage>
          )}

          {page === "storage" && (
            <SubPage key="storage" title={t("storage") || "Tárhely"} onBack={() => setPage("root")}>
              <Section icon={HardDrive} title={t("storageOverview") || "Tárhely áttekintés"}>
                <div className="p-4 bg-card space-y-3">
                  <div className="h-3 w-full rounded-full overflow-hidden flex bg-muted">
                    {STORAGE_BREAKDOWN.map((s) => (
                      <div key={s.label} className={s.color} style={{ width: `${(s.value / 9) * 100}%` }} />
                    ))}
                  </div>
                  <span className="block text-[12px] text-muted-foreground">
                    {STORAGE_BREAKDOWN.reduce((a, s) => a + s.value, 0).toFixed(1)} GB / 9 GB {t("used") || "felhasználva"}
                  </span>
                </div>
              </Section>
              <Section title={t("breakdown") || "Bontás"}>
                {STORAGE_BREAKDOWN.map((s, i, arr) => (
                  <Row key={s.label} label={s.label} hint={`${s.value.toFixed(1)} GB`} icon={<div className={`h-3 w-3 rounded-full ${s.color}`} />} tileClassName="bg-transparent" last={i === arr.length - 1} />
                ))}
              </Section>
            </SubPage>
          )}

          {page === "language" && (
            <SubPage key="language" title={t("language")} onBack={() => setPage("root")}>
              <Section icon={Globe} title={t("language")}>
                {PHONE_CONFIG.availableLocales.map((l: Locale, i, arr) => (
                  <Row
                    key={l}
                    label={LOCALE_LABELS[l]}
                    active={locale === l}
                    icon={<FlagIcon code={l} className="w-6 h-4.5 rounded-[3px]" />}
                    onClick={() => setLocale(l)}
                    last={i === arr.length - 1}
                  />
                ))}
              </Section>
            </SubPage>
          )}

          {allowFrameChange && page === "frame" && (
            <SubPage key="frame" title={t("phoneFrame")} onBack={() => setPage("root")}>
              <Section icon={Smartphone} title={t("phoneFrame")}>
                {allowFrameChange ? (
                  PHONE_FRAMES.map((f, i, arr) => (
                    <Row
                      key={f.id}
                      label={`${f.brand} ${f.name}`}
                      hint={`${f.width}×${f.height} · ${f.notch === "dynamic-island" ? "Dynamic Island" : "Punch-hole"}`}
                      active={frameId === f.id}
                      onClick={() => setFrameId(f.id)}
                      last={i === arr.length - 1}
                    />
                  ))
                ) : (
                  <div className="p-4 text-xs font-medium text-muted-foreground">
                    {t("deviceLockedModel", { model: PHONE_FRAMES.find((f) => f.id === frameId)?.name ?? frameId }) || `Készülékhez kötött modell (${PHONE_FRAMES.find((f) => f.id === frameId)?.name ?? frameId})`}
                  </div>
                )}
              </Section>
            </SubPage>
          )}

          {page === "about" && (
            <SubPage key="about" title={t("about") || "A telefonról"} onBack={() => setPage("root")}>
              <Section icon={User} title={t("myInfo")}>
                <Row label={t("owner") || "Tulajdonos"} hint={displayOwner} />
                <div className="flex items-center justify-between px-4 py-3 bg-card border-t border-border">
                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{t("myNumber")}</span>
                    <span className={`block text-[17px] font-bold text-foreground mt-0.5 tracking-wide ${streamerMode ? "blur-sm select-none" : ""}`}>
                      {streamerMode ? "555-****" : phoneNumber}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(phoneNumber);
                      notify({
                        appId: "settings",
                        title: t("numberCopied") || "Telefonszám kimásolva",
                        body: t("numberCopiedBody", { number: phoneNumber }) || `${phoneNumber}`,
                        tile: "bg-app-blue",
                      });
                    }}
                    className="flex items-center gap-1.5 rounded-xl bg-app-blue/10 px-3 py-1.5 text-[12px] font-semibold text-app-blue hover:bg-app-blue/20 transition-colors active:scale-95"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    <span>{t("copyNumber")}</span>
                  </button>
                </div>
              </Section>

              <Section icon={Cpu} title={t("deviceInfo") || "Eszköz adatok"}>
                <Row label={t("model") || "Modell"} hint={`${PHONE_FRAMES.find((f) => f.id === frameId)?.brand ?? ""} ${PHONE_FRAMES.find((f) => f.id === frameId)?.name ?? frameId}`} />
                <Row label={t("operatingSystem") || "Operációs rendszer"} hint="NexusOS 18.1" />
                <Row label={t("buildNumber") || "Build szám"} hint="NEXUS-2025.1-STABLE" last />
              </Section>

              <Section icon={FileText} title={t("legalInfo") || "Jogi információk"}>
                <Row label={t("termsOfUse") || "Felhasználási feltételek"} chevron />
                <Row label={t("privacyPolicy") || "Adatvédelmi irányelvek"} chevron last />
              </Section>
            </SubPage>
          )}

          {page === "developer" && (
            <SubPage key="developer" title={t("developerSettings") || "Fejlesztői beállítások"} onBack={() => setPage("root")}>
              <Section icon={Server} title={t("fivemNetworkStatus") || "FiveM NUI Hálózati Állapot"}>
                <div className="p-4 bg-card space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className={`h-3 w-3 rounded-full ${isFiveMConnected ? "bg-app-green animate-pulse" : "bg-app-orange"}`} />
                      <span className="text-xs font-bold text-foreground">{isFiveMConnected ? (t("fivemNuiConnected") || "FiveM NUI Csatlakozva") : (t("browserSimulationMode") || "Browser NUI Szimuláció Mód")}</span>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-muted text-muted-foreground">{serverResourceName}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-relaxed">
                    {t("fivemNuiDesc") || "Ez a telefonos felület teljesen kompatibilis a FiveM SendNUIMessage és fetchNui (POST callback) csatornákkal."}
                  </p>
                  {testStatus && <div className="p-2.5 bg-app-blue/10 border border-app-blue/20 rounded-xl text-[11px] font-medium text-app-blue">{testStatus}</div>}
                </div>
              </Section>

              <Section icon={Key} title={t("openPhoneKeybind") || "Telefon megnyitása (keybind)"}>
                <div className="p-3 bg-card space-y-2">
                  <p className="text-[11px] text-muted-foreground">{t("chooseKeybindPrompt") || "Válaszd ki a billentyűt a telefon elővételéhez:"}</p>
                  <div className="flex gap-2">
                    {KEYBINDS.map((kb) => (
                      <button
                        key={kb}
                        type="button"
                        onClick={() => setOpenKeybind(kb)}
                        className={`flex-1 py-2 text-xs font-bold rounded-xl border transition-all ${
                          openKeybind === kb ? "bg-app-blue text-primary-foreground border-app-blue shadow-sm" : "bg-muted/40 border-border hover:bg-muted text-foreground"
                        }`}
                      >
                        {kb}
                      </button>
                    ))}
                  </div>
                </div>
              </Section>

              <Section icon={Zap} title={t("fivemTesterTitle") || "FiveM Server Callback Tesztelő"}>
                <div className="p-3 bg-card space-y-2">
                  <p className="text-[11px] text-muted-foreground">{t("clickEventsTest") || "Kattints az események teszteléséhez:"}</p>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => handleTestFiveMTrigger("phone:getPlayerData")} className="p-2 text-left rounded-xl bg-muted/50 hover:bg-muted border border-border text-[11px] font-semibold active:scale-95 transition-all">
                      <span className="block font-bold text-foreground">1. PlayerData Fetch</span>
                      <span className="block text-[10px] text-muted-foreground">phone:getPlayerData</span>
                    </button>
                    <button type="button" onClick={() => handleTestFiveMTrigger("phone:sendSMS")} className="p-2 text-left rounded-xl bg-muted/50 hover:bg-muted border border-border text-[11px] font-semibold active:scale-95 transition-all">
                      <span className="block font-bold text-foreground">2. SMS Trigger</span>
                      <span className="block text-[10px] text-muted-foreground">phone:sendSMS</span>
                    </button>
                    <button type="button" onClick={() => handleTestFiveMTrigger("phone:transferBank")} className="p-2 text-left rounded-xl bg-muted/50 hover:bg-muted border border-border text-[11px] font-semibold active:scale-95 transition-all">
                      <span className="block font-bold text-foreground">3. {t("bankTransfer") || "Bank Utalás"}</span>
                      <span className="block text-[10px] text-muted-foreground">phone:transferBank</span>
                    </button>
                    <button type="button" onClick={() => handleTestFiveMTrigger("phone:callNumber")} className="p-2 text-left rounded-xl bg-muted/50 hover:bg-muted border border-border text-[11px] font-semibold active:scale-95 transition-all">
                      <span className="block font-bold text-foreground">4. {t("call") || "Hívás Indítása"}</span>
                      <span className="block text-[10px] text-muted-foreground">phone:callNumber</span>
                    </button>
                  </div>
                </div>
              </Section>

              <Section icon={Code} title={t("fivemExportCode") || "FiveM Server Export Kód"}>
                <div className="p-3 bg-card space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] font-bold text-muted-foreground">server.lua Minta:</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (navigator.clipboard?.writeText) navigator.clipboard.writeText(fivemExportSnippet);
                        setExportCopied(true);
                        setTimeout(() => setExportCopied(false), 2000);
                      }}
                      className="flex items-center gap-1 text-[11px] font-bold text-app-blue bg-app-blue/10 px-2 py-1 rounded-lg hover:bg-app-blue/20"
                    >
                      <Copy className="h-3 w-3" />
                      <span>{exportCopied ? (t("copied") || "Másolva!") : (t("copyCode") || "Kód Másolása")}</span>
                    </button>
                  </div>
                  <pre className="p-2.5 rounded-xl bg-black/90 text-emerald-400 text-[10px] font-mono overflow-x-auto scrollbar-thin leading-relaxed">{fivemExportSnippet}</pre>
                </div>
              </Section>
            </SubPage>
          )}
        </AnimatePresence>
      </div>
    </AppScreen>
  );
}
