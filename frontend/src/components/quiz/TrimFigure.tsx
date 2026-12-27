import { useTranslation } from "react-i18next";
import type { TrimFigure as TrimData } from "@/types";
import { withDefaults } from "@/components/quiz/figure";
import { pickLang } from "@/components/quiz/labels";
import styles from "./TrimFigure.module.css";

const TOP = 10;
const BOTTOM = 66;

/** A streamer is a short line from the luff; its state is how it leaves it. */
function streamer(x: number, y: number, state: TrimData["telltales"][number]["state"]): string {
  switch (state) {
    case "lifting":
      return `M${x} ${y}C${x + 6} ${y - 1} ${x + 12} ${y - 6} ${x + 17} ${y - 13}`;
    case "stalled":
      return `M${x} ${y}C${x + 6} ${y + 1} ${x + 7} ${y + 8} ${x + 3} ${y + 8}C${x - 1} ${y + 8} ${x + 1} ${y + 2} ${x + 6} ${y + 3}`;
    default:
      return `M${x} ${y}C${x + 6} ${y + 0.5} ${x + 12} ${y - 0.5} ${x + 18} ${y}`;
  }
}

/** The jib seen from the side, with its telltales. Windward ones are drawn lighter
 * and leeward ones heavier, as a sail's two faces would show them. */
export function TrimFigure({ figure: given }: { figure: TrimData }) {
  const { t, i18n } = useTranslation();
  const figure = withDefaults(given) as TrimData;
  const alt = pickLang(i18n.language, figure.alt_it, figure.alt_en);

  return (
    <figure className={styles.figure}>
      <svg viewBox="0 0 100 82" role="img" aria-label={alt} className={styles.svg} fontSize="3.6">
        <path d="M6 4V76" className={styles.stay} />
        <path d="M6 6L6 76L88 68L36 6Z" className={styles.sail} />
        <g className={styles.wind}>
          <path d="M64 24H90" />
          <path d="M60 36H86" />
          <path d="M84 21.5L90 24L84 26.5" />
          <path d="M80 33.5L86 36L80 38.5" />
        </g>
        {figure.telltales.map((tt, i) => {
          const y = BOTTOM - ((BOTTOM - TOP) * tt.height) / 100 + (tt.side === "leeward" ? 2.5 : 0);
          const x = tt.side === "windward" ? 12 : 16;
          return (
            <path
              key={i}
              d={streamer(x, y, tt.state)}
              className={`${styles.tell} ${tt.side === "windward" ? styles.windward : styles.leeward}`}
            />
          );
        })}
        <g transform="translate(46 78)">
          <line x1="-40" x2="-34" y1="-1" y2="-1" className={`${styles.tell} ${styles.windward}`} />
          <text x="-31" y="0.4" className={styles.key}>
            {t("quiz.figure.windward")}
          </text>
          <line x1="2" x2="8" y1="-1" y2="-1" className={`${styles.tell} ${styles.leeward}`} />
          <text x="11" y="0.4" className={styles.key}>
            {t("quiz.figure.leeward")}
          </text>
        </g>
      </svg>
    </figure>
  );
}
