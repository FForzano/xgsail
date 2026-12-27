import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/api/client";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { RigSheets } from "@/components/rig/RigSheets";
import { useBlankSheet, useRigSheets, type Editing } from "@/components/rig/useRigSheets";
import type { UUID } from "@/types";
import styles from "./Rig.module.css";

export function RigTab({ boatId, manager }: { boatId: UUID; manager: boolean }) {
  const { t } = useTranslation();
  const sheets = useRigSheets(boatId);
  const blank = useBlankSheet(boatId);
  const [editing, setEditing] = useState<Editing | null>(null);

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
      <RigSheets boatId={boatId} sheets={sheets.data ?? []} manager={manager}
        editing={editing} onEditing={setEditing} />
    </div>
  );
}
