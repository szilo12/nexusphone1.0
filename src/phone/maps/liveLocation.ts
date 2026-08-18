export type LiveLocationPoint = {
  sessionId: string;
  x: number;
  y: number;
  z?: number;
  heading?: number;
  label?: string;
  ownerNumber?: string;
  ownerName?: string;
  active?: boolean;
  expiresAt?: number;
  updatedAt?: number;
};

export type LiveLocationMessageData = {
  sessionId: string;
  ownerNumber?: string;
  ownerName?: string;
  label?: string;
  expiresAt?: number;
  active?: boolean;
  last?: {
    x: number;
    y: number;
    z?: number;
    heading?: number;
    label?: string;
  };
};

export function liveLocationActive(value?: Pick<LiveLocationPoint, "active" | "expiresAt"> | null) {
  if (!value) return false;
  if (value.active === false) return false;
  if (value.expiresAt && value.expiresAt <= Date.now()) return false;
  return true;
}

export function liveLocationRemaining(expiresAt?: number) {
  if (!expiresAt) return "Élő";
  const seconds = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
  if (seconds <= 0) return "Lejárt";
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `${minutes} perc`;
  return `${Math.ceil(minutes / 60)} óra`;
}
