import { phoneDigits } from "./phoneNumber";
import type { PhoneNotification } from "./types";

export type MessageNotificationLine = {
  id?: string;
  text: string;
  time?: string;
};

const MESSAGE_APPS = new Set(["messages", "chat", "sms"]);

export function isMessageNotification(notification: Pick<PhoneNotification, "appId" | "payload">) {
  const appId = String(notification.appId || "").toLowerCase();
  return MESSAGE_APPS.has(appId) || Boolean(notification.payload?.convId) || Boolean(notification.payload?.conversationId);
}

export function getMessageNotificationGroupKey(notification: Pick<PhoneNotification, "appId" | "title" | "payload">) {
  if (!isMessageNotification(notification)) return null;
  const payload = notification.payload || {};
  const explicit = payload.notificationGroupKey || payload.convId || payload.conversationId;
  if (explicit) {
    const value = String(explicit);
    return value.startsWith("messages:") ? value : `messages:${value}`;
  }

  const number = phoneDigits(String(payload.number || payload.sender || payload.senderNumber || ""));
  if (number) return `messages:number:${number}`;

  const title = String(notification.title || "").trim().toLowerCase();
  return title ? `messages:title:${title}` : "messages:unknown";
}

function linesFrom(notification: PhoneNotification): MessageNotificationLine[] {
  const raw = notification.payload?.messageLines;
  if (Array.isArray(raw)) {
    return raw
      .map((line: any) => ({
        id: line?.id ? String(line.id) : undefined,
        text: String(line?.text ?? line?.body ?? "").trim(),
        time: line?.time ? String(line.time) : undefined,
      }))
      .filter((line: MessageNotificationLine) => line.text.length > 0);
  }

  const text = String(notification.body || "").trim();
  if (!text) return [];
  return [{
    id: notification.payload?.messageId ? String(notification.payload.messageId) : notification.id,
    text,
    time: notification.time,
  }];
}

export function mergeMessageNotifications(existing: PhoneNotification, incoming: PhoneNotification, maxLines = 8): PhoneNotification {
  const seen = new Set<string>();
  const merged: MessageNotificationLine[] = [];

  for (const line of [...linesFrom(existing), ...linesFrom(incoming)]) {
    const dedupeKey = line.id ? `id:${line.id}` : `text:${line.time || ""}:${line.text}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    merged.push(line);
  }

  const visibleLines = merged.slice(-Math.max(1, maxLines));
  return {
    ...existing,
    ...incoming,
    id: existing.id,
    title: incoming.title || existing.title,
    body: visibleLines[visibleLines.length - 1]?.text || incoming.body || existing.body,
    time: incoming.time || existing.time,
    payload: {
      ...(existing.payload || {}),
      ...(incoming.payload || {}),
      notificationGroupKey:
        incoming.payload?.notificationGroupKey
        || existing.payload?.notificationGroupKey
        || incoming.payload?.convId
        || existing.payload?.convId
        || incoming.payload?.conversationId
        || existing.payload?.conversationId
        || incoming.payload?.number
        || existing.payload?.number
        || incoming.title
        || existing.title,
      messageLines: visibleLines,
      messageCount: merged.length,
    },
  };
}

export function upsertGroupedNotification(notifications: PhoneNotification[], incoming: PhoneNotification, limit = 50) {
  const groupKey = getMessageNotificationGroupKey(incoming);
  if (!groupKey) return [incoming, ...notifications].slice(0, limit);

  const index = notifications.findIndex((item) => getMessageNotificationGroupKey(item) === groupKey);
  if (index === -1) return [incoming, ...notifications].slice(0, limit);

  const merged = mergeMessageNotifications(notifications[index], incoming);
  return [merged, ...notifications.filter((_, itemIndex) => itemIndex !== index)].slice(0, limit);
}

export function coalesceGroupedNotifications(notifications: PhoneNotification[], limit = 50) {
  let result: PhoneNotification[] = [];
  for (const notification of [...notifications].reverse()) {
    result = upsertGroupedNotification(result, notification, limit);
  }
  return result.slice(0, limit);
}
