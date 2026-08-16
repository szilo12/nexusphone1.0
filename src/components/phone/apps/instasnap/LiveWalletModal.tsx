import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Gift,
  Landmark,
  Plus,
  Sparkles,
  WalletCards,
  X,
} from "lucide-react";
import { useInstaSnapStore } from "@/phone/stores/instasnapStore";

const TOP_UP_AMOUNTS = [500, 1000, 2500, 5000, 10000];

export function LiveWalletModal({ onClose }: { onClose: () => void }) {
  const {
    walletBalance,
    liveBankBalance,
    walletTransactions,
    walletSummary,
    topUpLiveWallet,
  } = useInstaSnapStore();
  const [amount, setAmount] = useState(1000);
  const [pending, setPending] = useState(false);
  const [requestSent, setRequestSent] = useState(false);

  const handleTopUp = async () => {
    if (pending || amount > liveBankBalance) return;
    setPending(true);
    const accepted = await topUpLiveWallet(amount);
    setPending(false);
    if (accepted) {
      setRequestSent(true);
      setTimeout(() => setRequestSent(false), 2200);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="absolute inset-0 z-[75] flex flex-col overflow-hidden bg-[#070914]/98 text-white backdrop-blur-2xl"
    >
      <div className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-pink-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -right-20 h-72 w-72 rounded-full bg-violet-600/20 blur-3xl" />

      <header className="relative z-10 flex items-center justify-between border-b border-white/10 px-3 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-violet-600 shadow-lg shadow-pink-500/25">
            <WalletCards className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-black">InstaSnap Live pénztárca</h2>
            <p className="text-[9px] text-white/45">Feltöltés és ajándékelőzmények</p>
          </div>
        </div>
        <button type="button" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-white/70 transition hover:bg-white/10 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </header>

      <main className="relative z-10 flex-1 space-y-3 overflow-y-auto p-3 pb-8 instasnap-scrollbar">
        <section className="relative overflow-hidden rounded-[24px] border border-white/15 bg-gradient-to-br from-pink-600 via-fuchsia-600 to-violet-700 p-4 shadow-[0_18px_50px_rgba(168,85,247,.24)]">
          <motion.div
            animate={{ x: [-30, 160], y: [10, 80], rotate: [0, 180] }}
            transition={{ duration: 8, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" }}
            className="absolute h-24 w-24 rounded-full bg-white/10 blur-xl"
          />
          <div className="relative">
            <div className="flex items-center justify-between text-white/70">
              <span className="text-[9px] font-bold uppercase tracking-[0.18em]">Elérhető Live-egyenleg</span>
              <Sparkles className="h-4 w-4 text-yellow-200" />
            </div>
            <p className="mt-2 text-3xl font-black tracking-tight">${walletBalance.toLocaleString()}</p>
            <div className="mt-4 flex items-center justify-between rounded-2xl bg-black/15 px-3 py-2 backdrop-blur-md">
              <span className="flex items-center gap-1.5 text-[10px] text-white/70"><Landmark className="h-3.5 w-3.5" /> Bankszámla</span>
              <span className="text-xs font-black">${liveBankBalance.toLocaleString()}</span>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-cyan-400/15 bg-cyan-400/5 p-2.5">
            <ArrowDownLeft className="mb-1 h-3.5 w-3.5 text-cyan-300" />
            <p className="text-[8px] uppercase tracking-wide text-white/40">Kapott</p>
            <p className="text-[11px] font-black text-cyan-200">${walletSummary.totalReceived.toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-pink-400/15 bg-pink-400/5 p-2.5">
            <ArrowUpRight className="mb-1 h-3.5 w-3.5 text-pink-300" />
            <p className="text-[8px] uppercase tracking-wide text-white/40">Küldött</p>
            <p className="text-[11px] font-black text-pink-200">${walletSummary.totalSent.toLocaleString()}</p>
          </div>
          <div className="rounded-2xl border border-emerald-400/15 bg-emerald-400/5 p-2.5">
            <Plus className="mb-1 h-3.5 w-3.5 text-emerald-300" />
            <p className="text-[8px] uppercase tracking-wide text-white/40">Feltöltve</p>
            <p className="text-[11px] font-black text-emerald-200">${walletSummary.totalToppedUp.toLocaleString()}</p>
          </div>
        </section>

        <section className="rounded-[22px] border border-white/10 bg-white/[.035] p-3">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-black">Egyenleg feltöltése</h3>
              <p className="text-[9px] text-white/40">A bankszámládról kerül levonásra.</p>
            </div>
            <div className="rounded-xl bg-emerald-400/10 px-2 py-1 text-[9px] font-bold text-emerald-300">Biztonságos</div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {TOP_UP_AMOUNTS.map((option) => (
              <button
                type="button"
                key={option}
                onClick={() => setAmount(option)}
                className={`h-10 rounded-xl text-[10px] font-black transition-all ${amount === option ? "bg-gradient-to-r from-pink-500 to-violet-600 text-white ring-1 ring-white/30 shadow-lg shadow-pink-500/15" : "border border-white/10 bg-white/5 text-white/60 hover:bg-white/10"}`}
              >
                ${option.toLocaleString()}
              </button>
            ))}
          </div>

          {liveBankBalance < amount && (
            <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-400/20 bg-amber-400/10 p-2 text-[9px] text-amber-100">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-300" /> Nincs elegendő fedezet a bankszámládon ehhez a feltöltéshez.
            </div>
          )}

          <button
            type="button"
            disabled={pending || liveBankBalance < amount}
            onClick={handleTopUp}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-violet-600 text-xs font-black shadow-lg shadow-pink-500/20 transition active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-35"
          >
            {pending ? <motion.span animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: "linear" }}><Sparkles className="h-4 w-4" /></motion.span> : <Plus className="h-4 w-4" />}
            {pending ? "Feldolgozás…" : `$${amount.toLocaleString()} feltöltése`}
          </button>
        </section>

        <section className="rounded-[22px] border border-white/10 bg-white/[.025] p-3">
          <div className="mb-2.5 flex items-center gap-2">
            <Gift className="h-4 w-4 text-pink-400" />
            <h3 className="text-xs font-black">Legutóbbi műveletek</h3>
          </div>
          {walletTransactions.length === 0 ? (
            <div className="flex h-24 flex-col items-center justify-center text-center">
              <WalletCards className="mb-2 h-7 w-7 text-white/15" />
              <p className="text-[10px] font-bold text-white/55">Még nincs egyenlegmozgás</p>
              <p className="mt-0.5 text-[8px] text-white/30">A feltöltések és ajándékok itt jelennek meg.</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {walletTransactions.map((transaction) => {
                const incoming = transaction.amount > 0;
                return (
                  <div key={transaction.id} className="flex items-center gap-2.5 rounded-2xl border border-white/5 bg-white/[.035] p-2.5">
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${incoming ? "bg-emerald-400/10 text-emerald-300" : "bg-pink-400/10 text-pink-300"}`}>
                      {incoming ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] font-bold">{transaction.description}</p>
                      <p className="truncate text-[8px] text-white/35">{transaction.counterparty ? `@${transaction.counterparty} · ` : ""}{transaction.timestamp}</p>
                    </div>
                    <span className={`text-[11px] font-black ${incoming ? "text-emerald-300" : "text-pink-300"}`}>{incoming ? "+" : "-"}${Math.abs(transaction.amount).toLocaleString()}</span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <AnimatePresence>
        {requestSent && (
          <motion.div initial={{ opacity: 0, y: 15, scale: .95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -10 }} className="absolute bottom-5 left-5 right-5 z-20 flex items-center gap-2 rounded-2xl border border-emerald-300/30 bg-emerald-500/90 p-3 text-[10px] font-bold shadow-2xl">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/20"><Check className="h-3.5 w-3.5" /></span>
            A feltöltési kérés elküldve. Az egyenleg automatikusan frissül.
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
