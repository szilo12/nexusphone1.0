import { useEffect, useMemo, useState } from "react";
import { CarTaxiFront, ChevronDown, MapPinned, Music4, Package, PhoneCall, TimerReset } from "lucide-react";
import { getFrame } from "@/phone/frames";
import { useLiveActivitiesStore, type LiveActivity } from "@/phone/stores/liveActivitiesStore";
import { useSettingsStore } from "@/phone/stores/settingsStore";
import { usePhoneCoreStore } from "@/phone/stores/phoneCoreStore";

const pad = (value: number) => value.toString().padStart(2, "0");

function formatSeconds(value: number) {
  const safe = Math.max(0, Math.floor(value));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

function iconFor(activity: LiveActivity) {
  switch (activity.type) {
    case "call": return PhoneCall;
    case "music": return Music4;
    case "taxi": return CarTaxiFront;
    case "gps": return MapPinned;
    case "order": return Package;
    case "stopwatch": return TimerReset;
  }
}

function accentFor(activity: LiveActivity) {
  switch (activity.type) {
    case "call": return "from-emerald-500 to-green-400";
    case "music": return "from-fuchsia-500 to-violet-500";
    case "taxi": return "from-amber-400 to-orange-500";
    case "gps": return "from-sky-500 to-cyan-400";
    case "order": return "from-indigo-500 to-blue-500";
    case "stopwatch": return "from-rose-500 to-pink-500";
  }
}

export function DynamicIsland() {
  const { activities } = useLiveActivitiesStore();
  const { t, frameId } = useSettingsStore();
  const { openApp } = usePhoneCoreStore();
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(Date.now());

  const frame = getFrame(frameId);
  const topOffset = frame.notch === "dynamic-island" ? 42 : 26;
  const compactWidth = frame.notch === "dynamic-island" ? Math.min(frame.width - 38, 252) : Math.min(frame.width - 34, 236);
  const expandedWidth = Math.min(frame.width - 22, 342);

  useEffect(() => {
    if (!activities.length) {
      setExpanded(false);
      return;
    }
    const interval = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(interval);
  }, [activities.length]);

  const visible = useMemo(() => activities.slice(0, 6), [activities]);
  const primary = visible[0];
  const secondary = visible[1];

  const defaultTitle = (activity: LiveActivity) => {
    const key = {
      call: "liveActivityCall",
      music: "liveActivityMusic",
      taxi: "liveActivityTaxi",
      gps: "liveActivityGps",
      order: "liveActivityOrder",
      stopwatch: "liveActivityStopwatch",
    }[activity.type];
    return t(key);
  };

  const translatedStatus = (activity: LiveActivity) => {
    const statusKey: Record<string, string> = {
      incoming: "liveStatusIncoming",
      dialing: "liveStatusDialing",
      active: "liveStatusActive",
      playing: "liveStatusPlaying",
      paused: "liveStatusPaused",
      arriving: "liveStatusArriving",
      enroute: "liveStatusEnRoute",
      preparing: "liveStatusPreparing",
      ready: "liveStatusReady",
      running: "liveStatusRunning",
    };
    return activity.status && statusKey[activity.status] ? t(statusKey[activity.status]) : activity.status || "";
  };

  const timerText = (activity: LiveActivity) => {
    if (activity.type === "call") {
      if (activity.status !== "active" || !activity.startedAt) return translatedStatus(activity);
      return formatSeconds((now - activity.startedAt) / 1000);
    }
    if (activity.type === "stopwatch") {
      const elapsedBase = Number(activity.payload?.elapsedMs || 0);
      if (activity.status === "running" && activity.startedAt) {
        return formatSeconds((elapsedBase + (now - activity.startedAt)) / 1000);
      }
      return formatSeconds(elapsedBase / 1000);
    }
    if (activity.endsAt) return formatSeconds(Math.max(0, (activity.endsAt - now) / 1000));
    if (typeof activity.etaSeconds === "number") return formatSeconds(activity.etaSeconds);
    return translatedStatus(activity);
  };

  const subtitleFor = (activity: LiveActivity) => {
    if (activity.subtitle) return activity.subtitle;
    switch (activity.type) {
      case "call": return activity.payload?.number || translatedStatus(activity) || t("liveStatusActive");
      case "music": return activity.payload?.artist || translatedStatus(activity) || t("liveStatusPlaying");
      case "taxi": return t("liveTaxiDefaultSubtitle");
      case "gps": {
        const distance = Number(activity.payload?.distanceMeters || 0);
        if (distance > 0) {
          const formatted = distance >= 1000 ? `${(distance / 1000).toFixed(1)} km` : `${Math.round(distance)} m`;
          return t("liveGpsDistance", { distance: formatted });
        }
        return t("liveGpsDefaultSubtitle");
      }
      case "order": return t("liveOrderDefaultSubtitle");
      case "stopwatch": return translatedStatus(activity) || t("liveStatusRunning");
    }
  };

  const openActivity = (activity: LiveActivity) => {
    if (activity.type === "call") {
      window.dispatchEvent(new CustomEvent("nexus-phone:call-overlay:restore"));
      setExpanded(false);
      return;
    }
    const target = activity.payload?.openApp || {
      music: "music",
      gps: "maps",
      taxi: "maps",
      order: "messages",
      stopwatch: "clock",
    }[activity.type];
    if (target) openApp(target, activity.payload?.openPayload);
    setExpanded(false);
  };

  if (!primary) return null;

  const PrimaryIcon = iconFor(primary);
  const SecondaryIcon = secondary ? iconFor(secondary) : null;
  const hiddenCount = Math.max(0, visible.length - 2);

  return (
    <div className="absolute left-1/2 z-[65] -translate-x-1/2" style={{ top: topOffset }}>
      <div className="flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="overflow-hidden rounded-[26px] border border-black/5 bg-white/92 text-left shadow-[0_14px_34px_rgba(15,23,42,0.18)] ring-1 ring-white/60 backdrop-blur-2xl transition active:scale-[0.985]"
          style={{ width: compactWidth }}
        >
          <div className="flex items-center gap-2 px-2.5 py-2">
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-[16px] bg-gradient-to-br ${accentFor(primary)} text-white shadow-lg`}>
              <PrimaryIcon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11px] font-black leading-tight text-slate-900">{primary.title || defaultTitle(primary)}</span>
              <span className="mt-0.5 block truncate text-[9.5px] font-medium leading-tight text-slate-500">{subtitleFor(primary)}</span>
            </span>
            <span className="shrink-0 text-[10px] font-black tabular-nums text-slate-700">{timerText(primary)}</span>
            {secondary && SecondaryIcon ? (
              <span className="flex h-8 max-w-[92px] items-center gap-1 rounded-full bg-slate-100 px-2 text-slate-700">
                <SecondaryIcon className="h-3 w-3 shrink-0" />
                <span className="truncate text-[8.5px] font-bold">{timerText(secondary) || secondary.title || defaultTitle(secondary)}</span>
                {hiddenCount > 0 ? <span className="rounded-full bg-slate-200 px-1 text-[8px] font-black">+{hiddenCount}</span> : null}
              </span>
            ) : null}
            <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </div>
          {typeof primary.progress === "number" ? (
            <span className="block h-[3px] w-full bg-slate-100">
              <span className={`block h-full rounded-r-full bg-gradient-to-r ${accentFor(primary)}`} style={{ width: `${Math.max(2, Math.round(primary.progress * 100))}%` }} />
            </span>
          ) : null}
        </button>

        {expanded ? (
          <div
            className="overflow-hidden rounded-[30px] border border-black/5 bg-white/95 p-3 shadow-[0_24px_54px_rgba(15,23,42,0.2)] ring-1 ring-white/60 backdrop-blur-2xl"
            style={{ width: expandedWidth }}
          >
            <div className="mb-2 flex items-center justify-between px-1">
              <div>
                <p className="text-[12px] font-black text-slate-900">{t("liveActivitiesTitle")}</p>
                <p className="text-[9.5px] text-slate-500">{t("liveActivitiesSubtitle")}</p>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-[9px] font-bold text-slate-600">{t("liveActivitiesActiveCount", { count: visible.length })}</span>
            </div>

            <div className="space-y-2">
              {visible.map((activity) => {
                const Icon = iconFor(activity);
                const relative = timerText(activity);
                return (
                  <button
                    key={activity.id}
                    type="button"
                    onClick={() => openActivity(activity)}
                    className="block w-full rounded-[22px] bg-slate-50 p-3 text-left ring-1 ring-black/[0.04] transition active:scale-[0.99]"
                  >
                    <div className="flex items-center gap-3">
                      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-[18px] bg-gradient-to-br ${accentFor(activity)} text-white shadow-lg`}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-3">
                          <span className="truncate text-[11.5px] font-bold text-slate-900">{activity.title || defaultTitle(activity)}</span>
                          <span className="shrink-0 text-[9.5px] font-bold tabular-nums text-slate-500">{relative}</span>
                        </span>
                        <span className="mt-1 block truncate text-[9.5px] text-slate-500">{subtitleFor(activity)}</span>
                      </span>
                    </div>
                    {typeof activity.progress === "number" ? (
                      <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-slate-200">
                        <span className={`block h-full rounded-full bg-gradient-to-r ${accentFor(activity)}`} style={{ width: `${Math.max(2, Math.round(activity.progress * 100))}%` }} />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
