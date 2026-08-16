import { Signal, Wifi, BatteryFull } from "lucide-react";
import { useEffect, useState } from "react";

export function StatusBar({ className = "" }: { className?: string }) {
  const [time, setTime] = useState("14:27");
  useEffect(() => {
    const tick = () =>
      setTime(
        new Date().toLocaleTimeString("hu-HU", { hour: "2-digit", minute: "2-digit" }),
      );
    tick();
    const i = setInterval(tick, 15000);
    return () => clearInterval(i);
  }, []);

  return (
    <div
      className={`relative z-20 flex shrink-0 items-center justify-between px-6 pt-3 text-[13px] font-semibold text-foreground ${className}`}
    >
      <span>{time}</span>
      <div className="flex items-center gap-1.5">
        <Signal className="h-3.5 w-3.5" />
        <Wifi className="h-3.5 w-3.5" />
        <span className="text-[12px]">100 %</span>
        <BatteryFull className="h-4 w-4" />
      </div>
    </div>
  );
}