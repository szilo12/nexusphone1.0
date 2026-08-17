import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Building2,
  ChevronRight,
  CircleDollarSign,
  CreditCard,
  Landmark,
  Link2,
  LoaderCircle,
  PiggyBank,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Users,
  WalletCards,
  X,
  type LucideIcon,
} from "lucide-react";
import { useAppsStore, useBankStore, useSettingsStore } from "@/phone/store";
import type { BankAction, BankTransaction } from "@/phone/stores/bankStore";
import { AppScreen } from "../AppScreen";

type BankTab = "overview" | "history" | "accounts";
type Operation = { action: BankAction; accountId?: number; accountName?: string };

const currency = (value: number, locale: string) => `$${Math.round(value || 0).toLocaleString(locale)}`;

function TransactionRow({ transaction, locale }: { transaction: BankTransaction; locale: string; key?: string | number }) {
  const incoming = transaction.amount >= 0;
  return (
    <div className="flex items-center gap-3 border-b border-black/[0.055] px-3.5 py-3 last:border-0 dark:border-white/[0.07]">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-2xl ${incoming ? "bg-emerald-500/12 text-emerald-500" : "bg-rose-500/12 text-rose-500"}`}>
        {incoming ? <ArrowDownLeft className="h-[17px] w-[17px]" /> : <ArrowUpRight className="h-[17px] w-[17px]" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-semibold text-foreground">{transaction.label}</p>
        <p className="mt-0.5 truncate text-[9px] text-muted-foreground">
          {transaction.account === "savings" ? "Megtakarítás" : "Folyószámla"}
          {transaction.date ? ` • ${transaction.date}` : ""}
        </p>
      </div>
      <div className="text-right">
        <p className={`text-[12px] font-bold tabular-nums ${incoming ? "text-emerald-500" : "text-foreground"}`}>
          {incoming ? "+" : "−"}{currency(Math.abs(transaction.amount), locale)}
        </p>
        {transaction.status && transaction.status !== "success" && (
          <p className="text-[8px] font-semibold uppercase text-rose-500">Sikertelen</p>
        )}
      </div>
    </div>
  );
}

function QuickAction({ icon: Icon, label, color, onClick, disabled }: {
  icon: LucideIcon; label: string; color: string; onClick: () => void; disabled?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="group flex min-w-0 flex-col items-center gap-1.5 disabled:opacity-35">
      <span className={`grid h-11 w-11 place-items-center rounded-[17px] text-white shadow-lg transition-transform group-active:scale-90 ${color}`}>
        <Icon className="h-[19px] w-[19px]" strokeWidth={2.2} />
      </span>
      <span className="max-w-full truncate text-[9px] font-semibold text-foreground">{label}</span>
    </button>
  );
}

function OperationPanel({ operation, loading, onClose, onSubmit }: {
  key?: string;
  operation: Operation;
  loading: boolean;
  onClose: () => void;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [amount, setAmount] = useState("");
  const [target, setTarget] = useState("");
  const [note, setNote] = useState("");
  const [label, setLabel] = useState("");
  const isTransfer = operation.action === "transfer";
  const isCreate = operation.action === "createShared";
  const titles: Record<BankAction, string> = {
    transfer: "Új átutalás",
    cashDeposit: "Készpénz befizetése",
    cashWithdraw: "Készpénzfelvétel",
    savingsDeposit: "Befizetés megtakarításba",
    savingsWithdraw: "Kivétel megtakarításból",
    sharedDeposit: `Befizetés • ${operation.accountName || "Közös számla"}`,
    sharedWithdraw: `Kivétel • ${operation.accountName || "Közös számla"}`,
    createShared: "Új közös számla",
    businessDeposit: "Befizetés a cégnek",
    businessWithdraw: "Kivétel a cégtől",
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit({
          amount: isCreate ? undefined : Number(amount),
          target: target.trim(),
          note: note.trim(),
          label: label.trim(),
          accountId: operation.accountId,
        });
      }}
      className="mb-3 overflow-hidden rounded-[24px] border border-blue-500/20 bg-card shadow-xl shadow-blue-950/10"
    >
      <div className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-white">
        <CircleDollarSign className="h-5 w-5" />
        <p className="flex-1 text-[12px] font-bold">{titles[operation.action]}</p>
        <button type="button" onClick={onClose} aria-label="Bezárás" className="grid h-7 w-7 place-items-center rounded-full bg-white/15 active:scale-90">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="space-y-2.5 p-3.5">
        {isCreate ? (
          <label className="block">
            <span className="mb-1 block text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Számla neve</span>
            <input value={label} onChange={(event) => setLabel(event.target.value)} maxLength={50} placeholder="Például: Családi kassza" className="h-10 w-full rounded-xl border border-border bg-muted/60 px-3 text-[12px] text-foreground outline-none focus:border-blue-500" autoFocus />
          </label>
        ) : (
          <label className="block">
            <span className="mb-1 block text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Összeg</span>
            <div className="flex h-11 items-center rounded-xl border border-border bg-muted/60 px-3 focus-within:border-blue-500">
              <span className="mr-1 text-[17px] font-bold text-blue-500">$</span>
              <input value={amount} onChange={(event) => setAmount(event.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="0" className="min-w-0 flex-1 bg-transparent text-[20px] font-bold tabular-nums text-foreground outline-none" autoFocus />
            </div>
          </label>
        )}
        {isTransfer && (
          <>
            <label className="block">
              <span className="mb-1 block text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Fogadó</span>
              <input value={target} onChange={(event) => setTarget(event.target.value)} placeholder="Játékos ID vagy Citizen ID" className="h-10 w-full rounded-xl border border-border bg-muted/60 px-3 text-[12px] text-foreground outline-none focus:border-blue-500" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">Közlemény</span>
              <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={80} placeholder="Opcionális megjegyzés" className="h-10 w-full rounded-xl border border-border bg-muted/60 px-3 text-[12px] text-foreground outline-none focus:border-blue-500" />
            </label>
          </>
        )}
        <button type="submit" disabled={loading || (isCreate ? label.trim().length < 3 : !amount || Number(amount) <= 0) || (isTransfer && !target.trim())} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-[11px] font-bold text-white shadow-lg shadow-blue-600/20 active:scale-[0.98] disabled:opacity-40">
          {loading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          Biztonságos jóváhagyás
        </button>
      </div>
    </form>
  );
}

export function BankApp({ onBack }: { onBack: () => void }) {
  const { locale } = useSettingsStore();
  const { data, loading, refresh, performAction } = useBankStore();
  const { clearBadge } = useAppsStore();
  const [tab, setTab] = useState<BankTab>("overview");
  const [operation, setOperation] = useState<Operation | null>(null);
  const [feedback, setFeedback] = useState<{ success: boolean; message: string } | null>(null);
  const [search, setSearch] = useState("");
  const [historyFilter, setHistoryFilter] = useState<"all" | "in" | "out">("all");

  useEffect(() => {
    clearBadge("bank");
    void refresh();
  }, [clearBadge, refresh]);

  const filteredTransactions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase(locale);
    return data.transactions.filter((transaction) => {
      const direction = transaction.amount >= 0 ? "in" : "out";
      return (historyFilter === "all" || historyFilter === direction)
        && (!query || `${transaction.label} ${transaction.provider || ""} ${transaction.account || ""}`.toLocaleLowerCase(locale).includes(query));
    });
  }, [data.transactions, historyFilter, locale, search]);

  const accountSuffix = (data.player.accountNumber || data.player.citizenId || "0000").slice(-4).toUpperCase();

  const submitOperation = async (payload: Record<string, unknown>) => {
    if (!operation) return;
    const result = await performAction(operation.action, payload);
    setFeedback({ success: result.success, message: result.message });
    if (result.success) setOperation(null);
  };

  const tabs: { id: BankTab; label: string }[] = [
    { id: "overview", label: "Áttekintés" },
    { id: "history", label: "Tranzakciók" },
    { id: "accounts", label: "Számlák" },
  ];

  return (
    <AppScreen
      title="Nexus Bank"
      onBack={onBack}
      large={false}
      className="bg-[#f2f6fb] dark:bg-[#070c16]"
      right={(
        <button type="button" onClick={() => void refresh()} disabled={loading} aria-label="Frissítés" className="grid h-9 w-9 place-items-center rounded-full bg-card text-foreground shadow-sm active:scale-90 disabled:opacity-50">
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      )}
    >
      <div className="px-3.5 pb-6 pt-1">
        <section className="relative mb-3 overflow-hidden rounded-[26px] bg-[radial-gradient(circle_at_90%_10%,rgba(96,165,250,.9),transparent_36%),linear-gradient(135deg,#071a35_0%,#0d3a75_55%,#122044_100%)] p-4 text-white shadow-2xl shadow-blue-950/25">
          <div className="absolute -bottom-10 -right-7 h-32 w-32 rounded-full border-[18px] border-white/[0.055]" />
          <div className="relative">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Landmark className="h-4 w-4 text-sky-300" />
                  <p className="truncate text-[10px] font-bold uppercase tracking-[0.12em] text-sky-100">{data.provider.name}</p>
                </div>
                <p className="mt-3 text-[9px] text-blue-100/70">Elérhető folyószámla-egyenleg</p>
                <p className="mt-0.5 text-[28px] font-extrabold leading-none tracking-tight tabular-nums">{currency(data.bankAccount, locale)}</p>
              </div>
              <span className={`flex items-center gap-1 rounded-full px-2 py-1 text-[8px] font-bold ${data.provider.connected ? "bg-emerald-400/15 text-emerald-200" : "bg-rose-400/15 text-rose-200"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${data.provider.connected ? "bg-emerald-300" : "bg-rose-300"}`} />
                {data.provider.connected ? "Kapcsolódva" : "Offline"}
              </span>
            </div>
            <div className="mt-5 flex items-end justify-between">
              <div>
                <p className="text-[8px] uppercase tracking-wider text-blue-100/55">Számlaazonosító</p>
                <p className="mt-0.5 font-mono text-[12px] tracking-[0.14em]">•••• •••• •••• {accountSuffix}</p>
              </div>
              <div className="text-right">
                <p className="text-[8px] uppercase tracking-wider text-blue-100/55">Tulajdonos</p>
                <p className="max-w-[120px] truncate text-[10px] font-semibold">{data.player.name || "Nexus ügyfél"}</p>
              </div>
            </div>
          </div>
        </section>

        {feedback && (
          <button type="button" onClick={() => setFeedback(null)} className={`mb-3 flex w-full items-center gap-2 rounded-2xl border px-3 py-2.5 text-left ${feedback.success ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-600" : "border-rose-500/20 bg-rose-500/10 text-rose-600"}`}>
            {feedback.success ? <BadgeCheck className="h-4 w-4 shrink-0" /> : <X className="h-4 w-4 shrink-0" />}
            <span className="flex-1 text-[10px] font-semibold">{feedback.message}</span>
            <X className="h-3 w-3 opacity-60" />
          </button>
        )}

        <div className="mb-3 grid grid-cols-4 gap-2 rounded-[22px] bg-card px-3 py-3.5 shadow-sm">
          <QuickAction icon={Send} label="Utalás" color="bg-gradient-to-br from-blue-500 to-indigo-600" onClick={() => setOperation({ action: "transfer" })} disabled={!data.capabilities.transfer} />
          <QuickAction icon={ArrowDownLeft} label="Befizetés" color="bg-gradient-to-br from-emerald-400 to-teal-600" onClick={() => setOperation({ action: "cashDeposit" })} disabled={!data.capabilities.cash} />
          <QuickAction icon={Banknote} label="Felvétel" color="bg-gradient-to-br from-orange-400 to-rose-500" onClick={() => setOperation({ action: "cashWithdraw" })} disabled={!data.capabilities.cash} />
          <QuickAction icon={PiggyBank} label="Megtakarítás" color="bg-gradient-to-br from-violet-500 to-fuchsia-600" onClick={() => setOperation({ action: "savingsDeposit" })} disabled={!data.capabilities.savings} />
        </div>

        {operation && <OperationPanel key={`${operation.action}-${operation.accountId || 0}`} operation={operation} loading={loading} onClose={() => setOperation(null)} onSubmit={submitOperation} />}

        <nav className="mb-3 flex rounded-xl bg-black/[0.045] p-1 dark:bg-white/[0.055]">
          {tabs.map((item) => (
            <button key={item.id} type="button" onClick={() => setTab(item.id)} className={`h-8 flex-1 rounded-[9px] text-[9px] font-bold transition-all ${tab === item.id ? "bg-card text-blue-600 shadow-sm" : "text-muted-foreground"}`}>
              {item.label}
            </button>
          ))}
        </nav>

        {tab === "overview" && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[20px] bg-card p-3.5 shadow-sm">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-500/12 text-amber-500"><WalletCards className="h-4 w-4" /></span>
                <p className="mt-3 text-[9px] text-muted-foreground">Készpénz</p>
                <p className="text-[16px] font-extrabold tabular-nums text-foreground">{currency(data.cash, locale)}</p>
              </div>
              <div className="rounded-[20px] bg-card p-3.5 shadow-sm">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-violet-500/12 text-violet-500"><PiggyBank className="h-4 w-4" /></span>
                <p className="mt-3 text-[9px] text-muted-foreground">Megtakarítás</p>
                <p className="text-[16px] font-extrabold tabular-nums text-foreground">{currency(data.savings, locale)}</p>
                {data.interestRate !== null && <p className="mt-0.5 text-[8px] font-semibold text-emerald-500">+{data.interestRate}% kamat</p>}
              </div>
            </div>

            {data.creditScore !== null && (
              <div className="rounded-[20px] bg-card p-3.5 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-white shadow-lg shadow-emerald-600/15"><ShieldCheck className="h-5 w-5" /></div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between">
                      <p className="text-[10px] font-bold text-foreground">Hitelminősítés</p>
                      <p className="text-[15px] font-extrabold text-emerald-500">{data.creditScore}</p>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-teal-500" style={{ width: `${Math.max(0, Math.min(100, ((data.creditScore - 300) / 550) * 100))}%` }} />
                    </div>
                    <p className="mt-1 text-[8px] text-muted-foreground">300–850 • Biztonságos banki profil</p>
                  </div>
                </div>
              </div>
            )}

            <section>
              <div className="mb-1.5 flex items-center justify-between px-1">
                <p className="text-[10px] font-bold text-foreground">Legutóbbi tranzakciók</p>
                <button type="button" onClick={() => setTab("history")} className="flex items-center text-[9px] font-semibold text-blue-500">Összes <ChevronRight className="h-3 w-3" /></button>
              </div>
              <div className="overflow-hidden rounded-[20px] bg-card shadow-sm">
                {data.transactions.length ? data.transactions.slice(0, 5).map((transaction) => <TransactionRow key={transaction.id} transaction={transaction} locale={locale} />) : <p className="px-4 py-8 text-center text-[10px] text-muted-foreground">Még nincs banki tranzakció.</p>}
              </div>
            </section>
          </div>
        )}

        {tab === "history" && (
          <div className="space-y-2.5">
            <div className="flex h-10 items-center gap-2 rounded-xl bg-card px-3 shadow-sm">
              <Search className="h-4 w-4 text-muted-foreground" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Keresés a tranzakciók között" className="min-w-0 flex-1 bg-transparent text-[11px] text-foreground outline-none placeholder:text-muted-foreground" />
            </div>
            <div className="flex gap-1.5">
              {([['all', 'Összes'], ['in', 'Bejövő'], ['out', 'Kimenő']] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setHistoryFilter(id)} className={`rounded-full px-3 py-1.5 text-[9px] font-bold ${historyFilter === id ? "bg-blue-600 text-white" : "bg-card text-muted-foreground"}`}>{label}</button>
              ))}
            </div>
            <div className="overflow-hidden rounded-[20px] bg-card shadow-sm">
              {filteredTransactions.length ? filteredTransactions.map((transaction) => <TransactionRow key={transaction.id} transaction={transaction} locale={locale} />) : <p className="px-4 py-9 text-center text-[10px] text-muted-foreground">Nincs a szűrésnek megfelelő tranzakció.</p>}
            </div>
          </div>
        )}

        {tab === "accounts" && (
          <div className="space-y-3">
            {data.capabilities.savings && (
              <section className="overflow-hidden rounded-[22px] bg-gradient-to-br from-violet-600 to-fuchsia-700 p-4 text-white shadow-xl shadow-violet-900/15">
                <div className="flex items-start gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-2xl bg-white/15"><PiggyBank className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[9px] text-violet-100">Nexus megtakarítás</p>
                    <p className="text-[19px] font-extrabold tabular-nums">{currency(data.savings, locale)}</p>
                  </div>
                  {data.interestRate !== null && <span className="rounded-full bg-emerald-300/20 px-2 py-1 text-[8px] font-bold text-emerald-100">{data.interestRate}%</span>}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setOperation({ action: "savingsDeposit" })} className="h-9 rounded-xl bg-white text-[9px] font-bold text-violet-700 active:scale-[0.98]">Befizetés</button>
                  <button type="button" onClick={() => setOperation({ action: "savingsWithdraw" })} className="h-9 rounded-xl bg-white/12 text-[9px] font-bold text-white active:scale-[0.98]">Kivétel</button>
                </div>
              </section>
            )}

            {data.capabilities.shared && (
              <section>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold text-foreground"><Users className="h-3.5 w-3.5 text-blue-500" /> Közös számlák</p>
                  <button type="button" onClick={() => setOperation({ action: "createShared" })} className="flex items-center gap-1 rounded-full bg-blue-500/10 px-2 py-1 text-[8px] font-bold text-blue-600"><Plus className="h-3 w-3" /> Új</button>
                </div>
                <div className="space-y-2">
                  {data.sharedAccounts.length ? data.sharedAccounts.map((account) => (
                    <div key={account.id} className="rounded-[20px] bg-card p-3.5 shadow-sm">
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 place-items-center rounded-2xl bg-blue-500/10 text-blue-500"><Users className="h-4 w-4" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[11px] font-bold text-foreground">{account.label}</p>
                          <p className="text-[8px] text-muted-foreground">{account.memberCount || 1} tag {account.isOwner ? "• Tulajdonos" : "• Tag"}</p>
                        </div>
                        <p className="text-[13px] font-extrabold text-foreground">{currency(account.balance, locale)}</p>
                      </div>
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        <button type="button" onClick={() => setOperation({ action: "sharedDeposit", accountId: account.id, accountName: account.label })} className="h-8 rounded-xl bg-blue-600 text-[8px] font-bold text-white">Befizetés</button>
                        <button type="button" onClick={() => setOperation({ action: "sharedWithdraw", accountId: account.id, accountName: account.label })} className="h-8 rounded-xl bg-muted text-[8px] font-bold text-foreground">Kivétel</button>
                      </div>
                    </div>
                  )) : <div className="rounded-[20px] bg-card px-4 py-6 text-center"><Users className="mx-auto h-6 w-6 text-muted-foreground/40" /><p className="mt-2 text-[9px] text-muted-foreground">Nincs közös számlád.</p></div>}
                </div>
              </section>
            )}

            {data.businessAccount && (
              <section className="rounded-[22px] bg-card p-3.5 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-2xl bg-amber-500/12 text-amber-500"><Building2 className="h-5 w-5" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-bold text-foreground">{data.businessAccount.name}</p>
                    <p className="text-[8px] text-muted-foreground">Céges számla • Vezetői hozzáférés</p>
                  </div>
                  <p className="text-[13px] font-extrabold text-foreground">{currency(data.businessAccount.balance, locale)}</p>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setOperation({ action: "businessDeposit" })} className="h-8 rounded-xl bg-amber-500 text-[8px] font-bold text-white">Befizetés</button>
                  <button type="button" onClick={() => setOperation({ action: "businessWithdraw" })} className="h-8 rounded-xl bg-muted text-[8px] font-bold text-foreground">Kivétel</button>
                </div>
              </section>
            )}

            <section className="rounded-[22px] bg-card p-3.5 shadow-sm">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-2xl bg-emerald-500/10 text-emerald-500"><Link2 className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold text-foreground">Automatikus bankfelismerés</p>
                  <p className="text-[8px] text-muted-foreground">{data.provider.framework.toUpperCase()} bridge • valós szerveregyenleg</p>
                </div>
                <BadgeCheck className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="mt-3 space-y-1.5">
                {data.provider.integrations.length ? data.provider.integrations.map((integration) => (
                  <div key={integration.id} className="flex items-center gap-2 rounded-xl bg-muted/60 px-2.5 py-2">
                    {integration.kind === "nexus" ? <Landmark className="h-3.5 w-3.5 text-blue-500" /> : integration.kind === "framework" ? <CreditCard className="h-3.5 w-3.5 text-violet-500" /> : <Link2 className="h-3.5 w-3.5 text-emerald-500" />}
                    <span className="min-w-0 flex-1 truncate text-[9px] font-semibold text-foreground">{integration.name}</span>
                    <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[7px] font-bold uppercase text-emerald-600">Aktív</span>
                  </div>
                )) : <p className="py-2 text-center text-[9px] text-muted-foreground">Nem található aktív banki integráció.</p>}
              </div>
              <p className="mt-3 text-[7.5px] leading-relaxed text-muted-foreground">Támogatott felismerés: Nexus, Renewed, QB Banking, okokBanking, FD, TGG, Wasabi, PS Banking és PEFCL.</p>
            </section>
          </div>
        )}
      </div>
    </AppScreen>
  );
}
