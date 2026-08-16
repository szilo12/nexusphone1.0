import { useState, useEffect, useRef, type MouseEvent } from "react";
import { FileText, Plus, Search, Pin, Trash2, Edit3, ArrowLeft, Check, Save } from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";

interface Note {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  updatedAt: string;
}

export function NotesApp({ onBack }: { onBack: () => void }) {
  const { t, phoneNumber } = usePhone();
  const [notes, setNotes] = useState<Note[]>(() => {
    const saved = localStorage.getItem("nexus_phone_notes");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        /* ignore */
      }
    }
    return [
      {
        id: "n1",
        title: t("noteSampleImportantPhones") || "Fontos telefonszámok",
        content: t("noteSampleImportantPhonesContent") || "LSPD főszerkesztő: 555-1940\nSzerelőműhely rendelés: 555-8812",
        pinned: true,
        updatedAt: t("yesterday") || "Tegnap, 14:20",
      },
      {
        id: "n2",
        title: t("noteSampleShoppingList") || "Bevásárlólista",
        content: t("noteSampleShoppingListContent") || "- 2x Kötszer\n- 1x Javítókészlet\n- 3x Ásványvíz",
        pinned: false,
        updatedAt: t("today") || "Ma, 09:15",
      },
    ];
  });

  const [activeNote, setActiveNote] = useState<Note | null>(null);
  const [search, setSearch] = useState("");
  const notesReadyFor = useRef<string | null>(null);

  useEffect(() => {
    notesReadyFor.current = null;
    setActiveNote(null);
    const saved = localStorage.getItem(`nexus_phone_notes:${phoneNumber}`);
    if (saved) {
      try {
        setNotes(JSON.parse(saved));
      } catch {
        setNotes([]);
      }
    } else {
      setNotes([]);
    }
    notesReadyFor.current = phoneNumber;
  }, [phoneNumber]);

  useEffect(() => {
    if (notesReadyFor.current !== phoneNumber) return;
    localStorage.setItem(`nexus_phone_notes:${phoneNumber}`, JSON.stringify(notes));
  }, [notes, phoneNumber]);

  const handleCreateNote = () => {
    const newNote: Note = {
      id: "note_" + Date.now(),
      title: "",
      content: "",
      pinned: false,
      updatedAt: t("justNow") || "Épp most",
    };
    setNotes([newNote, ...notes]);
    setActiveNote(newNote);
  };

  const handleSaveActiveNote = (title: string, content: string) => {
    if (!activeNote) return;
    setNotes(
      notes.map((n) =>
        n.id === activeNote.id
          ? { ...n, title: title || (t("untitled") || "Cím nélkül"), content, updatedAt: t("justNow") || "Épp most" }
          : n
      )
    );
  };

  const handleDeleteNote = (id: string) => {
    setNotes(notes.filter((n) => n.id !== id));
    if (activeNote?.id === id) setActiveNote(null);
  };

  const togglePin = (id: string, e: MouseEvent) => {
    e.stopPropagation();
    setNotes(
      notes.map((n) => (n.id === id ? { ...n, pinned: !n.pinned } : n))
    );
  };

  const filtered = notes.filter(
    (n) =>
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.content.toLowerCase().includes(search.toLowerCase())
  );

  const sortedNotes = [...filtered].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

  if (activeNote) {
    return (
      <AppScreen title={activeNote.title || (t("note") || "Jegyzet")} onBack={() => setActiveNote(null)}>
        <div className="px-4 pb-6 flex flex-col h-full space-y-3">
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={activeNote.title}
              onChange={(e) => {
                const title = e.target.value;
                setActiveNote({ ...activeNote, title });
                handleSaveActiveNote(title, activeNote.content);
              }}
              placeholder={t("noteTitlePlaceholder") || "Jegyzet címe..."}
              className="flex-1 bg-transparent text-[18px] font-bold text-foreground focus:outline-none border-b border-border pb-1"
            />
            <button
              type="button"
              onClick={() => handleDeleteNote(activeNote.id)}
              className="p-2 text-app-red hover:bg-app-red/10 rounded-xl"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          </div>

          <textarea
            value={activeNote.content}
            onChange={(e) => {
              const content = e.target.value;
              setActiveNote({ ...activeNote, content });
              handleSaveActiveNote(activeNote.title, content);
            }}
            placeholder={t("noteContentPlaceholder") || "Kezdj el gépelni ide..."}
            rows={12}
            className="w-full flex-1 bg-card p-4 rounded-2xl text-[14px] text-foreground border border-border focus:outline-none focus:ring-1 focus:ring-app-blue resize-none leading-relaxed"
          />

          <button
            type="button"
            onClick={() => setActiveNote(null)}
            className="w-full py-2.5 bg-app-blue text-white font-semibold rounded-2xl text-[13px] flex items-center justify-center gap-2 shadow"
          >
            <Check className="h-4 w-4" />
            <span>{t("saveAndBack") || "Mentés & Vissza"}</span>
          </button>
        </div>
      </AppScreen>
    );
  }

  return (
    <AppScreen title={t("notes")} onBack={onBack}>
      <div className="px-4 pb-6 space-y-3">
        {/* Search & Add */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("searchNotes") || "Jegyzetek keresése..."}
              className="w-full rounded-xl bg-card pl-9 pr-3 py-2 text-[13px] text-foreground border border-border focus:outline-none focus:ring-1 focus:ring-app-blue"
            />
          </div>
          <button
            type="button"
            onClick={handleCreateNote}
            className="p-2 rounded-xl bg-app-blue text-white hover:bg-app-blue/90 shadow active:scale-95 transition-all"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>

        {/* Note list */}
        <div className="space-y-2">
          {sortedNotes.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-[13px]">
              <FileText className="h-10 w-10 mx-auto mb-2 opacity-40" />
              <p>{t("noNotesYet") || "Még nincs elmentett jegyzeted."}</p>
            </div>
          ) : (
            sortedNotes.map((note) => (
              <div
                key={note.id}
                onClick={() => setActiveNote(note)}
                className={`group relative flex flex-col justify-between rounded-2xl bg-card p-3.5 border shadow-sm cursor-pointer transition-all hover:border-app-blue/50 ${
                  note.pinned ? "border-amber-500/40 bg-amber-500/5" : "border-border"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[14px] font-bold text-foreground truncate pr-6">
                    {note.title || (t("untitled") || "Cím nélkül")}
                  </h3>
                  <button
                    type="button"
                    onClick={(e) => togglePin(note.id, e)}
                    className={`absolute right-3 top-3.5 ${
                      note.pinned ? "text-amber-500" : "text-muted-foreground/40 hover:text-foreground"
                    }`}
                  >
                    <Pin className="h-4 w-4 fill-current" />
                  </button>
                </div>

                <p className="mt-1 text-[12px] text-muted-foreground line-clamp-2 leading-snug">
                  {note.content || (t("noContent") || "Nincs tartalom...")}
                </p>

                <p className="mt-2 text-[10px] text-muted-foreground/60 font-medium">{note.updatedAt}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </AppScreen>
  );
}
