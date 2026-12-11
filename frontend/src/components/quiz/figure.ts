import type { QuizFigure } from "@/types";

/** A figure with every optional part present. The server stores what the
 * author wrote (and the starter bank omits empty lists), so anything that
 * draws or previews one goes through this first. */
export function withDefaults(raw: Pick<QuizFigure, "alt_it"> & Partial<QuizFigure>): QuizFigure {
  return {
    alt_en: null,
    wind_from: 0,
    wind_label: null,
    marks: [],
    lines: [],
    paths: [],
    boats: [],
    notes: [],
    ...raw,
  };
}
