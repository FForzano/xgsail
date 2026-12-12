import type { KnotFigure } from "@/types";

type Role = KnotFigure["strands"][number]["role"];
type P3 = [number, number, number];

/** One stroke of the drawing, painted in order. A stroke is a stretch of a rope
 * (``dash`` picks it out of the whole path), so the rope is one continuous line
 * and where it passes over something that stretch is simply painted again. */
export type Op = {
  kind: "halo" | "edge" | "fill" | "dot" | "post";
  d: string;
  role: Role;
  dash?: string;
  round?: boolean;
  at?: [number, number];
};

/** A rope given as points (x, y on the 100 x 100 canvas, z toward the viewer).
 * ``cut`` is where, along its length, the colour passes from the first role to
 * the second; ``dense`` points are used as they are, not smoothed. */
type Rope = { pts: P3[]; roles: [Role, Role]; cut: number; dense?: boolean };
type KnotDef = { ropes: Rope[]; stages: number; post?: number; weave?: boolean };

const PER_SEGMENT = 12;
const OVER = 9;
const POST_HALF = 8;
const POST_Z = -0.5;
const GAP = 24;

function sample(rope: Rope): P3[] {
  const { pts } = rope;
  if (rope.dense) return pts;
  const out: P3[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(i + 2, pts.length - 1)]!;
    for (let s = 0; s < PER_SEGMENT; s++) {
      const t = s / PER_SEGMENT;
      const t2 = t * t;
      const t3 = t2 * t;
      const at = (k: 0 | 1 | 2) =>
        0.5 *
        (2 * p1[k] +
          (-p0[k] + p2[k]) * t +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 +
          (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3);
      out.push([at(0), at(1), at(2)]);
    }
  }
  out.push(pts[pts.length - 1]!);
  return out;
}

type Line = { pts: P3[]; len: number[]; total: number; d: string; limit: number };

function line(pts: P3[], fraction: number): Line {
  const len = [0];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!];
    len.push(len[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = len[len.length - 1]!;
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join("");
  return { pts, len, total, d, limit: total * fraction };
}

function pointAt(l: Line, s: number): [number, number] {
  let i = 1;
  while (i < l.len.length - 1 && l.len[i]! < s) i++;
  const [a, b] = [l.pts[i - 1]!, l.pts[i]!];
  const span = l.len[i]! - l.len[i - 1]! || 1;
  const t = Math.min(Math.max((s - l.len[i - 1]!) / span, 0), 1);
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Where along each rope two stretches cross in the picture, and who is on top. */
type Hit = { rope: number; s: number; z: number };
type Raw = { a: number; sa: number; za: number; b: number; sb: number; zb: number };

function rawCrossings(lines: Line[]): Raw[] {
  const hits: Raw[] = [];
  for (let r = 0; r < lines.length; r++) {
    for (let q = r; q < lines.length; q++) {
      const [A, B] = [lines[r]!, lines[q]!];
      for (let i = 0; i < A.pts.length - 1; i++) {
        for (let j = r === q ? i + GAP : 0; j < B.pts.length - 1; j++) {
          const [p, e, u, v] = [A.pts[i]!, A.pts[i + 1]!, B.pts[j]!, B.pts[j + 1]!];
          const den = (e[0] - p[0]) * (v[1] - u[1]) - (e[1] - p[1]) * (v[0] - u[0]);
          if (Math.abs(den) < 1e-9) continue;
          const s = ((u[0] - p[0]) * (v[1] - u[1]) - (u[1] - p[1]) * (v[0] - u[0])) / den;
          const t = ((u[0] - p[0]) * (e[1] - p[1]) - (u[1] - p[1]) * (e[0] - p[0])) / den;
          if (s < 0 || s >= 1 || t < 0 || t >= 1) continue;
          const at = (l: Line, k: number, f: number) => l.len[k]! + f * (l.len[k + 1]! - l.len[k]!);
          hits.push({
            a: r, sa: at(A, i, s), za: p[2] + s * (e[2] - p[2]),
            b: q, sb: at(B, j, t), zb: u[2] + t * (v[2] - u[2]),
          });
        }
      }
    }
  }
  return hits;
}

/** Whoever is higher is on top; with ``weave`` the ropes go over and under in turn
 * along their length, as a knot drawn flat usually does. */
function crossings(lines: Line[], weave: boolean): Hit[] {
  const raw = rawCrossings(lines);
  if (!weave) {
    return raw
      .filter((c) => Math.abs(c.za - c.zb) >= 0.2)
      .map((c) => (c.za > c.zb ? { rope: c.a, s: c.sa, z: c.za } : { rope: c.b, s: c.sb, z: c.zb }));
  }
  const visits = raw.flatMap((c, i) => [
    { i, rope: c.a, s: c.sa, first: true },
    { i, rope: c.b, s: c.sb, first: false },
  ]);
  visits.sort((x, y) => x.rope - y.rope || x.s - y.s);
  const over: (boolean | undefined)[] = [];
  visits.forEach((v, n) => {
    if (over[v.i] === undefined) over[v.i] = (n % 2 === 0) === v.first;
  });
  return raw.map((c, i) => (over[i] ? { rope: c.a, s: c.sa, z: 0 } : { rope: c.b, s: c.sb, z: 0 }));
}

/** Stretches of a rope in front of the post. */
function frontRuns(l: Line, y: number): { from: number; to: number; z: number }[] {
  const runs: { from: number; to: number; z: number }[] = [];
  let from = -1;
  l.pts.forEach((p, i) => {
    const front = p[2] > POST_Z && Math.abs(p[1] - y) < POST_HALF + 3;
    if (front && from < 0) from = i;
    if ((!front || i === l.pts.length - 1) && from >= 0) {
      runs.push({ from: l.len[from]!, to: l.len[i]!, z: p[2] });
      from = -1;
    }
  });
  return runs;
}

function dash(from: number, to: number, total: number): string {
  return `0 ${from.toFixed(2)} ${(to - from).toFixed(2)} ${(total * 2).toFixed(2)}`;
}

/** The roles along a rope, cut to [from, to]. */
function colours(rope: Rope, l: Line, from: number, to: number): [number, number, Role][] {
  const cut = rope.cut * l.total;
  const out: [number, number, Role][] = [];
  if (from < cut) out.push([from, Math.min(cut, to), rope.roles[0]]);
  if (to > cut) out.push([Math.max(from, cut), to, rope.roles[1]]);
  return out.filter(([a, b]) => b - a > 0.05);
}

function stretch(rope: Rope, l: Line, from: number, to: number, halo: boolean): Op[] {
  const lo = Math.max(from, 0);
  const hi = Math.min(to, l.limit);
  if (hi - lo < 0.05) return [];
  const ops: Op[] = [];
  const role = rope.roles[0];
  if (halo) ops.push({ kind: "halo", d: l.d, role, dash: dash(lo, hi, l.total) });
  ops.push({ kind: "edge", d: l.d, role, dash: dash(lo, hi, l.total) });
  for (const [a, b, r] of colours(rope, l, lo, hi)) {
    ops.push({ kind: "fill", d: l.d, role: r, dash: dash(a, b, l.total) });
  }
  return ops;
}

function compile(def: KnotDef, step?: number): Op[] {
  const fraction = step ? Math.min(step / def.stages, 1) : 1;
  const lines = def.ropes.map((rope) => line(sample(rope), fraction));
  const out: Op[] = [];
  lines.forEach((l, r) => {
    const rope = def.ropes[r]!;
    const whole = `${l.limit.toFixed(2)} ${(l.total * 2).toFixed(2)}`;
    out.push({ kind: "edge", d: l.d, role: rope.roles[0], dash: whole, round: true });
    for (const [a, b, role] of colours(rope, l, 0, l.limit)) {
      out.push({ kind: "fill", d: l.d, role, dash: dash(a, b, l.total) });
    }
    out.push({ kind: "dot", d: "", role: rope.roles[0], at: pointAt(l, 0) });
    const tipRole = l.limit > rope.cut * l.total ? rope.roles[1] : rope.roles[0];
    out.push({ kind: "dot", d: "", role: tipRole, at: pointAt(l, l.limit) });
  });
  if (def.post !== undefined) {
    out.push({ kind: "post", d: `M4 ${def.post}H96`, role: "post" });
  }
  const overlays: { z: number; ops: Op[] }[] = [];
  for (const hit of crossings(lines, def.weave ?? false)) {
    const [rope, l] = [def.ropes[hit.rope]!, lines[hit.rope]!];
    if (def.post !== undefined && hit.z < POST_Z && Math.abs(pointAt(l, hit.s)[1] - def.post) < POST_HALF) continue;
    overlays.push({ z: hit.z, ops: stretch(rope, l, hit.s - OVER, hit.s + OVER, true) });
  }
  if (def.post !== undefined) {
    lines.forEach((l, r) => {
      for (const run of frontRuns(l, def.post!)) {
        overlays.push({ z: run.z, ops: stretch(def.ropes[r]!, l, run.from, run.to, false) });
      }
    });
  }
  overlays.sort((a, b) => a.z - b.z).forEach((o) => out.push(...o.ops));
  return out;
}

const SQUASH = 0.84;

/** Nodo savoia (figure-eight): the standing part crosses the knot, goes round the
 * lower loop and the upper loop, then the end comes back down through both. */
const FIGURE_EIGHT: P3[] = [
  [80, 4, 0], [68, 22, 0], [58, 36, 1], [50, 50, -1], [40, 62, 0], [31, 76, 0], [36, 90, 0],
  [50, 95, 1], [63, 90, 0], [68, 76, 0], [62, 62, 0], [60, 58, -1], [50, 50, 1], [38, 38, 0],
  [28, 24, 0], [36, 10, 0], [50, 8, 0], [58, 18, 0], [58, 36, -1], [60, 58, 1], [56, 76, 0],
  [50, 95, -1], [46, 112, 0],
].map(([x, y, z]) => [x!, y! * SQUASH + 2, z!]);

const DEFS: Record<string, KnotDef> = {
  figure_eight: {
    stages: 4,
    ropes: [{ pts: FIGURE_EIGHT, roles: ["standing", "working"], cut: 0.62 }],
  },
  // Gassa d'amante: the standing part makes the eye, the rope goes on as the
  // loop and comes back up through the eye, round the standing part, and down
  // through the eye again.
  bowline: {
    stages: 3,
    weave: true,
    ropes: [
      {
        roles: ["standing", "working"],
        cut: 0.4,
        pts: [
          [52, 3, 0], [52, 20, 0], [52, 34, 0], [48, 46, 0], [38, 52, 0], [30, 44, 0], [34, 32, 0],
          [46, 28, 0], [58, 34, 0], [66, 48, 0], [72, 64, 0], [66, 82, 0], [50, 93, 0], [32, 90, 0],
          [22, 76, 0], [22, 60, 0], [28, 46, 0], [32, 36, 0], [30, 24, 0], [36, 12, 0], [48, 8, 0],
          [60, 12, 0], [62, 24, 0], [58, 36, 0], [50, 44, 0], [42, 50, 0], [38, 60, 0],
        ],
      },
    ],
  },
  // Parlato on a rail: a turn over it, a second turn whose front stretch crosses
  // over the first, and the end tucked under that crossing.
  clove_hitch: {
    stages: 3,
    post: 50,
    ropes: [
      {
        roles: ["standing", "working"],
        cut: 0.6,
        pts: [
          [64, 98, 0], [64, 80, 0], [63, 66, 1], [63, 58, 2], [62, 46, 2], [62, 38, 0], [66, 33, 0],
          [72, 38, -1], [74, 48, -3], [72, 60, -1], [68, 68, 0], [58, 60, 3], [48, 50, 3],
          [38, 40, 3], [31, 34, 0], [26, 36, 0], [23, 44, -1], [23, 54, -3], [26, 63, -1],
          [32, 68, 0], [38, 60, 1.5], [38, 44, 1.5], [39, 28, 0], [43, 16, 0], [52, 6, 0],
        ],
      },
    ],
  },
};

DEFS.reef = {
  stages: 2,
  weave: true,
  ropes: [
    {
      roles: ["standing", "standing"],
      cut: 1,
      pts: [
        [4, 30, 0], [30, 30, 0], [48, 30, 0], [64, 36, 0], [72, 46, 0], [70, 56, 0], [60, 66, 0],
        [44, 72, 0], [28, 70, 0], [4, 70, 0],
      ],
    },
    {
      roles: ["working", "working"],
      cut: 1,
      pts: [
        [96, 30, 0], [70, 30, 0], [52, 34, 0], [38, 42, 0], [30, 52, 0], [34, 62, 0], [46, 68, 0],
        [60, 70, 0], [96, 70, 0],
      ],
    },
  ],
};

/** How a catalogue knot is drawn, as ordered strokes; ``step`` stops it part-way. */
export function knotDrawing(id: string, step?: number): Op[] | null {
  const def = DEFS[id];
  return def ? compile(def, step) : null;
}
