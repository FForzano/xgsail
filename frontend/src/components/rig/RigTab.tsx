import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { RigSheetCard } from "@/components/rig/RigSheetCard";
import { RigSheetEditor } from "@/components/rig/RigSheetEditor";
import { DEFAULT_BANDS, templateFor } from "@/components/rig/templates";
import { useToast } from "@/hooks/useToast";
import { boatKeys, boatsService } from "@/services/boats";
import { rigKeys, rigService } from "@/services/rig";
import type { RigSheet, RigSheetDraft, UUID } from "@/types";
import styles from "./Rig.module.css";

type Editing = { id: UUID | null; draft: RigSheetDraft };

const today = () => new Date().toLocaleDateString("sv-SE"); // local YYYY-MM-DD

const draftOf = (s: RigSheet): RigSheetDraft => ({
  name: s.name,
  table: s.table,
  base_band: s.base_band,
  note: s.note,
  sheet_date: s.sheet_date,
});

/** The blank table of the boat's class. */
function useBlankSheet(boatId: UUID): () => RigSheetDraft {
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
      sheet_date: today(),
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

function useRigMutations(boatId: UUID, onSaved: () => void) {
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

function SheetList({
  sheets,
  manager,
  onEdit,
  onReference,
  onDelete,
  onPhotosChanged,
}: {
  sheets: RigSheet[];
  manager: boolean;
  onEdit: (editing: Editing) => void;
  onReference: (sheet: RigSheet) => void;
  onDelete: (sheet: RigSheet) => void;
  onPhotosChanged: () => Promise<unknown>;
}) {
  const { t } = useTranslation();
  const copyOf = (sheet: RigSheet): Editing => ({
    id: null,
    draft: {
      ...draftOf(sheet),
      name: t("rig.copyName", { name: sheet.name }).slice(0, 80),
      sheet_date: today(),
    },
  });

  return sheets.map((sheet) => (
    <RigSheetCard
      key={sheet.id}
      sheet={sheet}
      manager={manager}
      onEdit={() => onEdit({ id: sheet.id, draft: draftOf(sheet) })}
      onCopy={() => onEdit(copyOf(sheet))}
      onReference={() => onReference(sheet)}
      onDelete={() => onDelete(sheet)}
      onPhotosChanged={onPhotosChanged}
    />
  ));
}

export function RigTab({ boatId, manager }: { boatId: UUID; manager: boolean }) {
  const { t } = useTranslation();
  const sheets = useQuery({
    queryKey: rigKeys.sheets(boatId),
    queryFn: () => rigService.list(boatId),
    retry: false,
  });
  const blank = useBlankSheet(boatId);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleting, setDeleting] = useState<RigSheet | null>(null);
  const { save, reference, remove, invalidate } = useRigMutations(boatId, () => setEditing(null));

  if (sheets.isLoading) return <Spinner />;
  if (sheets.error) {
    const forbidden = sheets.error instanceof ApiError && sheets.error.status === 403;
    return <p className="sf-muted">{t(forbidden ? "rig.membersOnly" : "errors.generic")}</p>;
  }

  return (
    <div className={styles.list}>
      <div className={styles.intro}>
        <p className="sf-muted">{t(sheets.data?.length ? "rig.hint" : "rig.empty")}</p>
        <Button className="sf-btn--sm" onClick={() => setEditing({ id: null, draft: blank() })}>
          {t("rig.new")}
        </Button>
      </div>
      <SheetList sheets={sheets.data ?? []} manager={manager} onEdit={setEditing}
        onReference={reference.mutate} onDelete={setDeleting} onPhotosChanged={invalidate} />
      {editing && (
        <RigSheetEditor
          initial={editing.draft}
          busy={save.isPending}
          onSave={(draft) => save.mutate({ id: editing.id, draft })}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={t("common.delete")}
          message={t("rig.deleteConfirm", { name: deleting.name })}
          busy={remove.isPending}
          onConfirm={() => remove.mutate(deleting, { onSuccess: () => setDeleting(null) })}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
