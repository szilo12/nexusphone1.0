import type { CallEntry, Contact, Conversation, PhoneNotification } from "./types";

export const MOCK_CONTACTS: Contact[] = [
  { id: "c1", name: "Breze", number: "(205) 144-0416", favorite: true },
  { id: "c2", name: "Curtis Jackson", number: "(141) 555-1" },
  { id: "c3", name: "LB Office", number: "(033) 134-4313" },
  { id: "c4", name: "Loaf Scripts", number: "(480) 294-0940", favorite: true },
  { id: "c5", name: "Peter", number: "(156) 644-4151" },
  { id: "c6", name: "Kovács Anna", number: "(555) 018-2211", favorite: true },
];

export const MOCK_CALLS: CallEntry[] = [
  { id: "k1", number: "(205) 118-9847", direction: "incoming", missed: false, time: "15:36", seen: true } as any,
  { id: "k2", number: "(205) 923-1126", direction: "incoming", missed: true, time: "11:36", seen: true } as any,
  { id: "k3", number: "(205) 923-1126", direction: "outgoing", missed: true, time: "11:36", seen: true } as any,
  { id: "k4", name: "Breze", number: "(205) 144-0416", direction: "outgoing", missed: false, time: "02:36", seen: true } as any,
  { id: "k5", number: "(000) 000-0000", direction: "incoming", missed: true, time: "—", seen: true } as any,
  { id: "k6", name: "Loaf Scripts", number: "(480) 294-0940", direction: "incoming", missed: false, time: "—", seen: true } as any,
];

export const MOCK_CONVERSATIONS: Conversation[] = [
  {
    id: "m1",
    name: "Loaf Scripts",
    number: "(480) 294-0940",
    unread: false,
    messages: [
      { id: "m1a", from: "them", text: "Szia! Kész a szállítmány?", time: "12:38" },
      { id: "m1b", from: "me", text: "Igen, 10 perc és ott vagyok.", time: "12:40" },
      { id: "m1c", from: "them", text: "Sure Thing!", time: "12:42" },
    ],
  },
  {
    id: "m2",
    name: "Office Chat",
    number: "(081) 332-2233",
    unread: false,
    messages: [
      { id: "m2a", from: "them", sender: "Sally", text: "Hey everyone, please make sure to be on time for the meeting", time: "12:30" },
      { id: "m2b", from: "them", sender: "Peter", text: "please confirm the time", time: "12:36" },
      { id: "m2c", from: "them", sender: "Loaf Scripts", text: "is the meeting at 8pm?", time: "12:42" },
      { id: "m2d", from: "me", text: "Yes, it is", time: "16:43" },
    ],
  },
  {
    id: "m3",
    name: "(480) 294-0963",
    number: "(480) 294-0963",
    unread: false,
    messages: [{ id: "m3a", from: "them", text: "yeah i dont know whats going on, it was ...", time: "09:12" }],
  },
];

export const MOCK_NOTIFICATIONS: PhoneNotification[] = [
  {
    id: "n1",
    appId: "messages",
    title: "Loaf Scripts",
    body: "Sure Thing!",
    time: "12:42",
    tile: "bg-gradient-to-br from-app-green to-app-sky",
  },
  {
    id: "n2",
    appId: "bank",
    title: "Maze Bank",
    body: "Jóváírás: $2.500 — Fizetés (Mechanic)",
    time: "11:20",
    tile: "bg-gradient-to-br from-app-blue to-app-sky",
  },
  {
    id: "n3",
    appId: "phone",
    title: "Nem fogadott hívás",
    body: "(205) 923-1126",
    time: "11:36",
    tile: "bg-gradient-to-br from-app-green to-app-blue",
  },
];

export const MOCK_BANK_DATA = {
  balance: 42860,
  cash: 1240,
  bankAccount: 41620,
  transactions: [
    { id: "t1", label: "Fizetés — Mechanic", amount: 2500 },
    { id: "t2", label: "Tankolás — LTD", amount: -180 },
    { id: "t3", label: "Átutalás — Breze", amount: -1200 },
    { id: "t4", label: "Bolti eladás", amount: 640 },
  ],
};

export const MOCK_PHOTOS: any[] = [
  {
    id: "photo-1",
    url: "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=800&q=80",
    mediaType: "image",
    isFavourite: true,
    createdAt: Date.now() - 3600000 * 2,
    size: 2450000,
    width: 1920,
    height: 1080,
    metadata: { location: "Legion Square", mode: "rear" }
  },
  {
    id: "photo-2",
    url: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=800&q=80",
    mediaType: "image",
    isFavourite: false,
    createdAt: Date.now() - 3600000 * 5,
    size: 1980000,
    width: 1920,
    height: 1080,
    metadata: { location: "Vinewood Hills", mode: "selfie" }
  },
  {
    id: "photo-3",
    url: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=800&q=80",
    mediaType: "image",
    isFavourite: true,
    createdAt: Date.now() - 3600000 * 24,
    size: 3120000,
    width: 1920,
    height: 1080,
    metadata: { location: "Benny's Original Motorworks", mode: "rear" }
  },
  {
    id: "photo-4",
    url: "https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=800&q=80",
    mediaType: "image",
    isFavourite: false,
    createdAt: Date.now() - 3600000 * 48,
    size: 2150000,
    width: 1920,
    height: 1080,
    metadata: { location: "The Diamond Casino", mode: "rear" }
  }
];
