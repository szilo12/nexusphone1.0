import { useState, useEffect, useMemo, useRef } from "react";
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
  Phone,
  Navigation,
  Radio,
  Map as MapIcon,
} from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import { formatPhoneNumber, phoneDigits } from "@/phone/phoneNumber";
import { StatusBar } from "../StatusBar";
import type { ChatMessage } from "@/phone/types";
import { fetchNui } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { GtaMap } from "../maps/GtaMap";
import type { GtaCoordinate } from "@/phone/maps/coordinates";
import { locationLabel } from "@/phone/maps/coordinates";
import { DEFAULT_NEXUS_MAP_CONFIG, normalizeMapConfig, type NexusMapRuntimeConfig } from "@/phone/maps/config";
import type { LiveLocationPoint } from "@/phone/maps/liveLocation";
import { liveLocationActive, liveLocationRemaining } from "@/phone/maps/liveLocation";

const EMOJIS = ["❤️", "👍", "😂", "😮", "😢", "🔥"];

export function MessagesApp({ onBack }: { onBack: () => void }) {
  const {
    t,
    conversations,
    contacts,
    sendMessage,
    startConversation,
    ensureConversation,
    startGroupConversation,
    markRead,
    addReaction,
    appPayload,
    setActiveConversationId,
    setRecentPayload,
    notifications,
    setNotifications,
    clearAppBadge,
    startCall,
    notify,
    openApp,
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
  const messageInputRef = useRef<HTMLInputElement>(null);

  // Calls -> Messages deep link. Opening a phone number from the Calls app
  // immediately resolves/creates the correct direct conversation without
  // forcing the player to type the number again.
  useEffect(() => {
    const requestedNumber = typeof appPayload?.number === "string" ? appPayload.number.trim() : "";
    const requestedConvId = typeof appPayload?.convId === "string" ? appPayload.convId : "";

    if (requestedConvId) {
      const existing = conversations.find((conversation) =>
        conversation.id === requestedConvId || conversation.convId === requestedConvId,
      );
      if (existing) setOpenId(existing.id);
      return;
    }

    if (!requestedNumber) return;

    const contact = contacts.find(
      (item) => phoneDigits(item.number) === phoneDigits(requestedNumber),
    );
    const displayName =
      (typeof appPayload?.name === "string" && appPayload.name.trim()) ||
      contact?.name ||
      requestedNumber;

    const conversationId = ensureConversation(requestedNumber, displayName);
    setComposing(false);
    setGroupComposing(false);
    setOpenId(conversationId);

    if (appPayload?.focusComposer !== false) {
      window.setTimeout(() => messageInputRef.current?.focus(), 60);
    }
  }, [appPayload?.convId, appPayload?.number, appPayload?.name, appPayload?.focusComposer]);

  // Rich attachments states
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [mediaUrlInput, setMediaUrlInput] = useState("");
  const [attachType, setAttachType] = useState<"image" | "location" | "contact" | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [reactionMsgId, setReactionMsgId] = useState<string | null>(null);
  const [mapConfig, setMapConfig] = useState<NexusMapRuntimeConfig>(DEFAULT_NEXUS_MAP_CONFIG);
  const [liveLocations, setLiveLocations] = useState<Record<string, LiveLocationPoint>>({});

  useNuiEvent<LiveLocationPoint>("maps:livePosition", (payload) => {
    if (!payload?.sessionId || !Number.isFinite(payload.x) || !Number.isFinite(payload.y)) return;
    setLiveLocations((previous) => ({ ...previous, [payload.sessionId]: { ...previous[payload.sessionId], ...payload } }));
  });

  useNuiEvent<{ sessionId?: string; expiresAt?: number }>("maps:liveShareEnded", (payload) => {
    if (!payload?.sessionId) return;
    setLiveLocations((previous) => {
      const existing = previous[payload.sessionId!];
      if (!existing) return previous;
      return { ...previous, [payload.sessionId!]: { ...existing, active: false, expiresAt: payload.expiresAt || existing.expiresAt } };
    });
  });

  useEffect(() => {
    let active = true;
    void fetchNui<{ ok?: boolean; locations?: LiveLocationPoint[] }>("maps:getLiveLocations", {}).then((result) => {
      if (!active || !Array.isArray(result?.locations)) return;
      setLiveLocations(Object.fromEntries(result.locations.filter((item) => item?.sessionId && Number.isFinite(item.x) && Number.isFinite(item.y)).map((item) => [item.sessionId, item])));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let activeRequest = true;
    void fetchNui<Partial<NexusMapRuntimeConfig> & { ok?: boolean }>("maps:getConfig", {}).then((result) => {
      if (activeRequest && result) setMapConfig(normalizeMapConfig(result));
    });
    return () => { activeRequest = false; };
  }, []);

  const sendCurrentLocation = async (conversationId: string) => {
    const location = await fetchNui<GtaCoordinate & { ok?: boolean }>("maps:getCurrentLocation", {});
    if (!location || !Number.isFinite(location.x) || !Number.isFinite(location.y)) {
      notify({ appId: "messages", title: "GPS hiba", body: "A jelenlegi helyzet nem kérhető le.", tile: "bg-app-red" });
      return;
    }

    const label = locationLabel(location);
    sendMessage(conversationId, {
      type: "location",
      text: `📍 ${label}`,
      locationData: { x: location.x, y: location.y, label },
    });
    setAttachMenuOpen(false);
    notify({ appId: "messages", title: "Helyzet elküldve", body: label, tile: "bg-app-blue" });
  };

  const sendLiveLocation = async (conversation: (typeof conversations)[number]) => {
    if (!mapConfig.liveShareEnabled) {
      notify({ appId: "messages", title: "Élő helyzet", body: "Az élő helyzetmegosztás ki van kapcsolva.", tile: "bg-app-red" });
      return;
    }

    const location = await fetchNui<GtaCoordinate & { ok?: boolean }>("maps:getCurrentLocation", {});
    if (!location || !Number.isFinite(location.x) || !Number.isFinite(location.y)) {
      notify({ appId: "messages", title: "GPS hiba", body: "A jelenlegi helyzet nem kérhető le.", tile: "bg-app-red" });
      return;
    }

    const targetNumbers = conversation.members?.length
      ? conversation.members.map((member) => member.phone_number).filter(Boolean)
      : [conversation.number].filter(Boolean);
    if (!targetNumbers.length) return;

    const sessionId = `live-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const expiresAt = Date.now() + mapConfig.liveShareDuration * 1000;
    const label = locationLabel(location);
    const result = await fetchNui<{ ok?: boolean; error?: string }>("maps:startLiveShare", {
      sessionId,
      targetNumbers,
      duration: mapConfig.liveShareDuration,
      label,
    });

    if (result?.ok === false) {
      notify({ appId: "messages", title: "Élő helyzet", body: "Az élő megosztás nem indítható el.", tile: "bg-app-red" });
      return;
    }

    sendMessage(conversation.id, {
      type: "location",
      text: `📡 Élő helyzet · ${Math.ceil(mapConfig.liveShareDuration / 60)} perc`,
      locationData: { x: location.x, y: location.y, label },
      liveLocationData: {
        sessionId,
        label,
        expiresAt,
        active: true,
        last: { x: location.x, y: location.y, z: location.z, heading: location.heading, label },
      },
    });
    setLiveLocations((previous) => ({
      ...previous,
      [sessionId]: { sessionId, x: location.x, y: location.y, z: location.z, heading: location.heading, label, active: true, expiresAt, updatedAt: Date.now() },
    }));
    setAttachMenuOpen(false);
    notify({ appId: "messages", title: "Élő helyzet megosztva", body: `${Math.ceil(mapConfig.liveShareDuration / 60)} percig frissül.`, tile: "bg-app-green" });
  };

  const active = conversations.find((c) => c.id === openId) ?? null;
  const activeContact = useMemo(() => {
    if (!active || active.isGroup) return undefined;
    return contacts.find((contact) => phoneDigits(contact.number) === phoneDigits(active.number));
  }, [active?.id, active?.number, active?.isGroup, contacts]);
  const activeDisplayName = activeContact?.name || active?.name || active?.number || "";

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
            {active.isGroup ? <Users className="h-4 w-4" /> : activeDisplayName.slice(0, 2).toUpperCase()}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-[15px] font-semibold text-foreground truncate">{activeDisplayName}</p>
            {active.isGroup ? (
              <p className="text-[11px] text-muted-foreground truncate">
                {active.members?.length || 0} {t("members") || "tag"}
              </p>
            ) : (
              activeDisplayName !== active.number && (
                <p className="text-[11px] text-muted-foreground truncate">{active.number}</p>
              )
            )}
          </div>
          {!active.isGroup && active.number && (
            <button
              type="button"
              aria-label={t("call") || "Hívás"}
              title={t("call") || "Hívás"}
              onClick={() => startCall(active.number, activeDisplayName)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-app-green text-white shadow-sm transition-transform active:scale-95"
            >
              <Phone className="h-4.5 w-4.5" />
            </button>
          )}
        </div>

        {/* Message list */}
        <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
          {active.messages.map((m) => {
            const isMe = m.from === "me";
            const liveSessionId = m.liveLocationData?.sessionId;
            const livePoint = liveSessionId ? liveLocations[liveSessionId] : undefined;
            const liveFallback = m.liveLocationData?.last;
            const cardLocation = livePoint || liveFallback || m.locationData;
            const isLiveMessage = Boolean(liveSessionId);
            const isLiveNow = isLiveMessage && liveLocationActive(livePoint || {
              active: m.liveLocationData?.active,
              expiresAt: m.liveLocationData?.expiresAt,
            });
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

                  {/* Location card - static or live GTA location */}
                  {m.type === "location" && cardLocation && Number.isFinite(cardLocation.x) && Number.isFinite(cardLocation.y) && (
                    <div className="mb-1 w-[198px] overflow-hidden rounded-xl bg-black/10 text-left">
                      <div className="relative h-[108px] w-full overflow-hidden">
                        <GtaMap
                          center={{ x: cardLocation.x, y: cardLocation.y }}
                          markers={[{
                            id: `msg-${m.id}`,
                            x: cardLocation.x,
                            y: cardLocation.y,
                            heading: "heading" in cardLocation ? cardLocation.heading : undefined,
                            label: isLiveMessage ? (isLiveNow ? "Élő helyzet" : "Lejárt helyzet") : undefined,
                            tone: isLiveMessage && isLiveNow ? "green" : "red",
                            kind: isLiveMessage ? "live" : "shared",
                            active: isLiveNow,
                          }]}
                          selectedMarkerId={`msg-${m.id}`}
                          config={mapConfig}
                          style={mapConfig.defaultStyle}
                          height="108px"
                          interactive={false}
                          controls={false}
                          followPlayer={false}
                          smoothMotion
                        />
                        {isLiveMessage && (
                          <div className={`absolute left-2 top-2 flex items-center gap-1 rounded-full px-2 py-1 text-[8px] font-bold text-white ${isLiveNow ? "bg-emerald-500" : "bg-slate-600"}`}>
                            <Radio className="h-2.5 w-2.5" /> {isLiveNow ? `ÉLŐ · ${liveLocationRemaining(livePoint?.expiresAt || m.liveLocationData?.expiresAt)}` : "LEJÁRT"}
                          </div>
                        )}
                      </div>
                      <div className="px-2.5 py-2">
                        <div className="flex items-center gap-2">
                          {isLiveMessage ? <Radio className={`h-4 w-4 shrink-0 ${isLiveNow ? "text-emerald-500" : "text-slate-500"}`} /> : <MapPin className="h-4 w-4 shrink-0 text-red-500" />}
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[10px] font-bold">
                              {isLiveMessage
                                ? (m.liveLocationData?.label || m.locationData?.label || "Élő helyzet")
                                : (m.locationData?.label || t("locationShared") || "Helyzet megosztva")}
                            </p>
                            <p className="text-[8px] opacity-65">
                              {isLiveMessage
                                ? (isLiveNow ? "A helyzet automatikusan frissül" : "Az élő megosztás véget ért")
                                : "Megosztott GTA helyszín"}
                            </p>
                          </div>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              openApp("maps", {
                                focusLocation: { x: cardLocation.x, y: cardLocation.y },
                                liveSessionId: isLiveMessage ? liveSessionId : undefined,
                                markerId: `message-${m.id}`,
                                label: isLiveMessage ? (m.liveLocationData?.label || "Élő helyzet") : (m.locationData?.label || "Megosztott hely"),
                                tone: isLiveMessage && isLiveNow ? "green" : "red",
                              });
                            }}
                            className="flex h-7 items-center justify-center gap-1 rounded-lg bg-white/10 px-2 text-[8px] font-bold"
                          >
                            <MapIcon className="h-3 w-3" /> Térkép
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              void fetchNui("maps:setWaypoint", { x: cardLocation.x, y: cardLocation.y });
                              notify({
                                appId: "maps",
                                title: t("gpsRouteSet") || "GPS útvonal beállítva",
                                body: m.liveLocationData?.label || m.locationData?.label || t("locationShared") || "Megosztott helyszín",
                                tile: "bg-app-green",
                              });
                            }}
                            className="flex h-7 items-center justify-center gap-1 rounded-lg bg-blue-600 px-2 text-[8px] font-bold text-white"
                          >
                            <Navigation className="h-3 w-3" /> GPS
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                  {m.type === "location" && !cardLocation && (
                    <div className="mb-1 flex items-center gap-2 rounded-xl bg-black/10 p-2 text-xs">
                      <MapPin className="h-5 w-5 shrink-0 text-red-500" />
                      <div>
                        <p className="font-semibold">{t("locationShared") || "Helyzet megosztva"}</p>
                        <p className="text-[10px] opacity-80">Helyadat nem elérhető</p>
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
                onClick={() => { void sendCurrentLocation(active.id); }}
                className="flex flex-col items-center gap-1 p-2 rounded-xl text-xs font-medium border border-border text-foreground"
              >
                <MapPin className="h-5 w-5 text-red-500" />
                <span>{t("gpsLocation") || "GPS Hely"}</span>
              </button>

              <button
                type="button"
                onClick={() => { void sendLiveLocation(active); }}
                disabled={!mapConfig.liveShareEnabled}
                className="flex flex-col items-center gap-1 rounded-xl border border-border p-2 text-xs font-medium text-foreground disabled:opacity-40"
              >
                <Radio className="h-5 w-5 text-emerald-500" />
                <span>Élő hely</span>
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
              ref={messageInputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t("typeMessage")}
              autoFocus={Boolean(appPayload?.focusComposer)}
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
                const matchingContact = contacts.find(
                  (contact) => phoneDigits(contact.number) === phoneDigits(to.trim()),
                );
                const id = startConversation(to.trim(), draft.trim(), { displayName: matchingContact?.name });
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
