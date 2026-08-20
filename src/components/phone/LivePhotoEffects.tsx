import { RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";
import {
  DEFAULT_PHOTO_EDIT,
  PHOTO_PRESETS,
  presetSettings,
  type PhotoEditSettings,
} from "@/phone/media/photoEffects";

type Props = {
  settings: PhotoEditSettings;
  onChange: (settings: PhotoEditSettings) => void;
  tool: "filters" | "adjust";
  onToolChange: (tool: "filters" | "adjust") => void;
  compact?: boolean;
  accentClassName?: string;
};

const sliders: Array<{
  key: keyof Pick<PhotoEditSettings, "exposure" | "contrast" | "saturation" | "warmth" | "fade" | "vignette">;
  label: string;
  min: number;
  max: number;
}> = [
  { key: "exposure", label: "Fényerő", min: -55, max: 55 },
  { key: "contrast", label: "Kontraszt", min: -55, max: 70 },
  { key: "saturation", label: "Színek", min: -100, max: 100 },
  { key: "warmth", label: "Hőmérséklet", min: -70, max: 70 },
  { key: "fade", label: "Fakítás", min: 0, max: 60 },
  { key: "vignette", label: "Vignetta", min: 0, max: 75 },
];

export function LivePhotoEffects({
  settings,
  onChange,
  tool,
  onToolChange,
  compact = false,
  accentClassName = "bg-white text-black",
}: Props) {
  return (
    <div className="rounded-[20px] border border-white/10 bg-black/62 p-2 shadow-2xl backdrop-blur-2xl">
      <div className="mb-2 flex items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => onToolChange("filters")}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[8.5px] font-black ${tool === "filters" ? accentClassName : "bg-white/10 text-white/70"}`}
        >
          <Sparkles className="h-3 w-3" /> Filterek
        </button>
        <button
          type="button"
          onClick={() => onToolChange("adjust")}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-[8.5px] font-black ${tool === "adjust" ? accentClassName : "bg-white/10 text-white/70"}`}
        >
          <SlidersHorizontal className="h-3 w-3" /> Finomhangolás
        </button>
        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_PHOTO_EDIT })}
          className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-white/65"
          title="Effektek visszaállítása"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>

      {tool === "filters" ? (
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
          {PHOTO_PRESETS.map((preset) => {
            const active = settings.preset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange(presetSettings(preset.id, settings))}
                className={`shrink-0 rounded-xl border px-2 py-1.5 text-[8px] font-black transition ${
                  active ? "border-white bg-white text-black" : "border-white/10 bg-white/5 text-white/65"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      ) : (
        <div className={`${compact ? "max-h-[92px]" : "max-h-[132px]"} space-y-1.5 overflow-y-auto pr-1 scrollbar-none`}>
          {sliders.map((slider) => (
            <label key={slider.key} className="grid grid-cols-[64px_1fr_24px] items-center gap-1.5 text-[7.5px] font-bold text-white/65">
              <span>{slider.label}</span>
              <input
                type="range"
                min={slider.min}
                max={slider.max}
                value={settings[slider.key]}
                onChange={(event) =>
                  onChange({
                    ...settings,
                    preset: "original",
                    [slider.key]: Number(event.target.value),
                  })
                }
                className="w-full accent-white"
              />
              <span className="text-right font-mono text-white/50">{settings[slider.key]}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
