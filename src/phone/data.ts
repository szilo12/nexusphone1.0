import { isFiveMBuildMode } from "@/lib/nui";
import {
  MOCK_CALLS,
  MOCK_CONTACTS,
  MOCK_CONVERSATIONS,
  MOCK_NOTIFICATIONS,
  MOCK_BANK_DATA,
  MOCK_PHOTOS,
} from "./mockData";
import type { CallEntry, Contact, Conversation, PhoneNotification, PhoneMedia } from "./types";

// Production build excludes all mock/seed data. Frontend acts strictly as cache/UI state.
export const SEED_CONTACTS: Contact[] = isFiveMBuildMode() ? [] : MOCK_CONTACTS;
export const SEED_CALLS: CallEntry[] = isFiveMBuildMode() ? [] : MOCK_CALLS;
export const SEED_CONVERSATIONS: Conversation[] = isFiveMBuildMode() ? [] : MOCK_CONVERSATIONS;
export const SEED_NOTIFICATIONS: PhoneNotification[] = isFiveMBuildMode() ? [] : MOCK_NOTIFICATIONS;

export const INITIAL_BANK_DATA = isFiveMBuildMode()
  ? { balance: 0, cash: 0, bankAccount: 0, transactions: [] }
  : MOCK_BANK_DATA;

export const INITIAL_PHOTOS: PhoneMedia[] = isFiveMBuildMode() ? [] : (MOCK_PHOTOS as PhoneMedia[]);
