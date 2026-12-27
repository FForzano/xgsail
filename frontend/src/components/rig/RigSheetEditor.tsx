import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { InputField } from "@/components/ui/InputField";
import { RichTextField } from "@/components/ui/RichTextField";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { RigGridEditor } from "@/components/rig/RigGridEditor";
import type { RigSheetDraft } from "@/types";
import styles from "./Rig.module.css";

/** Explicit save: a half-typed table saved on close would pass for a real one. */
export function RigSheetEditor({
  initial,
  hint,
  busy,
  onSave,
  onClose,
}: {
  initial: RigSheetDraft;
  hint?: string;
  busy: boolean;
  onSave: (draft: RigSheetDraft) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const opened = useRef(JSON.stringify(initial));
  const close = () =>
    JSON.stringify(draft) === opened.current ? onClose() : setConfirming(true);

  return (
    <>
      <Modal
        title={t("rig.editTitle")}
        onClose={close}
        size="wide"
        footer={
          <Button disabled={busy || !draft.name.trim()} onClick={() => onSave(draft)}>
            {t("common.save")}
          </Button>
        }
      >
        <div className={styles.form}>
          <InputField label={t("rig.name")} id="rig-name" maxLength={80} value={draft.name}
            onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <InputField label={t("rig.date")} id="rig-date" type="date"
            value={draft.sheet_date ?? ""}
            onChange={(e) => setDraft({ ...draft, sheet_date: e.target.value || null })} />
        </div>
        {hint && <p className="sf-muted">{hint}</p>}
        <RigGridEditor draft={draft} onChange={setDraft} />
        <RichTextField label={t("rig.note")} id="rig-note" minHeight="6rem"
          value={draft.note ?? ""}
          onChange={(note) => setDraft((d) => ({ ...d, note }))} />
      </Modal>
      {confirming && (
        <ConfirmDialog title={t("rig.discardTitle")} message={t("rig.discardMessage")}
          onConfirm={onClose} onClose={() => setConfirming(false)} />
      )}
    </>
  );
}
