import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { bandLabel } from "@/components/rig/table";
import type { RigTable } from "@/types";
import styles from "./Rig.module.css";

/** Read-only table: controls down the side, wind bands across, base column lit. */
export function RigGrid({ table, baseBand }: { table: RigTable; baseBand: number | null }) {
  const { t } = useTranslation();
  const lit = (i: number) => (i === baseBand ? styles.base : undefined);

  const wrap = useRef<HTMLDivElement>(null);

  // On a phone the lit column can start off screen: bring it next to the names.
  useLayoutEffect(() => {
    const box = wrap.current;
    const column = box?.querySelector<HTMLElement>(`thead .${styles.base}`);
    const names = box?.querySelector<HTMLElement>(`thead .${styles.control}`);
    if (!box || !column || !names) return;
    const hidden = column.offsetLeft + column.offsetWidth > box.clientWidth;
    box.scrollLeft = hidden ? column.offsetLeft - names.offsetWidth : 0;
  }, [baseBand, table]);

  return (
    <div className="sf-tablewrap" ref={wrap}>
      <table className={`sf-table ${styles.grid}`}>
        <thead>
          <tr>
            <th scope="col" className={styles.control}>{t("rig.wind")}</th>
            {table.bands.map((band, i) => (
              <th scope="col" key={i} className={lit(i)}>{bandLabel(band)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r}>
              <th scope="row" className={styles.control}>{row.name}</th>
              {row.cells.map((cell, i) => (
                <td key={i} className={lit(i)}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
