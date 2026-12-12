import type { Flag, FlagColor, FlagLayer } from "@/types";

/** The catalogue of signal flags: the international code letters and the three
 * plain flags a race committee uses. A flag is an outline, a field colour and
 * layers painted over it on a 90 x 60 canvas (a pennant is 120 x 40), the same
 * vocabulary an author uses to draw one by hand. The shapes were checked
 * against the published code flags; the colours are the flags' own. */

export const OUTLINES = {
  rect: { w: 90, h: 60, d: "M0 0H90V60H0z" },
  swallow: { w: 90, h: 60, d: "M0 0H90L60 30L90 60H0z" },
  pennant: { w: 120, h: 40, d: "M0 0L120 20L0 40z" },
} as const;

type Spec = Pick<Flag, "outline" | "field" | "layers">;

const rect = (color: FlagColor, x: number, y: number, w: number, h: number): FlagLayer => ({
  shape: "rect",
  color,
  x,
  y,
  w,
  h,
});
const poly = (color: FlagColor, points: [number, number][]): FlagLayer => ({
  shape: "poly",
  color,
  points,
});
const disc = (color: FlagColor, x: number, y: number, r: number): FlagLayer => ({
  shape: "circle",
  color,
  x,
  y,
  r,
});

const flag = (field: FlagColor, layers: FlagLayer[] = [], outline: Spec["outline"] = "rect"): Spec => ({
  outline,
  field,
  layers,
});

/** A saltire: two bands from corner to corner. */
const saltire = (color: FlagColor) => [
  poly(color, [[0, 0], [14, 0], [90, 46], [90, 60], [76, 60], [0, 14]]),
  poly(color, [[90, 0], [90, 14], [14, 60], [0, 60], [0, 46], [76, 0]]),
];

/** A cross: arms of equal thickness. */
const cross = (color: FlagColor) => [rect(color, 39, 0, 12, 60), rect(color, 0, 24, 90, 12)];

/** Slanting bands: s is the distance along the corner-to-corner axis, 0 to 2. */
const band = (color: FlagColor, s0: number, s1: number) =>
  poly(color, [
    [(s0 + 1) * 90, -60],
    [(s1 + 1) * 90, -60],
    [-90, (s1 + 1) * 60],
    [-90, (s0 + 1) * 60],
  ]);

const checks: FlagLayer[] = [];
for (let r = 0; r < 4; r++) {
  for (let c = 0; c < 4; c++) {
    if ((r + c) % 2 === 0) checks.push(rect("blue", c * 22.5, r * 15, 22.5, 15));
  }
}

export const FLAG_CATALOGUE: Record<string, Spec> = {
  A: flag("white", [rect("blue", 45, 0, 45, 60)], "swallow"),
  B: flag("red", [], "swallow"),
  C: flag("blue", [rect("white", 0, 12, 90, 36), rect("red", 0, 24, 90, 12)]),
  D: flag("yellow", [rect("blue", 0, 12, 90, 36)]),
  E: flag("blue", [rect("red", 0, 30, 90, 30)]),
  F: flag("white", [poly("red", [[45, 0], [90, 30], [45, 60], [0, 30]])]),
  G: flag("yellow", [rect("blue", 15, 0, 15, 60), rect("blue", 45, 0, 15, 60), rect("blue", 75, 0, 15, 60)]),
  H: flag("white", [rect("red", 45, 0, 45, 60)]),
  I: flag("yellow", [disc("black", 45, 30, 17)]),
  J: flag("blue", [rect("white", 0, 20, 90, 20)]),
  K: flag("yellow", [rect("blue", 45, 0, 45, 60)]),
  L: flag("yellow", [rect("black", 45, 0, 45, 30), rect("black", 0, 30, 45, 30)]),
  M: flag("blue", saltire("white")),
  N: flag("white", checks),
  O: flag("red", [poly("yellow", [[0, 0], [0, 60], [90, 60]])]),
  P: flag("blue", [rect("white", 30, 15, 30, 30)]),
  Q: flag("yellow"),
  R: flag("red", cross("yellow")),
  S: flag("white", [rect("blue", 30, 15, 30, 30)]),
  T: flag("red", [rect("white", 30, 0, 30, 60), rect("blue", 60, 0, 30, 60)]),
  U: flag("red", [rect("white", 45, 0, 45, 30), rect("white", 0, 30, 45, 30)]),
  V: flag("white", saltire("red")),
  W: flag("blue", [rect("white", 15, 10, 60, 40), rect("red", 30, 20, 30, 20)]),
  X: flag("white", cross("blue")),
  Y: flag("red", [0, 0.4, 0.8, 1.2, 1.6].map((s) => band("yellow", s, s + 0.2))),
  Z: flag("yellow", [
    poly("black", [[0, 0], [45, 30], [0, 60]]),
    poly("red", [[0, 60], [45, 30], [90, 60]]),
    poly("blue", [[90, 60], [45, 30], [90, 0]]),
  ]),
  black: flag("black"),
  orange: flag("orange"),
  blue: flag("blue"),
};

/** A flag as the painter wants it: from the catalogue when it has a code. */
export function specOf(f: Flag): Spec | null {
  if (f.code) return FLAG_CATALOGUE[f.code] ?? null;
  return f.field ? { outline: f.outline, field: f.field, layers: f.layers } : null;
}
