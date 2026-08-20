import { useEffect, useMemo, useState } from "react";
import { Calculator, Delete, FlaskConical, History, RotateCcw, X } from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";

type BinaryOperator = "+" | "−" | "×" | "÷";
type HistoryEntry = {
  id: number;
  expression: string;
  result: string;
};

const MAX_HISTORY = 40;

function toNumber(value: string) {
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatValue(value: number): string {
  if (!Number.isFinite(value)) return "Hiba";
  const abs = Math.abs(value);
  if ((abs >= 1e12 || (abs > 0 && abs < 1e-8))) {
    return value.toExponential(7).replace("+", "");
  }
  const rounded = Number(value.toPrecision(12));
  return String(rounded);
}

function calculate(left: number, right: number, operator: BinaryOperator): number {
  switch (operator) {
    case "+": return left + right;
    case "−": return left - right;
    case "×": return left * right;
    case "÷": return right === 0 ? Number.NaN : left / right;
  }
}

function scientificResult(kind: string, value: number) {
  switch (kind) {
    case "sin": return Math.sin((value * Math.PI) / 180);
    case "cos": return Math.cos((value * Math.PI) / 180);
    case "tan": return Math.tan((value * Math.PI) / 180);
    case "sqrt": return value < 0 ? Number.NaN : Math.sqrt(value);
    case "square": return value * value;
    case "inverse": return value === 0 ? Number.NaN : 1 / value;
    case "log": return value <= 0 ? Number.NaN : Math.log10(value);
    case "ln": return value <= 0 ? Number.NaN : Math.log(value);
    default: return value;
  }
}

export function CalculatorApp({ onBack }: { onBack: () => void }) {
  const { t, activePhoneId, activeDeviceId } = usePhone();
  const storageKey = useMemo(
    () => `nexus_calculator_history:${activePhoneId || activeDeviceId || "default"}`,
    [activePhoneId, activeDeviceId],
  );

  const [display, setDisplay] = useState("0");
  const [storedValue, setStoredValue] = useState<number | null>(null);
  const [pendingOperator, setPendingOperator] = useState<BinaryOperator | null>(null);
  const [waitingForOperand, setWaitingForOperand] = useState(false);
  const [memory, setMemory] = useState(0);
  const [scientific, setScientific] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      setHistory(saved ? JSON.parse(saved) : []);
    } catch {
      setHistory([]);
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(history.slice(0, MAX_HISTORY)));
    } catch {
      // localStorage can be unavailable in some preview environments.
    }
  }, [history, storageKey]);

  const addHistory = (expression: string, result: string) => {
    if (result === "Hiba") return;
    setHistory((current) => [
      { id: Date.now(), expression, result },
      ...current,
    ].slice(0, MAX_HISTORY));
  };

  const inputDigit = (digit: string) => {
    if (display === "Hiba" || waitingForOperand) {
      setDisplay(digit);
      setWaitingForOperand(false);
      return;
    }
    if (display === "0") setDisplay(digit);
    else if (display.replace("-", "").replace(".", "").length < 12) setDisplay(display + digit);
  };

  const inputDecimal = () => {
    if (display === "Hiba" || waitingForOperand) {
      setDisplay("0.");
      setWaitingForOperand(false);
      return;
    }
    if (!display.includes(".")) setDisplay(`${display}.`);
  };

  const clear = () => {
    setDisplay("0");
    setStoredValue(null);
    setPendingOperator(null);
    setWaitingForOperand(false);
  };

  const backspace = () => {
    if (waitingForOperand || display === "Hiba") return;
    if (display.length <= 1 || (display.startsWith("-") && display.length === 2)) setDisplay("0");
    else setDisplay(display.slice(0, -1));
  };

  const toggleSign = () => {
    if (display === "0" || display === "Hiba") return;
    setDisplay(display.startsWith("-") ? display.slice(1) : `-${display}`);
  };

  const percent = () => {
    if (display === "Hiba") return;
    const current = toNumber(display);
    let next = current / 100;
    if (storedValue !== null && pendingOperator && (pendingOperator === "+" || pendingOperator === "−")) {
      next = storedValue * (current / 100);
    }
    setDisplay(formatValue(next));
  };

  const chooseOperator = (operator: BinaryOperator) => {
    if (display === "Hiba") return;
    const current = toNumber(display);

    if (storedValue === null) {
      setStoredValue(current);
    } else if (pendingOperator && !waitingForOperand) {
      const result = calculate(storedValue, current, pendingOperator);
      const formatted = formatValue(result);
      setDisplay(formatted);
      setStoredValue(Number.isFinite(result) ? result : null);
      if (!Number.isFinite(result)) {
        setPendingOperator(null);
        setWaitingForOperand(true);
        return;
      }
    }

    setPendingOperator(operator);
    setWaitingForOperand(true);
  };

  const equals = () => {
    if (storedValue === null || !pendingOperator || display === "Hiba") return;
    const right = toNumber(display);
    const left = storedValue;
    const operator = pendingOperator;
    const result = calculate(left, right, operator);
    const formatted = formatValue(result);
    addHistory(`${formatValue(left)} ${operator} ${formatValue(right)}`, formatted);
    setDisplay(formatted);
    setStoredValue(null);
    setPendingOperator(null);
    setWaitingForOperand(true);
  };

  const applyScientific = (kind: string, label: string) => {
    if (display === "Hiba") return;
    const current = toNumber(display);
    const result = scientificResult(kind, current);
    const formatted = formatValue(result);
    addHistory(`${label}(${formatValue(current)})`, formatted);
    setDisplay(formatted);
    setStoredValue(null);
    setPendingOperator(null);
    setWaitingForOperand(true);
  };

  const useConstant = (value: number, label: string) => {
    const formatted = formatValue(value);
    setDisplay(formatted);
    setWaitingForOperand(false);
    addHistory(label, formatted);
  };

  const memoryAction = (kind: "MC" | "MR" | "M+" | "M-") => {
    const current = toNumber(display);
    if (kind === "MC") setMemory(0);
    if (kind === "MR") {
      setDisplay(formatValue(memory));
      setWaitingForOperand(false);
    }
    if (kind === "M+") setMemory((value) => value + current);
    if (kind === "M-") setMemory((value) => value - current);
  };

  const expression = storedValue !== null && pendingOperator
    ? `${formatValue(storedValue)} ${pendingOperator}${waitingForOperand ? "" : ` ${display}`}`
    : "";

  const buttonClass = "flex h-14 items-center justify-center rounded-2xl text-[20px] font-semibold transition active:scale-95";
  const digitClass = `${buttonClass} bg-white/10 text-white hover:bg-white/15`;
  const utilityClass = `${buttonClass} bg-white/20 text-white hover:bg-white/25`;
  const operatorClass = `${buttonClass} bg-orange-500 text-white hover:bg-orange-400`;
  const scientificClass = "flex h-10 items-center justify-center rounded-xl bg-white/[0.08] px-2 text-[12px] font-semibold text-white/90 transition active:scale-95";

  return (
    <AppScreen
      title={t("calculator") || "Számológép"}
      onBack={onBack}
      right={(
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setScientific((value) => !value)}
            className={`grid h-9 w-9 place-items-center rounded-full border ${scientific ? "border-orange-400 bg-orange-500 text-white" : "border-border bg-card text-foreground"}`}
            title="Tudományos mód"
          >
            <FlaskConical className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-full border border-border bg-card text-foreground"
            title="Előzmények"
          >
            <History className="h-4 w-4" />
          </button>
        </div>
      )}
    >
      <div className="relative flex min-h-full flex-1 flex-col bg-[#0b0d12] px-3 pb-5 pt-2 text-white">
        <div className="mb-3 flex min-h-[128px] flex-col justify-end rounded-[26px] border border-white/10 bg-white/[0.035] px-4 py-4 shadow-inner">
          <div className="mb-1 min-h-5 truncate text-right text-[12px] font-medium text-white/45">
            {expression || (memory !== 0 ? `M = ${formatValue(memory)}` : "")}
          </div>
          <div className="overflow-hidden text-right text-[42px] font-light tracking-[-0.04em] text-white">
            <span className="block truncate">{display}</span>
          </div>
        </div>

        <div className="mb-2 grid grid-cols-4 gap-2">
          {(["MC", "MR", "M+", "M-"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => memoryAction(item)}
              className={`h-8 rounded-xl text-[11px] font-bold transition active:scale-95 ${item === "MC" && memory === 0 ? "bg-white/[0.04] text-white/25" : "bg-white/[0.07] text-orange-300"}`}
            >
              {item}
            </button>
          ))}
        </div>

        {scientific && (
          <div className="mb-2 grid grid-cols-5 gap-1.5 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-2">
            <button type="button" className={scientificClass} onClick={() => applyScientific("sin", "sin")}>sin</button>
            <button type="button" className={scientificClass} onClick={() => applyScientific("cos", "cos")}>cos</button>
            <button type="button" className={scientificClass} onClick={() => applyScientific("tan", "tan")}>tan</button>
            <button type="button" className={scientificClass} onClick={() => applyScientific("sqrt", "√")}>√x</button>
            <button type="button" className={scientificClass} onClick={() => applyScientific("square", "x²")}>x²</button>
            <button type="button" className={scientificClass} onClick={() => applyScientific("inverse", "1/x")}>1/x</button>
            <button type="button" className={scientificClass} onClick={() => applyScientific("log", "log")}>log</button>
            <button type="button" className={scientificClass} onClick={() => applyScientific("ln", "ln")}>ln</button>
            <button type="button" className={scientificClass} onClick={() => useConstant(Math.PI, "π")}>π</button>
            <button type="button" className={scientificClass} onClick={() => useConstant(Math.E, "e")}>e</button>
          </div>
        )}

        <div className="grid grid-cols-4 gap-2">
          <button type="button" onClick={clear} className={utilityClass}>{display === "0" && storedValue === null ? "AC" : "C"}</button>
          <button type="button" onClick={toggleSign} className={utilityClass}>±</button>
          <button type="button" onClick={percent} className={utilityClass}>%</button>
          <button type="button" onClick={() => chooseOperator("÷")} className={operatorClass}>÷</button>

          {[["7", "8", "9"], ["4", "5", "6"], ["1", "2", "3"]].map((row, rowIndex) => (
            <div key={rowIndex} className="contents">
              {row.map((digit) => <button key={digit} type="button" onClick={() => inputDigit(digit)} className={digitClass}>{digit}</button>)}
              <button type="button" onClick={() => chooseOperator((["×", "−", "+"] as BinaryOperator[])[rowIndex])} className={operatorClass}>
                {(["×", "−", "+"] as BinaryOperator[])[rowIndex]}
              </button>
            </div>
          ))}

          <button type="button" onClick={() => inputDigit("0")} className={`${digitClass} col-span-2 justify-start px-6`}>0</button>
          <button type="button" onClick={inputDecimal} className={digitClass}>.</button>
          <button type="button" onClick={equals} className={operatorClass}>=</button>
        </div>

        <button
          type="button"
          onClick={backspace}
          className="mx-auto mt-3 flex items-center gap-1.5 rounded-full bg-white/[0.06] px-4 py-2 text-[11px] font-semibold text-white/55 transition active:scale-95"
        >
          <Delete className="h-3.5 w-3.5" /> Utolsó számjegy törlése
        </button>

        {historyOpen && (
          <div className="absolute inset-0 z-40 flex flex-col bg-[#0b0d12]/98 p-4 backdrop-blur-xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-orange-500/15 text-orange-400">
                  <History className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-[16px] font-bold">Előzmények</p>
                  <p className="text-[10px] text-white/45">Az utolsó {MAX_HISTORY} számítás</p>
                </div>
              </div>
              <button type="button" onClick={() => setHistoryOpen(false)} className="grid h-9 w-9 place-items-center rounded-full bg-white/10">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
              {history.length === 0 ? (
                <div className="grid h-full place-items-center text-center text-white/35">
                  <div>
                    <Calculator className="mx-auto mb-2 h-8 w-8" />
                    <p className="text-[12px] font-semibold">Még nincs számítási előzmény.</p>
                  </div>
                </div>
              ) : history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setDisplay(item.result);
                    setStoredValue(null);
                    setPendingOperator(null);
                    setWaitingForOperand(true);
                    setHistoryOpen(false);
                  }}
                  className="w-full rounded-2xl border border-white/[0.06] bg-white/[0.04] p-3 text-right transition active:scale-[0.98]"
                >
                  <p className="truncate text-[11px] text-white/40">{item.expression}</p>
                  <p className="mt-0.5 truncate text-[20px] font-semibold text-white">{item.result}</p>
                </button>
              ))}
            </div>

            {history.length > 0 && (
              <button
                type="button"
                onClick={() => setHistory([])}
                className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-white/[0.06] py-3 text-[12px] font-semibold text-rose-300"
              >
                <RotateCcw className="h-4 w-4" /> Előzmények törlése
              </button>
            )}
          </div>
        )}
      </div>
    </AppScreen>
  );
}
