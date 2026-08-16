import { useState, useEffect } from "react";
import { useIsPreview } from "@/phone/previewContext";
import {
  SquarePen,
  ChevronRight,
  ChevronLeft,
  Send,
  Smile,
  MapPin,
  Mic,
  Image as ImageIcon,
  UserPlus,
  Users,
  CheckCheck,
  Paperclip,
  X,
} from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import { formatPhoneNumber } from "@/phone/phoneNumber";
import { StatusBar } from "../StatusBar";
import type { ChatMessage } from "@/phone/types";

const EMOJIS = ["❤️", "👍", "😂", "😮", "😢", "🔥"];

export function MessagesApp({ onBack }: { onBack: () => void }) {
  const {
    t,
    conversations,
    contacts,
    sendMessage,
    startConversation,
    startGroupConversation,
    markRead,
    addReaction,
    appPayload,
    setActiveConversationId,
    setRecentPayload,
    notifications,
    setNotifications,
    clearAppBadge,
  } = usePhone();

  const [openId, setOpenId] = useState<string | null>(() => {
    if (appPayload?.convId) return appPayload.convId;
    if (appPayload?.number) {
      const found = conversations.find((c) => c.number === appPayload.number);
      if (found) return found.id;
    }
    return null;
  });

  useEffect(() => {
    setActiveConversationId(openId);
    if (openId) {
      markRead(openId);
      const conv = conversations.find((c) => c.id === openId);
      const hasNotifsToDismiss = notifications.some(
        (n) =>
          n.appId === "messages" &&
          (n.payload?.convId === openId ||
            (conv && (n.title === conv.name || n.title === conv.number || n.payload?.number === conv.number)))
      );
      if (hasNotifsToDismiss) {
        setNotifications(
          notifications.filter(
            (n) =>
              !(
                n.appId === "messages" &&
                (n.payload?.convId === openId ||
                  (conv && (n.title === conv.name || n.title === conv.number || n.payload?.number === conv.number)))
              )
          )
        );
      }
    }
    return () => setActiveConversationId(null);
  }, [openId]);

  useEffect(() => {
    const hasUnread = conversations.some((c) => c.unread || (c.unreadCount ?? 0) > 0);
    if (!hasUnread) {
      clearAppBadge("messages");
    }
  }, [openId]);

  // Az alkalmazásváltó előnézete pontosan ezt az állapotot mutatja majd
  const isPreview = useIsPreview();
  useEffect(() => {
    if (isPreview) return;
    setRecentPayload("messages", openId ? { convId: openId } : null);
  }, [openId, isPreview, setRecentPayload]);
  const [composing, setComposing] = useState(false);
  const [groupComposing, setGroupComposing] = useState(false);
  const [draft, setDraft] = useState("");
  const [to, setTo] = useState("");
  const [groupName, setGroupName] = useState("");
  const [selectedGroupContacts, setSelectedGroupContacts] = useState<string[]>([]);
  const [query, setQuery] = useState("");

  // Rich attachments states
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [mediaUrlInput, setMediaUrlInput] = useState("");
  const [attachType, setAttachType] = useState<"image" | "location" | "contact" | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [reactionMsgId, setReactionMsgId] = useState<string | null>(null);

  const active = conversations.find((c) => c.id === openId) ?? null;

  // --- Beszélgetés nézet ---
  if (active) {
    return (
      <div className="flex h-full w-full flex-col bg-background select-none">
        <StatusBar />
        <div className="flex items-center gap-2 border-b border-border px-3 pb-2 pt-2 bg-card/80 backdrop-blur">
          <button
            type="button"
            aria-label={t("back")}
            onClick={() => {
              setOpenId(null);
              setReplyTo(null);
              setAttachMenuOpen(false);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-muted"
          >
            <ChevronLeft className="h-6 w-6 text-app-blue" />
          </button>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-muted-foreground/50 to-muted-foreground/80 text-[12px] font-semibold text-primary-foreground shadow-sm">
            {active.isGroup ? <Users className="h-4 w-4" /> : active.name.slice(0, 2).toUpperCase()}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-[15px] font-semibold text-foreground truncate">{active.name}</p>
            {active.isGroup && (
              <p className="text-[11px] text-muted-foreground truncate">
                {active.members?.length || 0} {t("members") || "tag"}
              </p>
            )}
          </div>
        </div>

        {/* Message list */}
        <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
          {active.messages.map((m) => {
            const isMe = m.from === "me";
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMe ? "items-end" : "items-start"} relative group`}
              >
                {/* Sender label for group or incoming */}
                {!isMe && m.sender && (
                  <p className="mb-0.5 pl-1 text-[11px] font-medium text-muted-foreground">{m.sender}</p>
                )}

                {/* Reply To indicator */}
                {m.replyToId && (
                  <div className="mb-1 text-[11px] bg-muted/60 px-2.5 py-1 rounded-lg border-l-2 border-app-blue max-w-[78%] truncate text-muted-foreground">
                    {t("replyToMessage") || "Válasz egy üzenetre"}
                  </div>
                )}

                {/* Bubble container */}
                <div
                  onClick={() => setReactionMsgId(reactionMsgId === m.id ? null : m.id)}
                  className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 shadow-sm text-[14px] cursor-pointer relative transition-transform active:scale-[0.98] ${
                    isMe
                      ? "bg-app-blue text-primary-foreground rounded-br-xs"
                      : "bg-card text-foreground border border-border/60 rounded-bl-xs"
                  }`}
                >
                  {/* Image attachment */}
                  {m.type === "image" && m.mediaUrl && (
                    <img
                      src={m.mediaUrl}
                      alt={t("attachment") || "Melléklet"}
                      className="rounded-xl mb-1.5 max-h-48 w-full object-cover border border-black/10"
                    />
                  )}

                  {/* Location card */}
                  {m.type === "location" && (
                    <div className="flex items-center gap-2 bg-black/10 p-2 rounded-xl mb-1 text-xs">
                      <MapPin className="h-5 w-5 text-red-500 shrink-0" />
                      <div>
                        <p className="font-semibold">{t("locationShared") || "Helyzet megosztva"}</p>
                        <p className="opacity-80 text-[10px]">{t("gpsRecorded") || "GPS Koordináták rögzítve"}</p>
                      </div>
                    </div>
                  )}

                  {/* Contact card */}
                  {m.type === "contact" && m.contactData && (
                    <div className="flex items-center gap-2 bg-black/10 p-2 rounded-xl mb-1 text-xs">
                      <UserPlus className="h-5 w-5 text-blue-500 shrink-0" />
                      <div>
                        <p className="font-semibold">{m.contactData.name}</p>
                        <p className="opacity-80 text-[10px]">{m.contactData.number}</p>
                      </div>
                    </div>
                  )}

                  {/* Voice note simulation */}
                  {m.type === "voice" && (
                    <div className="flex items-center gap-2 p-1">
                      <Mic className="h-4 w-4 animate-pulse text-amber-400" />
                      <div className="flex-1 h-2 bg-white/30 rounded-full overflow-hidden">
                        <div className="h-full w-2/3 bg-white rounded-full" />
                      </div>
                      <span className="text-[10px] opacity-80">0:14</span>
                    </div>
                  )}

                  {/* Text content */}
                  {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}

                  {/* Message reactions badge */}
                  {m.reactions && m.reactions.length > 0 && (
                    <div className="absolute -bottom-2.5 right-2 flex items-center gap-1 bg-card border border-border px-1.5 py-0.5 rounded-full shadow-md text-[11px]">
                      {m.reactions.map((r, idx) => (
                        <span key={idx}>
                          {r.emoji} {r.count > 1 ? r.count : ""}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Reaction Picker Bar when clicked */}
                {reactionMsgId === m.id && (
                  <div className="flex items-center gap-1.5 bg-card border border-border px-2 py-1 rounded-full shadow-xl my-1 animate-in fade-in zoom-in-95 duration-150 z-10">
                    {EMOJIS.map((e) => (
                      <button
                        key={e}
                        type="button"
                        onClick={(evt) => {
                          evt.stopPropagation();
                          addReaction(m.id, e);
                          setReactionMsgId(null);
                        }}
                        className="text-base hover:scale-125 transition-transform p-1"
                      >
                        {e}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTo(m);
                        setReactionMsgId(null);
                      }}
                      className="text-[11px] font-medium text-app-blue px-2 py-0.5 bg-app-blue/10 rounded-full"
                    >
                      {t("reply") || "Válasz"}
                    </button>
                  </div>
                )}

                {/* Timestamp & Status */}
                <div className="flex items-center gap-1 mt-0.5 px-1">
                  <span className="text-[10px] text-muted-foreground">{m.time}</span>
                  {isMe && <CheckCheck className="h-3 w-3 text-app-blue" />}
                </div>
              </div>
            );
          })}
        </div>

        {/* Reply Context Banner */}
        {replyTo && (
          <div className="flex items-center justify-between border-t border-border bg-muted/80 px-3 py-1.5 text-xs text-muted-foreground">
            <span className="truncate">{t("replyingTo", { text: replyTo.text || t("attachment") || "Melléklet" }) || `Válasz erre: "${replyTo.text || "Melléklet"}"`}</span>
            <button type="button" onClick={() => setReplyTo(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Attachment Drawer Modal */}
        {attachMenuOpen && (
          <div className="border-t border-border bg-card p-3 space-y-2 animate-in slide-in-from-bottom-5 duration-150">
            <div className="flex items-center justify-between text-xs font-bold text-foreground mb-1">
              <span>{t("addAttachment") || "Melléklet hozzáadása"}</span>
              <button type="button" onClick={() => setAttachMenuOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setAttachType("image")}
                className={`flex flex-col items-center gap-1 p-2 rounded-xl text-xs font-medium border ${
                  attachType === "image" ? "border-app-blue bg-app-blue/10 text-app-blue" : "border-border text-foreground"
                }`}
              >
                <ImageIcon className="h-5 w-5 text-emerald-500" />
                <span>{t("imageUrl") || "Kép URL"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sendMessage(active.id, {
                    type: "location",
                    text: `📍 ${t("sharedLocation") || "Jelenlegi pozícióm megosztva"}`,
                    locationData: { x: 120.5, y: -450.2, label: "Los Santos Center" },
                  });
                  setAttachMenuOpen(false);
                }}
                className="flex flex-col items-center gap-1 p-2 rounded-xl text-xs font-medium border border-border text-foreground"
              >
                <MapPin className="h-5 w-5 text-red-500" />
                <span>{t("gpsLocation") || "GPS Hely"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  sendMessage(active.id, {
                    type: "voice",
                    text: `🎤 ${t("voiceNote") || "Hangüzenet"} (0:14)`,
                  });
                  setAttachMenuOpen(false);
                }}
                className="flex flex-col items-center gap-1 p-2 rounded-xl text-xs font-medium border border-border text-foreground"
              >
                <Mic className="h-5 w-5 text-amber-500" />
                <span>{t("voiceNote") || "Hangüzenet"}</span>
              </button>
            </div>

            {attachType === "image" && (
              <div className="mt-2 flex gap-2">
                <input
                  value={mediaUrlInput}
                  onChange={(e) => setMediaUrlInput(e.target.value)}
                  placeholder="https://i.imgur.com/example.png"
                  className="flex-1 rounded-xl bg-muted px-3 py-1.5 text-xs text-foreground outline-none border border-border"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (mediaUrlInput.trim()) {
                      sendMessage(active.id, {
                        type: "image",
                        mediaUrl: mediaUrlInput.trim(),
                        text: draft.trim(),
                      });
                      setMediaUrlInput("");
                      setDraft("");
                      setAttachType(null);
                      setAttachMenuOpen(false);
                    }
                  }}
                  className="bg-app-blue text-white px-3 py-1.5 rounded-xl text-xs font-semibold"
                >
                  {t("send") || "Küldés"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.trim()) return;
            sendMessage(active.id, {
              text: draft.trim(),
              replyToId: replyTo?.id,
            });
            setDraft("");
            setReplyTo(null);
          }}
          className="shrink-0 border-t border-border px-3 py-2 bg-card/90 backdrop-blur"
        >
          <div className="flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 border border-border/40">
            <button
              type="button"
              onClick={() => setAttachMenuOpen((v) => !v)}
              className="text-muted-foreground hover:text-foreground"
            >
              <Paperclip className="h-5 w-5" />
            </button>
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t("typeMessage")}
              className="flex-1 bg-transparent text-[14px] text-foreground outline-none"
            />
            <button type="submit" aria-label={t("send")} className="text-app-blue p-1 rounded-full hover:bg-app-blue/10">
              <Send className="h-5 w-5" />
            </button>
          </div>
        </form>
        <div className="mx-auto mb-2 h-1.5 w-32 shrink-0 rounded-full bg-foreground/25" />
      </div>
    );
  }

  // --- Új csoportos beszélgetés ---
  if (groupComposing) {
    return (
      <AppScreen title={t("newGroup") || "Új Csoport"} onBack={() => setGroupComposing(false)} large={false}>
        <div className="px-4 space-y-3">
          <div>
            <label className="text-[12px] font-medium text-muted-foreground">{t("groupName") || "Csoport neve"}</label>
            <input
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder={t("groupNamePlaceholder") || "pl. Rendőrség Osztag"}
              className="w-full rounded-xl bg-card px-3 py-2 text-[14px] text-foreground border border-border outline-none mt-1"
            />
          </div>

          <div>
            <label className="text-[12px] font-medium text-muted-foreground">{t("selectMembers") || "Tagok kiválasztása"}</label>
            <div className="mt-1 space-y-1.5 max-h-48 overflow-y-auto">
              {contacts.map((c) => {
                const selected = selectedGroupContacts.includes(c.number);
                return (
                  <div
                    key={c.id}
                    onClick={() => {
                      if (selected) {
                        setSelectedGroupContacts((prev) => prev.filter((n) => n !== c.number));
                      } else {
                        setSelectedGroupContacts((prev) => [...prev, c.number]);
                      }
                    }}
                    className={`flex items-center justify-between p-2 rounded-xl cursor-pointer border ${
                      selected ? "border-app-blue bg-app-blue/10 text-foreground" : "border-border bg-card"
                    }`}
                  >
                    <div>
                      <p className="text-[13px] font-semibold">{c.name}</p>
                      <p className="text-[11px] text-muted-foreground">{c.number}</p>
                    </div>
                    {selected && <CheckCheck className="h-4 w-4 text-app-blue" />}
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!groupName.trim() || selectedGroupContacts.length === 0) return;
              const id = startGroupConversation(groupName.trim(), selectedGroupContacts);
              setGroupName("");
              setSelectedGroupContacts([]);
              setGroupComposing(false);
              setOpenId(id);
            }}
            className="w-full bg-app-blue text-white py-2.5 rounded-xl text-[14px] font-semibold shadow"
          >
            {t("createGroup") || "Csoport létrehozása"}
          </button>
        </div>
      </AppScreen>
    );
  }

  // --- Új egyéni üzenet ---
  if (composing) {
    return (
      <AppScreen title={t("newMessage")} onBack={() => setComposing(false)} large={false}>
        <div className="px-4">
          <div className="flex items-center gap-2 border-b border-border py-2">
            <span className="text-[14px] text-muted-foreground">{t("to")}</span>
            <input
              value={to}
              onChange={(e) => setTo(formatPhoneNumber(e.target.value))}
              className="flex-1 bg-transparent text-[15px] text-app-blue outline-none"
              placeholder="555-0000 vagy 30-0000"
            />
          </div>
          <div className="mt-4 flex items-center gap-2 rounded-full bg-muted px-4 py-2 border border-border">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t("typeMessage")}
              className="flex-1 bg-transparent text-[15px] outline-none text-foreground"
            />
            <button
              type="button"
              aria-label={t("send")}
              onClick={() => {
                if (!to.trim() || !draft.trim()) return;
                const id = startConversation(to.trim(), draft.trim());
                setTo("");
                setDraft("");
                setComposing(false);
                setOpenId(id);
              }}
              className="text-app-blue"
            >
              <Send className="h-5 w-5" />
            </button>
          </div>
        </div>
      </AppScreen>
    );
  }

  // --- Beszélgetés lista ---
  return (
    <AppScreen
      title={t("messages")}
      onBack={onBack}
      right={
        <div className="flex items-center gap-1">
          <button
            type="button"
            title={t("newGroup") || "Új csoport"}
            onClick={() => setGroupComposing(true)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-card shadow-[var(--shadow-icon)]"
          >
            <Users className="h-4 w-4 text-app-blue" />
          </button>
          <button
            type="button"
            aria-label={t("newMessage")}
            onClick={() => setComposing(true)}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-card shadow-[var(--shadow-icon)]"
          >
            <SquarePen className="h-5 w-5 text-app-blue" />
          </button>
        </div>
      }
    >
      <div className="px-4 pb-4">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("search")}
          className="mb-3 w-full rounded-xl bg-card px-4 py-2.5 text-[14px] text-foreground outline-none border border-border/50"
        />
        <div className="overflow-hidden rounded-2xl bg-card border border-border/50">
          {conversations.filter((c) => c.name.toLowerCase().includes(query.toLowerCase())).length === 0 ? (
            <div className="p-6 text-center text-[13px] text-muted-foreground">{t("noMessages") || "Nincsenek üzenetek"}</div>
          ) : (
            conversations
              .filter((c) => c.name.toLowerCase().includes(query.toLowerCase()))
              .map((c, i, arr) => {
                const last = c.messages[c.messages.length - 1];
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      markRead(c.id);
                      setOpenId(c.id);
                    }}
                    className={`flex w-full items-center gap-3 px-3 py-3 text-left hover:bg-muted/40 transition-colors ${i < arr.length - 1 ? "border-b border-border" : ""}`}
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${c.unread ? "bg-app-blue" : "bg-transparent"}`}
                    />
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-muted-foreground/50 to-muted-foreground/80 text-[12px] font-semibold text-primary-foreground shadow-sm">
                      {c.isGroup ? <Users className="h-4 w-4" /> : c.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold text-foreground">
                        {c.name}
                      </span>
                      <span className="block truncate text-[13px] text-muted-foreground">
                        {last?.text ? last.text : last?.mediaUrl ? `[${t("attachment") || "Melléklet"}]` : t("noMessages")}
                      </span>
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground">{last?.time}</span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                );
              })
          )}
        </div>
      </div>
    </AppScreen>
  );
}
