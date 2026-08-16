export interface PhoneMedia {
  id: number | string;
  phoneId?: string;
  ownerIdentifier?: string;
  url: string;
  provider?: string;
  providerFileId?: string;
  mediaType: "image" | "video" | "audio";
  mimeType?: string;
  size?: number;
  width?: number;
  height?: number;
  isFavourite: boolean;
  favourite?: boolean;
  metadata?: Record<string, any>;
  createdAt: number | string;
}

export type MediaFilter = "all" | "favourites" | "videos";
