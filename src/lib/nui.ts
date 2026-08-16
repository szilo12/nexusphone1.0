/**
 * FiveM NUI Utility functions
 */

export { useNuiEvent } from "@/hooks/useNuiEvent";

export const isFiveMEnv = (): boolean => {
  return typeof window !== "undefined" && typeof (window as any).GetParentResourceName === "function";
};

export const isFiveMBuildMode = (): boolean => {
  return import.meta.env.MODE === "fivem" || import.meta.env.VITE_FIVEM === "true" || isFiveMEnv();
};

export async function fetchNui<T = any>(eventName: string, data?: any): Promise<T | null> {
  if (!isFiveMEnv()) {
    console.log(`[Browser Mock NUI Fetch] Event: ${eventName}`, data);
    return null;
  }

  const resourceName = (window as any).GetParentResourceName();

  try {
    const response = await fetch(`https://${resourceName}/${eventName}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify(data ?? {}),
    });

    const raw = await response.text();
    if (!raw.trim()) {
      return response.ok ? ({} as T) : null;
    }

    try {
      return JSON.parse(raw) as T;
    } catch (parseError) {
      console.error(`[FiveM NUI Error] Invalid JSON from ${eventName}:`, parseError);
      return null;
    }
  } catch (error) {
    console.error(`[FiveM NUI Error] Failed to fetch ${eventName}:`, error);
    return null;
  }
}
