import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Section } from "@/components/ui/Section";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { RigSheets } from "@/components/rig/RigSheets";
import {
  draftOf, localDate, useBlankSheet, useRigSheets, type Editing,
} from "@/components/rig/useRigSheets";
import { bandIndex, bandLabel } from "@/components/rig/table";
import { isDemoId } from "@/demo";
import { fmtDate } from "@/utils/format";
import type { RigSheet, UUID } from "@/types";
import styles from "./Rig.module.css";

interface Props {
  boatId: UUID;
  sessionId: UUID;
  startedAt: string | null;
  /** Mean estimated true wind of the outing, if the analysis has one. */
  windKts: number | null;
  manager: boolean;
}

/** "Settings used" of one outing. Boat members only: for anyone else the list
 * is refused and nothing renders. */
export function SessionRig(props: Props) {
  return isDemoId(props.boatId) ? null : <OutingSheets {...props} />;
}

function OutingSheets({ boatId, sessionId, startedAt, windKts, manager }: Props) {
  const { t } = useTranslation();
  const sheets = useRigSheets(boatId);
  const [editing, setEditing] = useState<Editing | null>(null);

  if (!sheets.data) return null;

  const used = sheets.data.filter((s) => s.session_id === sessionId);
  const wind = windKts === null ? null : Math.round(windKts);
  // Highlighting and the editor's hint follow the table on screen.
  const table = editing?.draft.table ?? used[0]?.table;
  const band = wind === null || !table ? null : bandIndex(table.bands, wind);
  const hint = wind === null
    ? undefined
    : band === null || !table
      ? t("rig.estimatedWind", { kts: wind })
      : t("rig.estimatedWindBand", { kts: wind, band: bandLabel(table.bands[band]) });

  return (
    <Section title={t("rig.used")}>
      <div className={styles.list}>
        {used.length > 0 && hint && <p className="sf-muted">{hint}</p>}
        <RigSheets boatId={boatId} sheets={used} manager={manager}
          editing={editing} onEditing={setEditing}
          outing={{ sessionId, windBand: band, hint }} />
        {used.length === 0 && (
          <AddToOuting boatId={boatId} sheets={sheets.data} startedAt={startedAt}
            onStart={(draft) =>
              setEditing({ id: null, draft: { ...draft, session_id: sessionId } })} />
        )}
      </div>
    </Section>
  );
}

/** Start from one of the boat's tables (the reference one first) or blank. */
function AddToOuting({
  boatId,
  sheets,
  startedAt,
  onStart,
}: {
  boatId: UUID;
  sheets: RigSheet[];
  startedAt: string | null;
  onStart: (draft: Editing["draft"]) => void;
}) {
  const { t } = useTranslation();
  const blank = useBlankSheet(boatId);
  const [sourceId, setSourceId] = useState<string>();
  const selected = sourceId ?? sheets[0]?.id ?? "";

  const start = () => {
    const source = sheets.find((s) => s.id === selected);
    const day = localDate(startedAt ? new Date(startedAt) : undefined);
    onStart({
      ...(source ? draftOf(source) : blank()),
      name: t("rig.outingName", { date: fmtDate(day) }),
      sheet_date: day,
    });
  };

  return (
    <div className={styles.intro}>
      <p className="sf-muted">{t("rig.usedEmpty")}</p>
      {sheets.length > 0 && (
        <Select label={t("rig.startFrom")} id="rig-source" value={selected}
          onChange={(e) => setSourceId(e.target.value)}>
          {sheets.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
          <option value="">{t("rig.blankTable")}</option>
        </Select>
      )}
      <Button className="sf-btn--sm" onClick={start}>{t("rig.addUsed")}</Button>
    </div>
  );
}
