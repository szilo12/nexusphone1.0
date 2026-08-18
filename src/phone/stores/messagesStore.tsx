import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { SEED_CONVERSATIONS } from "../data";
import type { ChatMessage, Conversation } from "../types";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { useNotificationsStore } from "./notificationsStore";
import { phoneDigits } from "../phoneNumber";

const now = () =>
  new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });

const uid = () => Math.random().toString(36).slice(2, 10);
const requestUid = (prefix: string) => `${prefix}-${Date.now()}-${uid()}`;

export type SendMessageOptions = {
  text?: string;
  type?: "text" | "image" | "video" | "voice" | "gif" | "location" | "contact";
  mediaUrl?: string;
  replyToId?: string;
  contactData?: { name: string; number: string; avatar?: string };
  locationData?: { x: number; y: number; label?: string };
  liveLocationData?: ChatMessage["liveLocationData"];
  /** UI-only display name for a direct conversation; never trusted as a recipient identifier. */
  displayName?: string;
};

type MessageAckPayload = {
  ok?: boolean;
  requestId?: string;
  clientMessageId?: string;
  messageId?: string;
  convId?: string;
  error?: string;
};

type MessagesContextType = {
  conversations: Conversation[];
  setConversations: (conversations: Conversation[]) => void;
  sendMessage: (conversationId: string, options: string | SendMessageOptions) => void;
  startConversation: (number: string, text: string, options?: Partial<SendMessageOptions>) => string;
  ensureConversation: (number: string, displayName?: string) => string;
  startGroupConversation: (groupName: string, numbers: string[]) => string;
  markRead: (id: string) => void;
  addReaction: (messageId: string, emoji: string) => void;
  receiveIncomingMessage: (msg: ChatMessage) => void;
};

const MessagesContext = createContext<MessagesContextType | null>(null);

export function MessagesProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversationsState] = useState<Conversation[]>(SEED_CONVERSATIONS);
  const { notify } = useNotificationsStore();
  const conversationsRef = useRef<Conversation[]>(SEED_CONVERSATIONS);
  const pendingMessagesRef = useRef(new Map<string, { conversationId: string; clientMessageId: string }>());
  const seenIncomingIdsRef = useRef(new Set<string>());

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  const receiveIncomingMessage = useCallback((msg: ChatMessage | any) => {
    if (!msg) return;
    const incomingId = msg.id ? String(msg.id) : "";
    if (incomingId && seenIncomingIdsRef.current.has(incomingId)) return;
    if (incomingId) seenIncomingIdsRef.current.add(incomingId);

    const normalized: ChatMessage = {
      id: msg.id || uid(),
      convId: msg.convId || msg.conversationId,
      from: msg.from || "them",
      sender: msg.sender || msg.fromNumber || msg.number,
      text: msg.text || msg.content || msg.message || "",
      type: msg.type || msg.msgType || "text",
      mediaUrl: msg.mediaUrl,
      replyToId: msg.replyToId,
      contactData: msg.contactData,
      locationData: msg.locationData,
      liveLocationData: msg.liveLocationData,
      status: msg.status || "delivered",
      time: msg.time || now(),
    };

    setConversationsState((prev) => {
      const convId = normalized.convId;
      const existingIndex = prev.findIndex(
        (c) => (convId && (c.id === convId || c.convId === convId)) || (normalized.sender && c.number === normalized.sender)
      );

      if (existingIndex !== -1) {
        const incomingDisplayName = msg.senderName || msg.name;
        return prev.map((c, i) =>
          i === existingIndex
            ? {
                ...c,
                name: incomingDisplayName || c.name,
                unread: true,
                unreadCount: (c.unreadCount || 0) + 1,
                messages: [...c.messages, { ...normalized, from: "them" }],
              }
            : c,
        );
      } else {
        const newConvId = convId || uid();
        const newConv: Conversation = {
          id: newConvId,
          convId: newConvId,
          name: msg.senderName || msg.name || normalized.sender || "Ismeretlen",
          number: normalized.sender || "",
          unread: true,
          unreadCount: 1,
          messages: [{ ...normalized, from: "them" }],
        };
        return [newConv, ...prev];
      }
    });

    const senderTitle = msg.senderName || msg.name || msg.sender || "Új üzenet";
    const bodyText = msg.text || msg.message || msg.content || "Melléklet";
    notify({
      appId: "messages",
      title: senderTitle,
      body: bodyText,
      tile: "bg-gradient-to-br from-app-blue to-app-sky",
      payload: {
        convId: normalized.convId,
        conversationId: normalized.convId,
        number: normalized.sender,
        senderName: senderTitle,
        messageId: normalized.id,
        notificationGroupKey: normalized.convId || normalized.sender || senderTitle,
        messageLines: [{ id: normalized.id, text: bodyText, time: normalized.time }],
      },
    });
  }, [notify]);

  // NUI Event Listeners
  useNuiEvent("phone:deviceReady", () => {
    if (!isFiveMEnv()) return;
    pendingMessagesRef.current.clear();
    seenIncomingIdsRef.current.clear();
    setConversationsState([]);
  });

  useNuiEvent("phone:deviceClosed", () => {
    if (!isFiveMEnv()) return;
    pendingMessagesRef.current.clear();
    seenIncomingIdsRef.current.clear();
    setConversationsState([]);
  });

  useNuiEvent<Conversation[]>("setConversations", (convs) => {
    if (!Array.isArray(convs)) return;

    for (const conversation of convs) {
      for (const message of conversation.messages || []) {
        if (message?.id) seenIncomingIdsRef.current.add(String(message.id));
      }
    }

    setConversationsState((previous) => {
      // A server snapshot may arrive while one or more rapid sends are still waiting
      // for an ACK. Preserve those optimistic messages instead of letting an older
      // snapshot make them disappear/flicker.
      const next = convs.map((conversation) => ({
        ...conversation,
        messages: [...(conversation.messages || [])],
      }));

      for (const pending of pendingMessagesRef.current.values()) {
        const oldConversation = previous.find((conversation) => conversation.id === pending.conversationId);
        const optimistic = oldConversation?.messages.find((message) => message.id === pending.clientMessageId);
        if (!optimistic) continue;

        let target = next.find((conversation) => conversation.id === pending.conversationId);
        if (!target && oldConversation) {
          target = { ...oldConversation, messages: [] };
          next.unshift(target);
        }
        if (target && !target.messages.some((message) => message.id === optimistic.id)) {
          target.messages.push(optimistic);
        }
      }

      return next;
    });
  });

  useNuiEvent<ChatMessage | any>("receiveMessage", (msg) => {
    if (msg) receiveIncomingMessage(msg);
  });

  useNuiEvent<ChatMessage | any>("newMessage", (msg) => {
    if (msg) receiveIncomingMessage(msg);
  });

  useNuiEvent<ChatMessage | any>("messages:newMessage", (msg) => {
    if (msg) receiveIncomingMessage(msg);
  });

  useNuiEvent<MessageAckPayload>("messages:messageAck", (data) => {
    const requestId = data?.requestId ? String(data.requestId) : "";
    if (!requestId) return;
    const pending = pendingMessagesRef.current.get(requestId);
    if (!pending) return; // stale/duplicate ACK from an older send

    pendingMessagesRef.current.delete(requestId);
    const finalId = data.messageId || data.clientMessageId || pending.clientMessageId;

    setConversationsState((prev) =>
      prev.map((conversation) =>
        conversation.id !== pending.conversationId
          ? conversation
          : {
              ...conversation,
              messages: conversation.messages.map((message) =>
                message.id === pending.clientMessageId
                  ? {
                      ...message,
                      id: finalId,
                      status: data.ok === false ? "failed" : "delivered",
                      requestId,
                    }
                  : message,
              ),
            },
      ),
    );
  });

  useNuiEvent<{ id: string }>("messages:markRead", (data) => {
    if (data?.id) {
      setConversationsState((prev) =>
        prev.map((c) => (c.id === data.id ? { ...c, unread: false, unreadCount: 0 } : c))
      );
    }
  });

  const sendMessage = useCallback((conversationId: string, opts: string | SendMessageOptions) => {
    const options: SendMessageOptions = typeof opts === "string" ? { text: opts, type: "text" } : opts;
    const clientMessageId = requestUid("msg");
    const requestId = requestUid("send");
    const msg: ChatMessage = {
      id: clientMessageId,
      requestId,
      convId: conversationId,
      from: "me",
      text: options.text || "",
      type: options.type || "text",
      mediaUrl: options.mediaUrl,
      replyToId: options.replyToId,
      contactData: options.contactData,
      locationData: options.locationData,
      liveLocationData: options.liveLocationData,
      status: isFiveMEnv() ? "sending" : "delivered",
      time: now(),
    };

    pendingMessagesRef.current.set(requestId, { conversationId, clientMessageId });
    setConversationsState((prev) =>
      prev.map((c) =>
        c.id === conversationId && !c.messages.some((message) => message.id === clientMessageId)
          ? { ...c, messages: [...c.messages, msg] }
          : c,
      ),
    );

    if (isFiveMEnv()) {
      const conv = conversationsRef.current.find((c) => c.id === conversationId);
      const targetNumbers = conv ? (conv.members ? conv.members.map((m) => m.phone_number) : [conv.number]) : [];
      void fetchNui<{ ok?: boolean; error?: string }>("sendMessage", {
        requestId,
        clientMessageId,
        convId: conversationId,
        targetNumbers,
        msgType: msg.type,
        content: msg.text,
        mediaUrl: msg.mediaUrl,
        replyToId: msg.replyToId,
        contactData: msg.contactData,
        locationData: msg.locationData,
        liveLocationData: msg.liveLocationData,
      }).then((result) => {
        if (result?.ok !== false) return;
        if (!pendingMessagesRef.current.has(requestId)) return;
        pendingMessagesRef.current.delete(requestId);
        setConversationsState((prev) =>
          prev.map((conversation) =>
            conversation.id !== conversationId
              ? conversation
              : {
                  ...conversation,
                  messages: conversation.messages.map((message) =>
                    message.id === clientMessageId ? { ...message, status: "failed" } : message,
                  ),
                },
          ),
        );
      });
    } else {
      pendingMessagesRef.current.delete(requestId);
    }
  }, []);

  const ensureConversation = useCallback((number: string, displayName?: string) => {
    const normalized = phoneDigits(number);
    const existing = conversationsRef.current.find(
      (conversation) => !conversation.isGroup && phoneDigits(conversation.number) === normalized,
    );

    if (existing) {
      const requestedName = displayName?.trim();
      if (requestedName && requestedName !== existing.name) {
        setConversationsState((prev) =>
          prev.map((conversation) =>
            conversation.id === existing.id
              ? { ...conversation, name: requestedName }
              : conversation,
          ),
        );
      }
      return existing.id;
    }

    const id = uid();
    const newConv: Conversation = {
      id,
      convId: id,
      name: displayName?.trim() || number,
      number,
      unread: false,
      unreadCount: 0,
      messages: [],
    };

    setConversationsState((prev) => {
      // A fast double navigation must not create duplicate empty conversations.
      const duplicate = prev.find(
        (conversation) => !conversation.isGroup && phoneDigits(conversation.number) === normalized,
      );
      return duplicate ? prev : [newConv, ...prev];
    });
    return id;
  }, []);

  const startConversation = useCallback((number: string, text: string, options?: Partial<SendMessageOptions>) => {
    const normalized = phoneDigits(number);
    const existing = conversationsRef.current.find(
      (conversation) => !conversation.isGroup && phoneDigits(conversation.number) === normalized,
    );
    const id = existing?.id || uid();
    const clientMessageId = requestUid("msg");
    const requestId = requestUid("send");
    const newMsg: ChatMessage = {
      id: clientMessageId,
      requestId,
      convId: id,
      from: "me",
      text,
      type: options?.type || "text",
      mediaUrl: options?.mediaUrl,
      time: now(),
      status: isFiveMEnv() ? "sending" : "delivered",
    };

    pendingMessagesRef.current.set(requestId, { conversationId: id, clientMessageId });

    setConversationsState((prev) => {
      const match = prev.find(
        (conversation) => !conversation.isGroup && phoneDigits(conversation.number) === normalized,
      );
      if (match) {
        return prev.map((conversation) =>
          conversation.id === match.id
            ? {
                ...conversation,
                name: options?.displayName?.trim() || conversation.name,
                messages: conversation.messages.some((message) => message.id === clientMessageId)
                  ? conversation.messages
                  : [...conversation.messages, { ...newMsg, convId: conversation.id }],
              }
            : conversation,
        );
      }

      const newConv: Conversation = {
        id,
        convId: id,
        name: options?.displayName?.trim() || number,
        number,
        unread: false,
        unreadCount: 0,
        messages: [newMsg],
      };
      return [newConv, ...prev];
    });

    if (isFiveMEnv()) {
      void fetchNui<{ ok?: boolean }>("sendMessage", {
        requestId,
        clientMessageId,
        convId: id,
        targetNumbers: [number],
        msgType: newMsg.type,
        content: text,
        mediaUrl: newMsg.mediaUrl,
      });
    } else {
      pendingMessagesRef.current.delete(requestId);
    }

    return id;
  }, []);

  const startGroupConversation = useCallback((groupName: string, numbers: string[]) => {
    const id = uid();
    const newConv: Conversation = {
      id,
      name: groupName,
      number: numbers.join(", "),
      isGroup: true,
      members: numbers.map((n) => ({ phone_number: n })),
      unread: false,
      messages: [],
    };

    setConversationsState((prev) => [newConv, ...prev]);
    return id;
  }, []);

  const markRead = useCallback((id: string) => {
    setConversationsState((prev) => {
      const conv = prev.find((c) => c.id === id);
      if (!conv || (!conv.unread && (conv.unreadCount ?? 0) === 0)) {
        return prev;
      }
      return prev.map((c) => (c.id === id ? { ...c, unread: false, unreadCount: 0 } : c));
    });

    if (isFiveMEnv()) {
      fetchNui("markReadConversation", { id });
    }
  }, []);

  const addReaction = useCallback((messageId: string, emoji: string) => {
    setConversationsState((prev) =>
      prev.map((c) => ({
        ...c,
        messages: c.messages.map((m) => {
          if (m.id !== messageId) return m;
          const currentReactions = m.reactions || [];
          const existing = currentReactions.find((r) => r.emoji === emoji);
          const updated = existing
            ? currentReactions.map((r) => (r.emoji === emoji ? { ...r, count: r.count + 1 } : r))
            : [...currentReactions, { emoji, count: 1 }];
          return { ...m, reactions: updated };
        }),
      })),
    );

    if (isFiveMEnv()) {
      fetchNui("addReaction", { messageId, emoji });
    }
  }, []);

  return (
    <MessagesContext.Provider
      value={{
        conversations,
        setConversations: setConversationsState,
        sendMessage,
        startConversation,
        ensureConversation,
        startGroupConversation,
        markRead,
        addReaction,
        receiveIncomingMessage,
      }}
    >
      {children}
    </MessagesContext.Provider>
  );
}

export function useMessagesStore() {
  const ctx = useContext(MessagesContext);
  if (!ctx) throw new Error("useMessagesStore must be used inside <MessagesProvider>");
  return ctx;
}
