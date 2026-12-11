import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { FigureTone, QuizFigure } from "@/types";
import { withDefaults } from "@/components/quiz/figure";
import { pickLang } from "@/components/quiz/labels";
import styles from "./TacticFigure.module.css";

const TONES = { a: styles.toneA, b: styles.toneB, c: styles.toneC } as const;
const TONE_IDS: FigureTone[] = ["a", "b", "c"];

/** Where a guide's label sits: nearer its far end, clear of the routes. */
const tagAt = (a: [number, number], b: [number, number]) => [
  a[0] + (b[0] - a[0]) * 0.8,
  a[1] + (b[1] - a[1]) * 0.8 - 2,
];

function Guides({ lines }: { lines: QuizFigure["lines"] }) {
  return lines.map((line, i) => {
    const [x, y] = tagAt(line.start, line.end);
    return (
      <g key={i}>
        <line
          x1={line.start[0]}
          y1={line.start[1]}
          x2={line.end[0]}
          y2={line.end[1]}
          className={`${styles.guide} ${line.dashed ? styles.dashed : ""}`}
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

function Routes({ paths, uid }: { paths: QuizFigure["paths"]; uid: string }) {
  return paths.map((path, i) => (
    <polyline
      key={i}
      points={path.points.map((p) => p.join(",")).join(" ")}
      className={`${styles.path} ${TONES[path.tone]} ${path.dashed ? styles.dashed : ""}`}
      markerEnd={`url(#${uid}-${path.tone})`}
    />
  ));
}

function Marks({ marks }: { marks: QuizFigure["marks"] }) {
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

function Boats({ boats }: { boats: QuizFigure["boats"] }) {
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
export function TacticFigure({ figure: given }: { figure: QuizFigure }) {
  const { t, i18n } = useTranslation();
  const uid = useId();
  const figure = withDefaults(given);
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
        <Guides lines={figure.lines} />
        <Routes paths={figure.paths} uid={uid} />
        <Marks marks={figure.marks} />
        <Boats boats={figure.boats} />
        {figure.notes.map((note, i) => (
          <text key={i} x={note.x} y={note.y} className={styles.note}>
            {note.text}
          </text>
        ))}
        <g transform={`translate(90 14) rotate(${figure.wind_from})`} className={styles.wind}>
          <path d="M0 -7V5M-3 2 0 6 3 2" />
        </g>
        <text x="90" y="26" className={styles.tag}>
          {figure.wind_label ?? t("quiz.figure.wind")}
        </text>
      </svg>
    </figure>
  );
}
