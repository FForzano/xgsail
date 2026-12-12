import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { FigureTone, TacticFigure as Tactic } from "@/types";
import { withDefaults } from "@/components/quiz/figure";
import { pickLang } from "@/components/quiz/labels";
import styles from "./TacticFigure.module.css";

const TONES = { a: styles.toneA, b: styles.toneB, c: styles.toneC, n: styles.toneN } as const;
const TONE_IDS: FigureTone[] = ["a", "b", "c", "n"];

/** Where a guide's label sits: nearer its far end, clear of the routes. */
const tagAt = (a: [number, number], b: [number, number]) => [
  a[0] + (b[0] - a[0]) * 0.8,
  a[1] + (b[1] - a[1]) * 0.8 - 2,
];

function Guides({ lines, uid }: { lines: Tactic["lines"]; uid: string }) {
  return lines.map((line, i) => {
    const [x, y] = tagAt(line.start, line.end);
    return (
      <g key={i}>
        <line
          x1={line.start[0]}
          y1={line.start[1]}
          x2={line.end[0]}
          y2={line.end[1]}
          className={`${styles.guide} ${line.dashed ? styles.dashed : ""} ${line.arrow ? styles.arrowed : ""}`}
          markerEnd={line.arrow ? `url(#${uid}-n)` : undefined}
        />
        {line.label && (
          <text x={x} y={y} className={styles.tag}>
            {line.label}
          </text>
        )}
      </g>
    );
  });
}

const rad = (deg: number) => (deg * Math.PI) / 180;
const onCircle = (x: number, y: number, r: number, deg: number) =>
  [x + r * Math.sin(rad(deg)), y - r * Math.cos(rad(deg))] as const;

/** A sector, angles clockwise from the top. */
function Zones({ zones }: { zones: Tactic["zones"] }) {
  return zones.map((zone, i) => {
    const sweep = (((zone.end - zone.start) % 360) + 360) % 360;
    const [x1, y1] = onCircle(zone.x, zone.y, zone.radius, zone.start);
    const [x2, y2] = onCircle(zone.x, zone.y, zone.radius, zone.start + sweep);
    const [lx, ly] = onCircle(zone.x, zone.y, zone.radius * 0.62, zone.start + sweep / 2);
    return (
      <g key={i}>
        <path
          d={`M${zone.x} ${zone.y}L${x1} ${y1}A${zone.radius} ${zone.radius} 0 ${sweep > 180 ? 1 : 0} 1 ${x2} ${y2}z`}
          className={`${styles.zone} ${TONES[zone.tone]}`}
        />
        {zone.label && (
          <text x={lx} y={ly} className={styles.tag}>
            {zone.label}
          </text>
        )}
      </g>
    );
  });
}

function Routes({ paths, uid }: { paths: Tactic["paths"]; uid: string }) {
  return paths.map((path, i) => (
    <polyline
      key={i}
      points={path.points.map((p) => p.join(",")).join(" ")}
      className={`${styles.path} ${TONES[path.tone]} ${path.dashed ? styles.dashed : ""}`}
      markerEnd={`url(#${uid}-${path.tone})`}
    />
  ));
}

function Marks({ marks }: { marks: Tactic["marks"] }) {
  return marks.map((mark, i) => (
    <g key={i}>
      <circle cx={mark.x} cy={mark.y} r="2.2" className={styles.mark} />
      {mark.label && (
        <text x={mark.x} y={mark.y - 4} className={styles.tag}>
          {mark.label}
        </text>
      )}
    </g>
  ));
}

function Boats({ boats }: { boats: Tactic["boats"] }) {
  return boats.map((boat, i) => (
    <g key={i} transform={`translate(${boat.x} ${boat.y}) rotate(${boat.heading})`}>
      <path
        d="M0 -4.6C2.6 -1.6 2.6 2.6 1.6 4.4H-1.6C-2.6 2.6-2.6-1.6 0-4.6z"
        className={`${styles.hull} ${TONES[boat.tone]}`}
      />
      {boat.label && (
        <text transform={`rotate(${-boat.heading})`} y="9" className={styles.tag}>
          {boat.label}
        </text>
      )}
    </g>
  ));
}

/** A tactical situation drawn from the question's own numbers: a 100 x 100 plan,
 * wind from the top unless the figure says otherwise. Nothing here comes from
 * markup, so a figure can only ever draw these shapes. */
export function TacticFigure({ figure: given }: { figure: Tactic }) {
  const { t, i18n } = useTranslation();
  const uid = useId();
  const figure = withDefaults(given) as Tactic;
  const alt = pickLang(i18n.language, figure.alt_it, figure.alt_en);

  return (
    <figure className={styles.figure}>
      <svg viewBox="0 0 100 100" fontSize="3.4" role="img" aria-label={alt} className={styles.svg}>
        <defs>
          {TONE_IDS.map((tone) => (
            <marker
              key={tone}
              id={`${uid}-${tone}`}
              viewBox="0 0 6 6"
              refX="4.5"
              refY="3"
              markerWidth="4"
              markerHeight="4"
              orient="auto"
            >
              <path d="M0 0 6 3 0 6z" className={TONES[tone]} />
            </marker>
          ))}
        </defs>
        <Zones zones={figure.zones} />
        <Guides lines={figure.lines} uid={uid} />
        <Routes paths={figure.paths} uid={uid} />
        <Marks marks={figure.marks} />
        <Boats boats={figure.boats} />
        {figure.notes.map((note, i) => (
          <text key={i} x={note.x} y={note.y} className={styles.note}>
            {note.text}
          </text>
        ))}
        {figure.show_wind && (
          <>
            <g transform={`translate(90 14) rotate(${figure.wind_from})`} className={styles.wind}>
              <path d="M0 -7V5M-3 2 0 6 3 2" />
            </g>
            <text x="90" y="26" className={styles.tag}>
              {figure.wind_label ?? t("quiz.figure.wind")}
            </text>
          </>
        )}
      </svg>
    </figure>
  );
}
