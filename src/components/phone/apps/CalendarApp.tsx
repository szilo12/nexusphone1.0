import { useState } from "react";
import { Calendar as CalendarIcon, Plus, Clock, MapPin, Bell, Trash2, Check } from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";

interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  location?: string;
  reminder: boolean;
}

export function CalendarApp({ onBack }: { onBack: () => void }) {
  const { t, notify } = usePhone();
  const [events, setEvents] = useState<CalendarEvent[]>([
    {
      id: "ev1",
      title: "Városházi Gyűlés & Tárgyalás",
      date: "Ma",
      time: "18:00 - 19:30",
      location: "Legion Square Hall",
      reminder: true,
    },
    {
      id: "ev2",
      title: "Garázs Szerviz & Olajcsere",
      date: "Holnap",
      time: "14:00",
      location: "Benny's Szerelőműhely",
      reminder: true,
    },
  ]);

  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newTime, setNewTime] = useState("");
  const [newLocation, setNewLocation] = useState("");

  const handleAddEvent = () => {
    if (!newTitle.trim()) return;
    const ev: CalendarEvent = {
      id: "ev_" + Date.now(),
      title: newTitle,
      date: t("upcoming") || "Közelgő",
      time: newTime || (t("allDay") || "Egész nap"),
      location: newLocation || undefined,
      reminder: true,
    };
    setEvents([ev, ...events]);
    setAdding(false);
    setNewTitle("");
    setNewTime("");
    setNewLocation("");
    notify({
      appId: "calendar",
      title: t("eventAdded") || "Esemény hozzáadva",
      body: t("eventSavedBody", { title: ev.title }) || `${ev.title} elmentve a naptárba!`,
      tile: "bg-app-red",
    });
  };

  const handleDelete = (id: string) => {
    setEvents(events.filter((e) => e.id !== id));
  };

  return (
    <AppScreen title={t("calendar")} onBack={onBack}>
      <div className="px-4 pb-6 space-y-4">
        {/* Calendar Today Widget */}
        <div className="rounded-2xl bg-gradient-to-br from-app-red to-rose-700 p-4 text-white shadow-md flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 flex-col items-center justify-center rounded-2xl bg-white text-app-red font-bold">
              <span className="text-[10px] uppercase leading-none font-semibold text-app-red/70">SZERDA</span>
              <span className="text-[20px] leading-tight">12</span>
            </div>
            <div>
              <h2 className="text-[16px] font-bold">Augusztus 2026</h2>
              <p className="text-[12px] opacity-85">{events.length} Még esemény ezen a héten</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAdding(true)}
            className="p-2.5 rounded-full bg-white/20 hover:bg-white/30 text-white transition-all active:scale-95"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        {/* Add Event Form Modal */}
        {adding && (
          <div className="rounded-2xl bg-card p-4 border border-border shadow-md space-y-3 animate-in fade-in duration-200">
            <h3 className="text-[14px] font-bold text-foreground">Új esemény létrehozása</h3>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Esemény címe..."
              className="w-full rounded-xl bg-muted p-2.5 text-[13px] text-foreground border border-border focus:outline-none focus:ring-1 focus:ring-app-red"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                placeholder="Időpont (pl. 16:00)"
                className="w-full rounded-xl bg-muted p-2.5 text-[13px] text-foreground border border-border focus:outline-none focus:ring-1 focus:ring-app-red"
              />
              <input
                type="text"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                placeholder="Helyszín"
                className="w-full rounded-xl bg-muted p-2.5 text-[13px] text-foreground border border-border focus:outline-none focus:ring-1 focus:ring-app-red"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setAdding(false)}
                className="px-3 py-1.5 text-[12px] text-muted-foreground hover:bg-muted rounded-xl"
              >
                Mégse
              </button>
              <button
                type="button"
                onClick={handleAddEvent}
                className="px-4 py-1.5 text-[12px] font-bold bg-app-red text-white rounded-xl shadow"
              >
                Mentés
              </button>
            </div>
          </div>
        )}

        {/* Event List */}
        <div className="space-y-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
            Közelgő Események
          </h3>

          <div className="space-y-2">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-start justify-between rounded-2xl bg-card p-3.5 border border-border shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full bg-app-red/15 text-app-red text-[10px] font-bold">
                      {ev.date}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-muted-foreground font-medium">
                      <Clock className="h-3 w-3" /> {ev.time}
                    </span>
                  </div>
                  <h4 className="text-[14px] font-bold text-foreground">{ev.title}</h4>
                  {ev.location && (
                    <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <MapPin className="h-3 w-3 text-app-red" /> {ev.location}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(ev.id)}
                  className="p-1.5 text-muted-foreground hover:text-app-red transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppScreen>
  );
}
