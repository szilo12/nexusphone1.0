/**
 * Járművek képadatbázisa és metaadatai (GTA V / FiveM és egyedi járművekhez)
 */

export interface VehicleCatalogEntry {
  model: string;
  name: string;
  brand: string;
  brandLogo?: string;
  category: "super" | "sports" | "sedan" | "suv" | "muscle" | "motorcycle" | "offroad" | "classic" | "compact" | "van";
  imageUrl: string;
  topSpeed: number; // km/h
  acceleration: number; // 0-100 sec
  braking: number; // 1-100 score
  handling: number; // 1-100 score
  drivetrain: "AWD" | "RWD" | "FWD";
  estimatedValue: number;
}

// Curated high quality car photos matching GTA V / real car archetypes
export const VEHICLE_IMAGE_CATALOG: Record<string, VehicleCatalogEntry> = {
  // Sports & Supercars
  sultanrs: {
    model: "sultanrs",
    name: "Karin Sultan RS",
    brand: "Karin",
    category: "sports",
    imageUrl: "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 235,
    acceleration: 3.4,
    braking: 88,
    handling: 92,
    drivetrain: "AWD",
    estimatedValue: 145000,
  },
  sultan: {
    model: "sultan",
    name: "Karin Sultan",
    brand: "Karin",
    category: "sports",
    imageUrl: "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 215,
    acceleration: 4.8,
    braking: 80,
    handling: 85,
    drivetrain: "AWD",
    estimatedValue: 65000,
  },
  comet6: {
    model: "comet6",
    name: "Pfister Comet S2",
    brand: "Pfister",
    category: "sports",
    imageUrl: "https://images.unsplash.com/photo-1614162692292-7ac56d7f7f1e?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 280,
    acceleration: 3.1,
    braking: 94,
    handling: 95,
    drivetrain: "RWD",
    estimatedValue: 240000,
  },
  comet2: {
    model: "comet2",
    name: "Pfister Comet",
    brand: "Pfister",
    category: "sports",
    imageUrl: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 265,
    acceleration: 3.6,
    braking: 89,
    handling: 90,
    drivetrain: "RWD",
    estimatedValue: 180000,
  },
  italirsx: {
    model: "italirsx",
    name: "Grotti Itali RSX",
    brand: "Grotti",
    category: "super",
    imageUrl: "https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 330,
    acceleration: 2.7,
    braking: 96,
    handling: 96,
    drivetrain: "AWD",
    estimatedValue: 680000,
  },
  zentorno: {
    model: "zentorno",
    name: "Pegassi Zentorno",
    brand: "Pegassi",
    category: "super",
    imageUrl: "https://images.unsplash.com/photo-1544829099-b9a0c07fad1a?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 340,
    acceleration: 2.8,
    braking: 95,
    handling: 94,
    drivetrain: "AWD",
    estimatedValue: 725000,
  },
  t20: {
    model: "t20",
    name: "Progen T20",
    brand: "Progen",
    category: "super",
    imageUrl: "https://images.unsplash.com/photo-1621135802920-133df287f89c?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 345,
    acceleration: 2.6,
    braking: 97,
    handling: 97,
    drivetrain: "AWD",
    estimatedValue: 850000,
  },
  elegy: {
    model: "elegy",
    name: "Annis Elegy RH8",
    brand: "Annis",
    category: "sports",
    imageUrl: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 260,
    acceleration: 3.5,
    braking: 87,
    handling: 91,
    drivetrain: "AWD",
    estimatedValue: 95000,
  },
  elegy2: {
    model: "elegy2",
    name: "Annis Elegy Retro Custom",
    brand: "Annis",
    category: "sports",
    imageUrl: "https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 270,
    acceleration: 3.3,
    braking: 90,
    handling: 93,
    drivetrain: "AWD",
    estimatedValue: 195000,
  },
  cypher: {
    model: "cypher",
    name: "Übermacht Cypher",
    brand: "Übermacht",
    category: "sports",
    imageUrl: "https://images.unsplash.com/photo-1555215695-3004980ad54e?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 265,
    acceleration: 3.7,
    braking: 91,
    handling: 92,
    drivetrain: "RWD",
    estimatedValue: 165000,
  },
  drafter: {
    model: "drafter",
    name: "Obey 8F Drafter",
    brand: "Obey",
    category: "sports",
    imageUrl: "https://images.unsplash.com/photo-1603584173870-7f23fdae1b7a?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 275,
    acceleration: 3.4,
    braking: 90,
    handling: 91,
    drivetrain: "AWD",
    estimatedValue: 185000,
  },
  tenf: {
    model: "tenf",
    name: "Obey 10F Widebody",
    brand: "Obey",
    category: "sports",
    imageUrl: "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 295,
    acceleration: 3.0,
    braking: 93,
    handling: 94,
    drivetrain: "AWD",
    estimatedValue: 310000,
  },
  furia: {
    model: "furia",
    name: "Grotti Furia",
    brand: "Grotti",
    category: "super",
    imageUrl: "https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 335,
    acceleration: 2.7,
    braking: 95,
    handling: 95,
    drivetrain: "AWD",
    estimatedValue: 780000,
  },
  krieger: {
    model: "krieger",
    name: "Benefactor Krieger",
    brand: "Benefactor",
    category: "super",
    imageUrl: "https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 350,
    acceleration: 2.5,
    braking: 98,
    handling: 98,
    drivetrain: "AWD",
    estimatedValue: 980000,
  },

  // Muscle & American Power
  dominator3: {
    model: "dominator3",
    name: "Vapid Dominator GTX",
    brand: "Vapid",
    category: "muscle",
    imageUrl: "https://images.unsplash.com/photo-1584345604476-8ec5e12e42dd?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 255,
    acceleration: 4.1,
    braking: 82,
    handling: 84,
    drivetrain: "RWD",
    estimatedValue: 120000,
  },
  buffalo4: {
    model: "buffalo4",
    name: "Bravado Buffalo STX",
    brand: "Bravado",
    category: "muscle",
    imageUrl: "https://images.unsplash.com/photo-1617788138017-80ad40651399?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 260,
    acceleration: 3.8,
    braking: 86,
    handling: 87,
    drivetrain: "RWD",
    estimatedValue: 135000,
  },
  gauntlet4: {
    model: "gauntlet4",
    name: "Bravado Gauntlet Hellfire",
    brand: "Bravado",
    category: "muscle",
    imageUrl: "https://images.unsplash.com/photo-1605559424843-9e4c228bf1c2?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 270,
    acceleration: 3.5,
    braking: 84,
    handling: 82,
    drivetrain: "RWD",
    estimatedValue: 150000,
  },

  // SUVs & Offroad
  dubsta: {
    model: "dubsta",
    name: "Benefactor Dubsta 6x6",
    brand: "Benefactor",
    category: "suv",
    imageUrl: "https://images.unsplash.com/photo-1520031441872-265e4ff70366?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 195,
    acceleration: 5.6,
    braking: 82,
    handling: 80,
    drivetrain: "AWD",
    estimatedValue: 210000,
  },
  toros: {
    model: "toros",
    name: "Pegassi Toros",
    brand: "Pegassi",
    category: "suv",
    imageUrl: "https://images.unsplash.com/photo-1541348263662-e0c8de4259ba?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 280,
    acceleration: 3.3,
    braking: 90,
    handling: 89,
    drivetrain: "AWD",
    estimatedValue: 270000,
  },
  rebla: {
    model: "rebla",
    name: "Übermacht Rebla GTS",
    brand: "Übermacht",
    category: "suv",
    imageUrl: "https://images.unsplash.com/photo-1556189250-72ba954cfc2b?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 250,
    acceleration: 3.9,
    braking: 88,
    handling: 88,
    drivetrain: "AWD",
    estimatedValue: 190000,
  },

  // Sedans & Luxury
  tailgater2: {
    model: "tailgater2",
    name: "Obey Tailgater S",
    brand: "Obey",
    category: "sedan",
    imageUrl: "https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 240,
    acceleration: 4.4,
    braking: 85,
    handling: 88,
    drivetrain: "AWD",
    estimatedValue: 110000,
  },
  jugular: {
    model: "jugular",
    name: "Ocelot Jugular",
    brand: "Ocelot",
    category: "sports",
    imageUrl: "https://images.unsplash.com/photo-1502877338535-766e1452684a?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 265,
    acceleration: 3.6,
    braking: 89,
    handling: 90,
    drivetrain: "AWD",
    estimatedValue: 175000,
  },
  deity: {
    model: "deity",
    name: "Enus Deity",
    brand: "Enus",
    category: "sedan",
    imageUrl: "https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 235,
    acceleration: 4.6,
    braking: 87,
    handling: 86,
    drivetrain: "AWD",
    estimatedValue: 280000,
  },

  // Motorcycles
  bati: {
    model: "bati",
    name: "Pegassi Bati 801",
    brand: "Pegassi",
    category: "motorcycle",
    imageUrl: "https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 290,
    acceleration: 2.9,
    braking: 90,
    handling: 94,
    drivetrain: "RWD",
    estimatedValue: 45000,
  },
  reever: {
    model: "reever",
    name: "Western Reever",
    brand: "Western",
    category: "motorcycle",
    imageUrl: "https://images.unsplash.com/photo-1558981403-c5f9899a28bc?auto=format&fit=crop&w=1000&q=80",
    topSpeed: 285,
    acceleration: 3.1,
    braking: 88,
    handling: 92,
    drivetrain: "RWD",
    estimatedValue: 65000,
  },
};

// Fallback high-res vehicle imagery by category
export const CATEGORY_FALLBACK_IMAGES: Record<string, string> = {
  super: "https://images.unsplash.com/photo-1544829099-b9a0c07fad1a?auto=format&fit=crop&w=1000&q=80",
  sports: "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1000&q=80",
  muscle: "https://images.unsplash.com/photo-1584345604476-8ec5e12e42dd?auto=format&fit=crop&w=1000&q=80",
  suv: "https://images.unsplash.com/photo-1520031441872-265e4ff70366?auto=format&fit=crop&w=1000&q=80",
  sedan: "https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=1000&q=80",
  motorcycle: "https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=1000&q=80",
  offroad: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1000&q=80",
  classic: "https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1000&q=80",
  compact: "https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?auto=format&fit=crop&w=1000&q=80",
  van: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1000&q=80",
};

export const DEFAULT_VEHICLE_IMAGE = "https://images.unsplash.com/photo-1617814076367-b759c7d7e738?auto=format&fit=crop&w=1000&q=80";

/**
 * Automatikus, modellnév-alapú járműképek.
 * Az első jelölt az adott GTA modell valódi, átlátszó archív képe.
 * Custom/add-on járműnél a szerver által adott imageUrl mindig elsőbbséget kap.
 */
export function resolveVehicleImageCandidates(
  model?: string | null,
  name?: string | null,
  category?: string | null,
  customImageUrl?: string | null,
  plate?: string | null,
): string[] {
  const candidates: string[] = [];
  const push = (value?: string | null) => {
    if (!value || !value.startsWith("http") || candidates.includes(value)) return;
    candidates.push(value);
  };

  // 1. Szerveroldali explicit/override kép (custom add-on autóknál ez a legfontosabb).
  push(customImageUrl);

  // 2. Játékos által opcionálisan beállított rendszám-specifikus override.
  if (plate && typeof window !== "undefined") {
    try {
      push(window.localStorage.getItem(`nexus:vehicle-image:${plate.toUpperCase().trim()}`));
    } catch {
      // localStorage lehet tiltva a preview környezetben
    }
  }

  const cleanModel = String(model || "").toLowerCase().replace(/[^a-z0-9_-]/g, "");
  const cleanName = String(name || "").toLowerCase();

  // 3. Valódi GTA V járműkép automatikusan a spawn/model névből.
  if (cleanModel && !/^\d+$/.test(cleanModel)) {
    push(`https://cdn.jsdelivr.net/gh/Stuyk/gtav-image-archive/vehicles/${cleanModel}.webp`);
  }

  // 4. Kurált fallback, ha a modell custom vagy az archívumban nincs még kép.
  if (cleanModel && VEHICLE_IMAGE_CATALOG[cleanModel]) {
    push(VEHICLE_IMAGE_CATALOG[cleanModel].imageUrl);
  }

  for (const [key, item] of Object.entries(VEHICLE_IMAGE_CATALOG)) {
    if ((cleanModel && (cleanModel.includes(key) || key.includes(cleanModel))) ||
        (cleanName && (cleanName.includes(item.name.toLowerCase()) || cleanName.includes(item.brand.toLowerCase())))) {
      push(item.imageUrl);
      break;
    }
  }

  const cat = String(category || "").toLowerCase();
  push(CATEGORY_FALLBACK_IMAGES[cat]);
  push(DEFAULT_VEHICLE_IMAGE);
  return candidates;
}

export function resolveVehicleImage(
  model?: string | null,
  name?: string | null,
  category?: string | null,
  customImageUrl?: string | null,
  plate?: string | null,
): string {
  return resolveVehicleImageCandidates(model, name, category, customImageUrl, plate)[0] || DEFAULT_VEHICLE_IMAGE;
}

/**
 * Generates or retrieves detailed specifications for a vehicle
 */
export function getVehicleSpecs(vehicle: {
  model?: string;
  name?: string;
  category?: string | null;
}) {
  const cleanModel = String(vehicle.model || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (cleanModel && VEHICLE_IMAGE_CATALOG[cleanModel]) {
    return VEHICLE_IMAGE_CATALOG[cleanModel];
  }

  // Auto-generate consistent specs based on vehicle name
  const name = vehicle.name || vehicle.model || "Ismeretlen Jármű";
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash << 5) - hash + name.charCodeAt(i);
    hash |= 0;
  }
  const positiveHash = Math.abs(hash);

  const topSpeed = 200 + (positiveHash % 120);
  const acceleration = Number((2.8 + ((positiveHash % 30) / 10)).toFixed(1));
  const braking = 75 + (positiveHash % 23);
  const handling = 75 + ((positiveHash >> 2) % 23);
  const drivetrains: ("AWD" | "RWD" | "FWD")[] = ["AWD", "RWD", "FWD"];
  const drivetrain = drivetrains[positiveHash % 3];
  const estimatedValue = 45000 + (positiveHash % 450000);

  return {
    model: cleanModel || "custom",
    name,
    brand: name.split(" ")[0] || "Custom",
    category: (vehicle.category as any) || "sports",
    imageUrl: resolveVehicleImage(vehicle.model, vehicle.name, vehicle.category),
    topSpeed,
    acceleration,
    braking,
    handling,
    drivetrain,
    estimatedValue,
  };
}
