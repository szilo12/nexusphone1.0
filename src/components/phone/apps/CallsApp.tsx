import { useEffect, useMemo, useState } from "react";
import {
  Star,
  Clock,
  User,
  Grid3X3,
  Voicemail,
  Phone,
  Plus,
  Delete,
  MessageCircle,
  Play,
  Trash2,
} from "lucide-react";
import { usePhone } from "@/phone/store";
import type { Contact } from "@/phone/types";
import { AppScreen } from "../AppScreen";
import { formatPhoneNumber, phoneDigits } from "@/phone/phoneNumber";

type Tab = "favorites" | "recents" | "contacts" | "keypad" | "voicemail";

function Avatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-muted-foreground/50 to-muted-foreground/80 text-[13px] font-semibold text-primary-foreground">
      {initials || "?"}
    </span>
  );
}

export function CallsApp({ onBack }: { onBack: () => void }) {
  const {
    t,
    contacts,
    callHistory,
    startCall,
    addContact,
    editContact,
    removeContact,
    toggleFavorite,
    blockContact,
    unblockContact,
    openApp,
    appPayload,
    clearAppBadge,
  } = usePhone();

  const [tab, setTab] = useState<Tab>(() => appPayload?.tab || "recents");

  useEffect(() => {
    if (tab === "recents") {
      clearAppBadge("phone");
    }
  }, [tab]);
  const [filterMissed, setFilterMissed] = useState(false);
  const [query, setQuery] = useState("");
  const [dial, setDial] = useState("");
  const [adding, setAdding] = useState(false);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", number: "", avatar: "", note: "" });

  const tabs: { id: Tab; icon: typeof Star; label: string }[] = [
    { id: "favorites", icon: Star, label: t("favorites") },
    { id: "recents", icon: Clock, label: t("recents") },
    { id: "contacts", icon: User, label: t("contacts") },
    { id: "keypad", icon: Grid3X3, label: t("keypad") },
    { id: "voicemail", icon: Voicemail, label: t("voicemail") },
  ];

  const filteredContacts = useMemo(
    () =>
      contacts
        .filter(
          (c) =>
            c.name.toLowerCase().includes(query.toLowerCase()) ||
            c.number.includes(query),
        )
        .sort((a, b) => a.name.localeCompare(b.name)),
    [contacts, query],
  );

  const title =
    tab === "keypad" ? t("keypad") : tab === "voicemail" ? t("voicemail") : t(tab);

  const openMessagesFor = (number: string, fallbackName?: string) => {
    if (!number) return;
    const savedContact = contacts.find(
      (contact) => phoneDigits(contact.number) === phoneDigits(number),
    );
    openApp("messages", {
      number,
      name: savedContact?.name || fallbackName || number,
      focusComposer: true,
      source: "calls",
    });
  };

  const dialContact = dial
    ? contacts.find((contact) => phoneDigits(contact.number) === phoneDigits(dial))
    : undefined;

  return (
    <AppScreen
      title={title}
      onBack={onBack}
      right={
        tab === "contacts" ? (
          <button
            type="button"
            aria-label={t("newContact")}
            onClick={() => {
              setForm({ name: "", number: "", avatar: "", note: "" });
              setAdding((v) => !v);
            }}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-card shadow-[var(--shadow-icon)]"
          >
            <Plus className="h-5 w-5 text-app-blue" />
          </button>
        ) : undefined
      }
      footer={
        <div className="grid grid-cols-5 border-t border-border bg-card/95 px-1 py-2 backdrop-blur shadow-lg">
          {tabs.map((tb) => {
            const Icon = tb.icon;
            const active = tab === tb.id;
            return (
              <button
                key={tb.id}
                type="button"
                onClick={() => setTab(tb.id)}
                className="flex flex-col items-center gap-0.5 active:scale-95 transition-transform"
              >
                <Icon
                  className={`h-5 w-5 ${active ? "text-app-blue" : "text-muted-foreground"}`}
                  fill={active && tb.id === "favorites" ? "currentColor" : "none"}
                />
                <span className={`text-[10px] font-medium ${active ? "text-app-blue font-semibold" : "text-muted-foreground"}`}>
                  {tb.label}
                </span>
              </button>
            );
          })}
        </div>
      }
    >
      <div className="px-4 pb-4 relative min-h-full flex-1 flex flex-col">
        {/* Contact Detail Modal */}
        {selectedContact && (
          <div className="absolute inset-0 z-50 flex flex-col bg-background p-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <button
                type="button"
                onClick={() => {
                  setSelectedContact(null);
                  setEditing(false);
                }}
                className="text-[14px] font-semibold text-app-blue"
              >
                {t("back") || "Back"}
              </button>
              <h3 className="text-[16px] font-bold text-foreground">{t("contactDetails") || "Contact Details"}</h3>
              <button
                type="button"
                onClick={() => {
                  if (editing) {
                    editContact({ ...selectedContact, ...form });
                    setSelectedContact({ ...selectedContact, ...form });
                    setEditing(false);
                  } else {
                    setForm({
                      name: selectedContact.name,
                      number: selectedContact.number,
                      avatar: selectedContact.avatar || "",
                      note: selectedContact.note || "",
                    });
                    setEditing(true);
                  }
                }}
                className="text-[14px] font-semibold text-app-blue"
              >
                {editing ? t("save") : (t("edit") || "Edit")}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-6 flex flex-col items-center">
              <Avatar name={selectedContact.name} />
              {!editing ? (
                <>
                  <h2 className="mt-3 text-[20px] font-bold text-foreground">{selectedContact.name}</h2>
                  <p className="text-[14px] text-muted-foreground">{selectedContact.number}</p>
                  {selectedContact.note && (
                    <p className="mt-2 text-[13px] bg-muted/60 px-3 py-1.5 rounded-xl text-foreground text-center max-w-xs">
                      {selectedContact.note}
                    </p>
                  )}

                  <div className="mt-6 flex items-center gap-4 w-full max-w-xs justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedContact(null);
                        startCall(selectedContact.number, selectedContact.name);
                      }}
                      className="flex flex-col items-center gap-1 bg-app-green text-white p-3 rounded-2xl flex-1 shadow-md hover:scale-105 transition-transform"
                    >
                      <Phone className="h-5 w-5" />
                      <span className="text-[12px] font-medium">{t("call") || "Call"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const target = selectedContact;
                        setSelectedContact(null);
                        openMessagesFor(target.number, target.name);
                      }}
                      className="flex flex-col items-center gap-1 bg-app-blue text-white p-3 rounded-2xl flex-1 shadow-md hover:scale-105 transition-transform"
                    >
                      <MessageCircle className="h-5 w-5" />
                      <span className="text-[12px] font-medium">SMS</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFavorite(selectedContact.id)}
                      className={`flex flex-col items-center gap-1 p-3 rounded-2xl flex-1 shadow-md hover:scale-105 transition-transform ${
                        selectedContact.favorite ? "bg-amber-500 text-white" : "bg-card text-muted-foreground"
                      }`}
                    >
                      <Star className="h-5 w-5" fill={selectedContact.favorite ? "currentColor" : "none"} />
                      <span className="text-[12px] font-medium">{t("favorite") || "Favorite"}</span>
                    </button>
                  </div>

                  <div className="mt-8 w-full max-w-xs space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedContact.blocked) {
                          unblockContact(selectedContact.number);
                          setSelectedContact({ ...selectedContact, blocked: false });
                        } else {
                          blockContact(selectedContact.number);
                          setSelectedContact({ ...selectedContact, blocked: true });
                        }
                      }}
                      className={`w-full py-2.5 rounded-xl text-[14px] font-semibold transition-colors ${
                        selectedContact.blocked ? "bg-emerald-500/10 text-emerald-500" : "bg-amber-500/10 text-amber-500"
                      }`}
                    >
                      {selectedContact.blocked ? (t("unblockNumber") || "Unblock Number") : (t("blockNumber") || "Block Number")}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        removeContact(selectedContact.id);
                        setSelectedContact(null);
                      }}
                      className="w-full py-2.5 rounded-xl bg-app-red/10 text-app-red text-[14px] font-semibold"
                    >
                      {t("deleteContact") || "Delete Contact"}
                    </button>
                  </div>
                </>
              ) : (
                <div className="w-full max-w-xs space-y-3 mt-4">
                  <div>
                    <label className="text-[12px] font-medium text-muted-foreground">{t("name") || "Name"}</label>
                    <input
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      className="w-full rounded-xl bg-card px-3 py-2 text-[14px] text-foreground border border-border outline-none mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-muted-foreground">{t("phoneNumber") || "Phone Number"}</label>
                    <input
                      value={form.number}
                      onChange={(e) => setForm({ ...form, number: formatPhoneNumber(e.target.value) })}
                      className="w-full rounded-xl bg-card px-3 py-2 text-[14px] text-foreground border border-border outline-none mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-medium text-muted-foreground">{t("note") || "Note"}</label>
                    <textarea
                      value={form.note}
                      onChange={(e) => setForm({ ...form, note: e.target.value })}
                      rows={3}
                      className="w-full rounded-xl bg-card px-3 py-2 text-[14px] text-foreground border border-border outline-none mt-1"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "contacts" && (
          <>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("search")}
              className="mb-3 w-full rounded-xl bg-card px-4 py-2.5 text-[14px] text-foreground outline-none border border-border/50"
            />
            {adding && (
              <div className="mb-3 space-y-2 rounded-2xl bg-card p-3 border border-border shadow-sm">
                <p className="text-[13px] font-bold text-foreground mb-1">{t("newContact") || "New Contact"}</p>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={t("contactName")}
                  className="w-full rounded-lg bg-muted px-3 py-2 text-[14px] text-foreground outline-none"
                />
                <input
                  value={form.number}
                  onChange={(e) => setForm({ ...form, number: formatPhoneNumber(e.target.value) })}
                  placeholder={t("phoneNumber")}
                  className="w-full rounded-lg bg-muted px-3 py-2 text-[14px] text-foreground outline-none"
                />
                <input
                  value={form.note}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder={t("noteOptional") || "Note (optional)"}
                  className="w-full rounded-lg bg-muted px-3 py-2 text-[14px] text-foreground outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (form.name && form.number) addContact({ ...form });
                    setForm({ name: "", number: "", avatar: "", note: "" });
                    setAdding(false);
                  }}
                  className="w-full rounded-lg bg-app-blue py-2 text-[14px] font-semibold text-primary-foreground shadow"
                >
                  {t("save")}
                </button>
              </div>
            )}
            <div className="overflow-hidden rounded-2xl bg-card border border-border/50">
              {filteredContacts.length === 0 ? (
                <div className="p-6 text-center text-[13px] text-muted-foreground">{t("noResults") || "No results found"}</div>
              ) : (
                filteredContacts.map((c, i, arr) => (
                  <div
                    key={c.id}
                    onClick={() => setSelectedContact(c)}
                    className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-muted/50 transition-colors ${i < arr.length - 1 ? "border-b border-border" : ""}`}
                  >
                    <Avatar name={c.name} />
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-1.5 text-[15px] font-semibold text-foreground">
                        {c.name}
                        {c.favorite && <Star className="h-3.5 w-3.5 text-amber-400 fill-amber-400" />}
                        {c.blocked && <span className="text-[10px] text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded">{t("blocked") || "Blocked"}</span>}
                      </span>
                      <span className="block text-[12px] text-muted-foreground truncate">{c.number}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={t("messages") || "Üzenet"}
                      title={t("messages") || "Üzenet"}
                      onClick={(e) => {
                        e.stopPropagation();
                        openMessagesFor(c.number, c.name);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-app-blue shadow"
                    >
                      <MessageCircle className="h-4 w-4 text-primary-foreground" />
                    </button>
                    <button
                      type="button"
                      aria-label={t("call")}
                      onClick={(e) => {
                        e.stopPropagation();
                        startCall(c.number, c.name);
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-app-green shadow"
                    >
                      <Phone className="h-4 w-4 text-primary-foreground" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {tab === "favorites" && (
          <div className="overflow-hidden rounded-2xl bg-card">
            {contacts
              .filter((c) => c.favorite)
              .map((c, i, arr) => (
                <div
                  key={c.id}
                  className={`flex w-full items-center gap-3 px-3 py-3 ${i < arr.length - 1 ? "border-b border-border" : ""}`}
                >
                  <Avatar name={c.name} />
                  <button
                    type="button"
                    onClick={() => startCall(c.number, c.name)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate text-[15px] font-semibold text-foreground">{c.name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{c.number}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={t("messages") || "Üzenet"}
                    onClick={() => openMessagesFor(c.number, c.name)}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-app-blue/10 text-app-blue"
                  >
                    <MessageCircle className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={t("call") || "Hívás"}
                    onClick={() => startCall(c.number, c.name)}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-app-green/10 text-app-green"
                  >
                    <Phone className="h-4 w-4" />
                  </button>
                </div>
              ))}
          </div>
        )}

        {tab === "recents" && (
          <>
            <div className="mx-auto mb-3 flex w-56 rounded-lg bg-foreground/10 p-0.5">
              {[false, true].map((m) => (
                <button
                  key={String(m)}
                  type="button"
                  onClick={() => setFilterMissed(m)}
                  className={`flex-1 rounded-md py-1.5 text-[13px] font-medium ${
                    filterMissed === m ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"
                  }`}
                >
                  {m ? t("missed") : t("all")}
                </button>
              ))}
            </div>
            <div className="overflow-hidden rounded-2xl bg-card">
              {callHistory
                .filter((c) => !filterMissed || c.missed)
                .map((c, i, arr) => (
                  <div
                    key={c.id}
                    className={`flex items-center gap-3 px-3 py-2.5 ${i < arr.length - 1 ? "border-b border-border" : ""}`}
                  >
                    <Avatar name={c.name ?? "?"} />
                    <button
                      type="button"
                      onClick={() => startCall(c.number, c.name)}
                      className="flex-1 text-left"
                    >
                      <span
                        className={`block text-[15px] font-semibold ${c.missed ? "text-app-red" : "text-foreground"}`}
                      >
                        {c.name ?? c.number}
                      </span>
                      <span className="block text-[12px] text-muted-foreground">
                        {c.direction === "incoming" ? t("incoming") : t("outgoing")}
                      </span>
                    </button>
                    <span className="text-[12px] text-muted-foreground">{c.time}</span>
                    <button
                      type="button"
                      aria-label={t("messages") || "Üzenet"}
                      title={t("messages") || "Üzenet"}
                      onClick={() => openMessagesFor(c.number, c.name)}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-app-blue/10 text-app-blue transition-transform active:scale-95"
                    >
                      <MessageCircle className="h-4 w-4" />
                    </button>
                  </div>
                ))}
            </div>
          </>
        )}

        {tab === "keypad" && (
          <div className="flex-1 flex flex-col justify-end items-center pb-2 pt-2 my-auto">
            {/* Dialed number display */}
            <div className="mb-4 flex flex-col items-center justify-center min-h-[50px] w-full">
              <p className="text-[30px] font-bold tracking-wider text-foreground break-all text-center px-2">
                {dial}
              </p>
              {dialContact && (
                <p className="mt-0.5 text-[13px] font-semibold text-muted-foreground">{dialContact.name}</p>
              )}
              {dial ? (
                <button
                  type="button"
                  onClick={() => {
                    setForm({ name: "", number: dial, avatar: "", note: "" });
                    setAdding(true);
                    setTab("contacts");
                  }}
                  className="text-[13px] font-semibold text-app-blue mt-1 hover:underline active:scale-95 transition-transform"
                >
                  {t("addContact")}
                </button>
              ) : null}
            </div>

            {/* Keypad Grid */}
            <div className="grid grid-cols-3 gap-x-5 gap-y-3">
              {[
                { k: "1", sub: "" },
                { k: "2", sub: "ABC" },
                { k: "3", sub: "DEF" },
                { k: "4", sub: "GHI" },
                { k: "5", sub: "JKL" },
                { k: "6", sub: "MNO" },
                { k: "7", sub: "PQRS" },
                { k: "8", sub: "TUV" },
                { k: "9", sub: "WXYZ" },
                { k: "*", sub: "" },
                { k: "0", sub: "+" },
                { k: "#", sub: "" },
              ].map(({ k, sub }) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setDial((d) => formatPhoneNumber(phoneDigits(d) + k))}
                  className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-card text-foreground shadow-md active:bg-muted active:scale-90 transition-all"
                >
                  <span className="text-[24px] font-semibold leading-none">{k}</span>
                  {sub && <span className="text-[9px] font-bold tracking-widest text-muted-foreground/80 uppercase mt-0.5">{sub}</span>}
                </button>
              ))}
            </div>

            {/* Action Buttons: Message, Call and Delete */}
            <div className="mt-5 flex items-center justify-center gap-6 w-full max-w-[260px]">
              <button
                type="button"
                aria-label={t("messages") || "Üzenet"}
                disabled={!dial}
                onClick={() => openMessagesFor(dial, dialContact?.name)}
                className="flex h-12 w-12 items-center justify-center rounded-full bg-app-blue shadow-lg active:scale-95 transition-transform disabled:opacity-30"
              >
                <MessageCircle className="h-5 w-5 text-white" />
              </button>
              <button
                type="button"
                aria-label={t("call")}
                disabled={!dial}
                onClick={() => startCall(dial, dialContact?.name)}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-app-green shadow-lg active:scale-95 transition-transform disabled:opacity-30"
              >
                <Phone className="h-7 w-7 text-white fill-current" />
              </button>
              <button
                type="button"
                aria-label={t("delete")}
                onClick={() => setDial((d) => formatPhoneNumber(phoneDigits(d).slice(0, -1)))}
                className={`flex h-12 w-12 items-center justify-center rounded-full active:scale-95 transition-all ${
                  dial ? "opacity-100" : "opacity-0 pointer-events-none"
                }`}
              >
                <Delete className="h-6 w-6 text-muted-foreground" />
              </button>
            </div>
          </div>
        )}

        {tab === "voicemail" && (
          <div className="space-y-3">
            {callHistory.slice(0, 3).map((c) => (
              <div key={c.id} className="rounded-2xl bg-card p-3">
                <p className="text-[15px] font-semibold text-foreground">{c.name ?? c.number}</p>
                <p className="text-[12px] text-muted-foreground">{c.time} · 0:12</p>
                <div className="mt-2 h-1 w-full rounded-full bg-muted">
                  <span className="block h-1 w-1/4 rounded-full bg-app-blue" />
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <button
                    type="button"
                    aria-label="Play"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-app-blue"
                  >
                    <Play className="h-4 w-4 text-primary-foreground" />
                  </button>
                  <span className="flex-1" />
                  <button
                    type="button"
                    aria-label={t("call")}
                    onClick={() => startCall(c.number, c.name)}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-app-green"
                  >
                    <Phone className="h-4 w-4 text-primary-foreground" />
                  </button>
                  <button
                    type="button"
                    aria-label={t("messages") || "Üzenet"}
                    onClick={() => openMessagesFor(c.number, c.name)}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-app-blue"
                  >
                    <MessageCircle className="h-4 w-4 text-primary-foreground" />
                  </button>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-app-red">
                    <Trash2 className="h-4 w-4 text-primary-foreground" />
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppScreen>
  );
}
