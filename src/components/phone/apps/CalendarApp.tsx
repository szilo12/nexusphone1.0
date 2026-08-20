import { useEffect, useMemo, useState } from "react";
import {
  Bell,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Plus,
  Repeat2,
  Trash2,
  X,
} from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";

type Recurrence = "none" | "daily" | "weekly" | "monthly" | "yearly";

type CalendarEvent = {
  id: string;
  title: string;
  description: string;
  location: string;
  startAt: number;
  endAt?: number;
  allDay: boolean;
  color: string;
  reminderMinutes?: number | null;
  recurrence: Recurrence;
};

type CalendarStatePayload = { events?: CalendarEvent[] };

type EventDraft = {
  id?: string;
  title: string;
  description: string;
  location: string;
  date: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  color: string;
  reminderMinutes: string;
  recurrence: Recurrence;
};

const COLORS = ["#ef4444", "#f97316", "#f59e0b", "#22c55e", "#0ea5e9", "#6366f1", "#a855f7", "#ec4899"];
const WEEKDAYS = ["H", "K", "Sze", "Cs", "P", "Szo", "V"];
const MONTHS = ["január", "február", "március", "április", "május", "június", "július", "augusztus", "szeptember", "október", "november", "december"];

const pad = (n: number) => String(n).padStart(2, "0");
const dateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const timeKey = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
const sameDay = (a: Date, b: Date) => dateKey(a) === dateKey(b);
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysBetween = (a: Date, b: Date) => Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86400000);
const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

function occurrenceOn(event: CalendarEvent, day: Date) {
  const base = new Date(event.startAt);
  const diff = daysBetween(base, day);
  if (diff < 0) return false;
  if (event.recurrence === "none") return sameDay(base, day);
  if (event.recurrence === "daily") return true;
  if (event.recurrence === "weekly") return diff % 7 === 0;
  if (event.recurrence === "monthly") {
    return day.getDate() === Math.min(base.getDate(), daysInMonth(day.getFullYear(), day.getMonth()));
  }
  if (event.recurrence === "yearly") {
    return day.getMonth() === base.getMonth() && day.getDate() === Math.min(base.getDate(), daysInMonth(day.getFullYear(), day.getMonth()));
  }
  return false;
}

function emptyDraft(day: Date): EventDraft {
  const now = new Date();
  const roundedMinutes = Math.ceil(now.getMinutes() / 15) * 15;
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), now.getHours(), roundedMinutes, 0, 0);
  if (roundedMinutes >= 60) start.setHours(start.getHours() + 1, 0, 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  return {
    title: "",
    description: "",
    location: "",
    date: dateKey(day),
    startTime: timeKey(start),
    endTime: timeKey(end),
    allDay: false,
    color: COLORS[0],
    reminderMinutes: "15",
    recurrence: "none",
  };
}

function draftFromEvent(event: CalendarEvent): EventDraft {
  const start = new Date(event.startAt);
  const end = new Date(event.endAt ?? event.startAt + 3600000);
  return {
    id: event.id,
    title: event.title,
    description: event.description || "",
    location: event.location || "",
    date: dateKey(start),
    startTime: timeKey(start),
    endTime: timeKey(end),
    allDay: event.allDay,
    color: event.color || COLORS[0],
    reminderMinutes: event.reminderMinutes == null ? "none" : String(event.reminderMinutes),
    recurrence: event.recurrence || "none",
  };
}

function eventTimestamp(date: string, time: string, allDay: boolean) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = (allDay ? "00:00" : time || "00:00").split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0).getTime();
}

export function CalendarApp({ onBack }: { onBack: () => void }) {
  const { t, notify } = usePhone();
  const today = useMemo(() => new Date(), []);
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDay, setSelectedDay] = useState(() => startOfDay(today));
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(isFiveMEnv());
  const [draft, setDraft] = useState<EventDraft | null>(null);

  useNuiEvent<CalendarStatePayload>("calendar:state", (payload) => {
    setEvents(Array.isArray(payload?.events) ? payload.events : []);
    setLoading(false);
  });
  useNuiEvent<{ message?: string }>("calendar:error", (payload) => {
    notify({ appId: "calendar", title: "Naptár", body: payload?.message || "A művelet nem sikerült.", tile: "bg-app-red" });
  });

  useEffect(() => {
    if (isFiveMEnv()) void fetchNui("calendar:getState", {});
  }, []);

  const gridDays = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const mondayIndex = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - mondayIndex);
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return day;
    });
  }, [cursor]);

  const selectedEvents = useMemo(
    () => events.filter((event) => occurrenceOn(event, selectedDay)).sort((a, b) => a.startAt - b.startAt),
    [events, selectedDay]
  );

  const monthEventCount = useMemo(() => {
    return gridDays.reduce((count, day) => {
      if (day.getMonth() !== cursor.getMonth()) return count;
      return count + (events.some((event) => occurrenceOn(event, day)) ? 1 : 0);
    }, 0);
  }, [cursor, events, gridDays]);

  const saveDraft = () => {
    if (!draft || !draft.title.trim()) return;
    const startAt = eventTimestamp(draft.date, draft.startTime, draft.allDay);
    const endAt = draft.allDay ? startAt + 86399000 : eventTimestamp(draft.date, draft.endTime, false);
    const event: CalendarEvent = {
      id: draft.id || `dev-${Date.now()}`,
      title: draft.title.trim(),
      description: draft.description.trim(),
      location: draft.location.trim(),
      startAt,
      endAt: Math.max(startAt, endAt),
      allDay: draft.allDay,
      color: draft.color,
      reminderMinutes: draft.reminderMinutes === "none" ? null : Number(draft.reminderMinutes),
      recurrence: draft.recurrence,
    };

    if (isFiveMEnv()) {
      void fetchNui("calendar:saveEvent", event);
    } else {
      setEvents((current) => draft.id ? current.map((item) => item.id === draft.id ? event : item) : [...current, event]);
    }
    setDraft(null);
    notify({ appId: "calendar", title: draft.id ? "Esemény frissítve" : "Esemény létrehozva", body: event.title, tile: "bg-app-red" });
  };

  const deleteEvent = (id: string) => {
    if (isFiveMEnv()) void fetchNui("calendar:deleteEvent", { id });
    else setEvents((current) => current.filter((item) => item.id !== id));
    setDraft(null);
  };

  const moveMonth = (delta: number) => setCursor((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  const goToday = () => {
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDay(startOfDay(now));
  };

  return (
    <AppScreen title={t("calendar") || "Naptár"} onBack={onBack}>
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background">
        <div className="px-4 pt-3">
          <div className="rounded-[26px] bg-gradient-to-br from-rose-500 via-red-500 to-orange-500 p-4 text-white shadow-lg shadow-red-500/20">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-white/70">{today.toLocaleDateString("hu-HU", { weekday: "long" })}</p>
                <div className="mt-1 flex items-end gap-2">
                  <span className="text-[42px] font-black leading-none">{today.getDate()}</span>
                  <div className="pb-1">
                    <p className="text-[15px] font-bold capitalize">{MONTHS[today.getMonth()]}</p>
                    <p className="text-[10px] text-white/75">{events.filter((e) => occurrenceOn(e, today)).length} esemény ma</p>
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => setDraft(emptyDraft(selectedDay))} className="grid h-11 w-11 place-items-center rounded-2xl bg-white/18 ring-1 ring-white/20 backdrop-blur-xl active:scale-95">
                <Plus className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3 px-4">
          <div className="rounded-[24px] border border-border bg-card p-3 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
              <button type="button" onClick={() => moveMonth(-1)} className="grid h-8 w-8 place-items-center rounded-xl bg-muted"><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" onClick={goToday} className="text-center">
                <p className="text-[15px] font-black capitalize text-foreground">{MONTHS[cursor.getMonth()]} {cursor.getFullYear()}</p>
                <p className="text-[9px] text-muted-foreground">{monthEventCount} aktív nap • Ma</p>
              </button>
              <button type="button" onClick={() => moveMonth(1)} className="grid h-8 w-8 place-items-center rounded-xl bg-muted"><ChevronRight className="h-4 w-4" /></button>
            </div>

            <div className="grid grid-cols-7 text-center text-[9px] font-bold text-muted-foreground">
              {WEEKDAYS.map((day) => <span key={day} className="py-1">{day}</span>)}
            </div>
            <div className="grid grid-cols-7 gap-y-1">
              {gridDays.map((day) => {
                const inMonth = day.getMonth() === cursor.getMonth();
                const selected = sameDay(day, selectedDay);
                const isToday = sameDay(day, new Date());
                const dayEvents = events.filter((event) => occurrenceOn(event, day)).slice(0, 3);
                return (
                  <button key={dateKey(day)} type="button" onClick={() => setSelectedDay(startOfDay(day))} className={`relative mx-auto flex h-9 w-9 flex-col items-center justify-center rounded-xl text-[11px] font-bold transition ${selected ? "bg-foreground text-background shadow" : isToday ? "bg-app-red/10 text-app-red" : inMonth ? "text-foreground" : "text-muted-foreground/40"}`}>
                    {day.getDate()}
                    <span className="absolute bottom-1 flex gap-[2px]">
                      {dayEvents.map((event) => <i key={event.id} className="h-1 w-1 rounded-full" style={{ backgroundColor: selected ? "currentColor" : event.color }} />)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-4 pb-6 scrollbar-none">
          <div className="mb-2 flex items-center justify-between px-1">
            <div>
              <p className="text-[13px] font-black text-foreground">{selectedDay.toLocaleDateString("hu-HU", { month: "long", day: "numeric" })}</p>
              <p className="text-[9px] capitalize text-muted-foreground">{selectedDay.toLocaleDateString("hu-HU", { weekday: "long" })}</p>
            </div>
            <button type="button" onClick={() => setDraft(emptyDraft(selectedDay))} className="rounded-xl bg-app-red px-3 py-1.5 text-[10px] font-bold text-white">+ Új</button>
          </div>

          {loading ? (
            <div className="grid place-items-center py-10 text-[11px] text-muted-foreground">Naptár betöltése…</div>
          ) : selectedEvents.length === 0 ? (
            <button type="button" onClick={() => setDraft(emptyDraft(selectedDay))} className="flex w-full flex-col items-center rounded-[22px] border border-dashed border-border bg-card/50 py-8 text-muted-foreground">
              <CalendarDays className="mb-2 h-8 w-8 opacity-35" />
              <span className="text-[11px] font-semibold">Nincs esemény ezen a napon</span>
              <span className="mt-1 text-[9px]">Koppints új esemény létrehozásához</span>
            </button>
          ) : (
            <div className="space-y-2">
              {selectedEvents.map((event) => {
                const start = new Date(event.startAt);
                const end = event.endAt ? new Date(event.endAt) : null;
                return (
                  <button key={event.id} type="button" onClick={() => setDraft(draftFromEvent(event))} className="flex w-full gap-3 rounded-[20px] border border-border bg-card p-3 text-left shadow-sm active:scale-[.99]">
                    <span className="w-1 shrink-0 rounded-full" style={{ backgroundColor: event.color }} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate text-[13px] font-black text-foreground">{event.title}</p>
                        <span className="shrink-0 text-[9px] font-semibold text-muted-foreground">{event.allDay ? "Egész nap" : `${timeKey(start)}${end ? `–${timeKey(end)}` : ""}`}</span>
                      </div>
                      {event.location && <p className="mt-1 flex items-center gap-1 truncate text-[9px] text-muted-foreground"><MapPin className="h-3 w-3" />{event.location}</p>}
                      <div className="mt-2 flex gap-1.5">
                        {event.reminderMinutes != null && <span className="rounded-full bg-muted px-2 py-0.5 text-[8px] font-semibold text-muted-foreground"><Bell className="mr-1 inline h-2.5 w-2.5" />{event.reminderMinutes === 0 ? "Induláskor" : `${event.reminderMinutes} p előtte`}</span>}
                        {event.recurrence !== "none" && <span className="rounded-full bg-muted px-2 py-0.5 text-[8px] font-semibold text-muted-foreground"><Repeat2 className="mr-1 inline h-2.5 w-2.5" />Ismétlődő</span>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {draft && (
          <div className="absolute inset-0 z-40 flex flex-col bg-background/96 backdrop-blur-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <button type="button" onClick={() => setDraft(null)} className="grid h-8 w-8 place-items-center rounded-full bg-muted"><X className="h-4 w-4" /></button>
              <p className="text-[13px] font-black">{draft.id ? "Esemény szerkesztése" : "Új esemény"}</p>
              <button type="button" onClick={saveDraft} disabled={!draft.title.trim()} className="text-[11px] font-black text-app-red disabled:opacity-35">Mentés</button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 scrollbar-none">
              <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Esemény címe" className="w-full bg-transparent text-[22px] font-black text-foreground outline-none placeholder:text-muted-foreground/45" />
              <textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="Jegyzet az eseményhez…" rows={2} className="mt-2 w-full resize-none bg-transparent text-[11px] leading-relaxed text-muted-foreground outline-none" />

              <div className="mt-4 overflow-hidden rounded-[20px] border border-border bg-card">
                <label className="flex items-center gap-3 border-b border-border p-3"><CalendarDays className="h-4 w-4 text-app-red" /><span className="w-16 text-[10px] font-bold">Dátum</span><input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} className="min-w-0 flex-1 bg-transparent text-right text-[10px] outline-none" /></label>
                <label className="flex items-center gap-3 border-b border-border p-3"><Clock3 className="h-4 w-4 text-app-red" /><span className="w-16 text-[10px] font-bold">Egész nap</span><input type="checkbox" checked={draft.allDay} onChange={(e) => setDraft({ ...draft, allDay: e.target.checked })} className="ml-auto h-4 w-4 accent-red-500" /></label>
                {!draft.allDay && <div className="grid grid-cols-2 divide-x divide-border"><label className="p-3 text-[9px] text-muted-foreground">Kezdés<input type="time" value={draft.startTime} onChange={(e) => setDraft({ ...draft, startTime: e.target.value })} className="mt-1 block w-full bg-transparent text-[11px] font-bold text-foreground outline-none" /></label><label className="p-3 text-[9px] text-muted-foreground">Befejezés<input type="time" value={draft.endTime} onChange={(e) => setDraft({ ...draft, endTime: e.target.value })} className="mt-1 block w-full bg-transparent text-[11px] font-bold text-foreground outline-none" /></label></div>}
              </div>

              <div className="mt-3 overflow-hidden rounded-[20px] border border-border bg-card">
                <label className="flex items-center gap-3 border-b border-border p-3"><MapPin className="h-4 w-4 text-sky-500" /><input value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} placeholder="Helyszín" className="min-w-0 flex-1 bg-transparent text-[10px] outline-none" /></label>
                <label className="flex items-center gap-3 border-b border-border p-3"><Bell className="h-4 w-4 text-amber-500" /><span className="text-[10px] font-bold">Emlékeztető</span><select value={draft.reminderMinutes} onChange={(e) => setDraft({ ...draft, reminderMinutes: e.target.value })} className="ml-auto bg-transparent text-[10px] outline-none"><option value="none">Nincs</option><option value="0">Induláskor</option><option value="5">5 perccel előtte</option><option value="15">15 perccel előtte</option><option value="30">30 perccel előtte</option><option value="60">1 órával előtte</option><option value="1440">1 nappal előtte</option></select></label>
                <label className="flex items-center gap-3 p-3"><Repeat2 className="h-4 w-4 text-violet-500" /><span className="text-[10px] font-bold">Ismétlés</span><select value={draft.recurrence} onChange={(e) => setDraft({ ...draft, recurrence: e.target.value as Recurrence })} className="ml-auto bg-transparent text-[10px] outline-none"><option value="none">Soha</option><option value="daily">Naponta</option><option value="weekly">Hetente</option><option value="monthly">Havonta</option><option value="yearly">Évente</option></select></label>
              </div>

              <div className="mt-3 rounded-[20px] border border-border bg-card p-3">
                <p className="mb-2 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Naptár színe</p>
                <div className="flex justify-between gap-1.5">{COLORS.map((color) => <button key={color} type="button" onClick={() => setDraft({ ...draft, color })} className={`h-7 w-7 rounded-full ring-offset-2 ring-offset-card ${draft.color === color ? "ring-2 ring-foreground" : ""}`} style={{ backgroundColor: color }} />)}</div>
              </div>

              {draft.id && <button type="button" onClick={() => deleteEvent(draft.id!)} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-red-500/10 py-3 text-[11px] font-bold text-red-500"><Trash2 className="h-4 w-4" />Esemény törlése</button>}
            </div>
          </div>
        )}
      </div>
    </AppScreen>
  );
}
