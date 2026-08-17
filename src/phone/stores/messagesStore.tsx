import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { SEED_CONVERSATIONS } from "../data";
import type { ChatMessage, Conversation } from "../types";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { useNotificationsStore } from "./notificationsStore";

const now = () =>
  new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" });

const uid = () => Math.random().toString(36).slice(2, 10);

export type SendMessageOptions = {
  text?: string;
  type?: "text" | "image" | "video" | "voice" | "gif" | "location" | "contact";
  mediaUrl?: string;
  replyToId?: string;
  contactData?: { name: string; number: string; avatar?: string };
  locationData?: { x: number; y: number; label?: string };
};

type MessagesContextType = {
  conversations: Conversation[];
  setConversations: (conversations: Conversation[]) => void;
  sendMessage: (conversationId: string, options: string | SendMessageOptions) => void;
  startConversation: (number: string, text: string, options?: Partial<SendMessageOptions>) => string;
  startGroupConversation: (groupName: string, numbers: string[]) => string;
  markRead: (id: string) => void;
  addReaction: (messageId: string, emoji: string) => void;
  receiveIncomingMessage: (msg: ChatMessage) => void;
};

const MessagesContext = createContext<MessagesContextType | null>(null);

export function MessagesProvider({ children }: { children: ReactNode }) {
  const [conversations, setConversationsState] = useState<Conversation[]>(SEED_CONVERSATIONS);
  const { notify } = useNotificationsStore();

  const receiveIncomingMessage = useCallback((msg: ChatMessage | any) => {
    if (!msg) return;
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
      status: msg.status || "delivered",
      time: msg.time || now(),
    };

    setConversationsState((prev) => {
      const convId = normalized.convId;
      const existingIndex = prev.findIndex(
        (c) => (convId && (c.id === convId || c.convId === convId)) || (normalized.sender && c.number === normalized.sender)
      );

      if (existingIndex !== -1) {
        return prev.map((c, i) =>
          i === existingIndex
            ? {
                ...c,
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
          name: normalized.sender || "Ismeretlen",
          number: normalized.sender || "",
          unread: true,
          unreadCount: 1,
          messages: [{ ...normalized, from: "them" }],
        };
        return [newConv, ...prev];
      }
    });

    const senderTitle = msg.sender || msg.name || "Új üzenet";
    const bodyText = msg.text || msg.message || msg.content || "Melléklet";
    notify({
      appId: "messages",
      title: senderTitle,
      body: bodyText,
      tile: "bg-gradient-to-br from-app-blue to-app-sky",
    });
  }, [notify]);

  // NUI Event Listeners
  useNuiEvent("phone:deviceReady", () => {
    if (isFiveMEnv()) setConversationsState([]);
  });

  useNuiEvent("phone:deviceClosed", () => {
    if (isFiveMEnv()) setConversationsState([]);
  });

  useNuiEvent<Conversation[]>("setConversations", (convs) => {
    if (Array.isArray(convs)) {
      setConversationsState(convs);
    }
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

  useNuiEvent<{ id: string }>("messages:markRead", (data) => {
    if (data?.id) {
      setConversationsState((prev) =>
        prev.map((c) => (c.id === data.id ? { ...c, unread: false, unreadCount: 0 } : c))
      );
    }
  });

  const sendMessage = useCallback((conversationId: string, opts: string | SendMessageOptions) => {
    const options: SendMessageOptions = typeof opts === "string" ? { text: opts, type: "text" } : opts;
    const msgId = uid();
    const msg: ChatMessage = {
      id: msgId,
      convId: conversationId,
      from: "me",
      text: options.text || "",
      type: options.type || "text",
      mediaUrl: options.mediaUrl,
      replyToId: options.replyToId,
      contactData: options.contactData,
      locationData: options.locationData,
      status: "delivered",
      time: now(),
    };

    setConversationsState((prev) =>
      prev.map((c) =>
        c.id === conversationId ? { ...c, messages: [...c.messages, msg] } : c,
      ),
    );

    if (isFiveMEnv()) {
      const conv = conversations.find((c) => c.id === conversationId);
      const targetNumbers = conv ? (conv.members ? conv.members.map((m) => m.phone_number) : [conv.number]) : [];
      fetchNui("sendMessage", {
        convId: conversationId,
        targetNumbers,
        msgType: msg.type,
        content: msg.text,
        mediaUrl: msg.mediaUrl,
        replyToId: msg.replyToId,
      });
    }
  }, [conversations]);

  const startConversation = useCallback((number: string, text: string, options?: Partial<SendMessageOptions>) => {
    const id = uid();
    const newMsg: ChatMessage = {
      id: uid(),
      convId: id,
      from: "me",
      text,
      type: options?.type || "text",
      mediaUrl: options?.mediaUrl,
      time: now(),
      status: "delivered",
    };

    const newConv: Conversation = {
      id,
      name: number,
      number,
      unread: false,
      messages: [newMsg],
    };

    setConversationsState((prev) => [newConv, ...prev]);

    if (isFiveMEnv()) {
      fetchNui("sendMessage", {
        convId: id,
        targetNumbers: [number],
        msgType: newMsg.type,
        content: text,
        mediaUrl: newMsg.mediaUrl,
      });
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
