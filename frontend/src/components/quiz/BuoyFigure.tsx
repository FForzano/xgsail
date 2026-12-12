import { useTranslation } from "react-i18next";
import type { BuoyFigure as BuoyData } from "@/types";
import { withDefaults } from "@/components/quiz/figure";
import { pickLang } from "@/components/quiz/labels";
import styles from "./BuoyFigure.module.css";

/** A marker's colour bands, top to bottom, and its topmark: IALA region A. */
const cone = (up: boolean, y: number) =>
  up ? `M10 ${y + 8}L30 ${y + 8}L20 ${y}Z` : `M10 ${y}L30 ${y}L20 ${y + 8}Z`;

function Body({ type }: { type: string }) {
  const pillar = (bands: string[]) =>
    bands.map((c, i) => (
      <rect
        key={i}
        x="12"
        y={24 + (30 / bands.length) * i}
        width="16"
        height={30 / bands.length + 0.2}
        className={styles[c as "black"]}
      />
    ));

  switch (type) {
    case "port":
      return (
        <>
          <rect x="9" y="30" width="22" height="24" rx="1.5" className={styles.red} />
          <rect x="16" y="16" width="8" height="14" className={styles.red} />
        </>
      );
    case "starboard":
      return (
        <>
          <path d="M9 54L31 54L20 24Z" className={styles.green} />
          <path d="M14 24L26 24L20 10Z" className={styles.green} />
        </>
      );
    case "north":
      return (
        <>
          {pillar(["black", "yellow"])}
          <path d={cone(true, 13)} className={styles.black} />
          <path d={cone(true, 3)} className={styles.black} />
        </>
      );
    case "south":
      return (
        <>
          {pillar(["yellow", "black"])}
          <path d={cone(false, 13)} className={styles.black} />
          <path d={cone(false, 3)} className={styles.black} />
        </>
      );
    case "east":
      return (
        <>
          {pillar(["black", "yellow", "black"])}
          <path d={cone(true, 3)} className={styles.black} />
          <path d={cone(false, 13)} className={styles.black} />
        </>
      );
    case "west":
      return (
        <>
          {pillar(["yellow", "black", "yellow"])}
          <path d={cone(false, 3)} className={styles.black} />
          <path d={cone(true, 13)} className={styles.black} />
        </>
      );
    case "safe_water":
      return (
        <>
          <circle cx="20" cy="38" r="15" className={styles.white} />
          <path d="M5 38A15 15 0 0 1 12 25.5V50.5A15 15 0 0 1 5 38Z" className={styles.red} />
          <rect x="12" y="23" width="5.3" height="30" className={styles.red} />
          <rect x="22.7" y="23" width="5.3" height="30" className={styles.red} />
          <path d="M28 25.5A15 15 0 0 1 35 38A15 15 0 0 1 28 50.5Z" className={styles.red} />
          <rect x="19" y="14" width="2" height="8" className={styles.black} />
          <circle cx="20" cy="11" r="5" className={styles.red} />
        </>
      );
    case "isolated_danger":
      return (
        <>
          <rect x="12" y="24" width="16" height="30" className={styles.black} />
          <rect x="12" y="34" width="16" height="10" className={styles.red} />
          <circle cx="20" cy="15" r="4.5" className={styles.black} />
          <circle cx="20" cy="5.5" r="4.5" className={styles.black} />
        </>
      );
    default:
      return (
        <>
          <rect x="12" y="24" width="16" height="30" className={styles.yellow} />
          <path d="M13 4L27 18M27 4L13 18" className={styles.cross} />
        </>
      );
  }
}

/** Marks of the buoyage system, drawn in their regulation colours. */
export function BuoyFigure({ figure: given }: { figure: BuoyData }) {
  const { i18n } = useTranslation();
  const figure = withDefaults(given) as BuoyData;
  const alt = pickLang(i18n.language, figure.alt_it, figure.alt_en);

  return (
    <figure className={styles.figure} role="img" aria-label={alt}>
      <div className={styles.row} data-count={figure.types.length}>
        {figure.types.map((type, i) => (
          <svg key={i} viewBox="0 0 40 72" className={styles.buoy} aria-hidden="true">
            <path d="M0 55Q10 51 20 55T40 55V72H0Z" className={styles.sea} />
            <ellipse cx="20" cy="55" rx="14" ry="3" className={styles.foam} />
            <Body type={type} />
          </svg>
        ))}
      </div>
    </figure>
  );
}
