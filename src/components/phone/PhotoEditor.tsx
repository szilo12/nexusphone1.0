import { useMemo, useState } from "react";
import { Check, FlipHorizontal2, RotateCcw, RotateCw, SlidersHorizontal, Sparkles, X } from "lucide-react";
import {
  DEFAULT_PHOTO_EDIT,
  PHOTO_PRESETS,
  buildPhotoCssFilter,
  presetSettings,
  previewOverlayStyle,
  type PhotoEditSettings,
} from "@/phone/media/photoEffects";

type Props = {
  source: string;
  saving?: boolean;
  initialSettings?: PhotoEditSettings;
  onCancel: () => void;
  onSave: (settings: PhotoEditSettings) => void;
};

type Tool = "filters" | "adjust";

const sliders: Array<{
  key: keyof Pick<PhotoEditSettings, "exposure" | "contrast" | "saturation" | "warmth" | "fade" | "vignette">;
  label: string;
  min: number;
  max: number;
}> = [
  { key: "exposure", label: "Fényerő", min: -55, max: 55 },
  { key: "contrast", label: "Kontraszt", min: -55, max: 70 },
  { key: "saturation", label: "Színtelítettség", min: -100, max: 100 },
  { key: "warmth", label: "Hőmérséklet", min: -70, max: 70 },
  { key: "fade", label: "Fakítás", min: 0, max: 60 },
  { key: "vignette", label: "Vignetta", min: 0, max: 75 },
];

export function PhotoEditor({ source, saving = false, initialSettings, onCancel, onSave }: Props) {
  const [tool, setTool] = useState<Tool>("filters");
  const [settings, setSettings] = useState<PhotoEditSettings>(() => ({ ...(initialSettings || DEFAULT_PHOTO_EDIT) }));

  const transform = useMemo(
    () => `rotate(${settings.rotation}deg) scaleX(${settings.mirror ? -1 : 1})`,
    [settings.mirror, settings.rotation],
  );

  const rotate = () => {
    setSettings((current) => ({
      ...current,
      rotation: ((current.rotation + 90) % 360) as PhotoEditSettings["rotation"],
    }));
  };

  return (
    <div className="absolute inset-0 z-[90] flex flex-col overflow-hidden bg-[#07080b] text-white">
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 bg-black/70 px-3 backdrop-blur-2xl">
        <button type="button" onClick={onCancel} disabled={saving} className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white/85 disabled:opacity-40">
          <X className="h-4 w-4" />
        </button>
        <div className="text-center">
          <p className="text-[12px] font-black">Fotó szerkesztése</p>
          <p className="text-[8px] font-semibold text-white/45">Az effekt a mentett képre is rákerül</p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => onSave(settings)}
          className="flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[10px] font-black text-black disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" /> {saving ? "Mentés…" : "Mentés"}
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-black">
        <div className="relative flex h-full w-full items-center justify-center overflow-hidden">
          <img
            src={source}
            alt="Szerkesztendő fotó"
            className="max-h-full max-w-full object-contain transition-[filter,transform] duration-150"
            style={{ filter: buildPhotoCssFilter(settings), transform }}
          />
          <div className="pointer-events-none absolute inset-0" style={{ backgroundImage: previewOverlayStyle(settings) }} />
          {settings.vignette > 0 && (
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at center, transparent 38%, rgba(0,0,0,${Math.min(0.72, settings.vignette / 100 * 0.68)}) 100%)`,
              }}
            />
          )}
        </div>
      </div>

      <div className="shrink-0 border-t border-white/10 bg-[#0c0d11]/96 pb-4 pt-2 backdrop-blur-2xl">
        <div className="mb-2 flex items-center justify-center gap-1.5 px-3">
          <button
            type="button"
            onClick={() => setTool("filters")}
            className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[9px] font-black ${tool === "filters" ? "bg-white text-black" : "bg-white/8 text-white/65"}`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Szűrők
          </button>
          <button
            type="button"
            onClick={() => setTool("adjust")}
            className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-[9px] font-black ${tool === "adjust" ? "bg-white text-black" : "bg-white/8 text-white/65"}`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> Beállítás
          </button>
          <button type="button" onClick={rotate} className="grid h-7 w-7 place-items-center rounded-full bg-white/8 text-white/70" title="Forgatás">
            <RotateCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setSettings((current) => ({ ...current, mirror: !current.mirror }))}
            className={`grid h-7 w-7 place-items-center rounded-full ${settings.mirror ? "bg-sky-500 text-white" : "bg-white/8 text-white/70"}`}
            title="Tükrözés"
          >
            <FlipHorizontal2 className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => setSettings(DEFAULT_PHOTO_EDIT)} className="grid h-7 w-7 place-items-center rounded-full bg-white/8 text-white/70" title="Visszaállítás">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {tool === "filters" ? (
          <div className="flex gap-2 overflow-x-auto px-3 pb-1 scrollbar-none">
            {PHOTO_PRESETS.map((preset) => {
              const preview = presetSettings(preset.id, settings);
              const active = settings.preset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSettings((current) => presetSettings(preset.id, current))}
                  className="w-[58px] shrink-0 text-center"
                >
                  <div className={`relative mx-auto h-[54px] w-[54px] overflow-hidden rounded-xl border-2 ${active ? "border-white" : "border-transparent"}`}>
                    <img src={source} alt="" className="h-full w-full object-cover" style={{ filter: buildPhotoCssFilter(preview) }} />
                    <div className="absolute inset-0" style={{ backgroundImage: previewOverlayStyle(preview) }} />
                  </div>
                  <span className={`mt-1 block text-[8px] font-bold ${active ? "text-white" : "text-white/55"}`}>{preset.label}</span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="max-h-[136px] space-y-2 overflow-y-auto px-4 scrollbar-none">
            {sliders.map((slider) => (
              <label key={slider.key} className="grid grid-cols-[82px_1fr_30px] items-center gap-2 text-[8.5px] font-bold text-white/65">
                <span>{slider.label}</span>
                <input
                  type="range"
                  min={slider.min}
                  max={slider.max}
                  value={settings[slider.key]}
                  onChange={(event) => setSettings((current) => ({
                    ...current,
                    preset: "original",
                    [slider.key]: Number(event.target.value),
                  }))}
                  className="w-full accent-white"
                />
                <span className="text-right font-mono text-white/50">{settings[slider.key]}</span>
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
