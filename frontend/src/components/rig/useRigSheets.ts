import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DEFAULT_BANDS, templateFor } from "@/components/rig/templates";
import { useToast } from "@/hooks/useToast";
import { boatKeys, boatsService } from "@/services/boats";
import { rigKeys, rigService } from "@/services/rig";
import type { RigSheet, RigSheetDraft, UUID } from "@/types";

export type Editing = { id: UUID | null; draft: RigSheetDraft };

/** Local YYYY-MM-DD. */
export const localDate = (date = new Date()) => date.toLocaleDateString("sv-SE");

export const draftOf = (s: RigSheet): RigSheetDraft => ({
  name: s.name,
  table: s.table,
  base_band: s.base_band,
  note: s.note,
  sheet_date: s.sheet_date,
});

export function useRigSheets(boatId: UUID) {
  return useQuery({
    queryKey: rigKeys.sheets(boatId),
    queryFn: () => rigService.list(boatId),
    retry: false,
  });
}

/** The blank table of the boat's class. */
export function useBlankSheet(boatId: UUID): () => RigSheetDraft {
  const { t } = useTranslation();
  const boat = useQuery({
    queryKey: boatKeys.detail(boatId),
    queryFn: () => boatsService.get(boatId),
  });
  const classes = useQuery({
    queryKey: boatKeys.classes(),
    queryFn: () => boatsService.listClasses({ limit: 1000, sort: "name" }),
    staleTime: 60 * 60 * 1000,
  });

  return () => {
    const className = classes.data?.find((c) => c.id === boat.data?.boat_class_id)?.name;
    return {
      name: "",
      base_band: 1,
      note: null,
      sheet_date: localDate(),
      table: {
        bands: DEFAULT_BANDS,
        rows: templateFor(className).controls.map((key) => ({
          name: t(`rig.controls.${key}`),
          cells: DEFAULT_BANDS.map(() => ""),
        })),
      },
    };
  };
}

export function useRigMutations(boatId: UUID, onSaved: () => void) {
  const { t } = useTranslation();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: rigKeys.sheets(boatId) });
  const options = { onError: () => notify(t("errors.generic"), "error") };

  const save = useMutation({
    ...options,
    mutationFn: ({ id, draft }: Editing) =>
      id ? rigService.update(boatId, id, draft) : rigService.create(boatId, draft),
    onSuccess: async () => {
      await invalidate();
      onSaved();
    },
  });
  const reference = useMutation({
    ...options,
    mutationFn: (s: RigSheet) => rigService.setReference(boatId, s.id, !s.is_reference),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    ...options,
    mutationFn: (s: RigSheet) => rigService.remove(boatId, s.id),
    onSuccess: invalidate,
  });

  return { save, reference, remove, invalidate };
}
