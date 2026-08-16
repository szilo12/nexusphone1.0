import { createContext, useContext, type ReactNode } from "react";

type PreviewValue = { isPreview: true; payload: any };

const PreviewContext = createContext<PreviewValue | null>(null);

/**
 * Az alkalmazásváltó kártyáin belül aktív. Ilyenkor az alkalmazások
 * a legutóbbi állapotukat (payload) kapják, a navigációs sáv pedig
 * nem rajzolódik ki újra (végtelen rekurzió elkerülése).
 */
export function PreviewProvider({ payload, children }: { payload: any; children: ReactNode }) {
  return (
    <PreviewContext.Provider value={{ isPreview: true, payload }}>
      {children}
    </PreviewContext.Provider>
  );
}

export function usePreviewContext() {
  return useContext(PreviewContext);
}

export function useIsPreview() {
  return useContext(PreviewContext) !== null;
}
