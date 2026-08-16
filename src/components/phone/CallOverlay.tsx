import { useState } from "react";
import { Phone, PhoneOff, Mic, Volume2, Video, Plus, Grid3X3, User, MessageSquare } from "lucide-react";
import { usePhone } from "@/phone/store";
import { StatusBar } from "./StatusBar";
import { fetchNui, isFiveMEnv } from "@/lib/nui";

export function CallOverlay() {
  const { t, callState, answerCall, endCall, startConversation } = usePhone();
  const [quickReplyOpen, setQuickReplyOpen] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [muted, setMuted] = useState(false);

  if (!callState) return null;

  const mm = String(Math.floor(callState.seconds / 60)).padStart(1, "0");
  const ss = String(callState.seconds % 60).padStart(2, "0");

  const quickReplies = [
    t("cantTalkNow") || "Can't talk right now.",
    t("inMeetingCallLater") || "I'm in a meeting, call you back later.",
    t("onMyWay") || "On my way!",
    t("writeSms") || "Text me instead!",
  ];

  const handleQuickReply = (msg: string) => {
    startConversation(callState.number, msg);
    endCall();
    setQuickReplyOpen(false);
  };

  const updateAudio = (nextSpeaker: boolean, nextMuted: boolean) => {
    setSpeaker(nextSpeaker);
    setMuted(nextMuted);
    if (isFiveMEnv()) fetchNui("callAudioSettings", { speaker: nextSpeaker, muted: nextMuted });
  };

  const actions = [
    { icon: Volume2, label: t("speaker") || "Speaker", active: speaker, onClick: () => updateAudio(!speaker, muted) },
    { icon: Mic, label: t("mute") || "Mute", active: muted, onClick: () => updateAudio(speaker, !muted) },
    { icon: Video, label: t("video") || "Video" },
    { icon: Plus, label: t("addCall") || "Add" },
    { icon: Grid3X3, label: t("keypad") || "Keypad" },
    { icon: User, label: t("contacts") || "Contacts" },
  ];

  return (
    <div className="absolute inset-0 z-[80] flex flex-col bg-slate-950 text-white select-none">
      <StatusBar className="text-white" />

      <div className="mt-12 flex flex-col items-center px-6 text-center">
        {/* Pulsing Avatar */}
        <div className="relative mb-6">
          {callState.incoming && !callState.answered && (
            <div className="absolute -inset-4 rounded-full bg-app-blue/30 animate-ping" />
          )}
          <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-[32px] font-bold shadow-2xl">
            {callState.name[0]?.toUpperCase() || <User className="h-10 w-10" />}
          </div>
        </div>

        <p className="text-[26px] font-bold tracking-tight">{callState.name}</p>
        <p className="mt-1 text-[14px] text-white/70 font-mono">{callState.number}</p>
        <p className="mt-2 text-[13px] font-medium text-app-sky">
          {callState.answered ? `${mm}:${ss}` : callState.incoming ? (t("incoming") || "Incoming call...") : (t("calling") || "Calling...")}
        </p>
      </div>

      {/* Quick Reply Modal */}
      {quickReplyOpen && (
        <div className="mt-auto px-6 mb-6">
          <div className="rounded-3xl bg-slate-900 border border-white/10 p-4 shadow-2xl backdrop-blur-xl">
            <p className="mb-3 text-[12px] font-bold uppercase tracking-wider text-white/70">
              {t("quickSmsReply") || "Quick SMS Reply"}
            </p>
            <div className="space-y-2">
              {quickReplies.map((reply) => (
                <button
                  key={reply}
                  type="button"
                  onClick={() => handleQuickReply(reply)}
                  className="w-full rounded-xl bg-white/10 p-2.5 text-left text-[13px] font-medium hover:bg-white/20 active:scale-98 transition-all"
                >
                  {reply}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setQuickReplyOpen(false)}
              className="mt-3 w-full text-center text-[12px] font-bold text-app-red py-1"
            >
              {t("cancel") || "Cancel"}
            </button>
          </div>
        </div>
      )}

      <div className="mt-auto px-8 pb-10">
        {callState.answered && (
          <div className="mb-8 grid grid-cols-3 gap-y-5 rounded-3xl bg-white/10 p-5 backdrop-blur-md">
            {actions.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.label}
                  type="button"
                  onClick={a.onClick}
                  className="flex flex-col items-center gap-1.5 active:scale-90 transition-all"
                >
                  <span className={`flex h-12 w-12 items-center justify-center rounded-full ${a.active ? "bg-white text-slate-950" : "bg-white/15"}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-[10px] text-white/80">{a.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {!quickReplyOpen && (
          <div className="flex items-center justify-center gap-8">
            {callState.incoming && !callState.answered && (
              <>
                {/* Accept */}
                <button
                  type="button"
                  aria-label={t("answer")}
                  onClick={answerCall}
                  className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/40 active:scale-90 transition-all"
                >
                  <Phone className="h-7 w-7" />
                </button>

                {/* Quick Reply button */}
                <button
                  type="button"
                  onClick={() => setQuickReplyOpen(true)}
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white active:scale-90 transition-all"
                >
                  <MessageSquare className="h-5 w-5" />
                </button>
              </>
            )}

            {/* Decline / End call */}
            <button
              type="button"
              aria-label={t("endCall")}
              onClick={endCall}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-white shadow-lg shadow-red-600/40 active:scale-90 transition-all"
            >
              <PhoneOff className="h-7 w-7" />
            </button>
          </div>
        )}
      </div>

      <div className="mx-auto mb-2 h-1.5 w-32 rounded-full bg-white/50" />
    </div>
  );
}
