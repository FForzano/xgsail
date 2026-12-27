import type { RigBand, RigSheetDraft, RigTable } from "@/types";

export const MAX_BANDS = 8;
export const MAX_ROWS = 30;

export const bandLabel = (band: RigBand): string =>
  band.to === null ? `${band.from}+` : `${band.from}-${band.to}`;

/** The band a wind speed falls in; on a shared edge ("6-10" after "0-6") the
 * upper one wins. Null in a gap between bands. */
export function bandIndex(bands: RigBand[], kts: number): number | null {
  for (let i = bands.length - 1; i >= 0; i--) {
    const { from, to } = bands[i];
    if (from <= kts && (to === null || kts <= to)) return i;
  }
  return null;
}

export function addRow(table: RigTable): RigTable {
  return { ...table, rows: [...table.rows, { name: "", cells: table.bands.map(() => "") }] };
}

export function removeRow(table: RigTable, index: number): RigTable {
  return { ...table, rows: table.rows.filter((_, i) => i !== index) };
}

export function addBand(table: RigTable): RigTable {
  const last = table.bands[table.bands.length - 1];
  const from = last.to ?? last.from + 4;
  const bands = [...table.bands.slice(0, -1), { ...last, to: from }, { from, to: null }];
  return { bands, rows: table.rows.map((r) => ({ ...r, cells: [...r.cells, ""] })) };
}

export function removeBand(draft: RigSheetDraft, index: number): RigSheetDraft {
  const { bands, rows } = draft.table;
  const base = draft.base_band;
  return {
    ...draft,
    base_band: base === null || base === index ? null : base - (base > index ? 1 : 0),
    table: {
      bands: bands.filter((_, i) => i !== index),
      rows: rows.map((r) => ({ ...r, cells: r.cells.filter((_, i) => i !== index) })),
    },
  };
}
