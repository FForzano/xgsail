import { useTranslation } from "react-i18next";
import type { PartsFigure as PartsData } from "@/types";
import { withDefaults } from "@/components/quiz/figure";
import { pickLang } from "@/components/quiz/labels";
import styles from "./PartsFigure.module.css";

type Pin = { at: [number, number]; label: [number, number]; end?: "start" | "end" | "middle" };

/** Where each part is, and where its name sits, on the 170 x 100 drawing. Names
 * stand in columns left and right of the boat so no leader crosses another. */
export const PINS: Record<string, Pin> = {
  mast: { at: [76, 24], label: [76, 4], end: "middle" },
  mainsail: { at: [56, 40], label: [22, 24], end: "end" },
  boom: { at: [52, 53.8], label: [22, 46], end: "end" },
  tiller: { at: [48, 57.6], label: [22, 58], end: "end" },
  stern: { at: [35, 66], label: [22, 70], end: "end" },
  rudder: { at: [33, 80], label: [22, 86], end: "end" },
  forestay: { at: [118, 36.8], label: [136, 10], end: "start" },
  jib: { at: [108, 46], label: [146, 32], end: "start" },
  bow: { at: [141, 53], label: [146, 52], end: "start" },
  hull: { at: [112, 67], label: [132, 88], end: "middle" },
  centreboard: { at: [92, 86], label: [92, 98.5], end: "middle" },
  shrouds: { at: [79, 44], label: [100, 6], end: "start" },
  vang: { at: [70, 57.6], label: [60, 92], end: "middle" },
  mainsheet: { at: [42, 59.5], label: [40, 94], end: "middle" },
  jibsheet: { at: [112, 56.5], label: [118, 76], end: "middle" },
  halyard: { at: [76, 16], label: [64, 12], end: "end" },
  cunningham: { at: [76, 51], label: [96, 94], end: "middle" },
  luff: { at: [76, 38], label: [96, 22], end: "start" },
  leech: { at: [51.5, 30.3], label: [22, 12], end: "end" },
  foot: { at: [48, 54], label: [22, 36], end: "end" },
  head: { at: [76, 10.5], label: [88, 4], end: "start" },
  tack: { at: [76, 54], label: [92, 50], end: "start" },
  clew: { at: [30, 54.6], label: [22, 54], end: "end" },
};

const MAIN = [
  "mast", "mainsail", "boom", "tiller", "stern", "rudder",
  "forestay", "jib", "bow", "hull", "centreboard",
];
const WAVE = "M0 75Q10 72 20 75T40 75T60 75T80 75T100 75T120 75T140 75T160 75T180 75";

/** A dinghy seen from the side, bow to the right, with the named parts pinned.
 * Names are translated by part id, so the drawing is the same in both languages. */
export function PartsFigure({ figure: given }: { figure: PartsData }) {
  const { t, i18n } = useTranslation();
  const figure = withDefaults(given) as PartsData;
  const alt = pickLang(i18n.language, figure.alt_it, figure.alt_en);
  const shown =
    figure.names === "none"
      ? []
      : figure.names === "all"
        ? MAIN
        : figure.highlight;

  return (
    <figure className={styles.figure}>
      <svg viewBox="0 -4 170 106" role="img" aria-label={alt} className={styles.svg} fontSize="4.6">
        <g className={styles.drawing}>
          <path d="M77 9L140 51" className={styles.line} />
          <path d="M76 10Q50 28 29 54.6L76 53.6Z" className={styles.sail} />
          <path d="M76 25L38 53.8M76 39L33 54.4" className={styles.seam} />
          <path d="M78 14.4L133 47.2L103 54.6Q93 36 78 14.4Z" className={styles.sail} />
          <path d="M78 25L112 50M78 35L103 52" className={styles.seam} />
          <path d="M28 54.8L76 53.6" className={styles.spar} />
          <path d="M76 62.5V8" className={styles.mast} />
          <path d="M76 31L86 63.5" className={styles.line} />
          <path d="M70 59.6L66 54" className={styles.line} />
          <path d="M36 54.8L44 62" className={styles.line} />
          <path d="M104 54.6L112 59.4" className={styles.line} />
          <path d="M29 62H38L37 88L29 86Z" className={styles.board} />
          <path d="M85 70H99L96 96H90Z" className={styles.board} />
          <path
            d="M34 60Q88 68 142 52L135 66Q129 75 112 75H52Q41 75 37 69Z"
            className={styles.hull}
          />
          <path d="M38 64Q88 72 138 56" className={styles.gunwale} />
          <path d="M33 58.4L62 56.4" className={styles.tillerBar} />
          <path d={`${WAVE}V102H0Z`} className={styles.water} />
          <path d={WAVE} className={styles.wave} />
        </g>
        {shown.map((part) => {
          const pin = PINS[part];
          if (!pin) return null;
          const [lx, ly] = pin.label;
          const anchor = pin.end ?? "middle";
          const fromX = anchor === "end" ? lx + 1.4 : anchor === "start" ? lx - 1.4 : lx;
          const fromY = anchor === "middle" ? (ly < pin.at[1] ? ly + 1.2 : ly - 4.6) : ly - 1.5;
          return (
            <g key={part} className={styles.pin}>
              <line x1={fromX} y1={fromY} x2={pin.at[0]} y2={pin.at[1]} className={styles.leader} />
              <circle cx={pin.at[0]} cy={pin.at[1]} r="1.7" className={styles.dot} />
              <text x={lx} y={ly} textAnchor={anchor} className={styles.name}>
                {t(`quiz.figure.parts.${part}`)}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
