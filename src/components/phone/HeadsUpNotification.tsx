import React, { useEffect, useRef, useState } from "react";
import { Bell, X } from "lucide-react";
import { usePhone } from "@/phone/store";
import { getApp } from "@/phone/apps";

export function HeadsUpNotification() {
  const {
    locked,
    dndMode,
    latestHeadsUp,
    clearHeadsUp,
    activeConversationId,
    openApp,
  } = usePhone();

  const [visible, setVisible] = useState(false);
  const [startY, setStartY] = useState<number | null>(null);
  const [dragY, setDragY] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!latestHeadsUp || locked || dndMode) {
      setVisible(false);
      return;
    }

    // Smart suppression: if user is viewing the exact conversation
    if (
      latestHeadsUp.appId === "messages" &&
      activeConversationId &&
      latestHeadsUp.payload?.convId === activeConversationId
    ) {
      clearHeadsUp();
      return;
    }

    setVisible(true);
    setDragY(0);

    const notificationId = latestHeadsUp.id;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    timerRef.current = setTimeout(() => {
      setVisible(false);
      clearTimerRef.current = setTimeout(() => clearHeadsUp(notificationId), 180);
    }, 4000);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
    };
  }, [latestHeadsUp, locked, dndMode, activeConversationId, clearHeadsUp]);

  if (!visible || !latestHeadsUp) return null;

  const appObj = getApp(latestHeadsUp.appId);
  const IconComp = appObj?.icon ?? Bell;
  const tileClass = latestHeadsUp.tile ?? appObj?.tile ?? "bg-app-blue";

  const handlePointerDown = (e: React.PointerEvent) => {
    setStartY(e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (startY === null) return;
    const diff = e.clientY - startY;
    if (diff < 0) {
      setDragY(diff);
    }
  };

  const handlePointerUp = () => {
    if (dragY < -20) {
      const notificationId = latestHeadsUp.id;
      setVisible(false);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      clearTimerRef.current = setTimeout(() => clearHeadsUp(notificationId), 180);
    }
    setStartY(null);
    setDragY(0);
  };

  const handleClick = () => {
    openApp(latestHeadsUp.appId, latestHeadsUp.payload);
    clearHeadsUp();
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      style={{ transform: `translateY(${dragY}px)` }}
      className="absolute top-2 left-3 right-3 z-[70] transition-transform duration-150 select-none"
    >
      <div
        onClick={handleClick}
        className="flex items-center gap-3 rounded-2xl bg-card/95 border border-border p-3 shadow-xl backdrop-blur-md cursor-pointer active:scale-98 transition-all"
      >
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${tileClass}`}>
          <IconComp className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-bold truncate text-foreground">{latestHeadsUp.title}</p>
            <span className="text-[10px] text-muted-foreground">{latestHeadsUp.time}</span>
          </div>
          <p className="text-[12px] text-muted-foreground truncate">{latestHeadsUp.body}</p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            clearHeadsUp(latestHeadsUp.id);
          }}
          className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-muted text-muted-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
