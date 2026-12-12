import { useId } from "react";
import { useTranslation } from "react-i18next";
import type { FlagFigure as FlagData, FlagLayer } from "@/types";
import { withDefaults } from "@/components/quiz/figure";
import { OUTLINES, specOf } from "@/components/quiz/flags";
import { pickLang } from "@/components/quiz/labels";
import styles from "./FlagFigure.module.css";

const FILL = {
  red: styles.red,
  blue: styles.blue,
  yellow: styles.yellow,
  black: styles.black,
  white: styles.white,
  orange: styles.orange,
} as const;

function Layer({ layer }: { layer: FlagLayer }) {
  const cls = FILL[layer.color];
  if (layer.shape === "rect") {
    return <rect x={layer.x} y={layer.y} width={layer.w} height={layer.h} className={cls} />;
  }
  if (layer.shape === "circle") {
    return <circle cx={layer.x} cy={layer.y} r={layer.r} className={cls} />;
  }
  return <polygon points={layer.points.map((p) => p.join(",")).join(" ")} className={cls} />;
}

/** Signal flags, painted from the catalogue or from the figure's own layers.
 * Colours are the flags' real ones, so they do not follow the theme. */
export function FlagFigure({ figure: given }: { figure: FlagData }) {
  const { i18n } = useTranslation();
  const uid = useId();
  const figure = withDefaults(given) as FlagData;
  const alt = pickLang(i18n.language, figure.alt_it, figure.alt_en);

  return (
    <figure className={styles.figure} role="img" aria-label={alt}>
      <div className={styles.row} data-count={figure.flags.length}>
        {figure.flags.map((f, i) => {
          const spec = specOf(f);
          if (!spec) return null;
          const o = OUTLINES[spec.outline];
          const clip = `${uid}-${i}`;
          return (
            <div key={i} className={styles.item}>
              <svg
                viewBox={`-1 -1 ${o.w + 2} ${o.h + 2}`}
                className={styles.flag}
                aria-hidden="true"
              >
                <defs>
                  <clipPath id={clip}>
                    <path d={o.d} />
                  </clipPath>
                </defs>
                <g clipPath={`url(#${clip})`}>
                  <path d={o.d} className={FILL[spec.field!]} />
                  {spec.layers.map((layer, j) => (
                    <Layer key={j} layer={layer} />
                  ))}
                </g>
                <path d={o.d} className={styles.edge} />
              </svg>
              {f.label && <figcaption className={styles.caption}>{f.label}</figcaption>}
            </div>
          );
        })}
      </div>
    </figure>
  );
}
