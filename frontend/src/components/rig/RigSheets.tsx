import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { RigSheetCard } from "@/components/rig/RigSheetCard";
import { RigSheetEditor } from "@/components/rig/RigSheetEditor";
import { draftOf, localDate, useRigMutations, type Editing } from "@/components/rig/useRigSheets";
import type { RigSheet, UUID } from "@/types";

/** The sheets of a boat (or of one of its outings) with their editor and
 * delete confirmation. */
export function RigSheets({
  boatId,
  sheets,
  manager,
  editing,
  onEditing,
  outing,
}: {
  boatId: UUID;
  sheets: RigSheet[];
  manager: boolean;
  editing: Editing | null;
  onEditing: (editing: Editing | null) => void;
  /** Set on a session page: the outing and the wind band it was sailed in. */
  outing?: { sessionId: UUID; windBand: number | null; hint?: string };
}) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState<RigSheet | null>(null);
  const { save, reference, remove, invalidate } = useRigMutations(boatId, () => onEditing(null));
  const copyOf = (sheet: RigSheet): Editing => ({
    id: null,
    draft: {
      ...draftOf(sheet),
      name: t("rig.copyName", { name: sheet.name }).slice(0, 80),
      sheet_date: localDate(),
      session_id: outing?.sessionId,
    },
  });

  return (
    <>
      {sheets.map((sheet) => (
        <RigSheetCard
          key={sheet.id}
          sheet={sheet}
          manager={manager}
          inOuting={!!outing}
          windBand={outing?.windBand ?? null}
          onEdit={() => onEditing({ id: sheet.id, draft: draftOf(sheet) })}
          onCopy={() => onEditing(copyOf(sheet))}
          onReference={() => reference.mutate(sheet)}
          onDelete={() => setDeleting(sheet)}
          onPhotosChanged={invalidate}
        />
      ))}
      {editing && (
        <RigSheetEditor
          initial={editing.draft}
          hint={outing?.hint}
          busy={save.isPending}
          onSave={(draft) => save.mutate({ id: editing.id, draft })}
          onClose={() => onEditing(null)}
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
    </>
  );
}
