import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, Mic, MicOff, PhoneOff, RefreshCw } from "lucide-react";
import { fetchNui } from "@/lib/nui";
import { useNuiEvent } from "@/hooks/useNuiEvent";
import { FiveMGameView } from "./apps/FiveMGameView";

type Props = { callId?: string; initiator: boolean; name: string; onEnd: () => void };

export function VideoCallPanel({ callId, initiator, name, onEnd }: Props) {
  const localVideo = useRef<HTMLVideoElement>(null);
  const remoteVideo = useRef<HTMLVideoElement>(null);
  const peer = useRef<RTCPeerConnection | null>(null);
  const videoSender = useRef<RTCRtpSender | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraOn, setCameraOn] = useState(true);
  const [front, setFront] = useState(true);
  const [connected, setConnected] = useState(false);
  const [showSelfLarge, setShowSelfLarge] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);

  const sendSignal = (signal: RTCSessionDescriptionInit | RTCIceCandidateInit) => void fetchNui("callWebRTC", { signal });

  const stopLocalCamera = async () => {
    const current = stream.current;
    stream.current = null;

    if (localVideo.current) {
      localVideo.current.srcObject = null;
    }

    if (current) {
      current.getTracks().forEach((track) => track.stop());
    }

    if (videoSender.current) {
      try {
        await videoSender.current.replaceTrack(null);
      } catch {
        // no-op
      }
    }
  };

  const startCamera = async (facing = front) => {
    const next = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: facing ? "user" : "environment" },
    });

    const videoTrack = next.getVideoTracks()[0];

    await stopLocalCamera();

    stream.current = next;
    if (localVideo.current) localVideo.current.srcObject = next;

    if (videoSender.current && videoTrack) {
      await videoSender.current.replaceTrack(videoTrack);
    }
  };

  useNuiEvent<{ callId?: string; signal?: RTCSessionDescriptionInit | RTCIceCandidateInit }>(
    "callWebRTCSignal",
    async (payload) => {
      if (!peer.current || payload?.callId !== callId || !payload.signal) return;
      const signal = payload.signal as RTCSessionDescriptionInit & { candidate?: string };
      if (signal.candidate) {
        await peer.current.addIceCandidate(new RTCIceCandidate(signal as RTCIceCandidateInit));
      } else {
        await peer.current.setRemoteDescription(new RTCSessionDescription(signal));
        if (signal.type === "offer") {
          await peer.current.setLocalDescription(await peer.current.createAnswer());
          sendSignal(peer.current.localDescription!);
        }
      }
    }
  );

  useEffect(() => {
    if (!callId || !window.RTCPeerConnection) return;

    const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
    peer.current = pc;
    videoSender.current = pc.addTransceiver("video", { direction: "sendrecv" }).sender;

    pc.onicecandidate = (event) => {
      if (event.candidate) sendSignal(event.candidate.toJSON());
    };

    pc.ontrack = (event) => {
      if (remoteVideo.current) remoteVideo.current.srcObject = event.streams[0];
      setConnected(true);
    };

    // A videóhívás megnyitásakor a FiveM selfie kamera mindig azonnal elindul.
    // A browser media track csak a WebRTC továbbításhoz kell; ha a CEF-ben nem
    // érhető el getUserMedia, attól a GTA kamera és a helyi előnézet még működik.
    void fetchNui("camera:open", { mode: "selfie" });
    void startCamera(true).catch(() => undefined);

    if (initiator) {
      void (async () => {
        try {
          await pc.setLocalDescription(await pc.createOffer());
          sendSignal(pc.localDescription!);
        } catch {
          // no-op
        }
      })();
    }

    return () => {
      void stopLocalCamera();
      pc.close();
      peer.current = null;
      videoSender.current = null;
      void fetchNui("camera:close");
      void fetchNui("callAudioSettings", { speaker: false, muted: false });
    };
  }, [callId, initiator]);

  const toggleMic = () => {
    const next = !muted;
    setMuted(next);
    void fetchNui("callAudioSettings", { speaker: false, muted: next });
  };

  const toggleCamera = async () => {
    const next = !cameraOn;

    if (next) {
      // A FiveM kamera az elsődleges. Nem tesszük függővé a browser webcam API-tól.
      setCameraOn(true);
      await fetchNui("camera:open", { mode: front ? "selfie" : "rear" });
      void startCamera(front).catch(() => undefined);
      return;
    }

    setCameraOn(false);
    setShowSelfLarge(false);
    await stopLocalCamera();
    await fetchNui("camera:close");
  };

  const flip = async () => {
    if (!cameraOn) return;
    const next = !front;
    setFront(next);
    void fetchNui("camera:switch", { mode: next ? "selfie" : "rear" });

    try {
      await startCamera(next);
    } catch {
      // no-op
    }
  };

  return (
    <div
      className="absolute inset-0 overflow-hidden bg-[#050713]"
      onPointerDown={(event) => {
        if (!cameraOn || !showSelfLarge) return;
        drag.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        if (!cameraOn || !showSelfLarge || !drag.current) return;
        const x = event.clientX - drag.current.x;
        const y = event.clientY - drag.current.y;
        drag.current = { x: event.clientX, y: event.clientY };
        void fetchNui("camera:rotate", { x, y });
      }}
      onPointerUp={() => {
        drag.current = null;
      }}
    >
      <video ref={remoteVideo} autoPlay playsInline className={`h-full w-full object-cover ${showSelfLarge ? "hidden" : ""}`} />

      {!connected && !showSelfLarge && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_50%_35%,#20294c,transparent_45%),#050713] text-center text-white">
          <div className="rounded-[28px] border border-white/10 bg-white/5 px-6 py-5 shadow-2xl backdrop-blur-xl">
            <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-cyan-400 text-lg font-black">
              {name.slice(0, 2).toUpperCase()}
            </span>
            <p className="text-lg font-black">{name}</p>
            <p className="mt-1 text-[11px] text-white/65">Várakozás a partner videóképére…</p>
          </div>
        </div>
      )}

      {cameraOn && showSelfLarge && (
        <div className="absolute inset-0">
          <FiveMGameView orientation="portrait" />
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/60 to-transparent px-4 pb-10 pt-5 text-center text-white">
        <p className="text-[15px] font-black tracking-tight">{name}</p>
        <p className="mt-0.5 text-[10px] font-semibold text-white/65">Videóhívás · élő</p>
      </div>

      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          if (cameraOn) setShowSelfLarge((value) => !value);
        }}
        className="absolute right-3 top-14 z-20 h-28 w-20 overflow-hidden rounded-[18px] border-2 border-white/50 bg-slate-800 shadow-2xl"
        title="Saját és partner képének felcserélése"
      >
        {cameraOn ? (
          <div className="relative h-full w-full">
            <FiveMGameView orientation="portrait" />
            <span className="absolute bottom-1 left-1 rounded bg-black/55 px-1 text-[8px] font-bold text-white">Te</span>
          </div>
        ) : (
          <span className="grid h-full w-full place-items-center gap-1 text-white">
            <CameraOff className="h-5 w-5" />
            <span className="text-[8px] font-semibold text-white/70">Kamera ki</span>
          </span>
        )}
      </button>

      {cameraOn && showSelfLarge && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            setShowSelfLarge(false);
          }}
          className="absolute right-3 top-14 z-20 h-28 w-20 overflow-hidden rounded-[18px] border-2 border-white/50 bg-slate-800 shadow-2xl"
        >
          <video ref={localVideo} autoPlay muted playsInline className="hidden" />
          <span className="grid h-full w-full place-items-center text-[9px] font-bold text-white">Partner</span>
        </button>
      )}

      <div className="absolute inset-x-3 bottom-6 z-30 rounded-[28px] border border-white/10 bg-slate-900/90 p-3 shadow-2xl backdrop-blur-2xl">
        <div className="flex items-center justify-around gap-2">
          <button
            type="button"
            onClick={toggleMic}
            className={`grid h-12 w-12 place-items-center rounded-full ${muted ? "bg-rose-500 text-white" : "bg-white/12 text-white"}`}
          >
            {muted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={() => void toggleCamera()}
            className={`grid h-12 w-12 place-items-center rounded-full ${cameraOn ? "bg-white text-slate-950" : "bg-rose-500 text-white"}`}
          >
            {cameraOn ? <Camera className="h-5 w-5" /> : <CameraOff className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={() => void flip()}
            disabled={!cameraOn}
            className="grid h-12 w-12 place-items-center rounded-full bg-white/12 text-white disabled:opacity-35"
          >
            <RefreshCw className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onEnd}
            className="grid h-12 w-12 place-items-center rounded-full bg-rose-600 text-white shadow-lg shadow-rose-900/50"
          >
            <PhoneOff className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-2 grid grid-cols-4 text-center text-[8px] font-semibold text-white/60">
          <span>{muted ? "Némítva" : "Mikrofon"}</span>
          <span>{cameraOn ? "Kamera" : "Kamera ki"}</span>
          <span>Váltás</span>
          <span>Hívás vége</span>
        </div>
      </div>
    </div>
  );
}
