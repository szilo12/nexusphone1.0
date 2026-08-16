import { useEffect } from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useBankStore, usePhone, useSettingsStore } from "@/phone/store";
import { AppScreen } from "../AppScreen";

export function BankApp({ onBack }: { onBack: () => void }) {
  const { t, locale } = useSettingsStore();
  const { balance, cash, bankAccount, transactions } = useBankStore();
  const { clearAppBadge } = usePhone();

  useEffect(() => {
    clearAppBadge("bank");
  }, [clearAppBadge]);

  return (
    <AppScreen title={t("bank")} onBack={onBack}>
      <div className="px-4 pb-6">
        <div className="mb-4 rounded-3xl bg-gradient-to-br from-app-blue to-app-sky p-5 text-primary-foreground shadow-[var(--shadow-icon)]">
          <p className="text-[12px] opacity-80">{t("balance")}</p>
          <p className="text-[30px] font-bold">${balance.toLocaleString(locale)}</p>
          <div className="mt-3 flex gap-6 text-[12px] opacity-90">
            <span>{t("cash")}: ${cash.toLocaleString(locale)}</span>
            <span>{t("bankAccount")}: ${bankAccount.toLocaleString(locale)}</span>
          </div>
        </div>
        <p className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {t("transactions")}
        </p>
        <div className="overflow-hidden rounded-2xl bg-card">
          {transactions.length === 0 ? (
            <div className="p-4 text-center text-xs text-muted-foreground">
              {t("noTransactions") || "Nincsenek tranzakciók"}
            </div>
          ) : (
            transactions.map((tx, i, arr) => (
              <div
                key={tx.id}
                className={`flex items-center gap-3 px-4 py-3 ${i < arr.length - 1 ? "border-b border-border" : ""}`}
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-full ${tx.amount > 0 ? "bg-app-green/15" : "bg-app-red/15"}`}
                >
                  {tx.amount > 0 ? (
                    <ArrowDownLeft className="h-4 w-4 text-app-green" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4 text-app-red" />
                  )}
                </span>
                <span className="flex-1 text-[14px] text-foreground">{tx.label}</span>
                <span
                  className={`text-[14px] font-semibold ${tx.amount > 0 ? "text-app-green" : "text-app-red"}`}
                >
                  {tx.amount > 0 ? "+" : ""}
                  {tx.amount.toLocaleString(locale)} $
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </AppScreen>
  );
}
