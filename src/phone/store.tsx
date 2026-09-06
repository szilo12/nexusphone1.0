import { useMemo, type ReactNode } from "react";

import { SettingsProvider, useSettingsStore } from "./stores/settingsStore";
import { PhoneCoreProvider, usePhoneCoreStore } from "./stores/phoneCoreStore";
import { ContactsProvider, useContactsStore } from "./stores/contactsStore";
import { CallsProvider, useCallsStore } from "./stores/callsStore";
import { MessagesProvider, useMessagesStore } from "./stores/messagesStore";
import { NotificationsProvider, useNotificationsStore } from "./stores/notificationsStore";
import { LiveActivitiesProvider, useLiveActivitiesStore } from "./stores/liveActivitiesStore";
import { ClockProvider, useClockStore } from "./stores/clockStore";
import { GalleryProvider, useGalleryStore } from "./stores/galleryStore";
import { AppsProvider, useAppsStore } from "./stores/appsStore";
import { BankProvider, useBankStore } from "./stores/bankStore";
import { InstallProvider } from "./stores/installStore";
import { SetupProvider } from "./stores/setupStore";
import { MusicProvider, useMusicStore } from "./stores/musicStore";
import { AccountProvider, useAccountStore } from "./stores/accountStore";
import { InstaSnapProvider, useInstaSnapStore } from "./stores/instasnapStore";
import { usePreviewContext } from "./previewContext";

// Re-export individual stores
export { useSettingsStore } from "./stores/settingsStore";
export { usePhoneCoreStore } from "./stores/phoneCoreStore";
export { useContactsStore } from "./stores/contactsStore";
export { useCallsStore } from "./stores/callsStore";
export { useMessagesStore } from "./stores/messagesStore";
export { useNotificationsStore } from "./stores/notificationsStore";
export { useLiveActivitiesStore } from "./stores/liveActivitiesStore";
export { useClockStore } from "./stores/clockStore";
export { useGalleryStore } from "./stores/galleryStore";
export { useAppsStore } from "./stores/appsStore";
export { useBankStore } from "./stores/bankStore";
export { useInstallStore } from "./stores/installStore";
export { useSetupStore } from "./stores/setupStore";
export { useMusicStore } from "./stores/musicStore";
export { useAccountStore } from "./stores/accountStore";
export { useInstaSnapStore } from "./stores/instasnapStore";

/**
 * Master PhoneProvider wrapping all isolated sub-stores
 */
export function PhoneProvider({ children }: { children: ReactNode }) {
  return (
    <SettingsProvider>
      <PhoneCoreProvider>
        <NotificationsProvider>
          <LiveActivitiesProvider>
            <ClockProvider>
              <AppsProvider>
            <ContactsProvider>
              <CallsProvider>
                <MessagesProvider>
                  <GalleryProvider>
                    <AccountProvider>
                      <BankProvider>
                        <InstallProvider>
                          <MusicProvider>
                            <InstaSnapProvider>
                              <SetupProvider>{children}</SetupProvider>
                            </InstaSnapProvider>
                          </MusicProvider>
                        </InstallProvider>
                      </BankProvider>
                    </AccountProvider>
                  </GalleryProvider>
                </MessagesProvider>
              </CallsProvider>
            </ContactsProvider>
              </AppsProvider>
            </ClockProvider>
          </LiveActivitiesProvider>
        </NotificationsProvider>
      </PhoneCoreProvider>
    </SettingsProvider>
  );
}

/**
 * Legacy unified hook aggregating individual sub-stores for backward compatibility
 */
export function usePhone() {
  const settings = useSettingsStore();
  const core = usePhoneCoreStore();
  const contacts = useContactsStore();
  const calls = useCallsStore();
  const messages = useMessagesStore();
  const notifications = useNotificationsStore();
  const gallery = useGalleryStore();
  const apps = useAppsStore();
  const bank = useBankStore();
  const preview = usePreviewContext();
  const liveActivities = useLiveActivitiesStore();

  return useMemo(
    () => ({
      // Settings
      locale: settings.locale,
      setLocale: settings.setLocale,
      frameId: settings.frameId,
      setFrameId: settings.setFrameId,
      allowFrameChange: settings.allowFrameChange,
      setAllowFrameChange: settings.setAllowFrameChange,
      dark: settings.dark,
      setDark: settings.setDark,
      t: settings.t,

      // Quick Settings & Privacy
      airplaneMode: settings.airplaneMode,
      setAirplaneMode: settings.setAirplaneMode,
      dndMode: settings.dndMode,
      setDndMode: settings.setDndMode,
      soundMode: settings.soundMode,
      setSoundMode: settings.setSoundMode,
      brightness: settings.brightness,
      setBrightness: settings.setBrightness,
      backgroundBlur: settings.backgroundBlur,
      setBackgroundBlur: settings.setBackgroundBlur,
      nexusShare: settings.nexusShare,
      setNexusShare: settings.setNexusShare,
      notificationPrivacy: settings.notificationPrivacy,
      setNotificationPrivacy: settings.setNotificationPrivacy,

      // LB-Phone Settings Extensions
      wallpaper: settings.wallpaper,
      setWallpaper: settings.setWallpaper,
      lockWallpaper: settings.lockWallpaper,
      setLockWallpaper: settings.setLockWallpaper,
      ringtone: settings.ringtone,
      setRingtone: settings.setRingtone,
      notificationTone: settings.notificationTone,
      setNotificationTone: settings.setNotificationTone,
      ringtoneVolume: settings.ringtoneVolume,
      setRingtoneVolume: settings.setRingtoneVolume,
      notificationVolume: settings.notificationVolume,
      setNotificationVolume: settings.setNotificationVolume,
      phoneScale: settings.phoneScale,
      setPhoneScale: settings.setPhoneScale,
      pinCode: settings.pinCode,
      setPinCode: settings.setPinCode,
      streamerMode: settings.streamerMode,
      setStreamerMode: settings.setStreamerMode,
      lockLayout: settings.lockLayout,
      setLockLayout: settings.setLockLayout,
      openKeybind: settings.openKeybind,
      setOpenKeybind: settings.setOpenKeybind,
      isFiveMConnected: settings.isFiveMConnected,
      serverResourceName: settings.serverResourceName,

      // Phone Core
      activeDeviceId: core.activeDeviceId,
      activePhoneId: core.activePhoneId,
      locked: core.locked,
      lock: core.lock,
      unlock: core.unlock,
      currentApp: core.currentApp,
      // Az alkalmazásváltó előnézetében a mentett állapotot adjuk vissza,
      // hogy a kártya tényleg azt mutassa, ahol a felhasználó volt.
      appPayload: preview ? preview.payload : core.appPayload,
      openApp: core.openApp,
      closeApp: core.closeApp,
      recentApps: core.recentApps,
      recentPayloads: core.recentPayloads,
      setRecentPayload: core.setRecentPayload,
      removeRecentApp: core.removeRecentApp,
      closeAllApps: core.closeAllApps,
      phoneNumber: core.phoneNumber,
      setPhoneNumber: core.setPhoneNumber,
      pendingUnlockIntent: core.pendingUnlockIntent,
      setPendingUnlockIntent: core.setPendingUnlockIntent,
      activeConversationId: core.activeConversationId,
      setActiveConversationId: core.setActiveConversationId,

      // Contacts
      contacts: contacts.contacts,
      setContacts: contacts.setContacts,
      addContact: contacts.addContact,
      editContact: contacts.editContact,
      removeContact: contacts.removeContact,
      toggleFavorite: contacts.toggleFavorite,
      blockContact: contacts.blockContact,
      unblockContact: contacts.unblockContact,

      // Calls
      callHistory: calls.callHistory,
      setCallHistory: calls.setCallHistory,
      callState: calls.callState,
      startCall: calls.startCall,
      receiveCall: calls.receiveCall,
      answerCall: calls.answerCall,
      endCall: calls.endCall,

      // Messages
      conversations: messages.conversations,
      setConversations: messages.setConversations,
      sendMessage: messages.sendMessage,
      startConversation: messages.startConversation,
      ensureConversation: messages.ensureConversation,
      startGroupConversation: messages.startGroupConversation,
      markRead: messages.markRead,
      addReaction: messages.addReaction,
      receiveIncomingMessage: messages.receiveIncomingMessage,

      // Notifications
      notifications: notifications.notifications,
      latestHeadsUp: notifications.latestHeadsUp,
      setNotifications: notifications.setNotifications,
      notify: notifications.notify,
      dismissNotification: (id: string) => {
        const notif = notifications.notifications.find((n) => n.id === id);
        notifications.dismissNotification(id);
        if (notif?.appId) {
          if (typeof apps.badges[notif.appId] === "number") {
            apps.decrementBadge(notif.appId);
          }
        }
      },
      clearNotifications: () => {
        notifications.clearNotifications();
        apps.setBadges({});
        messages.setConversations(
          messages.conversations.map((c) => ({ ...c, unread: false, unreadCount: 0 }))
        );
        calls.setCallHistory(calls.callHistory.map((c) => ({ ...c, seen: true })));
      },
      clearHeadsUp: notifications.clearHeadsUp,

      // Live Activities / Dynamic Island
      liveActivities: liveActivities.activities,
      upsertLiveActivity: liveActivities.upsertActivity,
      updateLiveActivity: liveActivities.updateActivity,
      removeLiveActivity: liveActivities.removeActivity,
      clearLiveActivities: liveActivities.clearActivities,

      // Gallery
      photos: gallery.photos,
      setPhotos: gallery.setPhotos,
      addPhoto: gallery.addPhoto,
      deletePhoto: gallery.deletePhoto,

      // Apps & Badges
      installedApps: apps.apps,
      dockApps: apps.dockApps,
      gridSlots: apps.gridSlots,
      removeApp: apps.removeApp,
      addApp: apps.addApp,
      addWidget: apps.addWidget,
      moveApp: apps.moveApp,
      resetApps: apps.resetApps,
      badges: apps.badges,
      setBadge: apps.setBadge,
      clearBadge: apps.clearBadge,
      setBadges: apps.setBadges,
      incrementBadge: apps.incrementBadge,
      decrementBadge: apps.decrementBadge,
      getBadge: (appId: string): number => {
        // 1. Explicit FiveM or custom override from appsStore (takes absolute precedence)
        if (typeof apps.badges[appId] === "number") {
          return Math.max(0, apps.badges[appId]);
        }

        // 2. Exact count of active notifications for this specific application
        const targetAppId = appId === "calls" ? "phone" : appId;
        const activeNotifs = notifications.notifications.filter(
          (n) => n.appId === appId || (targetAppId === "phone" && (n.appId === "phone" || n.appId === "calls"))
        ).length;

        // If there are notifications, return the exact active notification count
        if (activeNotifs > 0) {
          return activeNotifs;
        }

        // If there are no notifications at all, always return 0 (no ghost badge)
        return 0;
      },
      clearAppBadge: (appId: string) => {
        apps.clearBadge(appId);
        const targetAppId = appId === "calls" ? "phone" : appId;
        const hasMatchingNotif = notifications.notifications.some(
          (n) => n.appId === appId || (targetAppId === "phone" && (n.appId === "phone" || n.appId === "calls"))
        );
        if (hasMatchingNotif) {
          notifications.setNotifications(
            notifications.notifications.filter(
              (n) => n.appId !== appId && (targetAppId !== "phone" || (n.appId !== "phone" && n.appId !== "calls"))
            )
          );
        }
        if (appId === "phone" || appId === "calls") {
          const hasUnseen = calls.callHistory.some((c) => c.missed && !(c as any).seen);
          if (hasUnseen) {
            calls.setCallHistory(calls.callHistory.map((c) => ({ ...c, seen: true })));
          }
        }
        if (appId === "messages") {
          const hasUnread = messages.conversations.some((c) => c.unread || (c.unreadCount ?? 0) > 0);
          if (hasUnread) {
            messages.setConversations(
              messages.conversations.map((c) => ({ ...c, unread: false, unreadCount: 0 }))
            );
          }
        }
      },
      setDockSlot: apps.setDockSlot,
      removeFromDock: apps.removeFromDock,
      addToDock: apps.addToDock,

      // Bank
      bankBalance: bank.balance,
      cashBalance: bank.cash,
      bankAccount: bank.bankAccount,
      bankTransactions: bank.transactions,
      setBankData: bank.setBankData,
      transferMoney: bank.transferMoney,
    }),
    [settings, core, contacts, calls, messages, notifications, gallery, apps, bank],
  );
}
