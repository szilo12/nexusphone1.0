import { useState } from "react";
import { Wallet, ShieldCheck, CreditCard, Share2, User, Award, CheckCircle } from "lucide-react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import { fetchNui } from "@/lib/nui";

export function WalletApp({ onBack }: { onBack: () => void }) {
  const { t, notify } = usePhone();
  const [shown, setShown] = useState<string | null>(null);

  const walletItems = [
    {
      id: "id_card",
      title: t("idCard") || "Személyi Igazolvány",
      sub: t("stateCitizen") || "Nexus State állampolgár",
      details: [
        { label: t("name") || "Név", value: "Szabó Dániel" },
        { label: t("birthDate") || "Születési idő", value: "1994.05.12" },
        { label: t("gender") || "Nem", value: t("genderMale") || "Férfi" },
        { label: t("nationality") || "Nemzetiség", value: t("nationalityHu") || "Magyar" },
      ],
      color: "from-app-blue to-indigo-700",
      icon: User,
    },
    {
      id: "driver_license",
      title: t("driverLicense") || "Vezetői Engedély",
      sub: t("driverLicenseSub") || "B kategória • Érvényes",
      details: [
        { label: t("licenseNumber") || "Engedély szám", value: "DL-8821940" },
        { label: t("categories") || "Kategóriák", value: "A, B, C" },
        { label: t("penaltyPoints") || "Büntetőpontok", value: `0 ${t("points") || "pont"}` },
      ],
      color: "from-app-green to-teal-700",
      icon: ShieldCheck,
    },
    {
      id: "weapon_license",
      title: t("weaponLicense") || "Fegyverviselési Engedély",
      sub: t("weaponLicenseSub") || "Maroklőfegyver • Érvényes",
      details: [
        { label: t("licenseNumber") || "Engedély szám", value: "WP-441092" },
        { label: t("type") || "Típus", value: t("weaponLicenseType") || "A kategória (Rejtett)" },
      ],
      color: "from-amber-600 to-app-orange",
      icon: Award,
    },
    {
      id: "bank_card",
      title: "Maze Bank Platinum",
      sub: "**** **** **** 4162",
      details: [
        { label: t("cardHolder") || "Kártyabirtokos", value: "Szabó Dániel" },
        { label: t("expiry") || "Lejárat", value: "08/28" },
      ],
      color: "from-slate-800 to-slate-950",
      icon: CreditCard,
    },
  ];

  const showToNearby = (item: any) => {
    fetchNui("showWalletCard", { id: item.id });
    setShown(item.id);
    notify({
      appId: "wallet",
      title: t("documentShown") || "Okmány megmutatva",
      body: t("documentShownBody", { title: item.title }) || `${item.title} megmutatva a közelben lévő játékosoknak.`,
      tile: "bg-app-blue",
    });
    setTimeout(() => setShown(null), 3000);
  };

  return (
    <AppScreen title={t("wallet")} onBack={onBack}>
      <div className="px-4 pb-6 space-y-4">
        {/* Header */}
        <div className="flex items-center gap-3 p-3 rounded-2xl bg-card border border-border shadow-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-app-ink/10 text-app-ink">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[14px] font-bold text-foreground">{t("digitalWallet") || "Digitális Okmánytárca"}</h2>
            <p className="text-[11px] text-muted-foreground">{t("digitalWalletSub") || "Személyes iratok és igazolványok"}</p>
          </div>
        </div>

        {/* Cards list */}
        <div className="space-y-3">
          {walletItems.map((item) => {
            const Icon = item.icon;
            const isShown = shown === item.id;
            return (
              <div
                key={item.id}
                className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${item.color} p-4 text-white shadow-md space-y-3`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-6 w-6 text-white/90" />
                    <div>
                      <h3 className="text-[15px] font-bold leading-tight">{item.title}</h3>
                      <p className="text-[11px] text-white/80">{item.sub}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/20 text-[11px]">
                  {item.details.map((d) => (
                    <div key={d.label}>
                      <span className="block text-[9px] text-white/70 uppercase font-medium">{d.label}</span>
                      <span className="font-semibold text-white">{d.value}</span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => showToNearby(item)}
                  className="w-full py-2 bg-white/15 hover:bg-white/25 backdrop-blur text-white text-[12px] font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-all active:scale-95"
                >
                  {isShown ? (
                    <>
                      <CheckCircle className="h-4 w-4 text-emerald-300" />
                      <span>{t("shown") || "Megmutatva!"}</span>
                    </>
                  ) : (
                    <>
                      <Share2 className="h-4 w-4" />
                      <span>{t("showToNearby") || "Megmutatás közeli játékosnak"}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </AppScreen>
  );
}
