import { useEffect, useState } from "react";
import { Phone, PhoneOff, Mic, Volume2, User, MessageSquare, Video, Minimize2 } from "lucide-react";
import { usePhone } from "@/phone/store";
import { StatusBar } from "./StatusBar";
import { fetchNui, isFiveMEnv } from "@/lib/nui";
import { VideoCallPanel } from "./VideoCallPanel";

export function CallOverlay() {
  const { t, callState, answerCall, endCall, startConversation } = usePhone();
  const [quickReplyOpen, setQuickReplyOpen] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [muted, setMuted] = useState(false);
  const [videoOpen, setVideoOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);

  useEffect(() => {
    setSpeaker(false);
    setMuted(false);
    setVideoOpen(false);
    setMinimized(false);
  }, [callState?.callId]);

  useEffect(() => {
    if (!callState?.answered) {
      setVideoOpen(false);
      setMinimized(false);
    }
  }, [callState?.answered]);

  useEffect(() => {
    const restore = () => setMinimized(false);
    window.addEventListener("nexus-phone:call-overlay:restore", restore);
    return () => window.removeEventListener("nexus-phone:call-overlay:restore", restore);
  }, []);

  if (!callState) return null;
  if (minimized && callState.answered) return null;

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
  ];

  const statusText = (() => {
    if (callState.answered || callState.status === "active") return `${mm}:${ss}`;
    if (callState.status === "connecting") return "Kapcsolódás…";
    if (callState.status === "ending") return "Hívás bontása…";
    if (callState.status === "failed") {
      const reasons: Record<string, string> = {
        invalid_number: "Nem kapcsolható telefonszám",
        self_call: "A saját számod nem hívható",
        busy: "A hívott fél foglalt",
        unavailable: "A hívott fél nem elérhető",
        airplane_mode: "A repülőgép mód aktív",
        already_in_call: "Már folyamatban van egy hívás",
        no_answer: "A hívott fél nem válaszol",
        declined: "A hívást elutasították",
        disconnected: "A kapcsolat megszakadt",
        call_failed: "A hívás nem indítható",
        call_disabled: "A hívás funkció ki van kapcsolva",
      };
      return reasons[callState.reason || ""] || "A hívás sikertelen";
    }
    if (callState.incoming) return t("incoming") || "Bejövő hívás…";
    if (callState.status === "ringing") return "Kicseng…";
    return t("calling") || "Tárcsázás…";
  })();

  if (videoOpen && callState.answered) {
    return (
      <div className="absolute inset-0 z-[80] flex flex-col bg-slate-950 text-white select-none">
        <VideoCallPanel callId={callState.callId} initiator={!callState.incoming} name={callState.name} onEnd={endCall} />
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-[80] flex flex-col bg-slate-950 text-white select-none">
      <StatusBar className="text-white" />

      {callState.answered && !videoOpen && (
        <button
          type="button"
          onClick={() => setMinimized(true)}
          aria-label={t("liveMinimizeCall") || "Minimize call"}
          className="absolute right-4 top-12 z-20 grid h-9 w-9 place-items-center rounded-full bg-white/10 text-white/80 backdrop-blur-md transition active:scale-90"
        >
          <Minimize2 className="h-4 w-4" />
        </button>
      )}

      <div className="mt-12 flex flex-col items-center px-6 text-center">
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
        <p className="mt-2 text-[13px] font-medium text-app-sky">{statusText}</p>
      </div>

      {quickReplyOpen && (
        <div className="mt-auto mb-6 px-6">
          <div className="rounded-3xl border border-white/10 bg-slate-900 p-4 shadow-2xl backdrop-blur-xl">
            <p className="mb-3 text-[12px] font-bold uppercase tracking-wider text-white/70">
              {t("quickSmsReply") || "Quick SMS Reply"}
            </p>
            <div className="space-y-2">
              {quickReplies.map((reply) => (
                <button
                  key={reply}
                  type="button"
                  onClick={() => handleQuickReply(reply)}
                  className="w-full rounded-xl bg-white/10 p-2.5 text-left text-[13px] font-medium transition-all hover:bg-white/20 active:scale-98"
                >
                  {reply}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setQuickReplyOpen(false)}
              className="mt-3 w-full py-1 text-center text-[12px] font-bold text-app-red"
            >
              {t("cancel") || "Cancel"}
            </button>
          </div>
        </div>
      )}

      <div className="mt-auto px-8 pb-10">
        {callState.answered && (
          <div className="mx-auto mb-8 grid w-64 grid-cols-3 gap-4 rounded-3xl bg-white/10 p-5 backdrop-blur-md">
            {actions.map((a) => {
              const Icon = a.icon;
              return (
                <button
                  key={a.label}
                  type="button"
                  onClick={a.onClick}
                  className="flex flex-col items-center gap-1.5 transition-all active:scale-90"
                >
                  <span className={`flex h-12 w-12 items-center justify-center rounded-full ${a.active ? "bg-white text-slate-950" : "bg-white/15"}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-[10px] text-white/80">{a.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setVideoOpen(true)}
              className="flex flex-col items-center gap-1.5 transition-all active:scale-90"
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15">
                <Video className="h-5 w-5" />
              </span>
              <span className="text-[10px] text-white/80">Videó</span>
            </button>
          </div>
        )}

        {!quickReplyOpen && (
          <div className="flex items-center justify-center gap-8">
            {callState.incoming && !callState.answered && callState.status !== "ending" && callState.status !== "failed" && (
              <>
                <button
                  type="button"
                  aria-label={t("answer")}
                  onClick={answerCall}
                  disabled={callState.status === "connecting"}
                  className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/40 transition-all active:scale-90"
                >
                  <Phone className="h-7 w-7" />
                </button>

                <button
                  type="button"
                  onClick={() => setQuickReplyOpen(true)}
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-white/15 text-white transition-all active:scale-90"
                >
                  <MessageSquare className="h-5 w-5" />
                </button>
              </>
            )}

            {callState.status !== "failed" && (
              <button
                type="button"
                aria-label={t("endCall")}
                onClick={endCall}
                disabled={callState.status === "ending"}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-white shadow-lg shadow-red-600/40 transition-all active:scale-90 disabled:opacity-50"
              >
                <PhoneOff className="h-7 w-7" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mx-auto mb-2 h-1.5 w-32 rounded-full bg-white/50" />
    </div>
  );
}
