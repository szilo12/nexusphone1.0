import { motion } from "motion/react";

type ModernSwitchProps = {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  accent?: "pink" | "purple" | "amber";
  label: string;
};

const activeColors = {
  pink: "from-pink-500 to-fuchsia-600 shadow-pink-500/30",
  purple: "from-violet-500 to-purple-700 shadow-purple-500/30",
  amber: "from-amber-400 to-orange-500 shadow-amber-500/30",
};

export function ModernSwitch({ checked, onCheckedChange, accent = "pink", label }: ModernSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onCheckedChange(!checked)}
      className={`relative h-7 w-12 shrink-0 rounded-full border p-0.5 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70 ${
        checked
          ? `border-white/20 bg-gradient-to-r ${activeColors[accent]} shadow-lg`
          : "border-white/10 bg-slate-800 shadow-inner"
      }`}
    >
      <motion.span
        animate={{ x: checked ? 20 : 0 }}
        transition={{ type: "spring", stiffness: 520, damping: 32 }}
        className="block h-[22px] w-[22px] rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,.45)]"
      />
    </button>
  );
}
