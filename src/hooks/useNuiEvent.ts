import { useEffect, useRef } from "react";

interface NuiMessageData<T = unknown> {
  action?: string;
  type?: string;
  payload?: T;
  data?: T;
  [key: string]: any;
}

type NuiHandler<T = any> = (data: T) => void;

/**
 * Custom React hook to listen for window messages sent from FiveM SendNUIMessage
 */
export function useNuiEvent<T = any>(action: string, handler: NuiHandler<T>) {
  const savedHandler = useRef<NuiHandler<T>>(handler);

  useEffect(() => {
    savedHandler.current = handler;
  }, [handler]);

  useEffect(() => {
    const eventListener = (event: MessageEvent<NuiMessageData<T>>) => {
      if (!event.data) return;
      const { action: eventAction, type: eventType, payload, data, ...rest } = event.data;

      if (eventAction === action || eventType === action) {
        if (payload !== undefined) {
          savedHandler.current(payload);
        } else if (data !== undefined) {
          savedHandler.current(data);
        } else {
          savedHandler.current(rest as unknown as T);
        }
      }
    };

    window.addEventListener("message", eventListener);
    return () => window.removeEventListener("message", eventListener);
  }, [action]);
}
