import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  MAX_BANDS, MAX_ROWS, addBand, addRow, bandLabel, removeBand, removeRow,
} from "@/components/rig/table";
import type { RigBand, RigSheetDraft } from "@/types";
import styles from "./Rig.module.css";

type Props = { draft: RigSheetDraft; onChange: (draft: RigSheetDraft) => void };

export function RigGridEditor({ draft, onChange }: Props) {
  const { t } = useTranslation();
  const { bands, rows } = draft.table;

  return (
    <>
      <div className="sf-tablewrap">
        <table className={`sf-table ${styles.grid} ${styles.edit}`}
          style={{ "--rig-bands": bands.length } as CSSProperties}>
          <thead>
            <tr>
              <th scope="col" className={styles.control}>{t("rig.wind")}</th>
              {bands.map((_, i) => (
                <BandHead key={i} index={i} draft={draft} onChange={onChange} />
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((_, r) => (
              <Row key={r} index={r} draft={draft} onChange={onChange} />
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.actions}>
        <Button variant="ghost" className="sf-btn--sm" disabled={rows.length >= MAX_ROWS}
          onClick={() => onChange({ ...draft, table: addRow(draft.table) })}>
          <Plus size={14} /> {t("rig.addControl")}
        </Button>
        <Button variant="ghost" className="sf-btn--sm" disabled={bands.length >= MAX_BANDS}
          onClick={() => onChange({ ...draft, table: addBand(draft.table) })}>
          <Plus size={14} /> {t("rig.addBand")}
        </Button>
      </div>
    </>
  );
}

function BandHead({ index, draft, onChange }: Props & { index: number }) {
  const { t } = useTranslation();
  const band = draft.table.bands[index];
  const set = (patch: Partial<RigBand>) => {
    const bands = draft.table.bands.map((b, i) => (i === index ? { ...b, ...patch } : b));
    onChange({ ...draft, table: { ...draft.table, bands } });
  };
  const knots = (value: string) => Math.min(99, Math.max(0, Number(value) || 0));

  return (
    <th scope="col" className={draft.base_band === index ? styles.base : undefined}>
      <div className={styles.band}>
        <input className={`sf-field__input ${styles.knots}`} type="number" min={0} max={99}
          aria-label={t("rig.bandFrom")} value={band.from}
          onChange={(e) => set({ from: knots(e.target.value) })} />
        <input className={`sf-field__input ${styles.knots}`} type="number" min={0} max={99}
          aria-label={t("rig.bandTo")} value={band.to ?? ""} placeholder="+"
          onChange={(e) => set({ to: e.target.value === "" ? null : knots(e.target.value) })} />
      </div>
      <div className={styles.band}>
        <label className={styles.baseToggle}>
          <input type="checkbox" checked={draft.base_band === index}
            onChange={(e) => onChange({ ...draft, base_band: e.target.checked ? index : null })} />
          {t("rig.base")}
        </label>
        <Button variant="ghost" className="sf-btn--icon-sm" aria-label={t("rig.removeBand")}
          disabled={draft.table.bands.length <= 1}
          onClick={() => onChange(removeBand(draft, index))}>
          <X size={14} />
        </Button>
      </div>
    </th>
  );
}

function Row({ index, draft, onChange }: Props & { index: number }) {
  const { t } = useTranslation();
  const row = draft.table.rows[index];
  const set = (next: typeof row) => {
    const rows = draft.table.rows.map((r, i) => (i === index ? next : r));
    onChange({ ...draft, table: { ...draft.table, rows } });
  };

  return (
    <tr>
      <th scope="row" className={styles.control}>
        <div className={`${styles.band} ${styles.nameRow}`}>
          <input className={`sf-field__input ${styles.name}`} maxLength={60} value={row.name}
            aria-label={t("rig.controlName")}
            onChange={(e) => set({ ...row, name: e.target.value })} />
          <Button variant="ghost" className="sf-btn--icon-sm" aria-label={t("rig.removeControl")}
            disabled={draft.table.rows.length <= 1}
            onClick={() => onChange({ ...draft, table: removeRow(draft.table, index) })}>
            <X size={14} />
          </Button>
        </div>
      </th>
      {row.cells.map((cell, c) => (
        <td key={c}>
          <input className={`sf-field__input ${styles.cell}`} maxLength={40} value={cell}
            aria-label={`${row.name}, ${bandLabel(draft.table.bands[c])}`}
            onChange={(e) =>
              set({ ...row, cells: row.cells.map((v, i) => (i === c ? e.target.value : v)) })
            } />
        </td>
      ))}
    </tr>
  );
}
