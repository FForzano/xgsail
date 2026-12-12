import type { Flag, QuizFigure, TacticFigure } from "@/types";

type Raw = { kind?: string; alt_it: string };

const FLAG: Flag = { code: null, outline: "rect", field: null, layers: [], label: null };

/** A figure with every optional part present. The server stores what the
 * author wrote (and the starter bank omits empty lists and the kind), so
 * anything that draws or previews one goes through this first. */
export function withDefaults(given: Raw): QuizFigure {
  const raw = given as Raw & Record<string, unknown>;
  const base = { alt_en: null, ...raw };
  switch (raw.kind) {
    case "flag":
      return {
        ...base,
        kind: "flag",
        flags: ((raw.flags as Partial<Flag>[] | undefined) ?? []).map((f) => ({ ...FLAG, ...f })),
      } as QuizFigure;
    case "knot":
      return {
        id: null,
        step: null,
        strands: [],
        notes: [],
        ...base,
        kind: "knot",
      } as QuizFigure;
    case "parts":
      return { base: "dinghy", highlight: [], names: "highlight", ...base, kind: "parts" } as QuizFigure;
    case "trim":
      return { telltales: [], ...base, kind: "trim" } as QuizFigure;
    case "buoy":
      return { types: [], ...base, kind: "buoy" } as QuizFigure;
    default:
      return {
        wind_from: 0,
        wind_label: null,
        show_wind: true,
        zones: [],
        marks: [],
        lines: [],
        paths: [],
        boats: [],
        notes: [],
        ...base,
        kind: "tactic",
      } as TacticFigure;
  }
}

/** The kinds an author can pick, in the order the editor offers them. */
export const FIGURE_KINDS = ["tactic", "flag", "knot", "parts", "trim", "buoy"] as const;
