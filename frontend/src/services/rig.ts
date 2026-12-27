import { api } from "@/api/client";
import type { ImageUploadTicket, RigSheet, RigSheetDraft, UUID } from "@/types";

export const rigKeys = {
  sheets: (boatId: UUID) => ["boats", boatId, "rig-sheets"] as const,
};

const base = (boatId: UUID) => `/boats/${boatId}/rig-sheets`;

export const rigService = {
  list: (boatId: UUID) => api.get<RigSheet[]>(base(boatId)),
  create: (boatId: UUID, body: RigSheetDraft) => api.post<RigSheet>(base(boatId), body),
  update: (boatId: UUID, id: UUID, body: RigSheetDraft) =>
    api.patch<RigSheet>(`${base(boatId)}/${id}`, body),
  setReference: (boatId: UUID, id: UUID, reference: boolean) =>
    api.put<RigSheet>(`${base(boatId)}/${id}/reference`, { reference }),
  remove: (boatId: UUID, id: UUID) => api.del(`${base(boatId)}/${id}`),
  createPhoto: (boatId: UUID, id: UUID) =>
    api.post<ImageUploadTicket>(`${base(boatId)}/${id}/photos`),
  confirmPhoto: (boatId: UUID, id: UUID, imageId: UUID) =>
    api.post(`${base(boatId)}/${id}/photos/${imageId}/confirm`),
  removePhoto: (boatId: UUID, id: UUID, imageId: UUID) =>
    api.del(`${base(boatId)}/${id}/photos/${imageId}`),
};
