import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from "react";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNotificationsStore } from "./notificationsStore";
import { usePhoneCoreStore } from "./phoneCoreStore";

export interface NexusAccount {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string;
  bio?: string;
  phoneNumber?: string;
  verified?: boolean;
  isBusiness?: boolean;
  createdAt: string;
  lastLoginAt: string;
  postsCount?: number;
  followersCount?: number;
  followingCount?: number;
}

const DEFAULT_ACCOUNTS: NexusAccount[] = [];
const LEGACY_TEST_ACCOUNT_IDS = new Set(["acc_john_doe", "acc_lspd"]);

interface AccountContextType {
  activeAccount: NexusAccount | null;
  savedAccounts: NexusAccount[];
  isAuthenticated: boolean;
  isAuthModalOpen: boolean;
  authModalContext: string;
  openAuthModal: (contextReason?: string) => void;
  closeAuthModal: () => void;
  registerAccount: (params: {
    username: string;
    displayName: string;
    email: string;
    password?: string;
    avatarUrl?: string;
    bio?: string;
    isBusiness?: boolean;
  }) => Promise<{ success: boolean; error?: string; account?: NexusAccount }>;
  loginAccount: (
    identifier: string,
    password?: string
  ) => Promise<{ success: boolean; error?: string; account?: NexusAccount }>;
  selectSavedAccount: (accountId: string) => void;
  logoutAccount: () => void;
  updateProfile: (updates: Partial<NexusAccount>) => void;
  removeSavedAccount: (accountId: string) => void;
}

const AccountContext = createContext<AccountContextType | null>(null);

const STORAGE_KEY_ACTIVE = "nexus_phone_active_account";
const STORAGE_KEY_SAVED = "nexus_phone_saved_accounts";

export function AccountProvider({ children }: { children: ReactNode }) {
  const { addNotification } = useNotificationsStore();
  const { activeDeviceId, activePhoneId } = usePhoneCoreStore();

  const [savedAccounts, setSavedAccounts] = useState<NexusAccount[]>(() => {
    if (isFiveMEnv()) return DEFAULT_ACCOUNTS;
    try {
      const stored = localStorage.getItem(STORAGE_KEY_SAVED);
      if (stored) {
        const parsed = JSON.parse(stored) as NexusAccount[];
        if (Array.isArray(parsed)) return parsed.filter((account) => !LEGACY_TEST_ACCOUNT_IDS.has(account.id));
      }
    } catch {}
    return DEFAULT_ACCOUNTS;
  });

  const [activeAccount, setActiveAccount] = useState<NexusAccount | null>(() => {
    if (isFiveMEnv()) return null;
    try {
      const stored = localStorage.getItem(STORAGE_KEY_ACTIVE);
      if (stored) {
        const parsed = JSON.parse(stored) as NexusAccount;
        if (parsed?.id && !LEGACY_TEST_ACCOUNT_IDS.has(parsed.id)) return parsed;
      }
    } catch {}
    return DEFAULT_ACCOUNTS[0] || null;
  });

  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalContext, setAuthModalContext] = useState<string>("nexus");

  // Sync to LocalStorage
  useEffect(() => {
    if (isFiveMEnv()) return;
    if (activeAccount) {
      localStorage.setItem(STORAGE_KEY_ACTIVE, JSON.stringify(activeAccount));
    } else {
      localStorage.removeItem(STORAGE_KEY_ACTIVE);
    }
  }, [activeAccount]);

  useEffect(() => {
    if (isFiveMEnv()) return;
    localStorage.setItem(STORAGE_KEY_SAVED, JSON.stringify(savedAccounts));
  }, [savedAccounts]);

  // Every physical FiveM phone has its own account session. Clear the previous
  // device immediately, then hydrate only the currently selected inventory item.
  useEffect(() => {
    if (!isFiveMEnv()) return;
    setSavedAccounts([]);
    setActiveAccount(null);
    setIsAuthModalOpen(false);
    if (!activeDeviceId) return;
    let cancelled = false;

    fetchNui("auth_getAccounts", { deviceId: activeDeviceId, phoneId: activePhoneId }).then((res: any) => {
      if (cancelled) return;
      if (res && Array.isArray(res.accounts)) {
        setSavedAccounts(res.accounts);
        setActiveAccount(null);
        if (res.activeAccountId) {
          const matched = res.accounts.find((a: NexusAccount) => a.id === res.activeAccountId);
          if (matched) setActiveAccount(matched);
        }
      }
    });

    const handleServerAuthEvent = (event: MessageEvent) => {
      if (event.data?.action === "syncNexusAccount") {
        const payload = event.data.payload || {};
        if (payload.deviceId && payload.deviceId !== activeDeviceId) return;
        if (payload.phoneId && activePhoneId && payload.phoneId !== activePhoneId) return;
        const account = payload.account || payload;
        if (account) {
          setActiveAccount(account);
          setSavedAccounts((prev) => {
            const exists = prev.some((a) => a.id === account.id);
            return exists ? prev.map((a) => (a.id === account.id ? account : a)) : [account, ...prev];
          });
        }
      }
    };

    window.addEventListener("message", handleServerAuthEvent);
    return () => {
      cancelled = true;
      window.removeEventListener("message", handleServerAuthEvent);
    };
  }, [activeDeviceId, activePhoneId]);

  const openAuthModal = useCallback((contextReason: string = "nexus") => {
    setAuthModalContext(contextReason);
    setIsAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, []);

  // Register a new Nexus Account
  const registerAccount = useCallback(
    async (params: {
      username: string;
      displayName: string;
      email: string;
      password?: string;
      avatarUrl?: string;
      bio?: string;
      isBusiness?: boolean;
    }) => {
      const cleanUsername = params.username.trim().toLowerCase().replace(/[^a-z0-9_.]/g, "");
      if (!cleanUsername) {
        return { success: false, error: "Érvénytelen felhasználónév!" };
      }

      // Check if username already exists in saved accounts
      if (savedAccounts.some((a) => a.username.toLowerCase() === cleanUsername)) {
        return { success: false, error: "Ez a felhasználónév már foglalt!" };
      }

      const defaultAvatar = `https://api.dicebear.com/7.x/bottts/svg?seed=${cleanUsername}`;
      const newAcc: NexusAccount = {
        id: `acc_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        username: cleanUsername,
        displayName: params.displayName.trim() || cleanUsername,
        email: params.email.trim() || `${cleanUsername}@nexus.ls`,
        avatarUrl: params.avatarUrl || defaultAvatar,
        bio: params.bio || "Új Los Santos Nexus Fiók ✨",
        isBusiness: !!params.isBusiness,
        verified: false,
        createdAt: new Date().toISOString(),
        lastLoginAt: new Date().toISOString(),
        postsCount: 0,
        followersCount: 0,
        followingCount: 0,
      };

      setSavedAccounts((prev) => [newAcc, ...prev.filter((a) => a.id !== newAcc.id)]);
      setActiveAccount(newAcc);
      setIsAuthModalOpen(false);

      addNotification({
        id: `notif_auth_${Date.now()}`,
        appId: "settings",
        title: "Nexus Fiók Létrehozva",
        body: `Üdvözlünk, ${newAcc.displayName}! A fiókod készen áll.`,
        time: "Most",
      });

      if (isFiveMEnv()) {
        try {
          await fetchNui("auth_register", {
            account: newAcc,
            password: params.password,
            deviceId: activeDeviceId,
            phoneId: activePhoneId,
          });
        } catch (e) {
          console.warn("[nexus-phone] FiveM register error", e);
        }
      }

      return { success: true, account: newAcc };
    },
    [savedAccounts, addNotification, activeDeviceId, activePhoneId]
  );

  // Login to an existing account with username or email
  const loginAccount = useCallback(
    async (identifier: string, password?: string) => {
      const cleanIdent = identifier.trim().toLowerCase();
      const existing = savedAccounts.find(
        (a) => a.username.toLowerCase() === cleanIdent || a.email.toLowerCase() === cleanIdent
      );

      if (!existing) {
        // Create dynamic account if in development or FiveM
        const cleanUser = cleanIdent.replace(/@.*$/, "").replace(/[^a-z0-9_.]/g, "") || "player";
        const newAcc: NexusAccount = {
          id: `acc_${Date.now()}`,
          username: cleanUser,
          displayName: cleanUser.charAt(0).toUpperCase() + cleanUser.slice(1),
          email: identifier.includes("@") ? identifier : `${cleanUser}@nexus.ls`,
          avatarUrl: `https://api.dicebear.com/7.x/bottts/svg?seed=${cleanUser}`,
          bio: "Los Santos lakos | Nexus Fiók",
          createdAt: new Date().toISOString(),
          lastLoginAt: new Date().toISOString(),
          postsCount: 0,
          followersCount: 0,
          followingCount: 0,
        };

        setSavedAccounts((prev) => [newAcc, ...prev]);
        setActiveAccount(newAcc);
        setIsAuthModalOpen(false);

        if (isFiveMEnv()) {
          fetchNui("auth_login", {
            identifier,
            password,
            account: newAcc,
            deviceId: activeDeviceId,
            phoneId: activePhoneId,
          });
        }

        return { success: true, account: newAcc };
      }

      const updated = { ...existing, lastLoginAt: new Date().toISOString() };
      setActiveAccount(updated);
      setSavedAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setIsAuthModalOpen(false);

      addNotification({
        id: `notif_login_${Date.now()}`,
        appId: "settings",
        title: "Sikeres Bejelentkezés",
        body: `Bejelentkeztél mint ${updated.displayName} (@${updated.username})`,
        time: "Most",
      });

      if (isFiveMEnv()) {
        fetchNui("auth_login", {
          identifier,
          password,
          account: updated,
          deviceId: activeDeviceId,
          phoneId: activePhoneId,
        });
      }

      return { success: true, account: updated };
    },
    [savedAccounts, addNotification, activeDeviceId, activePhoneId]
  );

  // Quick 1-tap selection from Google-style Account Picker
  const selectSavedAccount = useCallback(
    (accountId: string) => {
      const found = savedAccounts.find((a) => a.id === accountId);
      if (found) {
        const updated = { ...found, lastLoginAt: new Date().toISOString() };
        setActiveAccount(updated);
        setSavedAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        setIsAuthModalOpen(false);

        addNotification({
          id: `notif_switch_${Date.now()}`,
          appId: "settings",
          title: "Fiókváltás",
          body: `Aktív fiók: ${updated.displayName}`,
          time: "Most",
        });

        if (isFiveMEnv()) {
          fetchNui("auth_switchAccount", {
            accountId: updated.id,
            deviceId: activeDeviceId,
            phoneId: activePhoneId,
          });
        }
      }
    },
    [savedAccounts, addNotification, activeDeviceId, activePhoneId]
  );

  // Logout from current account
  const logoutAccount = useCallback(() => {
    setActiveAccount(null);
    addNotification({
      id: `notif_logout_${Date.now()}`,
      appId: "settings",
      title: "Kijelentkezve",
      body: "Sikeresen kijelentkeztél a Nexus fiókodból.",
      time: "Most",
    });

    if (isFiveMEnv()) {
      fetchNui("auth_logout", { deviceId: activeDeviceId, phoneId: activePhoneId });
    }
  }, [addNotification, activeDeviceId, activePhoneId]);

  // Update profile
  const updateProfile = useCallback(
    (updates: Partial<NexusAccount>) => {
      if (!activeAccount) return;
      const updated = { ...activeAccount, ...updates };
      setActiveAccount(updated);
      setSavedAccounts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));

      if (isFiveMEnv()) {
        fetchNui("auth_updateProfile", {
          account: updated,
          deviceId: activeDeviceId,
          phoneId: activePhoneId,
        });
      }
    },
    [activeAccount, activeDeviceId, activePhoneId]
  );

  // Remove saved account from device
  const removeSavedAccount = useCallback(
    (accountId: string) => {
      setSavedAccounts((prev) => prev.filter((a) => a.id !== accountId));
      if (activeAccount?.id === accountId) {
        const remaining = savedAccounts.filter((a) => a.id !== accountId);
        setActiveAccount(remaining[0] || null);
      }
      if (isFiveMEnv()) {
        fetchNui("auth_removeAccount", {
          accountId,
          deviceId: activeDeviceId,
          phoneId: activePhoneId,
        });
      }
    },
    [activeAccount, savedAccounts, activeDeviceId, activePhoneId]
  );

  return (
    <AccountContext.Provider
      value={{
        activeAccount,
        savedAccounts,
        isAuthenticated: !!activeAccount,
        isAuthModalOpen,
        authModalContext,
        openAuthModal,
        closeAuthModal,
        registerAccount,
        loginAccount,
        selectSavedAccount,
        logoutAccount,
        updateProfile,
        removeSavedAccount,
      }}
    >
      {children}
    </AccountContext.Provider>
  );
}

export function useAccountStore() {
  const ctx = useContext(AccountContext);
  if (!ctx) {
    throw new Error("useAccountStore must be used inside <AccountProvider>");
  }
  return ctx;
}
