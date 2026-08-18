export type Contact = {
  id: string;
  name: string;
  number: string;
  favorite?: boolean;
  avatar?: string;
  note?: string;
  blocked?: boolean;
};

export * from "./types/media";

export type CallEntry = {
  id: string;
  name?: string;
  number: string;
  direction: "incoming" | "outgoing";
  missed: boolean;
  time: string;
  duration?: number;
};

export type MessageReaction = {
  emoji: string;
  count: number;
};

export type ChatMessage = {
  id: string;
  convId?: string;
  from: "me" | "them";
  sender?: string;
  text: string;
  time: string;
  type?: "text" | "image" | "video" | "voice" | "gif" | "location" | "contact";
  mediaUrl?: string;
  replyToId?: string;
  status?: "sending" | "delivered" | "read" | "failed";
  requestId?: string;
  reactions?: MessageReaction[];
  contactData?: { name: string; number: string; avatar?: string };
  locationData?: { x: number; y: number; label?: string };
  liveLocationData?: {
    sessionId: string;
    ownerNumber?: string;
    ownerName?: string;
    label?: string;
    expiresAt?: number;
    active?: boolean;
    last?: { x: number; y: number; z?: number; heading?: number; label?: string };
  };
};

export type Conversation = {
  id: string;
  convId?: string;
  name: string;
  number: string;
  isGroup?: boolean;
  groupAvatar?: string;
  members?: { phone_number: string; phone_id?: string }[];
  unread: boolean;
  unreadCount?: number;
  messages: ChatMessage[];
  hasMore?: boolean;
};

export type PhoneNotification = {
  id: string;
  appId: string;
  title: string;
  body: string;
  time: string;
  tile?: string;
  payload?: any;
};

export type CallState = {
  active: boolean;
  callId?: string;
  requestId?: string;
  name: string;
  number: string;
  incoming: boolean;
  answered: boolean;
  seconds: number;
  status?: "dialing" | "ringing" | "incoming" | "connecting" | "active" | "ending" | "ended" | "failed";
  reason?: string;
  voiceProvider?: string;
};
