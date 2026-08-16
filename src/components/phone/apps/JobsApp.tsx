import { useState } from "react";
import { Briefcase, Users, Phone, MessageSquare, Shield, DollarSign, ToggleLeft, ToggleRight } from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";

interface Coworker {
  id: string;
  name: string;
  grade: string;
  number: string;
  onDuty: boolean;
}

export function JobsApp({ onBack }: { onBack: () => void }) {
  const { t, startCall, startConversation } = usePhone();
  const [onDuty, setOnDuty] = useState(true);

  const [jobInfo] = useState({
    title: t("jobInfo") || "Munkakör információk",
    name: t("jobNameLspd") || "LSPD — Rendőrség",
    grade: t("jobGradeSergeant") || "Őrmester (Grade 3)",
    salary: t("jobSalaryAmount", { amount: "$1,850" }) || "$1,850 / óra",
  });

  const [coworkers] = useState<Coworker[]>([
    { id: "cw1", name: "Péter Kovács", grade: t("jobGradeLieutenant") || "Hadnagy", number: "(205) 144-0416", onDuty: true },
    { id: "cw2", name: "Tamás Szabó", grade: t("jobGradeSergeantShort") || "Őrmester", number: "(141) 555-1200", onDuty: true },
    { id: "cw3", name: "Gábor Nagy", grade: t("jobGradeCadet") || "Kadet", number: "(033) 134-4313", onDuty: false },
  ]);

  return (
    <AppScreen title={t("jobs")} onBack={onBack}>
      <div className="px-4 pb-6 space-y-4">
        {/* Job Card */}
        <div className="rounded-2xl bg-gradient-to-br from-app-orange to-app-red p-4 text-white shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                <Briefcase className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-[16px] font-bold">{jobInfo.name}</h2>
                <p className="text-[12px] opacity-90">{jobInfo.grade}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOnDuty(!onDuty)}
              className="flex flex-col items-center gap-0.5 text-white"
            >
              {onDuty ? (
                <ToggleRight className="h-8 w-8 text-emerald-300" />
              ) : (
                <ToggleLeft className="h-8 w-8 text-white/50" />
              )}
              <span className="text-[9px] font-bold uppercase tracking-wider">
                {onDuty ? (t("onDuty") || "Szolgálatban") : (t("offDuty") || "Pihenőn")}
              </span>
            </button>
          </div>

          <div className="mt-4 pt-3 border-t border-white/20 flex items-center justify-between text-[12px]">
            <span className="flex items-center gap-1">
              <DollarSign className="h-4 w-4" />
              <span>{t("hourlyWage") || "Órabér:"}</span>
            </span>
            <span className="font-bold text-[14px]">{jobInfo.salary}</span>
          </div>
        </div>

        {/* Coworkers */}
        <div className="space-y-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-[12px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />
              {t("coworkers") || "Munkatársak"} ({coworkers.length})
            </h3>
          </div>

          <div className="space-y-2">
            {coworkers.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-2xl bg-card p-3 border border-border shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-app-orange/15 text-app-orange font-bold text-[14px]">
                      {c.name.charAt(0)}
                    </div>
                    <span
                      className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card ${
                        c.onDuty ? "bg-app-green" : "bg-muted-foreground/40"
                      }`}
                    />
                  </div>
                  <div>
                    <h4 className="text-[14px] font-semibold text-foreground">{c.name}</h4>
                    <p className="text-[11px] text-muted-foreground">{c.grade} • {c.number}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startCall(c.number)}
                    className="p-2 rounded-xl bg-app-green/15 text-app-green hover:bg-app-green/25 active:scale-95 transition-all"
                  >
                    <Phone className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startConversation(c.number, c.name)}
                    className="p-2 rounded-xl bg-app-blue/15 text-app-blue hover:bg-app-blue/25 active:scale-95 transition-all"
                  >
                    <MessageSquare className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AppScreen>
  );
}
