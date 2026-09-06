import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlarmClock,
  Globe2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  TimerReset,
  Trash2,
} from "lucide-react";
import { AppScreen } from "../AppScreen";
import { useClockStore, useSettingsStore } from "@/phone/store";

type ClockTab = "world" | "alarms" | "stopwatch" | "timer";

const WORLD_CITY_OPTIONS = [
  { label: "Budapest", zone: "Europe/Budapest" },
  { label: "London", zone: "Europe/London" },
  { label: "Los Angeles", zone: "America/Los_Angeles" },
  { label: "New York", zone: "America/New_York" },
  { label: "São Paulo", zone: "America/Sao_Paulo" },
  { label: "Dubai", zone: "Asia/Dubai" },
  { label: "Tokyo", zone: "Asia/Tokyo" },
  { label: "Shanghai", zone: "Asia/Shanghai" },
  { label: "Sydney", zone: "Australia/Sydney" },
];

const WEEK_KEYS = ["clockWeekSun", "clockWeekMon", "clockWeekTue", "clockWeekWed", "clockWeekThu", "clockWeekFri", "clockWeekSat"] as const;
const QUICK_TIMER_PRESETS = [60, 300, 600, 900, 1800, 3600];
const pad = (value: number) => value.toString().padStart(2, "0");

function formatStopwatch(ms: number) {
  const centiseconds = Math.floor(ms / 10);
  const cs = centiseconds % 100;
  const totalSec = Math.floor(centiseconds / 100);
  const sec = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const min = totalMin % 60;
  const hours = Math.floor(totalMin / 60);
  return hours > 0 ? `${pad(hours)}:${pad(min)}:${pad(sec)}.${pad(cs)}` : `${pad(min)}:${pad(sec)}.${pad(cs)}`;
}

function formatCountdown(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

function toTimerParts(totalSeconds: number) {
  const safe = Math.max(0, Math.floor(totalSeconds));
  return {
    hours: Math.min(23, Math.floor(safe / 3600)),
    minutes: Math.min(59, Math.floor((safe % 3600) / 60)),
    seconds: Math.min(59, safe % 60),
  };
}

function dayDiff(now: Date, zone: string) {
  const localeDate = new Date(now.toLocaleString("en-US", { timeZone: zone }));
  const localStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const zoneStart = new Date(localeDate.getFullYear(), localeDate.getMonth(), localeDate.getDate()).getTime();
  const diff = Math.round((zoneStart - localStart) / 86400000);
  if (diff === 1) return "+1";
  if (diff === -1) return "-1";
  return "0";
}

function nextAlarmPreview(alarms: ReturnType<typeof useClockStore>["alarms"]) {
  const enabled = alarms.filter((alarm) => alarm.enabled);
  if (!enabled.length) return null;

  const now = new Date();
  let best: Date | null = null;

  for (const alarm of enabled) {
    for (let offset = 0; offset < 8; offset += 1) {
      const candidate = new Date(now);
      candidate.setDate(now.getDate() + offset);
      candidate.setHours(alarm.hour, alarm.minute, 0, 0);
      if (candidate.getTime() <= now.getTime()) continue;
      if (alarm.repeatDays.length > 0 && !alarm.repeatDays.includes(candidate.getDay())) continue;
      best = !best || candidate.getTime() < best.getTime() ? candidate : best;
      break;
    }
  }

  return best;
}

function formatRelativeAlarm(date: Date, locale: string, todayLabel: string, tomorrowLabel: string) {
  const now = new Date();
  const diffDays = Math.floor((new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000);
  const timeText = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(date);
  if (diffDays === 0) return `${todayLabel} • ${timeText}`;
  if (diffDays === 1) return `${tomorrowLabel} • ${timeText}`;
  return `${new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric" }).format(date)} • ${timeText}`;
}

function CircularButton({
  onClick,
  tone,
  children,
  disabled,
}: {
  onClick: () => void;
  tone: "neutral" | "green" | "orange";
  children: ReactNode;
  disabled?: boolean;
}) {
  const toneClass = tone === "green"
    ? "bg-emerald-500/20 text-emerald-300 ring-emerald-400/35"
    : tone === "orange"
      ? "bg-orange-500/20 text-orange-300 ring-orange-400/35"
      : "bg-white/10 text-white/80 ring-white/10";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`grid h-20 w-20 place-items-center rounded-full ring-1 transition active:scale-95 disabled:opacity-35 ${toneClass}`}
    >
      <span className="text-[12px] font-bold">{children}</span>
    </button>
  );
}

export function ClockApp({ onBack }: { onBack: () => void }) {
  const { t, locale } = useSettingsStore();
  const clock = useClockStore();
  const [tab, setTab] = useState<ClockTab>("alarms");
  const [city, setCity] = useState("Europe/London");
  const [expandedAlarmId, setExpandedAlarmId] = useState<string | null>(null);
  const [timerParts, setTimerParts] = useState(() => toTimerParts(clock.timer.durationSec));

  useEffect(() => {
    if (!clock.timer.running) setTimerParts(toTimerParts(clock.timer.durationSec));
  }, [clock.timer.durationSec, clock.timer.running]);

  const tabItems = [
    { id: "world" as const, label: t("clockWorldClock"), icon: Globe2 },
    { id: "alarms" as const, label: t("clockAlarms"), icon: AlarmClock },
    { id: "stopwatch" as const, label: t("clockStopwatch"), icon: TimerReset },
    { id: "timer" as const, label: t("clockTimer"), icon: Timer },
  ];

  const nextAlarm = useMemo(() => nextAlarmPreview(clock.alarms), [clock.alarms]);
  const nowDate = new Date(clock.now);

  const applyTimerParts = (next: { hours: number; minutes: number; seconds: number }) => {
    const normalized = {
      hours: Math.max(0, Math.min(23, Math.floor(next.hours || 0))),
      minutes: Math.max(0, Math.min(59, Math.floor(next.minutes || 0))),
      seconds: Math.max(0, Math.min(59, Math.floor(next.seconds || 0))),
    };
    setTimerParts(normalized);
    const total = Math.max(1, normalized.hours * 3600 + normalized.minutes * 60 + normalized.seconds);
    clock.setTimerDuration(total);
  };

  return (
    <AppScreen
      title={t("clock") || "Óra"}
      onBack={onBack}
      right={tab === "alarms" ? (
        <button
          type="button"
          onClick={() => {
            clock.addAlarm();
            setExpandedAlarmId(null);
          }}
          className="grid h-10 w-10 place-items-center rounded-full bg-card shadow-[var(--shadow-icon)] active:scale-95"
        >
          <Plus className="h-5 w-5" />
        </button>
      ) : undefined}
      className="bg-[linear-gradient(180deg,rgba(248,250,252,1)_0%,rgba(241,245,249,0.9)_45%,rgba(248,250,252,1)_100%)]"
    >
      <div className="px-4 pb-4 pt-1">
        <div className="rounded-[30px] bg-[linear-gradient(135deg,rgba(17,24,39,0.98)_0%,rgba(30,41,59,0.94)_52%,rgba(59,130,246,0.78)_100%)] p-4 text-white shadow-[0_20px_45px_rgba(15,23,42,0.25)]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/60">{t("clock")}</p>
              <p className="mt-2 text-[42px] font-black leading-none tracking-[-0.05em] tabular-nums">
                {new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }).format(nowDate)}
              </p>
              <p className="mt-1 text-[12px] text-white/70 capitalize">
                {new Intl.DateTimeFormat(locale, { weekday: "long", month: "long", day: "numeric" }).format(nowDate)}
              </p>
            </div>
            <div className="min-w-[124px] rounded-[22px] bg-white/8 px-3 py-2 backdrop-blur-md">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/55">{t("clockAlarms")}</p>
              <p className="mt-1 text-[12px] font-semibold text-white">{nextAlarm ? formatRelativeAlarm(nextAlarm, locale, t("today"), t("tomorrow")) : t("clockNoAlarms")}</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2 rounded-[24px] bg-black/18 p-1.5 backdrop-blur-md">
            {tabItems.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex flex-col items-center gap-1 rounded-[18px] px-2 py-2 text-[10px] font-bold transition ${tab === id ? "bg-white text-slate-950 shadow-lg" : "text-white/72"}`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {tab === "world" && (
        <div className="space-y-3 px-4 pb-6">
          <div className="rounded-[28px] bg-white/80 p-4 shadow-[0_10px_24px_rgba(15,23,42,0.06)] ring-1 ring-black/5 backdrop-blur-md">
            <div className="flex items-center gap-2">
              <select
                value={city}
                onChange={(event) => setCity(event.target.value)}
                className="min-w-0 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-[12px] font-semibold text-slate-800"
              >
                {WORLD_CITY_OPTIONS.map((option) => (
                  <option key={option.zone} value={option.zone}>{option.label}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => clock.addWorldClock(city)}
                className="grid h-12 w-12 place-items-center rounded-2xl bg-slate-950 text-white shadow-lg active:scale-95"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {clock.worldClocks.map((zone) => {
              const cityName = WORLD_CITY_OPTIONS.find((item) => item.zone === zone)?.label || zone;
              const zoneDate = new Date(nowDate.toLocaleString("en-US", { timeZone: zone }));
              const dayShift = dayDiff(nowDate, zone);
              return (
                <div key={zone} className="rounded-[30px] bg-white/82 p-4 shadow-[0_10px_24px_rgba(15,23,42,0.06)] ring-1 ring-black/5 backdrop-blur-md">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[20px] font-black text-slate-900">{new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: zone }).format(nowDate)}</p>
                      <p className="mt-1 text-[12px] font-semibold text-slate-800">{cityName}</p>
                      <p className="text-[11px] text-slate-500">
                        {new Intl.DateTimeFormat(locale, { weekday: "long", month: "short", day: "numeric", timeZone: zone }).format(zoneDate)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600">{dayShift === "0" ? t("clockSameDay") : t("clockDayOffset", { offset: dayShift })}</span>
                      <button type="button" onClick={() => clock.removeWorldClock(zone)} className="rounded-full bg-red-50 p-2 text-red-500 active:scale-95"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "alarms" && (
        <div className="space-y-3 px-4 pb-6">
          {clock.alarms.length === 0 && <p className="py-10 text-center text-[12px] text-muted-foreground">{t("clockNoAlarms")}</p>}
          {clock.alarms.map((alarm) => {
            const expanded = expandedAlarmId === alarm.id;
            return (
              <div key={alarm.id} className="overflow-hidden rounded-[30px] bg-white/84 shadow-[0_10px_24px_rgba(15,23,42,0.06)] ring-1 ring-black/5 backdrop-blur-md">
                <div className="flex items-center justify-between gap-3 px-4 py-4">
                  <button
                    type="button"
                    onClick={() => setExpandedAlarmId(expanded ? null : alarm.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className={`text-[38px] font-black leading-none tracking-[-0.05em] tabular-nums ${alarm.enabled ? "text-slate-950" : "text-slate-400"}`}>
                      {pad(alarm.hour)}:{pad(alarm.minute)}
                    </p>
                    <p className="mt-1 truncate text-[12px] font-semibold text-slate-600">
                      {alarm.label.trim() || t("clockOnce")} • {alarm.repeatDays.length ? alarm.repeatDays.map((day) => t(WEEK_KEYS[day])).join(" ") : t("clockOnce")}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => clock.updateAlarm(alarm.id, { enabled: !alarm.enabled })}
                    className={`relative h-8 w-14 shrink-0 rounded-full transition ${alarm.enabled ? "bg-emerald-500" : "bg-slate-300"}`}
                  >
                    <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition ${alarm.enabled ? "left-7" : "left-1"}`} />
                  </button>
                </div>

                {expanded ? (
                  <div className="border-t border-slate-100 px-4 pb-4 pt-3">
                    <div className="grid grid-cols-2 gap-3">
                      <label className="rounded-2xl bg-slate-50 p-3">
                        <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">{t("clockTimeLabel")}</span>
                        <input
                          type="time"
                          value={`${pad(alarm.hour)}:${pad(alarm.minute)}`}
                          onChange={(event) => {
                            const [hour, minute] = event.target.value.split(":").map(Number);
                            clock.updateAlarm(alarm.id, { hour, minute });
                          }}
                          className="w-full bg-transparent text-[17px] font-black text-slate-900 outline-none"
                        />
                      </label>
                      <label className="rounded-2xl bg-slate-50 p-3">
                        <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">{t("clockRepeat")}</span>
                        <span className="text-[13px] font-semibold text-slate-700">{alarm.repeatDays.length ? t("clockDaysSelected", { count: alarm.repeatDays.length }) : t("clockOnce")}</span>
                      </label>
                    </div>

                    <label className="mt-3 block rounded-2xl bg-slate-50 p-3">
                      <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">{t("clockLabelPlaceholder")}</span>
                      <input
                        value={alarm.label}
                        onChange={(event) => clock.updateAlarm(alarm.id, { label: event.target.value })}
                        placeholder={t("clockLabelPlaceholder")}
                        className="w-full bg-transparent text-[14px] font-semibold text-slate-900 outline-none"
                      />
                    </label>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {WEEK_KEYS.map((key, index) => {
                        const active = alarm.repeatDays.includes(index);
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => clock.updateAlarm(alarm.id, {
                              repeatDays: active
                                ? alarm.repeatDays.filter((day) => day !== index)
                                : [...alarm.repeatDays, index].sort((a, b) => a - b),
                            })}
                            className={`rounded-full px-3 py-2 text-[11px] font-bold transition ${active ? "bg-slate-950 text-white" : "bg-slate-100 text-slate-600"}`}
                          >
                            {t(key)}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-4 flex justify-end">
                      <button type="button" onClick={() => clock.removeAlarm(alarm.id)} className="flex items-center gap-1 rounded-full bg-red-50 px-3 py-2 text-[12px] font-bold text-red-500 active:scale-95"><Trash2 className="h-3.5 w-3.5" /> {t("delete")}</button>
                    </div>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {tab === "stopwatch" && (
        <div className="space-y-4 px-4 pb-6">
          <div className="overflow-hidden rounded-[34px] bg-[linear-gradient(180deg,#0f172a_0%,#111827_55%,#1e293b_100%)] p-5 text-white shadow-[0_22px_40px_rgba(15,23,42,0.28)]">
            <p className="text-center text-[11px] font-bold uppercase tracking-[0.2em] text-white/40">{t("clockStopwatch")}</p>
            <p className="mt-3 text-center text-[54px] font-black tracking-[-0.06em] tabular-nums">{formatStopwatch(clock.stopwatchElapsed)}</p>
            <div className="mt-7 flex items-center justify-between px-2">
              <CircularButton onClick={clock.stopwatch.running ? clock.lapStopwatch : clock.resetStopwatch} tone="neutral" disabled={!clock.stopwatch.running && clock.stopwatchElapsed <= 0}>
                {clock.stopwatch.running ? t("clockLap") : t("clockReset")}
              </CircularButton>
              <CircularButton onClick={clock.toggleStopwatch} tone={clock.stopwatch.running ? "orange" : "green"}>
                <span className="flex items-center gap-1.5">
                  {clock.stopwatch.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {clock.stopwatch.running ? t("clockPause") : t("clockStart")}
                </span>
              </CircularButton>
            </div>
          </div>

          <div className="overflow-hidden rounded-[30px] bg-white/82 shadow-[0_10px_24px_rgba(15,23,42,0.06)] ring-1 ring-black/5 backdrop-blur-md">
            <div className="border-b border-slate-100 px-4 py-3">
              <p className="text-[13px] font-bold text-slate-900">{t("clockLaps")}</p>
            </div>
            <div className="max-h-[260px] overflow-y-auto">
              {clock.stopwatch.laps.length === 0 ? (
                <p className="px-4 py-6 text-[12px] text-slate-500">{t("clockNoLaps")}</p>
              ) : (
                clock.stopwatch.laps.map((lap, index) => (
                  <div key={`${lap}-${index}`} className="flex items-center justify-between border-b border-slate-100 px-4 py-3 last:border-b-0">
                    <span className="text-[12px] font-semibold text-slate-500">#{clock.stopwatch.laps.length - index}</span>
                    <span className="text-[14px] font-bold tabular-nums text-slate-900">{formatStopwatch(lap)}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "timer" && (
        <div className="space-y-4 px-4 pb-6">
          <div className="overflow-hidden rounded-[34px] bg-[linear-gradient(180deg,#0f172a_0%,#111827_55%,#1e293b_100%)] p-5 text-white shadow-[0_22px_40px_rgba(15,23,42,0.28)]">
            <p className="text-center text-[11px] font-bold uppercase tracking-[0.2em] text-white/40">{t("clockTimer")}</p>
            <p className="mt-3 text-center text-[58px] font-black tracking-[-0.07em] tabular-nums">{formatCountdown(clock.timerRemaining)}</p>

            <div className="mt-5 grid grid-cols-3 gap-3">
              {(["hours", "minutes", "seconds"] as const).map((part) => (
                <label key={part} className="rounded-[24px] bg-white/8 p-3 text-center ring-1 ring-white/10">
                  <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-white/40">{part.slice(0, 1)}</span>
                  <input
                    type="number"
                    min={0}
                    max={part === "hours" ? 23 : 59}
                    value={timerParts[part]}
                    onChange={(event) => applyTimerParts({ ...timerParts, [part]: Number(event.target.value) })}
                    disabled={clock.timer.running}
                    className="mt-2 w-full bg-transparent text-center text-[28px] font-black tabular-nums text-white outline-none disabled:opacity-40"
                  />
                </label>
              ))}
            </div>

            <input
              value={clock.timer.label}
              onChange={(event) => clock.setTimerLabel(event.target.value)}
              placeholder={t("clockLabelPlaceholder")}
              className="mt-4 w-full rounded-2xl bg-white/8 px-4 py-3 text-[13px] font-semibold text-white placeholder:text-white/35 outline-none ring-1 ring-white/10"
            />

            <div className="mt-4 flex items-center justify-between px-2">
              <CircularButton onClick={clock.resetTimer} tone="neutral">
                <span className="flex items-center gap-1.5"><RotateCcw className="h-4 w-4" />{t("clockReset")}</span>
              </CircularButton>
              <CircularButton onClick={clock.toggleTimer} tone={clock.timer.running ? "orange" : "green"}>
                <span className="flex items-center gap-1.5">
                  {clock.timer.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                  {clock.timer.running ? t("clockPause") : t("clockStart")}
                </span>
              </CircularButton>
            </div>
          </div>

          <div className="rounded-[30px] bg-white/82 p-4 shadow-[0_10px_24px_rgba(15,23,42,0.06)] ring-1 ring-black/5 backdrop-blur-md">
            <p className="mb-3 text-[12px] font-bold uppercase tracking-[0.16em] text-slate-500">{t("clockQuickPresets")}</p>
            <div className="grid grid-cols-3 gap-2">
              {QUICK_TIMER_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    clock.setTimerPreset(preset);
                    setTimerParts(toTimerParts(preset));
                  }}
                  className="rounded-2xl bg-slate-50 px-3 py-3 text-[12px] font-bold text-slate-700 active:scale-95"
                >
                  {preset >= 3600 ? `${Math.floor(preset / 3600)}h` : `${Math.floor(preset / 60)}m`}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppScreen>
  );
}
