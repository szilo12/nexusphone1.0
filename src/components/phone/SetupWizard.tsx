import type React from "react";
import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Check,
  ChevronRight,
  Delete,
  Globe,
  Lock,
  Moon,
  Signal,
  Sun,
  User,
  Wifi,
  Sparkles,
} from "lucide-react";
import { usePhone, useSetupStore } from "@/phone/store";
import { PHONE_CONFIG } from "@/phone/config";
import { DEFAULT_LOCALE_LABELS, type Locale } from "@/phone/i18n/dictionaries";
import { FlagIcon } from "@/components/phone/FlagIcon";

const LOCALE_METAS: Record<string, { name: string; region: string }> = {
  hu: { name: "Magyar", region: "Magyarország" },
  en: { name: "English", region: "International" },
  de: { name: "Deutsch", region: "Deutschland" },
  es: { name: "Español", region: "España" },
  fr: { name: "Français", region: "France" },
  it: { name: "Italiano", region: "Italia" },
  pl: { name: "Polski", region: "Polska" },
  pt: { name: "Português", region: "Portugal / Brasil" },
  ro: { name: "Română", region: "România" },
  ru: { name: "Русский", region: "Россия" },
  tr: { name: "Türkçe", region: "Türkiye" },
  cs: { name: "Čeština", region: "Česká republika" },
  sk: { name: "Slovenčina", region: "Slovensko" },
};

const WIFI_NETWORKS = [
  { name: "Nexus_5G", strength: 4, secure: true },
  { name: "City_Public", strength: 3, secure: false },
  { name: "Vinewood_Guest", strength: 2, secure: true },
  { name: "Legion_Cafe", strength: 1, secure: true },
];

const HELLOS = ["Hello", "Szia", "Hola", "Bonjour", "Ciao", "Hallo", "Olá", "Cześć", "Salut", "Привет", "Merhaba", "Ahoj"];

type StepId = "boot" | "lang" | "sim" | "wifi" | "name" | "pin" | "theme" | "finish";
const STEPS: StepId[] = ["boot", "lang", "sim", "wifi", "name", "pin", "theme", "finish"];

export function SetupWizard() {
  const { locale, setLocale, setPinCode, dark, setDark, phoneNumber, lock, t } = usePhone();
  const { completeSetup } = useSetupStore();

  const c = {
    hello: t("hello") || "Hello",
    boot: t("boot") || "NexusPhone indítása…",
    start: t("start") || "Kezdés",
    next: t("next") || "Tovább",
    back: t("back") || "Vissza",
    skip: t("skip") || "Kihagyás",
    finish: t("finish") || "Befejezés",
    langTitle: t("langTitle") || "Válassz nyelvet",
    langSub: t("langSub") || "Ezt később bármikor módosíthatod a Beállításokban.",
    simTitle: t("simTitle") || "SIM kártya aktiválása",
    simSub: t("simSub") || "Csatlakozás a városi mobilhálózathoz…",
    simSearching: t("simSearching") || "Hálózat keresése",
    simFound: t("simFound") || "Hálózat megtalálva (Nexus 5G)",
    yourNumber: t("yourNumber") || "A telefonszámod",
    wifiTitle: t("wifiTitle") || "Wi-Fi hálózat",
    wifiSub: t("wifiSub") || "Válassz egy elérhető Wi-Fi hálózatot.",
    connected: t("connected") || "Csatlakozva",
    nameTitle: t("nameTitle") || "Hogy hívnak?",
    nameSub: t("nameSub") || "Ez a név jelenik meg a zárolási képernyőn.",
    namePlaceholder: t("namePlaceholder") || "Teljes név",
    pinTitle: t("pinTitle") || "Hozz létre egy PIN-kódot",
    pinSub: t("pinSub") || "4 számjegy a telefon feloldásához.",
    pinConfirmTitle: t("pinConfirmTitle") || "Erősítsd meg a PIN-kódot",
    pinMismatch: t("pinMismatch") || "A megadott PIN-kódok nem egyeznek meg",
    themeTitle: t("themeTitle") || "Megjelenés",
    themeSub: t("themeSub") || "Világos vagy sötét felületet szeretnél?",
    light: t("light") || "Világos",
    dark: t("dark") || "Sötét",
    finishTitle: t("finishTitle") || "Telefon beállítása",
    finishSub: t("finishSub") || "Adatok szinkronizálása és alkalmazások előkészítése…",
    readyTitle: t("readyTitle") || "Minden készen áll!",
    readySub: t("readySub") || "Jó szórakozást a NexusPhone használatához.",
    open: t("openPhone") || "Telefon megnyitása",
  };

  const [stepIndex, setStepIndex] = useState(0);
  const step = STEPS[stepIndex];
  const [helloIndex, setHelloIndex] = useState(0);
  const [simReady, setSimReady] = useState(false);
  const [wifi, setWifi] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [pinConfirm, setPinConfirm] = useState("");
  const [pinStage, setPinStage] = useState<"create" | "confirm">("create");
  const [pinError, setPinError] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);

  const goNext = () => setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  const goBack = () => setStepIndex((i) => Math.max(i - 1, 1));

  // körbeforgó üdvözlés a boot képernyőn
  useEffect(() => {
    if (step !== "boot") return;
    const id = setInterval(() => setHelloIndex((i) => (i + 1) % HELLOS.length), 1100);
    return () => clearInterval(id);
  }, [step]);

  // SIM keresés szimuláció
  useEffect(() => {
    if (step !== "sim") return;
    setSimReady(false);
    const id = setTimeout(() => setSimReady(true), 1900);
    return () => clearTimeout(id);
  }, [step]);

  // befejező folyamatjelző
  useEffect(() => {
    if (step !== "finish") return;
    setProgress(0);
    setDone(false);
    const id = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) {
          clearInterval(id);
          setDone(true);
          return 100;
        }
        return p + 4;
      });
    }, 55);
    return () => clearInterval(id);
  }, [step]);

  const handlePinDigit = (digit: string) => {
    setPinError(false);
    if (pinStage === "create") {
      const next = (pin + digit).slice(0, 4);
      setPin(next);
      if (next.length === 4) setTimeout(() => setPinStage("confirm"), 220);
    } else {
      const next = (pinConfirm + digit).slice(0, 4);
      setPinConfirm(next);
      if (next.length === 4) {
        setTimeout(() => {
          if (next === pin) {
            setPinCode(next);
            goNext();
          } else {
            setPinError(true);
            setPin("");
            setPinConfirm("");
            setPinStage("create");
          }
        }, 240);
      }
    }
  };

  const handlePinDelete = () => {
    setPinError(false);
    if (pinStage === "create") setPin((p) => p.slice(0, -1));
    else setPinConfirm((p) => p.slice(0, -1));
  };

  const finishSetup = () => {
    completeSetup(
      name.trim() ||
        PHONE_CONFIG.defaultOwnerName ||
        (locale === "en" ? "Citizen" : "Állampolgár"),
      pin,
    );
    lock();
  };

  const progressPct = useMemo(
    () => Math.round(((stepIndex + 1) / STEPS.length) * 100),
    [stepIndex],
  );

  return (
    <div className="absolute inset-0 z-[100] flex flex-col overflow-hidden bg-background text-foreground select-none">
      {/* háttér fények */}
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-16 h-64 w-64 rounded-full bg-app-blue/25 blur-3xl"
        animate={{ scale: [1, 1.25, 1], opacity: [0.5, 0.85, 0.5] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full bg-app-green/20 blur-3xl"
        animate={{ scale: [1.15, 1, 1.15], opacity: [0.4, 0.75, 0.4] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* folyamatsáv */}
      {step !== "boot" && (
        <div className="relative z-10 px-6 pt-10">
          <div className="h-1 w-full overflow-hidden rounded-full bg-foreground/10">
            <motion.div
              className="h-full rounded-full bg-app-blue"
              animate={{ width: `${progressPct}%` }}
              transition={{ type: "spring", stiffness: 160, damping: 24 }}
            />
          </div>
        </div>
      )}

      <div className="relative z-10 flex flex-1 flex-col overflow-hidden">
        <AnimatePresence mode="wait">
          <motion.div
            key={step + pinStage}
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -18, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="flex flex-1 flex-col overflow-y-auto px-6 py-6"
          >
            {step === "boot" && (
              <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
                <motion.div
                  className="flex h-20 w-20 items-center justify-center rounded-[26px] bg-app-blue/15 text-app-blue"
                  animate={{ scale: [1, 1.07, 1] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
                >
                  <Sparkles className="h-9 w-9" />
                </motion.div>
                <div className="h-14">
                  <AnimatePresence mode="wait">
                    <motion.h1
                      key={HELLOS[helloIndex]}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -14 }}
                      transition={{ duration: 0.35 }}
                      className="text-[40px] font-light tracking-tight"
                    >
                      {HELLOS[helloIndex]}
                    </motion.h1>
                  </AnimatePresence>
                </div>
                <p className="text-[13px] text-muted-foreground">{c.boot}</p>
              </div>
            )}

            {step === "lang" && (
              <StepShell icon={<Globe className="h-6 w-6" />} title={c.langTitle} sub={c.langSub}>
                <div className="flex flex-col gap-2 max-h-[350px] overflow-y-auto pr-1">
                  {PHONE_CONFIG.availableLocales.map((l: Locale) => {
                    const meta = LOCALE_METAS[l] ?? {
                      name: DEFAULT_LOCALE_LABELS[l] ?? l,
                      region: l.toUpperCase(),
                    };
                    return (
                      <OptionRow
                        key={l}
                        active={locale === l}
                        onClick={() => setLocale(l)}
                        title={meta.name}
                        subtitle={meta.region}
                        leading={<FlagIcon code={l} className="w-7 h-5 rounded-[4px] shadow-sm" />}
                      />
                    );
                  })}
                </div>
              </StepShell>
            )}

            {step === "sim" && (
              <StepShell icon={<Signal className="h-6 w-6" />} title={c.simTitle} sub={c.simSub}>
                <div className="flex flex-col items-center gap-5 py-6">
                  <motion.div
                    className="relative flex h-28 w-28 items-center justify-center rounded-full border border-app-blue/30"
                    animate={{ scale: simReady ? 1 : [1, 1.05, 1] }}
                    transition={{ duration: 1.4, repeat: simReady ? 0 : Infinity }}
                  >
                    {!simReady && (
                      <motion.span
                        className="absolute inset-0 rounded-full border-2 border-app-blue/40"
                        animate={{ scale: [1, 1.5], opacity: [0.7, 0] }}
                        transition={{ duration: 1.6, repeat: Infinity }}
                      />
                    )}
                    <div
                      className={`flex h-16 w-16 items-center justify-center rounded-full ${
                        simReady ? "bg-app-green/20 text-app-green" : "bg-app-blue/15 text-app-blue"
                      }`}
                    >
                      {simReady ? <Check className="h-7 w-7" /> : <Signal className="h-7 w-7" />}
                    </div>
                  </motion.div>
                  <p className="text-[13px] font-semibold">
                    {simReady ? c.simFound : `${c.simSearching}…`}
                  </p>
                  <AnimatePresence>
                    {simReady && (
                      <motion.div
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="w-full rounded-2xl border border-border/50 bg-card/70 p-4 text-center"
                      >
                        <div className="text-[11px] uppercase tracking-wider text-muted-foreground">
                          {c.yourNumber}
                        </div>
                        <div className="mt-1 text-[22px] font-bold tracking-tight">
                          {phoneNumber}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </StepShell>
            )}

            {step === "wifi" && (
              <StepShell icon={<Wifi className="h-6 w-6" />} title={c.wifiTitle} sub={c.wifiSub}>
                <div className="flex flex-col gap-2">
                  {WIFI_NETWORKS.map((net) => (
                    <OptionRow
                      key={net.name}
                      active={wifi === net.name}
                      onClick={() => setWifi(net.name)}
                      title={net.name}
                      subtitle={wifi === net.name ? c.connected : net.secure ? "WPA2" : "Open"}
                      leading={
                        <Wifi
                          className="h-5 w-5"
                          style={{ opacity: 0.35 + net.strength * 0.16 }}
                        />
                      }
                    />
                  ))}
                </div>
              </StepShell>
            )}

            {step === "name" && (
              <StepShell icon={<User className="h-6 w-6" />} title={c.nameTitle} sub={c.nameSub}>
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={c.namePlaceholder}
                  maxLength={28}
                  className="w-full rounded-2xl border border-border/60 bg-card/70 px-4 py-3.5 text-[16px] font-semibold outline-none transition-colors placeholder:font-normal placeholder:text-muted-foreground focus:border-app-blue"
                />
              </StepShell>
            )}

            {step === "pin" && (
              <StepShell
                icon={<Lock className="h-6 w-6" />}
                title={pinStage === "create" ? c.pinTitle : c.pinConfirmTitle}
                sub={pinError ? c.pinMismatch : c.pinSub}
                subTone={pinError ? "error" : "muted"}
              >
                <motion.div
                  animate={pinError ? { x: [0, -10, 10, -6, 6, 0] } : { x: 0 }}
                  transition={{ duration: 0.4 }}
                  className="mb-6 flex items-center justify-center gap-3"
                >
                  {[0, 1, 2, 3].map((i) => {
                    const value = pinStage === "create" ? pin : pinConfirm;
                    const filled = value.length > i;
                    return (
                      <motion.span
                        key={i}
                        animate={{ scale: filled ? 1.1 : 1 }}
                        className={`h-3.5 w-3.5 rounded-full transition-colors ${
                          pinError
                            ? "bg-app-red"
                            : filled
                              ? "bg-app-blue"
                              : "bg-foreground/15"
                        }`}
                      />
                    );
                  })}
                </motion.div>
                <div className="mx-auto grid w-full max-w-[260px] grid-cols-3 gap-3">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                    <KeypadKey key={d} onClick={() => handlePinDigit(d)}>
                      {d}
                    </KeypadKey>
                  ))}
                  <span />
                  <KeypadKey onClick={() => handlePinDigit("0")}>0</KeypadKey>
                  <KeypadKey onClick={handlePinDelete}>
                    <Delete className="h-5 w-5" />
                  </KeypadKey>
                </div>
              </StepShell>
            )}

            {step === "theme" && (
              <StepShell icon={<Sun className="h-6 w-6" />} title={c.themeTitle} sub={c.themeSub}>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { id: false, label: c.light, icon: <Sun className="h-5 w-5" /> },
                    { id: true, label: c.dark, icon: <Moon className="h-5 w-5" /> },
                  ].map((opt) => (
                    <button
                      key={String(opt.id)}
                      type="button"
                      onClick={() => setDark(opt.id)}
                      className={`flex flex-col items-center gap-3 rounded-3xl border p-5 transition-all active:scale-95 ${
                        dark === opt.id
                          ? "border-app-blue bg-app-blue/10 ring-2 ring-app-blue/40"
                          : "border-border/60 bg-card/60 hover:border-border"
                      }`}
                    >
                      <div
                        className={`flex h-16 w-11 items-center justify-center rounded-xl border border-border/40 ${
                          opt.id ? "bg-zinc-900 text-zinc-100" : "bg-white text-zinc-800"
                        }`}
                      >
                        {opt.icon}
                      </div>
                      <span className="text-[13px] font-semibold">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </StepShell>
            )}

            {step === "finish" && (
              <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
                <AnimatePresence mode="wait">
                  {!done ? (
                    <motion.div
                      key="loading"
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="flex flex-col items-center gap-5"
                    >
                      <motion.div
                        className="h-16 w-16 rounded-full border-4 border-app-blue/25 border-t-app-blue"
                        animate={{ rotate: 360 }}
                        transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
                      />
                      <div>
                        <h2 className="text-[20px] font-bold">{c.finishTitle}</h2>
                        <p className="mt-1 text-[13px] text-muted-foreground">{c.finishSub}</p>
                      </div>
                      <div className="h-1.5 w-48 overflow-hidden rounded-full bg-foreground/10">
                        <motion.div
                          className="h-full rounded-full bg-app-blue"
                          animate={{ width: `${progress}%` }}
                        />
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="done"
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: "spring", stiffness: 220, damping: 18 }}
                      className="flex flex-col items-center gap-5"
                    >
                      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-app-green/15 text-app-green">
                        <Check className="h-10 w-10" />
                      </div>
                      <div>
                        <h2 className="text-[22px] font-bold">{c.readyTitle}</h2>
                        <p className="mt-1 text-[13px] text-muted-foreground">{c.readySub}</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* alsó gombsor */}
        <div className="relative z-10 flex items-center gap-3 px-6 pb-6 pt-2">
          {stepIndex > 1 && step !== "finish" && (
            <button
              type="button"
              onClick={goBack}
              className="rounded-full px-4 py-3 text-[14px] font-semibold text-muted-foreground transition-colors hover:text-foreground active:scale-95"
            >
              {c.back}
            </button>
          )}
          <div className="flex-1" />
          {step === "boot" && (
            <PrimaryButton onClick={goNext}>{c.start}</PrimaryButton>
          )}
          {step === "lang" && <PrimaryButton onClick={goNext}>{c.next}</PrimaryButton>}
          {step === "sim" && (
            <PrimaryButton onClick={goNext} disabled={!simReady}>
              {c.next}
            </PrimaryButton>
          )}
          {step === "wifi" && (
            <PrimaryButton onClick={goNext}>{wifi ? c.next : c.skip}</PrimaryButton>
          )}
          {step === "name" && (
            <PrimaryButton onClick={goNext} disabled={name.trim().length < 2}>
              {c.next}
            </PrimaryButton>
          )}
          {step === "theme" && <PrimaryButton onClick={goNext}>{c.next}</PrimaryButton>}
          {step === "finish" && done && (
            <PrimaryButton onClick={finishSetup}>{c.open}</PrimaryButton>
          )}
        </div>
      </div>
    </div>
  );
}

function StepShell({
  icon,
  title,
  sub,
  subTone = "muted",
  children,
}: {
  icon: React.ReactNode;
  title: string;
  sub: string;
  subTone?: "muted" | "error";
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="mb-6 mt-2">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-app-blue/15 text-app-blue">
          {icon}
        </div>
        <h2 className="text-[24px] font-bold leading-tight tracking-tight">{title}</h2>
        <p
          className={`mt-1.5 text-[13px] ${
            subTone === "error" ? "font-semibold text-app-red" : "text-muted-foreground"
          }`}
        >
          {sub}
        </p>
      </div>
      {children}
    </div>
  );
}

function OptionRow({
  active,
  onClick,
  title,
  subtitle,
  leading,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  subtitle?: string;
  leading?: React.ReactNode;
  key?: React.Key;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-all active:scale-[0.98] ${
        active
          ? "border-app-blue bg-app-blue/10 ring-2 ring-app-blue/30"
          : "border-border/60 bg-card/60 hover:border-border"
      }`}
    >
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-muted/70 text-foreground/80">
        {leading}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-semibold">{title}</div>
        {subtitle && (
          <div className="truncate text-[11px] text-muted-foreground">{subtitle}</div>
        )}
      </div>
      {active ? (
        <Check className="h-4.5 w-4.5 text-app-blue" />
      ) : (
        <ChevronRight className="h-4 w-4 text-muted-foreground/60" />
      )}
    </button>
  );
}

function KeypadKey({ onClick, children }: { onClick: () => void; children: React.ReactNode; key?: React.Key }) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.9 }}
      className="flex h-14 items-center justify-center rounded-full bg-muted/70 text-[20px] font-semibold text-foreground transition-colors hover:bg-muted"
    >
      {children}
    </motion.button>
  );
}

function PrimaryButton({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: disabled ? 1 : 0.96 }}
      className="flex items-center gap-2 rounded-full bg-app-blue px-7 py-3.5 text-[15px] font-bold text-white shadow-lg shadow-app-blue/25 transition-opacity disabled:opacity-40"
    >
      {children}
      <ChevronRight className="h-4 w-4" />
    </motion.button>
  );
}
