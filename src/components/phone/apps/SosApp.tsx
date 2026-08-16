import { useEffect, useState } from "react";
import { Siren, Shield, HeartPulse, Wrench, Car, Send, CheckCircle2 } from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import { fetchNui } from "@/lib/nui";

export function SosApp({ onBack }: { onBack: () => void }) {
  const { t, notify, phoneNumber, clearAppBadge } = usePhone();
  const [service, setService] = useState<"police" | "ems" | "mechanic" | "taxi">("police");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    clearAppBadge("sos");
  }, [clearAppBadge]);

  const services = [
    { id: "police", name: t("servicePolice") || "Rendőrség (LSPD)", icon: Shield, color: "text-app-blue bg-app-blue/15 border-app-blue" },
    { id: "ems", name: t("serviceEms") || "Mentőszolgálat (EMS)", icon: HeartPulse, color: "text-app-red bg-app-red/15 border-app-red" },
    { id: "mechanic", name: t("serviceMechanic") || "Szerelőszolgálat", icon: Wrench, color: "text-app-orange bg-app-orange/15 border-app-orange" },
    { id: "taxi", name: t("serviceTaxi") || "Taxi Szolgálat", icon: Car, color: "text-amber-500 bg-amber-500/15 border-amber-500" },
  ];

  const handleSendCall = () => {
    if (!message.trim()) return;

    fetchNui("sendServiceCall", {
      service,
      phoneNumber,
      message,
    });

    setSent(true);
    notify({
      appId: "sos",
      title: t("sosSentTitle") || "Segélyhívás elküldve!",
      body: t("sosSentBody") || "A szolgálatban lévő egységek megkapták a pozíciódat és az üzenetedet.",
      tile: "bg-app-red",
    });

    setTimeout(() => {
      setSent(false);
      setMessage("");
    }, 3000);
  };

  return (
    <AppScreen title={t("sos")} onBack={onBack}>
      <div className="px-4 pb-6 space-y-4">
        <div className="rounded-2xl bg-gradient-to-br from-app-red to-amber-600 p-4 text-white shadow-md">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
              <Siren className="h-6 w-6 text-white animate-pulse" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold">{t("emergencyServicesTitle") || "Vészhelyzet & Szolgálatok"}</h2>
              <p className="text-[12px] opacity-90">{t("emergencyServicesSub") || "Azonnali segítségkérés GPS koordinátával"}</p>
            </div>
          </div>
        </div>

        {/* Service Selector */}
        <div className="space-y-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
            {t("chooseService") || "Válassz Szolgálatot"}
          </h3>

          <div className="grid grid-cols-2 gap-2">
            {services.map((s) => {
              const Icon = s.icon;
              const isSelected = service === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setService(s.id as any)}
                  className={`flex flex-col items-center justify-center p-3 rounded-2xl border transition-all active:scale-95 ${
                    isSelected ? `${s.color} border-2 shadow-sm font-bold` : "bg-card border-border text-foreground"
                  }`}
                >
                  <Icon className="h-6 w-6 mb-1" />
                  <span className="text-[12px] text-center leading-tight">{s.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Message Input */}
        <div className="space-y-2 pt-2">
          <h3 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
            {t("situationDescription") || "Helyzetleírás / Üzenet"}
          </h3>

          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={3}
            placeholder={t("sosPlaceholder") || "Miben segíthetnek a szolgálatok? (pl. Baleset a Pillbox garázsnál)"}
            className="w-full rounded-2xl bg-card p-3 text-[13px] text-foreground border border-border focus:outline-none focus:ring-1 focus:ring-app-red resize-none"
          />

          <button
            type="button"
            disabled={!message.trim() || sent}
            onClick={handleSendCall}
            className="w-full py-3 bg-app-red hover:bg-app-red/90 text-white font-bold rounded-2xl text-[14px] flex items-center justify-center gap-2 shadow-lg disabled:opacity-40 transition-all active:scale-95"
          >
            {sent ? (
              <>
                <CheckCircle2 className="h-5 w-5" />
                <span>{t("sosSentBtn") || "Segélyhívás Elküldve!"}</span>
              </>
            ) : (
              <>
                <Send className="h-5 w-5" />
                <span>{t("sendSosBtn") || "Segélyhívás Küldése"}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </AppScreen>
  );
}
