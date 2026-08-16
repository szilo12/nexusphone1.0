import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { INITIAL_BANK_DATA } from "../data";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { useNotificationsStore } from "./notificationsStore";

export type Transaction = {
  id: string;
  label: string;
  amount: number;
};

type BankContextType = {
  balance: number;
  cash: number;
  bankAccount: number;
  transactions: Transaction[];
  setBankData: (data: { balance: number; cash: number; bankAccount: number; transactions: Transaction[] }) => void;
  transferMoney: (targetNumber: string, amount: number) => Promise<boolean>;
  transfer: (targetNumber: string, amount: number, note?: string) => Promise<boolean>;
};

const BankContext = createContext<BankContextType | null>(null);

export function BankProvider({ children }: { children: ReactNode }) {
  const [bankData, setBankDataState] = useState(INITIAL_BANK_DATA);
  const { notify } = useNotificationsStore();

  const setBankData = useCallback(
    (data: { balance: number; cash: number; bankAccount: number; transactions: Transaction[] }) => {
      setBankDataState(data);
    },
    [],
  );

  const addIncomingTransaction = useCallback((tx: Transaction | any) => {
    if (!tx) return;
    const item: Transaction = {
      id: tx.id || Math.random().toString(36).substring(2, 9),
      label: tx.label || tx.description || tx.title || "Tranzakció",
      amount: typeof tx.amount === "number" ? tx.amount : Number(tx.amount || 0),
    };

    setBankDataState((prev) => ({
      ...prev,
      bankAccount: prev.bankAccount + item.amount,
      balance: prev.balance + item.amount,
      transactions: [item, ...prev.transactions],
    }));

    notify({
      appId: "bank",
      title: "Banki Értesítés",
      body: `${item.amount >= 0 ? "+" : ""}$${Math.abs(item.amount).toLocaleString()} — ${item.label}`,
      tile: item.amount >= 0 ? "bg-emerald-600" : "bg-rose-600",
    });
  }, [notify]);

  // NUI Event Listeners
  useNuiEvent<any>("setBankData", (data) => {
    if (data) {
      setBankData({
        balance: data.balance ?? (Number(data.cash || 0) + Number(data.bankAccount || data.bank || 0)),
        cash: Number(data.cash || 0),
        bankAccount: Number(data.bankAccount ?? data.bank ?? 0),
        transactions: Array.isArray(data.transactions) ? data.transactions : [],
      });
    }
  });

  useNuiEvent<Transaction | any>("bankTransaction", (tx) => {
    addIncomingTransaction(tx);
  });

  useNuiEvent<Transaction | any>("addTransaction", (tx) => {
    addIncomingTransaction(tx);
  });

  useNuiEvent<Transaction | any>("bank:transaction", (tx) => {
    addIncomingTransaction(tx);
  });

  const transferMoney = useCallback(async (targetNumber: string, amount: number, note?: string): Promise<boolean> => {
    if (isFiveMEnv()) {
      const res = await fetchNui<{ success: boolean; newBalance?: number }>("transferMoney", {
        targetNumber,
        amount,
        note,
      });
      if (res?.success && typeof res.newBalance === "number") {
        setBankDataState((prev) => ({
          ...prev,
          bankAccount: res.newBalance!,
          balance: prev.cash + res.newBalance!,
        }));
        return true;
      }
      return false;
    }

    // Dev fallback
    if (amount <= bankData.bankAccount) {
      setBankDataState((prev) => ({
        ...prev,
        bankAccount: prev.bankAccount - amount,
        balance: prev.balance - amount,
        transactions: [
          { id: Math.random().toString(36).substring(2, 9), label: note || `Átutalás — ${targetNumber}`, amount: -amount },
          ...prev.transactions,
        ],
      }));
      return true;
    }
    return false;
  }, [bankData.bankAccount]);

  return (
    <BankContext.Provider
      value={{
        balance: bankData.balance,
        cash: bankData.cash,
        bankAccount: bankData.bankAccount,
        transactions: bankData.transactions,
        setBankData,
        transferMoney,
        transfer: transferMoney,
      }}
    >
      {children}
    </BankContext.Provider>
  );
}

export function useBankStore() {
  const ctx = useContext(BankContext);
  if (!ctx) throw new Error("useBankStore must be used inside <BankProvider>");
  return ctx;
}
