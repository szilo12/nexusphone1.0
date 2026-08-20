import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Signal,
  Wifi,
  Radio,
  Zap,
  ShieldCheck,
  CreditCard,
  Lock,
  Unlock,
  Key,
  Eye,
  EyeOff,
  RefreshCw,
  Plus,
  CheckCircle2,
  AlertCircle,
  Smartphone,
  Gauge,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Globe,
  Sliders,
  Sparkles,
  PhoneCall,
  Check,
  ChevronRight,
  Info,
  Server,
  Layers,
  FileText,
} from "lucide-react";
import { AppScreen } from "../AppScreen";
import { NexusMobileLogo } from "../NexusMobileLogo";
import { usePhone, useBankStore, useNotificationsStore } from "@/phone/store";

type NexusMobileTab = "overview" | "packages" | "sim" | "bills";

export function NexusMobileApp({ onBack }: { onBack: () => void }) {
  const {
    t,
    mobileDataEnabled,
    setMobileDataEnabled,
    wifiEnabled,
    setWifiEnabled,
    airplaneMode,
    setAirplaneMode,
    roamingEnabled,
    setRoamingEnabled,
    networkMode,
    setNetworkMode,
    volteEnabled,
    setVolteEnabled,
    vowifiEnabled,
    setVowifiEnabled,
    carrierName,
    simCard,
    buyExtraData,
    setSimPin,
    toggleSimPinLock,
    hasInternet,
    phoneNumber,
    realisticConnectivity,
    setRealisticConnectivity,
  } = usePhone();

  const { balance: bankBalance, transferMoney } = useBankStore();
  const { notify } = useNotificationsStore();

  const [activeTab, setActiveTab] = useState<NexusMobileTab>("overview");
  const [showPuk, setShowPuk] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [showPinModal, setShowPinModal] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Speedtest states
  const [isTestingSpeed, setIsTestingSpeed] = useState(false);
  const [testProgress, setTestProgress] = useState(0);
  const [speedResults, setSpeedResults] = useState<{
    download: number;
    upload: number;
    ping: number;
    jitter: number;
  } | null>(null);

  const displayPhone = phoneNumber || simCard.number;
  const remainingDataGb = Math.max(0, simCard.dataTotalGb - simCard.dataUsedGb);
  const dataPercent = Math.min(100, Math.round((simCard.dataUsedGb / simCard.dataTotalGb) * 100));

  const showToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 3000);
  };

  const handleBuyData = (gb: number, price: number, name: string) => {
    if (bankBalance < price) {
      showToast("❌ Nincs elegendő fedezet a Nexus bankszámládon!");
      return;
    }
    // Deduct via bank
    transferMoney("Nexus Mobile Telecommunications Zrt.", price, `Adatjegy vásárlás: ${name}`);
    buyExtraData(gb, price);
    notify({
      appId: "nexusmobile",
      title: "Nexus Mobile • Sikeres vásárlás",
      body: `+${gb} GB extra 5G adatjegy aktiválva ($${price.toLocaleString()})`,
      tile: "bg-gradient-to-br from-sky-500 to-blue-700",
    });
    showToast(`✅ +${gb} GB sikeresen hozzáadva az előfizetésedhez!`);
  };

  const handleSavePin = () => {
    if (pinInput.length !== 4) {
      showToast("❌ A PIN kódnak pontosan 4 számjegyűnek kell lennie!");
      return;
    }
    setSimPin(pinInput);
    setShowPinModal(false);
    setPinInput("");
    showToast("✅ SIM PIN-kód sikeresen módosítva!");
    notify({
      appId: "nexusmobile",
      title: "Nexus SIM Biztonság",
      body: "A SIM-kártya PIN kódja sikeresen frissült.",
      tile: "bg-gradient-to-br from-sky-500 to-blue-700",
    });
  };

  const startSpeedTest = () => {
    if (!hasInternet) {
      showToast("❌ Nincs aktív internetkapcsolat a sebességméréshez!");
      return;
    }
    setIsTestingSpeed(true);
    setTestProgress(0);
    setSpeedResults(null);

    const interval = setInterval(() => {
      setTestProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsTestingSpeed(false);
          // Realistic high performance Nexus 5G stats
          const is5G = networkMode === "5g";
          setSpeedResults({
            download: is5G ? Math.floor(620 + Math.random() * 340) : Math.floor(110 + Math.random() * 80),
            upload: is5G ? Math.floor(95 + Math.random() * 60) : Math.floor(35 + Math.random() * 25),
            ping: is5G ? Math.floor(7 + Math.random() * 8) : Math.floor(22 + Math.random() * 15),
            jitter: is5G ? Math.floor(1 + Math.random() * 3) : Math.floor(4 + Math.random() * 6),
          });
          return 100;
        }
        return prev + 10;
      });
    }, 150);
  };

  return (
    <AppScreen
      title="Nexus Mobile"
      onBack={onBack}
      className="bg-slate-950 text-slate-100 flex flex-col select-none overflow-hidden"
    >
      {/* Toast Notification */}
      <AnimatePresence>
        {successToast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute top-14 left-4 right-4 z-50 rounded-2xl bg-slate-900/95 border border-sky-500/40 p-3 text-center text-xs font-semibold text-white shadow-2xl backdrop-blur-xl"
          >
            {successToast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modern Nexus Mobile Header */}
      <div className="relative overflow-hidden bg-gradient-to-b from-sky-950/80 via-slate-900/90 to-slate-950 p-4 border-b border-white/10 shrink-0">
        <div className="absolute top-0 right-0 w-36 h-36 bg-sky-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-600/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-sky-500 via-blue-600 to-indigo-700 text-white shadow-lg shadow-sky-500/25 border border-white/20">
              <NexusMobileLogo className="h-6 w-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-extrabold tracking-tight text-white">Nexus Mobile</h1>
                <span className="rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase text-sky-400 border border-sky-500/30">
                  5G Ultra
                </span>
              </div>
              <p className="text-[11px] font-medium text-slate-400">{displayPhone}</p>
            </div>
          </div>

          <div className="flex flex-col items-end">
            <div className="flex items-center gap-1 text-[11px] font-bold text-sky-400">
              <Signal className="h-3.5 w-3.5" />
              <span>{hasInternet ? "Online" : "Offline"}</span>
            </div>
            <span className="text-[10px] text-slate-400 font-mono">{networkMode.toUpperCase()} Hálózat</span>
          </div>
        </div>

        {/* Real-time Quick Network Controls */}
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          {/* Mobile Data Toggle */}
          <button
            type="button"
            onClick={() => setMobileDataEnabled(!mobileDataEnabled)}
            className={`flex flex-col items-center justify-center rounded-xl p-2 border transition-all ${
              mobileDataEnabled
                ? "bg-sky-500/20 border-sky-500/50 text-sky-300 shadow-sm"
                : "bg-slate-900/80 border-white/5 text-slate-400 hover:border-white/20"
            }`}
          >
            <Radio className="h-4 w-4 mb-1" />
            <span className="text-[10px] font-bold">Mobilnet</span>
            <span className="text-[8px] opacity-75">{mobileDataEnabled ? "Bekapcsolva" : "Kikapcsolva"}</span>
          </button>

          {/* Wi-Fi Toggle */}
          <button
            type="button"
            onClick={() => setWifiEnabled(!wifiEnabled)}
            className={`flex flex-col items-center justify-center rounded-xl p-2 border transition-all ${
              wifiEnabled
                ? "bg-blue-500/20 border-blue-500/50 text-blue-300 shadow-sm"
                : "bg-slate-900/80 border-white/5 text-slate-400 hover:border-white/20"
            }`}
          >
            <Wifi className="h-4 w-4 mb-1" />
            <span className="text-[10px] font-bold">Wi-Fi</span>
            <span className="text-[8px] opacity-75">{wifiEnabled ? "Aktív" : "Inaktív"}</span>
          </button>

          {/* Airplane Mode Toggle */}
          <button
            type="button"
            onClick={() => setAirplaneMode(!airplaneMode)}
            className={`flex flex-col items-center justify-center rounded-xl p-2 border transition-all ${
              airplaneMode
                ? "bg-amber-500/20 border-amber-500/50 text-amber-300 shadow-sm"
                : "bg-slate-900/80 border-white/5 text-slate-400 hover:border-white/20"
            }`}
          >
            <Zap className="h-4 w-4 mb-1" />
            <span className="text-[10px] font-bold">Repülő mód</span>
            <span className="text-[8px] opacity-75">{airplaneMode ? "Bekapcsolva" : "Kikapcsolva"}</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-white/10 bg-slate-950 px-2 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`flex-1 py-2.5 text-center text-xs font-bold transition-all relative ${
            activeTab === "overview" ? "text-sky-400" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Áttekintés
          {activeTab === "overview" && (
            <motion.div layoutId="nexus-tab-indicator" className="absolute bottom-0 left-2 right-2 h-0.5 bg-sky-400 rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("packages")}
          className={`flex-1 py-2.5 text-center text-xs font-bold transition-all relative ${
            activeTab === "packages" ? "text-sky-400" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Adatjegyek
          {activeTab === "packages" && (
            <motion.div layoutId="nexus-tab-indicator" className="absolute bottom-0 left-2 right-2 h-0.5 bg-sky-400 rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("sim")}
          className={`flex-1 py-2.5 text-center text-xs font-bold transition-all relative ${
            activeTab === "sim" ? "text-sky-400" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          SIM & 5G
          {activeTab === "sim" && (
            <motion.div layoutId="nexus-tab-indicator" className="absolute bottom-0 left-2 right-2 h-0.5 bg-sky-400 rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("bills")}
          className={`flex-1 py-2.5 text-center text-xs font-bold transition-all relative ${
            activeTab === "bills" ? "text-sky-400" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Számlák
          {activeTab === "bills" && (
            <motion.div layoutId="nexus-tab-indicator" className="absolute bottom-0 left-2 right-2 h-0.5 bg-sky-400 rounded-full" />
          )}
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            {/* Realistic Simulation Mode Status Card */}
            <div className="rounded-2xl bg-gradient-to-r from-indigo-950/60 to-slate-900 border border-indigo-500/30 p-3 flex items-center justify-between shadow-lg">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-white">Hálózati Szimuláció</p>
                    <span
                      className={`rounded px-1.5 py-0.2 text-[9px] font-bold ${
                        realisticConnectivity
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-300"
                      }`}
                    >
                      {realisticConnectivity ? "Valósághű (Aktív)" : "Korlátlan Sandbox"}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {realisticConnectivity
                      ? "A repülőgép mód és adatkeret korlátozza a hívásokat és netet"
                      : "Minden hívás és internetes forgalom korlátlan"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRealisticConnectivity(!realisticConnectivity)}
                className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
                  realisticConnectivity ? "bg-indigo-500" : "bg-slate-700"
                }`}
              >
                <div
                  className={`h-5 w-5 rounded-full bg-white transition-transform ${
                    realisticConnectivity ? "translate-x-4" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* Active Subscription Card */}
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950 p-4 border border-sky-500/30 shadow-xl">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-sky-400" />
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Előfizetési Csomag</span>
                </div>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-400 border border-emerald-500/30">
                  Aktív
                </span>
              </div>

              <h2 className="text-lg font-black text-white">{simCard.planName || "Nexus Unlimited 5G Pro"}</h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Díj: <span className="font-semibold text-slate-200">${(simCard.monthlyCost || 9990).toLocaleString()}/hó</span> • Fordulónap: minden hónap 1.
              </p>

              {/* Data Gauge / Progress */}
              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-300">Felhasznált 5G Adatkeret</span>
                  <span className="font-mono font-bold text-sky-300">
                    {simCard.dataUsedGb.toFixed(1)} GB / {simCard.dataTotalGb} GB
                  </span>
                </div>

                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-800 p-0.5 border border-white/10">
                  <motion.div
                    className={`h-full rounded-full ${
                      dataPercent > 85 ? "bg-rose-500" : "bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-500"
                    }`}
                    initial={{ width: 0 }}
                    animate={{ width: `${dataPercent}%` }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                  />
                </div>

                <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
                  <span>Még elérhető: <strong className="text-emerald-400">{remainingDataGb.toFixed(1)} GB</strong></span>
                  <span>{100 - dataPercent}% maradt</span>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("packages")}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 py-2 text-xs font-bold text-white shadow-lg shadow-sky-500/25 active:scale-95 transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Adatbővítés</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("sim")}
                  className="flex items-center justify-center rounded-xl bg-slate-800 border border-white/10 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-slate-700 active:scale-95 transition"
                >
                  <Sliders className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Live 5G Speedtest Card */}
            <div className="rounded-3xl bg-slate-900/90 border border-white/10 p-4 shadow-lg">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Gauge className="h-4 w-4 text-sky-400" />
                  <h3 className="text-xs font-bold text-slate-200">Nexus 5G Sebességmérés</h3>
                </div>
                {speedResults && (
                  <span className="text-[10px] font-bold text-emerald-400">Kiváló Kapcsolat</span>
                )}
              </div>

              {isTestingSpeed ? (
                <div className="py-4 text-center space-y-3">
                  <div className="flex justify-center">
                    <RefreshCw className="h-8 w-8 text-sky-400 animate-spin" />
                  </div>
                  <p className="text-xs font-semibold text-sky-300">
                    Nexus szerverek tesztelése... {testProgress}%
                  </p>
                  <div className="h-1.5 w-48 mx-auto rounded-full bg-slate-800 overflow-hidden">
                    <div className="h-full bg-sky-500 transition-all duration-150" style={{ width: `${testProgress}%` }} />
                  </div>
                </div>
              ) : speedResults ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-2xl bg-slate-800/80 p-2.5 border border-white/5">
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        <ArrowDownRight className="h-3 w-3 text-emerald-400" />
                        <span>Letöltés</span>
                      </div>
                      <p className="text-lg font-black text-white mt-0.5">
                        {speedResults.download} <span className="text-[10px] font-normal text-slate-400">Mbps</span>
                      </p>
                    </div>

                    <div className="rounded-2xl bg-slate-800/80 p-2.5 border border-white/5">
                      <div className="flex items-center gap-1 text-[10px] text-slate-400">
                        <ArrowUpRight className="h-3 w-3 text-sky-400" />
                        <span>Feltöltés</span>
                      </div>
                      <p className="text-lg font-black text-white mt-0.5">
                        {speedResults.upload} <span className="text-[10px] font-normal text-slate-400">Mbps</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-between items-center px-1 text-[11px] text-slate-400">
                    <span>Ping: <strong className="text-slate-200">{speedResults.ping} ms</strong></span>
                    <span>Jitter: <strong className="text-slate-200">{speedResults.jitter} ms</strong></span>
                    <button
                      type="button"
                      onClick={startSpeedTest}
                      className="text-sky-400 hover:text-sky-300 font-bold underline"
                    >
                      Újramérés
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-2 flex items-center justify-between">
                  <div className="text-xs text-slate-400">
                    Mérd le a hálózatod valós sebességét a legközelebbi Nexus bázisállomáson.
                  </div>
                  <button
                    type="button"
                    onClick={startSpeedTest}
                    className="shrink-0 ml-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-sky-500/30 px-3 py-1.5 text-xs font-bold text-sky-300 active:scale-95 transition"
                  >
                    Mérés indítása
                  </button>
                </div>
              )}
            </div>

            {/* Included Plan Features */}
            <div className="rounded-3xl bg-slate-900/60 border border-white/10 p-4 space-y-2.5">
              <h3 className="text-xs font-bold text-slate-300">Csomagban foglalt szolgáltatások</h3>
              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Korlátlan belföldi beszélgetés és SMS minden hálózatba</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Nexus Ultra 5G hálózati hozzáférés (max 1 Gbit/s)</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>VoLTE HD Voice & Wi-Fi Calling díjmentesen</span>
                </div>
                <div className="flex items-center gap-2 text-slate-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>Nexus Cloud Backup és 25 GB EU Roaming keret</span>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {/* TAB 2: PACKAGES & DATA PASSES */}
        {activeTab === "packages" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="text-sm font-black text-white">Nexus Adatjegyek</h2>
                <p className="text-[11px] text-slate-400">Azonnali aktiválás a Nexus Bank számládról</p>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400">Egyenleged</span>
                <p className="text-xs font-bold text-emerald-400">${bankBalance.toLocaleString()}</p>
              </div>
            </div>

            {/* Pass 1: 5 GB */}
            <div className="rounded-2xl bg-slate-900 border border-white/10 p-3.5 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-black text-white">5 GB Extra 5G</span>
                  <span className="rounded bg-sky-500/20 px-1.5 py-0.2 text-[9px] font-bold text-sky-400">30 nap</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">Belföldi és EU roaming használatra</p>
                <p className="text-xs font-bold text-sky-300 mt-1">$1,490</p>
              </div>
              <button
                type="button"
                onClick={() => handleBuyData(5, 1490, "5 GB Extra 5G")}
                className="rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-md active:scale-95 transition"
              >
                Vásárlás
              </button>
            </div>

            {/* Pass 2: 15 GB */}
            <div className="rounded-2xl bg-slate-900 border border-sky-500/40 p-3.5 flex items-center justify-between relative overflow-hidden">
              <div className="absolute top-0 right-0 rounded-bl-xl bg-sky-500 px-2 py-0.5 text-[8.5px] font-black text-slate-950 uppercase">
                Legnépszerűbb
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-black text-white">15 GB Extra 5G</span>
                  <span className="rounded bg-sky-500/20 px-1.5 py-0.2 text-[9px] font-bold text-sky-400">30 nap</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">Kiemelt sebességű 5G adatjegy</p>
                <p className="text-xs font-bold text-sky-300 mt-1">$2,990</p>
              </div>
              <button
                type="button"
                onClick={() => handleBuyData(15, 2990, "15 GB Extra 5G")}
                className="rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-md active:scale-95 transition"
              >
                Vásárlás
              </button>
            </div>

            {/* Pass 3: 50 GB Maxi */}
            <div className="rounded-2xl bg-slate-900 border border-white/10 p-3.5 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-black text-white">50 GB Maxi Pass</span>
                  <span className="rounded bg-indigo-500/20 px-1.5 py-0.2 text-[9px] font-bold text-indigo-400">30 nap</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">Streameléshez és hotspot megosztáshoz</p>
                <p className="text-xs font-bold text-sky-300 mt-1">$5,990</p>
              </div>
              <button
                type="button"
                onClick={() => handleBuyData(50, 5990, "50 GB Maxi Pass")}
                className="rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-md active:scale-95 transition"
              >
                Vásárlás
              </button>
            </div>

            {/* Pass 4: Korlátlan Napijegy */}
            <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-sky-950 border border-amber-500/40 p-3.5 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-base font-black text-amber-300">Korlátlan 24h</span>
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.2 text-[9px] font-bold text-amber-400">24 óra</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">Korlátlan adatforgalom 1 teljes napig</p>
                <p className="text-xs font-bold text-amber-300 mt-1">$990</p>
              </div>
              <button
                type="button"
                onClick={() => handleBuyData(100, 990, "Korlátlan 24h Napijegy")}
                className="rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-md active:scale-95 transition"
              >
                Vásárlás
              </button>
            </div>
          </motion.div>
        )}

        {/* TAB 3: SIM & 5G HARDWARE SETTINGS */}
        {activeTab === "sim" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
            {/* SIM Details Card */}
            <div className="rounded-3xl bg-slate-900 border border-white/10 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Smartphone className="h-4 w-4 text-sky-400" />
                  <h3 className="text-xs font-bold text-white">Nexus SIM Kártya Információk</h3>
                </div>
                <span className="rounded-md bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-400">
                  {simCard.eSim ? "eSIM" : "Fizikai SIM (Nano)"}
                </span>
              </div>

              <div className="divide-y divide-white/5 text-xs">
                <div className="flex justify-between py-2">
                  <span className="text-slate-400">Szolgáltató</span>
                  <span className="font-semibold text-white">{carrierName}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-400">Telefonszám</span>
                  <span className="font-mono font-semibold text-sky-300">{displayPhone}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-400">SIM Sorozatszám (ICCID)</span>
                  <span className="font-mono text-slate-300 text-[11px]">{simCard.iccid}</span>
                </div>
                <div className="flex justify-between py-2 items-center">
                  <span className="text-slate-400">PUK Kód (Feloldáshoz)</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-amber-300">
                      {showPuk ? simCard.puk : "••••••••"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPuk(!showPuk)}
                      className="text-slate-400 hover:text-white"
                    >
                      {showPuk ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Network Technology & 5G Settings */}
            <div className="rounded-3xl bg-slate-900 border border-white/10 p-4 space-y-3">
              <h3 className="text-xs font-bold text-white flex items-center gap-2">
                <Globe className="h-4 w-4 text-blue-400" />
                Hálózati Mód & Technológiák
              </h3>

              <div className="space-y-2">
                <label className="text-[11px] text-slate-400 block">Előnyben részesített hálózati típus</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setNetworkMode("5g")}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${
                      networkMode === "5g"
                        ? "bg-sky-500 text-slate-950 border-sky-400 shadow-md"
                        : "bg-slate-800 text-slate-300 border-white/5"
                    }`}
                  >
                    5G Auto
                  </button>
                  <button
                    type="button"
                    onClick={() => setNetworkMode("lte")}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${
                      networkMode === "lte"
                        ? "bg-sky-500 text-slate-950 border-sky-400 shadow-md"
                        : "bg-slate-800 text-slate-300 border-white/5"
                    }`}
                  >
                    LTE / 4G
                  </button>
                  <button
                    type="button"
                    onClick={() => setNetworkMode("3g")}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${
                      networkMode === "3g"
                        ? "bg-sky-500 text-slate-950 border-sky-400 shadow-md"
                        : "bg-slate-800 text-slate-300 border-white/5"
                    }`}
                  >
                    3G Takarékos
                  </button>
                </div>
              </div>

              {/* Toggles */}
              <div className="divide-y divide-white/5 pt-1 text-xs">
                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-white">VoLTE HD Voice</p>
                    <p className="text-[10px] text-slate-400">Kristálytiszta hanghívások 4G/5G hálózaton</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVolteEnabled(!volteEnabled)}
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                      volteEnabled ? "bg-sky-500" : "bg-slate-700"
                    }`}
                  >
                    <div
                      className={`h-5 w-5 rounded-full bg-white transition-transform ${
                        volteEnabled ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-white">Wi-Fi Hanghívás (VoWiFi)</p>
                    <p className="text-[10px] text-slate-400">Hívásindítás és fogadás Wi-Fi hálózaton</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setVowifiEnabled(!vowifiEnabled)}
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                      vowifiEnabled ? "bg-sky-500" : "bg-slate-700"
                    }`}
                  >
                    <div
                      className={`h-5 w-5 rounded-full bg-white transition-transform ${
                        vowifiEnabled ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-semibold text-white">Adatroaming</p>
                    <p className="text-[10px] text-slate-400">Mobilinternet használata külföldön</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRoamingEnabled(!roamingEnabled)}
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                      roamingEnabled ? "bg-sky-500" : "bg-slate-700"
                    }`}
                  >
                    <div
                      className={`h-5 w-5 rounded-full bg-white transition-transform ${
                        roamingEnabled ? "translate-x-4" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* SIM Security & PIN */}
            <div className="rounded-3xl bg-slate-900 border border-white/10 p-4 space-y-3">
              <h3 className="text-xs font-bold text-white flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                SIM Biztonság
              </h3>

              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-white">SIM Kártya Zárolása (PIN)</p>
                  <p className="text-[10px] text-slate-400">Készülék bekapcsolásakor PIN kérés</p>
                </div>
                <button
                  type="button"
                  onClick={toggleSimPinLock}
                  className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                    simCard.isPinLocked ? "bg-emerald-500" : "bg-slate-700"
                  }`}
                >
                  <div
                    className={`h-5 w-5 rounded-full bg-white transition-transform ${
                      simCard.isPinLocked ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowPinModal(true)}
                className="w-full flex items-center justify-between rounded-xl bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 active:scale-95 transition"
              >
                <div className="flex items-center gap-2">
                  <Key className="h-3.5 w-3.5 text-sky-400" />
                  <span>SIM PIN-kód módosítása</span>
                </div>
                <ChevronRight className="h-4 w-4 text-slate-500" />
              </button>
            </div>
          </motion.div>
        )}

        {/* TAB 4: BILLS & INVOICES */}
        {activeTab === "bills" && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
            <div className="rounded-3xl bg-slate-900 border border-white/10 p-4 space-y-2">
              <span className="text-[10px] uppercase font-bold text-slate-400">Legutóbbi Havi Számla</span>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-lg font-black text-white">${(simCard.monthlyCost || 9990).toLocaleString()}</p>
                  <p className="text-[11px] text-slate-400">Nexus Unlimited 5G Havidíj</p>
                </div>
                <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-400 border border-emerald-500/30">
                  Rendezve ✓
                </span>
              </div>
            </div>

            <h3 className="text-xs font-bold text-slate-300 px-1 pt-2">Korábbi Számlatörténet</h3>

            <div className="space-y-2 text-xs">
              <div className="rounded-2xl bg-slate-900/80 border border-white/5 p-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-sky-500/20 text-sky-400">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-bold text-white">2026. Július Havi Számla</p>
                    <p className="text-[10px] text-slate-400">Nexus Mobile 5G Pro • Befizetve</p>
                  </div>
                </div>
                <p className="font-mono font-bold text-slate-200">${(simCard.monthlyCost || 9990).toLocaleString()}</p>
              </div>

              <div className="rounded-2xl bg-slate-900/80 border border-white/5 p-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="grid h-9 w-9 place-items-center rounded-xl bg-sky-500/20 text-sky-400">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="font-bold text-white">2026. Június Havi Számla</p>
                    <p className="text-[10px] text-slate-400">Nexus Mobile 5G Pro • Befizetve</p>
                  </div>
                </div>
                <p className="font-mono font-bold text-slate-200">${(simCard.monthlyCost || 9990).toLocaleString()}</p>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* PIN Change Modal */}
      <AnimatePresence>
        {showPinModal && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-md p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-xs rounded-3xl bg-slate-900 border border-sky-500/30 p-5 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Key className="h-4 w-4 text-sky-400" />
                  Új SIM PIN-kód
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPinModal(false)}
                  className="text-slate-400 hover:text-white text-xs"
                >
                  Mégse
                </button>
              </div>

              <p className="text-xs text-slate-400">
                Add meg az új 4 számjegyű SIM PIN-kódodat a SIM-kártya zárolásához.
              </p>

              <input
                type="password"
                maxLength={4}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ""))}
                placeholder="4 számjegy (pl. 1234)"
                className="w-full rounded-xl bg-slate-800 border border-white/10 px-3 py-2.5 text-center text-lg font-mono font-bold text-white tracking-widest outline-none focus:border-sky-500"
              />

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPinModal(false)}
                  className="flex-1 rounded-xl bg-slate-800 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700 transition"
                >
                  Mégse
                </button>
                <button
                  type="button"
                  onClick={handleSavePin}
                  className="flex-1 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 py-2 text-xs font-bold text-white shadow-md active:scale-95 transition"
                >
                  Mentés
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </AppScreen>
  );
}
