export type FrameNotch = "dynamic-island" | "punch-hole" | "punch-hole-left" | "teardrop";

export type PhoneFrameSpec = {
  id: string;
  brand: string;
  name: string;
  /** képernyő méret CSS px-ben */
  width: number;
  height: number;
  /** külső keret sarok / belső képernyő sarok */
  outerRadius: number;
  innerRadius: number;
  /** bezel vastagság px */
  bezel: number;
  notch: FrameNotch;
  /** keret anyag (design tokenekből épített gradiens) */
  rail: string;
  homeIndicator: boolean;
};

export const PHONE_FRAMES: PhoneFrameSpec[] = [
  {
    id: "iphone-15-pro",
    brand: "Apple",
    name: "iPhone 15 Pro",
    width: 393,
    height: 852,
    outerRadius: 60,
    innerRadius: 52,
    bezel: 11,
    notch: "dynamic-island",
    rail: "bg-[linear-gradient(160deg,var(--rail-titanium-hi),var(--rail-titanium),var(--rail-titanium-lo))]",
    homeIndicator: true,
  },
  {
    id: "iphone-16-pro-max",
    brand: "Apple",
    name: "iPhone 16 Pro Max",
    width: 430,
    height: 932,
    outerRadius: 64,
    innerRadius: 56,
    bezel: 10,
    notch: "dynamic-island",
    rail: "bg-[linear-gradient(160deg,var(--rail-graphite-hi),var(--rail-graphite),var(--rail-graphite-lo))]",
    homeIndicator: true,
  },
  {
    id: "samsung-s25",
    brand: "Samsung",
    name: "Galaxy S25",
    width: 384,
    height: 854,
    outerRadius: 40,
    innerRadius: 34,
    bezel: 8,
    notch: "punch-hole",
    rail: "bg-[linear-gradient(160deg,var(--rail-graphite-hi),var(--rail-graphite),var(--rail-graphite-lo))]",
    homeIndicator: true,
  },
  {
    id: "samsung-s25-ultra",
    brand: "Samsung",
    name: "Galaxy S25 Ultra",
    width: 412,
    height: 915,
    outerRadius: 26,
    innerRadius: 20,
    bezel: 7,
    notch: "punch-hole",
    rail: "bg-[linear-gradient(160deg,var(--rail-titanium-hi),var(--rail-titanium),var(--rail-titanium-lo))]",
    homeIndicator: true,
  },
  {
    id: "pixel-9-pro",
    brand: "Google",
    name: "Pixel 9 Pro",
    width: 402,
    height: 874,
    outerRadius: 44,
    innerRadius: 38,
    bezel: 9,
    notch: "punch-hole",
    rail: "bg-[linear-gradient(160deg,var(--rail-graphite-hi),var(--rail-graphite),var(--rail-graphite-lo))]",
    homeIndicator: true,
  },
];

export const DEFAULT_FRAME_ID = "samsung-s25";

export function getFrame(id: string): PhoneFrameSpec {
  return PHONE_FRAMES.find((f) => f.id === id) ?? PHONE_FRAMES[2]!;
}