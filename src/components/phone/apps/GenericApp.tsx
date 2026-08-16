import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";
import type { TranslationKey } from "@/phone/i18n/dictionaries";

/** Egyszerű keret azoknak az appoknak, amelyeket a szerver tölt fel adattal. */
export function GenericApp({ titleKey, onBack }: { titleKey: TranslationKey; onBack: () => void }) {
  const { t } = usePhone();
  return (
    <AppScreen title={t(titleKey)} onBack={onBack}>
      <div className="px-4 pb-6">
        <div className="rounded-2xl bg-card p-5 text-center shadow-[var(--shadow-icon)]">
          <p className="text-[14px] text-muted-foreground">{t("comingSoon")}</p>
        </div>
      </div>
    </AppScreen>
  );
}