import { usePhone } from "@/phone/store";
import { AppScreen } from "../AppScreen";

/**
 * KÜLSŐ (KÜLÖN BUILDELT) ALKALMAZÁS BETÖLTŐ
 * A `external-app-template/` mappában külön React projekt van. Buildeld
 * (`npm run build`), majd a dist tartalmát másold a FiveM resource
 * `html/apps/<app-id>/` mappájába. A telefon iframe-ben tölti be.
 */
export function ExternalApp({
  title,
  url,
  onBack,
}: {
  title: string;
  url: string;
  onBack: () => void;
}) {
  const { locale } = usePhone();
  const src = `${url}${url.includes("?") ? "&" : "?"}lang=${locale}`;
  return (
    <AppScreen title={title} onBack={onBack} large={false} className="bg-background">
      <iframe title={title} src={src} className="h-full w-full border-0" />
    </AppScreen>
  );
}