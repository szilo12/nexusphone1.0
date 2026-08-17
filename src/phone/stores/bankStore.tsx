import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { INITIAL_BANK_DATA } from "../data";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { useNotificationsStore } from "./notificationsStore";

export type BankTransaction = {
  id: string;
  label: string;
  amount: number;
  direction?: "in" | "out";
  account?: string;
  status?: string;
  date?: string;
  provider?: string;
};

export type BankIntegration = {
  id: string;
  name: string;
  kind: "nexus" | "external" | "framework";
};

export type SharedBankAccount = {
  id: number;
  label: string;
  balance: number;
  memberCount?: number;
  isOwner?: boolean;
};

export type BusinessBankAccount = {
  jobName: string;
  name: string;
  balance: number;
  isBoss: boolean;
};

export type BankData = {
  balance: number;
  cash: number;
  bankAccount: number;
  savings: number;
  creditScore: number | null;
  interestRate: number | null;
  transactions: BankTransaction[];
  sharedAccounts: SharedBankAccount[];
  businessAccount: BusinessBankAccount | null;
  player: { name: string; citizenId: string; accountNumber: string };
  provider: {
    id: string;
    name: string;
    framework: string;
    connected: boolean;
    integrations: BankIntegration[];
  };
  capabilities: {
    transfer: boolean;
    cash: boolean;
    savings: boolean;
    shared: boolean;
    business: boolean;
  };
};

export type BankAction =
  | "transfer"
  | "cashDeposit"
  | "cashWithdraw"
  | "savingsDeposit"
  | "savingsWithdraw"
  | "sharedDeposit"
  | "sharedWithdraw"
  | "createShared"
  | "businessDeposit"
  | "businessWithdraw";

export type BankActionResult = { success: boolean; message: string; data?: BankData };

type LegacyBankData = Partial<BankData> & {
  bank?: number;
  transactions?: BankTransaction[];
};

type BankContextType = {
  data: BankData;
  balance: number;
  cash: number;
  bankAccount: number;
  savings: number;
  transactions: BankTransaction[];
  loading: boolean;
  setBankData: (data: LegacyBankData) => void;
  refresh: () => Promise<BankActionResult>;
  performAction: (action: BankAction, payload?: Record<string, unknown>) => Promise<BankActionResult>;
  transferMoney: (targetNumber: string, amount: number, note?: string) => Promise<boolean>;
  transfer: (targetNumber: string, amount: number, note?: string) => Promise<boolean>;
};

const EMPTY_BANK_DATA: BankData = {
  balance: 0,
  cash: 0,
  bankAccount: 0,
  savings: 0,
  creditScore: null,
  interestRate: null,
  transactions: [],
  sharedAccounts: [],
  businessAccount: null,
  player: { name: "", citizenId: "", accountNumber: "" },
  provider: { id: "offline", name: "Bank", framework: "standalone", connected: false, integrations: [] },
  capabilities: { transfer: false, cash: false, savings: false, shared: false, business: false },
};

function normalizeBankData(input?: LegacyBankData | null): BankData {
  const cash = Number(input?.cash ?? 0);
  const bankAccount = Number(input?.bankAccount ?? input?.bank ?? 0);
  const savings = Number(input?.savings ?? 0);
  const transactions = Array.isArray(input?.transactions)
    ? input.transactions.map((tx, index) => ({
        ...tx,
        id: String(tx.id ?? `bank-${index}-${Date.now()}`),
        label: tx.label || "Banki tranzakció",
        amount: Number(tx.amount ?? 0),
      }))
    : [];
  return {
    ...EMPTY_BANK_DATA,
    ...input,
    cash,
    bankAccount,
    savings,
    balance: Number(input?.balance ?? cash + bankAccount + savings),
    transactions,
    sharedAccounts: Array.isArray(input?.sharedAccounts) ? input.sharedAccounts : [],
    businessAccount: input?.businessAccount ?? null,
    player: { ...EMPTY_BANK_DATA.player, ...(input?.player ?? {}) },
    provider: { ...EMPTY_BANK_DATA.provider, ...(input?.provider ?? {}) },
    capabilities: { ...EMPTY_BANK_DATA.capabilities, ...(input?.capabilities ?? {}) },
  };
}

const BankContext = createContext<BankContextType | null>(null);

export function BankProvider({ children }: { children: ReactNode }) {
  const [bankData, setBankDataState] = useState<BankData>(() =>
    normalizeBankData(INITIAL_BANK_DATA as LegacyBankData),
  );
  const [loading, setLoading] = useState(false);
  const { notify } = useNotificationsStore();

  const setBankData = useCallback((data: LegacyBankData) => {
    setBankDataState(normalizeBankData(data));
  }, []);

  const requestBank = useCallback(async (action: string, payload: Record<string, unknown> = {}) => {
    const response = await fetchNui<BankActionResult>("bank_request", { action, payload });
    if (!response) return { success: false, message: "A banki kapcsolat nem elérhető." };
    if (response.data) setBankDataState(normalizeBankData(response.data));
    return response;
  }, []);

  const refresh = useCallback(async (): Promise<BankActionResult> => {
    if (!isFiveMEnv()) return { success: true, message: "Frissítve." };
    setLoading(true);
    try {
      return await requestBank("refresh");
    } finally {
      setLoading(false);
    }
  }, [requestBank]);

  const runDevAction = useCallback((action: BankAction, payload: Record<string, unknown>): BankActionResult => {
    const amount = Math.max(0, Math.floor(Number(payload.amount ?? 0)));
    let success = false;
    let message = "A művelet nem hajtható végre.";
    setBankDataState((previous) => {
      const next = { ...previous, transactions: [...previous.transactions] };
      const addTx = (label: string, value: number, account = "checking") => {
        next.transactions.unshift({ id: `dev-${Date.now()}`, label, amount: value, account, date: "Most" });
      };

      if (action === "transfer" && amount > 0 && previous.bankAccount >= amount) {
        next.bankAccount -= amount;
        addTx(String(payload.note || `Átutalás — ${payload.target || "játékos"}`), -amount);
        success = true; message = "Az átutalás sikeres.";
      } else if (action === "cashDeposit" && amount > 0 && previous.cash >= amount) {
        next.cash -= amount; next.bankAccount += amount; addTx("Készpénz befizetés", amount);
        success = true; message = "A befizetés sikeres.";
      } else if (action === "cashWithdraw" && amount > 0 && previous.bankAccount >= amount) {
        next.bankAccount -= amount; next.cash += amount; addTx("Készpénzfelvétel", -amount);
        success = true; message = "A készpénzfelvétel sikeres.";
      } else if (action === "savingsDeposit" && amount > 0 && previous.bankAccount >= amount) {
        next.bankAccount -= amount; next.savings += amount; addTx("Megtakarítás befizetés", amount, "savings");
        success = true; message = "A megtakarítás frissült.";
      } else if (action === "savingsWithdraw" && amount > 0 && previous.savings >= amount) {
        next.savings -= amount; next.bankAccount += amount; addTx("Kivétel megtakarításból", -amount, "savings");
        success = true; message = "A megtakarítás frissült.";
      } else if (action === "createShared" && String(payload.label || "").trim().length >= 3) {
        next.sharedAccounts = [...next.sharedAccounts, { id: Date.now(), label: String(payload.label), balance: 0, memberCount: 1, isOwner: true }];
        success = true; message = "A közös számla elkészült.";
      }
      next.balance = next.cash + next.bankAccount + next.savings;
      return next;
    });
    return { success, message };
  }, []);

  const performAction = useCallback(async (
    action: BankAction,
    payload: Record<string, unknown> = {},
  ): Promise<BankActionResult> => {
    setLoading(true);
    try {
      const result = isFiveMEnv() ? await requestBank(action, payload) : runDevAction(action, payload);
      notify({
        appId: "bank",
        title: result.success ? "Nexus Bank" : "Banki művelet sikertelen",
        body: result.message,
        tile: result.success ? "bg-emerald-600" : "bg-rose-600",
      });
      return result;
    } finally {
      setLoading(false);
    }
  }, [notify, requestBank, runDevAction]);

  const addIncomingTransaction = useCallback((tx: Partial<BankTransaction> | null) => {
    if (!tx) return;
    const item: BankTransaction = {
      id: String(tx.id || `incoming-${Date.now()}`),
      label: tx.label || (tx as any).description || (tx as any).desc || "Banki tranzakció",
      amount: Number(tx.amount || 0),
      account: tx.account || "checking",
      date: tx.date || "Most",
    };
    setBankDataState((previous) => ({
      ...previous,
      bankAccount: previous.bankAccount + item.amount,
      balance: previous.balance + item.amount,
      transactions: [item, ...previous.transactions.filter((entry) => entry.id !== item.id)],
    }));
  }, []);

  useNuiEvent<LegacyBankData>("setBankData", (data) => data && setBankData(data));
  useNuiEvent<Partial<BankTransaction>>("bankTransaction", addIncomingTransaction);
  useNuiEvent<Partial<BankTransaction>>("addTransaction", addIncomingTransaction);
  useNuiEvent<Partial<BankTransaction>>("bank:transaction", addIncomingTransaction);
  useNuiEvent("bank:externalUpdate", () => { void refresh(); });

  const transferMoney = useCallback(async (targetNumber: string, amount: number, note?: string) => {
    const result = await performAction("transfer", { target: targetNumber, amount, note: note || "" });
    return result.success;
  }, [performAction]);

  const value = useMemo<BankContextType>(() => ({
    data: bankData,
    balance: bankData.balance,
    cash: bankData.cash,
    bankAccount: bankData.bankAccount,
    savings: bankData.savings,
    transactions: bankData.transactions,
    loading,
    setBankData,
    refresh,
    performAction,
    transferMoney,
    transfer: transferMoney,
  }), [bankData, loading, performAction, refresh, setBankData, transferMoney]);

  return <BankContext.Provider value={value}>{children}</BankContext.Provider>;
}

export function useBankStore() {
  const context = useContext(BankContext);
  if (!context) throw new Error("useBankStore must be used inside <BankProvider>");
  return context;
}
