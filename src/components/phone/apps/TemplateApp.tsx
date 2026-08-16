/**
 * ============================================================
 *  ALKALMAZÁS TEMPLATE — másold le ezt a fájlt új app készítéséhez!
 * ============================================================
 *  1. Másold: src/components/phone/apps/MyApp.tsx
 *  2. Regisztráld: src/phone/apps.tsx -> PHONE_APPS tömb egy új sora
 *  3. FiveM oldal: fivem/nexus-phone/config.lua -> Config.Apps
 *
 *  Minden szöveg az i18n szótárból jöjjön: t("kulcs")
 *  (src/phone/i18n/hu.ts és en.ts)
 */
import { useState } from "react";
import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";

export function TemplateApp({ onBack }: { onBack: () => void }) {
  const { t, notify } = usePhone();
  const [count, setCount] = useState(0);

  return (
    <AppScreen title={t("appTemplate") || "App Template"} onBack={onBack}>
      <div className="space-y-3 px-4 pb-6">
        <div className="rounded-2xl bg-card p-4 shadow-[var(--shadow-icon)]">
          <p className="text-[14px] font-semibold text-foreground">{t("templateSubtitle") || "Custom app skeleton"}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
            {t("templateDesc") || "This file is a starter template. Use usePhone() hook and AppScreen container."}
          </p>
        </div>

        <div className="rounded-2xl bg-card p-4 shadow-[var(--shadow-icon)]">
          <p className="text-[13px] text-foreground">{t("templateCounter", { count: String(count) }) || `Counter: ${count}`}</p>
          <button
            type="button"
            onClick={() => setCount((c) => c + 1)}
            className="mt-2 w-full rounded-xl bg-app-blue py-2 text-[14px] font-semibold text-primary-foreground active:scale-[0.98]"
          >
            +1
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            notify({
              appId: "template",
              title: t("appTemplate") || "App Template",
              body: t("templateNotifBody") || "Notification from custom app!",
              tile: "bg-gradient-to-br from-app-orange to-app-red",
            })
          }
          className="w-full rounded-xl bg-card py-3 text-[14px] font-semibold text-app-blue shadow-[var(--shadow-icon)]"
        >
          {t("testNotification") || "Test Notification"}
        </button>
      </div>
    </AppScreen>
  );
}