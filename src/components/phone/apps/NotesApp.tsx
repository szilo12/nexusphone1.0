import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArchiveRestore,
  Check,
  CheckSquare,
  ChevronRight,
  FileText,
  Folder,
  FolderPlus,
  ListChecks,
  MoreHorizontal,
  NotebookPen,
  Palette,
  Pin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";

type FolderItem = { id: string; name: string; color: string; sortOrder: number };
type ChecklistItem = { id: string; text: string; done: boolean };
type Note = {
  id: string;
  folderId?: string | null;
  title: string;
  content: string;
  pinned: boolean;
  isChecklist: boolean;
  checklist: ChecklistItem[];
  color: string;
  deletedAt?: number | null;
  createdAt: number;
  updatedAt: number;
  clientKey?: string;
};
type NotesState = { folders?: FolderItem[]; notes?: Note[] };

type View = "all" | "pinned" | "trash" | string;
const NOTE_COLORS = ["#f59e0b", "#ef4444", "#22c55e", "#0ea5e9", "#6366f1", "#a855f7", "#ec4899", "#64748b"];

const relativeTime = (timestamp: number) => {
  if (!timestamp) return "Most";
  const diff = Date.now() - timestamp;
  if (diff < 60000) return "Most";
  if (diff < 3600000) return `${Math.max(1, Math.floor(diff / 60000))} perce`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} órája`;
  return new Date(timestamp).toLocaleDateString("hu-HU", { month: "short", day: "numeric" });
};

const wordCount = (text: string) => text.trim() ? text.trim().split(/\s+/).length : 0;
const newKey = () => `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export function NotesApp({ onBack }: { onBack: () => void }) {
  const { t, notify } = usePhone();
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [view, setView] = useState<View>("all");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<Note | null>(null);
  const [showSidebar, setShowSidebar] = useState(false);
  const [folderEditor, setFolderEditor] = useState<{ id?: string; name: string; color: string } | null>(null);
  const [showMeta, setShowMeta] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRef = useRef<Note | null>(null);

  useNuiEvent<NotesState>("notes:state", (payload) => {
    setFolders(Array.isArray(payload?.folders) ? payload.folders : []);
    setNotes(Array.isArray(payload?.notes) ? payload.notes : []);
  });
  useNuiEvent<{ id?: string; clientKey?: string }>("notes:saved", (payload) => {
    if (!payload?.id || !payload.clientKey) return;
    setActive((current) => current?.clientKey === payload.clientKey ? { ...current, id: payload.id, clientKey: undefined } : current);
  });
  useNuiEvent<{ message?: string }>("notes:error", (payload) => {
    notify({ appId: "notes", title: "Jegyzetek", body: payload?.message || "A művelet nem sikerült.", tile: "bg-amber-500" });
  });

  useEffect(() => {
    if (isFiveMEnv()) void fetchNui("notes:getState", {});
  }, []);

  useEffect(() => { activeRef.current = active; }, [active]);
  useEffect(() => () => { if (saveTimer.current) clearTimeout(saveTimer.current); }, []);

  const persistNote = (note: Note) => {
    if (!note.id && !note.clientKey) return;
    if (isFiveMEnv()) {
      void fetchNui("notes:saveNote", {
        id: note.id || undefined,
        clientKey: note.clientKey,
        folderId: note.folderId,
        title: note.title,
        content: note.content,
        pinned: note.pinned,
        isChecklist: note.isChecklist,
        checklist: note.checklist,
        color: note.color,
      });
      return;
    }
    const saved = { ...note, id: note.id || `dev-${Date.now()}`, updatedAt: Date.now(), createdAt: note.createdAt || Date.now(), clientKey: undefined };
    setActive(saved);
    setNotes((current) => current.some((item) => item.id === saved.id) ? current.map((item) => item.id === saved.id ? saved : item) : [saved, ...current]);
  };

  const scheduleSave = (note: Note) => {
    setActive(note);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => persistNote(note), 650);
  };

  const createNote = (checklist = false) => {
    const clientKey = newKey();
    const draft: Note = {
      id: "",
      title: "",
      content: "",
      pinned: false,
      isChecklist: checklist,
      checklist: checklist ? [{ id: newKey(), text: "", done: false }] : [],
      color: NOTE_COLORS[0],
      folderId: view !== "all" && view !== "pinned" && view !== "trash" ? view : null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      clientKey,
    };
    setActive(draft);
    if (isFiveMEnv()) {
      void fetchNui("notes:saveNote", { ...draft, id: undefined });
    } else {
      persistNote(draft);
    }
  };

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return notes
      .filter((note) => view === "trash" ? !!note.deletedAt : !note.deletedAt)
      .filter((note) => view === "pinned" ? note.pinned : (view !== "all" && view !== "trash" ? note.folderId === view : true))
      .filter((note) => !needle || note.title.toLowerCase().includes(needle) || note.content.toLowerCase().includes(needle) || note.checklist.some((item) => item.text.toLowerCase().includes(needle)))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);
  }, [notes, search, view]);

  const visibleTitle = view === "all" ? "Jegyzetek" : view === "pinned" ? "Kitűzött" : view === "trash" ? "Nemrég törölt" : folders.find((folder) => folder.id === view)?.name || "Mappa";

  const trash = (note: Note) => {
    if (isFiveMEnv()) void fetchNui("notes:trashNote", { id: note.id });
    else setNotes((current) => current.map((item) => item.id === note.id ? { ...item, deletedAt: Date.now() } : item));
    setActive(null);
  };
  const restore = (note: Note) => {
    if (isFiveMEnv()) void fetchNui("notes:restoreNote", { id: note.id });
    else setNotes((current) => current.map((item) => item.id === note.id ? { ...item, deletedAt: null } : item));
  };
  const permanentDelete = (note: Note) => {
    if (isFiveMEnv()) void fetchNui("notes:deleteNote", { id: note.id });
    else setNotes((current) => current.filter((item) => item.id !== note.id));
  };
  const togglePin = (note: Note) => {
    const next = { ...note, pinned: !note.pinned };
    if (active?.id === note.id) setActive(next);
    setNotes((current) => current.map((item) => item.id === note.id ? next : item));
    if (isFiveMEnv()) void fetchNui("notes:togglePin", { id: note.id });
  };

  const saveFolder = () => {
    if (!folderEditor?.name.trim()) return;
    if (isFiveMEnv()) void fetchNui("notes:saveFolder", folderEditor);
    else {
      const folder = { id: folderEditor.id || `folder-${Date.now()}`, name: folderEditor.name.trim(), color: folderEditor.color, sortOrder: folders.length };
      setFolders((current) => folderEditor.id ? current.map((item) => item.id === folder.id ? folder : item) : [...current, folder]);
    }
    setFolderEditor(null);
  };

  if (active) {
    const currentFolder = folders.find((folder) => folder.id === active.folderId);
    return (
      <AppScreen title={active.title || "Új jegyzet"} onBack={() => { if (saveTimer.current) clearTimeout(saveTimer.current); persistNote(active); setActive(null); }}>
        <div className="flex min-h-0 flex-1 flex-col bg-[#fffdf5] text-slate-950 dark:bg-[#171610] dark:text-slate-100">
          <div className="flex items-center justify-between border-b border-amber-900/10 px-4 py-2 dark:border-white/8">
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => togglePin(active)} className={`grid h-8 w-8 place-items-center rounded-full ${active.pinned ? "bg-amber-400/25 text-amber-600" : "text-slate-500"}`}><Pin className={`h-4 w-4 ${active.pinned ? "fill-current" : ""}`} /></button>
              <button type="button" onClick={() => setShowMeta((v) => !v)} className="grid h-8 w-8 place-items-center rounded-full text-slate-500"><MoreHorizontal className="h-4 w-4" /></button>
            </div>
            <p className="text-[9px] font-medium text-slate-400">Mentés automatikusan</p>
          </div>

          {showMeta && (
            <div className="mx-4 mt-2 rounded-2xl border border-amber-900/10 bg-white/70 p-3 shadow-sm dark:border-white/8 dark:bg-white/5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-[9px] font-bold text-slate-500">Mappa</label>
                <select value={active.folderId || ""} onChange={(e) => scheduleSave({ ...active, folderId: e.target.value || null })} className="bg-transparent text-[10px] font-semibold outline-none"><option value="">Jegyzetek</option>{folders.map((folder) => <option value={folder.id} key={folder.id}>{folder.name}</option>)}</select>
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[9px] font-bold text-slate-500">Szín</span>
                <div className="flex gap-1">{NOTE_COLORS.map((color) => <button key={color} type="button" onClick={() => scheduleSave({ ...active, color })} className={`h-5 w-5 rounded-full ${active.color === color ? "ring-2 ring-slate-700 ring-offset-1" : ""}`} style={{ backgroundColor: color }} />)}</div>
              </div>
              <div className="mt-3 flex items-center justify-between text-[9px] text-slate-400"><span>{wordCount(active.content)} szó</span><span>{relativeTime(active.updatedAt)}</span></div>
            </div>
          )}

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 scrollbar-none">
            <input value={active.title} onChange={(e) => scheduleSave({ ...active, title: e.target.value, updatedAt: Date.now() })} placeholder="Cím" className="w-full bg-transparent text-[22px] font-black tracking-tight outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600" />
            <p className="mt-1 text-[9px] text-slate-400">{currentFolder?.name || "Jegyzetek"} • {new Date(active.updatedAt || Date.now()).toLocaleString("hu-HU", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</p>

            {active.isChecklist ? (
              <div className="mt-5 space-y-2">
                {active.checklist.map((item, index) => (
                  <div key={item.id} className="flex items-start gap-2">
                    <button type="button" onClick={() => scheduleSave({ ...active, checklist: active.checklist.map((entry) => entry.id === item.id ? { ...entry, done: !entry.done } : entry), updatedAt: Date.now() })} className={`mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${item.done ? "border-amber-500 bg-amber-500 text-white" : "border-slate-300 dark:border-slate-600"}`}>{item.done && <Check className="h-3 w-3" />}</button>
                    <input value={item.text} onChange={(e) => scheduleSave({ ...active, checklist: active.checklist.map((entry) => entry.id === item.id ? { ...entry, text: e.target.value } : entry), updatedAt: Date.now() })} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); const items = [...active.checklist]; items.splice(index + 1, 0, { id: newKey(), text: "", done: false }); scheduleSave({ ...active, checklist: items, updatedAt: Date.now() }); } }} placeholder="Listaelem" className={`min-w-0 flex-1 border-b border-amber-900/10 bg-transparent pb-2 text-[14px] leading-relaxed outline-none dark:border-white/8 ${item.done ? "text-slate-400 line-through" : ""}`} />
                    <button type="button" onClick={() => scheduleSave({ ...active, checklist: active.checklist.filter((entry) => entry.id !== item.id), updatedAt: Date.now() })} className="mt-1 text-slate-300"><X className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
                <button type="button" onClick={() => scheduleSave({ ...active, checklist: [...active.checklist, { id: newKey(), text: "", done: false }], updatedAt: Date.now() })} className="ml-7 mt-2 flex items-center gap-1 text-[10px] font-bold text-amber-600"><Plus className="h-3.5 w-3.5" />Elem hozzáadása</button>
              </div>
            ) : (
              <textarea value={active.content} onChange={(e) => scheduleSave({ ...active, content: e.target.value, updatedAt: Date.now() })} placeholder="Kezdj el írni…" className="mt-4 min-h-[310px] w-full resize-none bg-transparent text-[14px] leading-7 outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600" />
            )}
          </div>

          <div className="flex items-center justify-between border-t border-amber-900/10 px-4 py-3 dark:border-white/8">
            <button type="button" onClick={() => scheduleSave({ ...active, isChecklist: !active.isChecklist, checklist: !active.isChecklist && active.checklist.length === 0 ? [{ id: newKey(), text: "", done: false }] : active.checklist })} className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-[9px] font-bold ${active.isChecklist ? "bg-amber-400/20 text-amber-700" : "bg-black/5 text-slate-500 dark:bg-white/5"}`}><ListChecks className="h-4 w-4" />Ellenőrzőlista</button>
            <button type="button" onClick={() => trash(active)} className="grid h-9 w-9 place-items-center rounded-xl bg-red-500/10 text-red-500"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>
      </AppScreen>
    );
  }

  return (
    <AppScreen title={t("notes") || "Jegyzetek"} onBack={onBack}>
      <div className="relative flex min-h-0 flex-1 flex-col bg-[#fffdf5] text-slate-950 dark:bg-[#171610] dark:text-slate-100">
        <div className="px-4 pt-3">
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.16em] text-amber-600">Nexus Notes</p>
              <h2 className="mt-0.5 text-[25px] font-black tracking-tight">{visibleTitle}</h2>
            </div>
            <button type="button" onClick={() => setShowSidebar(true)} className="grid h-9 w-9 place-items-center rounded-2xl bg-amber-400/20 text-amber-700"><Folder className="h-4 w-4" /></button>
          </div>
          <div className="relative mt-3">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Keresés a jegyzetekben" className="w-full rounded-2xl bg-black/5 py-2.5 pl-9 pr-3 text-[11px] outline-none dark:bg-white/6" />
          </div>
        </div>

        <div className="mt-3 min-h-0 flex-1 overflow-y-auto px-4 pb-24 scrollbar-none">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center py-16 text-center text-slate-400"><NotebookPen className="h-10 w-10 opacity-25" /><p className="mt-3 text-[11px] font-semibold">{view === "trash" ? "A kuka üres" : "Még nincs jegyzet"}</p><p className="mt-1 text-[9px]">{view === "trash" ? "A törölt jegyzetek itt jelennek meg." : "Hozd létre az első jegyzeted vagy listád."}</p></div>
          ) : (
            <div className="space-y-2">
              {filtered.map((note) => (
                <div key={note.id} className="relative overflow-hidden rounded-[20px] border border-amber-900/10 bg-white/75 shadow-sm dark:border-white/7 dark:bg-white/5">
                  <button type="button" onClick={() => view !== "trash" && setActive(note)} className="w-full p-3.5 text-left">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 h-9 w-1 shrink-0 rounded-full" style={{ backgroundColor: note.color }} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5"><p className="truncate text-[13px] font-black">{note.title || "Új jegyzet"}</p>{note.pinned && <Pin className="h-3 w-3 fill-amber-500 text-amber-500" />}</div>
                        {note.isChecklist ? <p className="mt-1 text-[10px] text-slate-500">{note.checklist.filter((item) => item.done).length}/{note.checklist.length} elem kész</p> : <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-slate-500">{note.content || "Nincs további szöveg"}</p>}
                        <p className="mt-2 text-[8px] font-medium text-slate-400">{relativeTime(note.updatedAt)}</p>
                      </div>
                    </div>
                  </button>
                  {view === "trash" ? <div className="absolute right-2 top-2 flex gap-1"><button type="button" onClick={() => restore(note)} className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-500/10 text-emerald-600"><ArchiveRestore className="h-3.5 w-3.5" /></button><button type="button" onClick={() => permanentDelete(note)} className="grid h-7 w-7 place-items-center rounded-lg bg-red-500/10 text-red-500"><Trash2 className="h-3.5 w-3.5" /></button></div> : <button type="button" onClick={() => togglePin(note)} className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-lg text-slate-400"><Pin className={`h-3.5 w-3.5 ${note.pinned ? "fill-amber-500 text-amber-500" : ""}`} /></button>}
                </div>
              ))}
            </div>
          )}
        </div>

        {view !== "trash" && <div className="absolute bottom-4 right-4 flex items-center gap-2"><button type="button" onClick={() => createNote(true)} className="grid h-11 w-11 place-items-center rounded-2xl bg-white text-amber-600 shadow-xl ring-1 ring-black/5 dark:bg-slate-800"><CheckSquare className="h-5 w-5" /></button><button type="button" onClick={() => createNote(false)} className="grid h-12 w-12 place-items-center rounded-2xl bg-amber-400 text-amber-950 shadow-xl shadow-amber-500/25"><Plus className="h-6 w-6" /></button></div>}

        {showSidebar && (
          <div className="absolute inset-0 z-40 bg-background/95 backdrop-blur-xl">
            <div className="flex items-center justify-between px-4 py-4"><h3 className="text-[18px] font-black">Mappák</h3><button type="button" onClick={() => setShowSidebar(false)} className="grid h-8 w-8 place-items-center rounded-full bg-muted"><X className="h-4 w-4" /></button></div>
            <div className="px-4">
              {[{ id: "all", name: "Összes jegyzet", icon: FileText, count: notes.filter((n) => !n.deletedAt).length }, { id: "pinned", name: "Kitűzött", icon: Pin, count: notes.filter((n) => n.pinned && !n.deletedAt).length }, ...folders.map((folder) => ({ id: folder.id, name: folder.name, icon: Folder, count: notes.filter((n) => n.folderId === folder.id && !n.deletedAt).length, color: folder.color })), { id: "trash", name: "Nemrég törölt", icon: Trash2, count: notes.filter((n) => !!n.deletedAt).length }].map((item) => { const Icon = item.icon; return <button key={item.id} type="button" onClick={() => { setView(item.id); setShowSidebar(false); }} className="mb-1 flex w-full items-center gap-3 rounded-2xl p-3 text-left hover:bg-muted"><span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-400/15 text-amber-600"><Icon className="h-4 w-4" /></span><span className="flex-1 text-[12px] font-bold">{item.name}</span><span className="text-[10px] text-muted-foreground">{item.count}</span><ChevronRight className="h-4 w-4 text-muted-foreground/50" /></button>; })}
              <button type="button" onClick={() => setFolderEditor({ name: "", color: NOTE_COLORS[0] })} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-amber-500/30 py-3 text-[10px] font-bold text-amber-600"><FolderPlus className="h-4 w-4" />Új mappa</button>
            </div>
          </div>
        )}

        {folderEditor && (
          <div className="absolute inset-0 z-50 grid place-items-center bg-black/35 px-5 backdrop-blur-sm">
            <div className="w-full rounded-[24px] bg-card p-4 shadow-2xl">
              <div className="flex items-center justify-between"><h3 className="text-[14px] font-black">Új mappa</h3><FolderPlus className="h-5 w-5 text-amber-500" /></div>
              <input autoFocus value={folderEditor.name} onChange={(e) => setFolderEditor({ ...folderEditor, name: e.target.value })} placeholder="Mappa neve" className="mt-4 w-full rounded-xl bg-muted px-3 py-2.5 text-[11px] outline-none" />
              <div className="mt-3 flex items-center gap-2"><Palette className="h-4 w-4 text-muted-foreground" />{NOTE_COLORS.slice(0, 6).map((color) => <button key={color} type="button" onClick={() => setFolderEditor({ ...folderEditor, color })} className={`h-6 w-6 rounded-full ${folderEditor.color === color ? "ring-2 ring-foreground ring-offset-2 ring-offset-card" : ""}`} style={{ backgroundColor: color }} />)}</div>
              <div className="mt-5 grid grid-cols-2 gap-2"><button type="button" onClick={() => setFolderEditor(null)} className="rounded-xl bg-muted py-2.5 text-[10px] font-bold">Mégse</button><button type="button" onClick={saveFolder} className="rounded-xl bg-amber-400 py-2.5 text-[10px] font-black text-amber-950">Létrehozás</button></div>
            </div>
          </div>
        )}
      </div>
    </AppScreen>
  );
}
