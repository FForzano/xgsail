import { useTranslation } from "react-i18next";
import type { KnotFigure as KnotData } from "@/types";
import { withDefaults } from "@/components/quiz/figure";
import { knotDrawing } from "@/components/quiz/knots";
import { pickLang } from "@/components/quiz/labels";
import styles from "./KnotFigure.module.css";

type Pt = [number, number];

/** A smooth curve through the points (Catmull-Rom as cubic Béziers). */
export function smooth(points: Pt[]): string {
  const [first, ...rest] = points;
  let d = `M${first![0]} ${first![1]}`;
  for (let i = 0; i < rest.length; i++) {
    const p0 = points[Math.max(i - 1, 0)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(i + 2, points.length - 1)]!;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    const f = (n: number) => n.toFixed(2);
    d += `C${f(c1[0]!)} ${f(c1[1]!)} ${f(c2[0]!)} ${f(c2[1]!)} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

const ROLE = {
  standing: styles.standing,
  working: styles.working,
  other: styles.other,
  post: styles.post,
} as const;

const ROLE_FILL = {
  standing: styles.dotStanding,
  working: styles.dotWorking,
  other: styles.dotOther,
  post: styles.dotOther,
} as const;

/** A knot drawn as ropes: each is one continuous line, and where it passes
 * over something that stretch is painted again with a gap around it. A
 * catalogue knot is computed from a stored rope; ``step`` stops it part-way. */
export function KnotFigure({ figure: given }: { figure: KnotData }) {
  const { i18n } = useTranslation();
  const figure = withDefaults(given) as KnotData;
  const alt = pickLang(i18n.language, figure.alt_it, figure.alt_en);
  const ops = figure.id ? knotDrawing(figure.id, figure.step ?? undefined) : null;
  const strands = ops ? [] : figure.step ? figure.strands.slice(0, figure.step) : figure.strands;

  return (
    <figure className={styles.figure}>
      <svg viewBox="0 0 100 100" role="img" aria-label={alt} className={styles.svg} fontSize="3.4">
        {ops?.map((op, i) => {
          if (op.kind === "post") return <path key={i} d={op.d} className={styles.postBody} />;
          if (op.kind === "dot") {
            return <circle key={i} cx={op.at![0]} cy={op.at![1]} r="2.5" className={ROLE_FILL[op.role]} />;
          }
          const cls = [styles[op.kind], op.kind === "fill" ? ROLE[op.role] : "", op.round ? styles.round : ""];
          return <path key={i} d={op.d} strokeDasharray={op.dash} className={cls.join(" ")} />;
        })}
        {strands.map((strand, i) => {
          const d = smooth(strand.points);
          if (strand.role === "post") return <path key={i} d={d} className={styles.postBody} />;
          return (
            <g key={i}>
              <path d={d} className={styles.strandHalo} />
              <path d={d} className={`${styles.edge} ${styles.round}`} />
              <path d={d} className={`${styles.fill} ${styles.round} ${ROLE[strand.role]}`} />
              <path d={d} className={`${styles.sheen} ${styles.round}`} />
            </g>
          );
        })}
        {figure.notes.map((note, i) => (
          <text key={i} x={note.x} y={note.y} className={styles.note}>
            {note.text}
          </text>
        ))}
      </svg>
    </figure>
  );
}
