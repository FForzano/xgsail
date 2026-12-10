import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { GameSkill } from "@/types";
import { fmtMetres } from "./labels";
import styles from "./SkillList.module.css";

function needs(t: TFunction, skill: GameSkill): string {
  const next = skill.next!;
  if (skill.key === "consistency") {
    return t("game.needWeeks", { done: next.outings, needed: next.outings_needed });
  }
  // Only what is still missing: a met requirement is not something to do.
  const parts = [];
  if (next.min_score !== null) {
    if (next.score === null) parts.push(t("game.needScoreFirst", { target: next.min_score }));
    else if (next.score < next.min_score) {
      parts.push(t("game.needScore", {
        target: next.min_score, score: next.score, count: next.outings_needed }));
    }
  }
  if (next.outings < next.outings_needed) {
    parts.push(t("game.needOutings", { done: next.outings, needed: next.outings_needed }));
  }
  if (next.wind_bands < next.wind_bands_needed) {
    parts.push(t("game.needWinds", { done: next.wind_bands, needed: next.wind_bands_needed }));
  }
  if (next.years_needed > 1 && next.years < next.years_needed) {
    parts.push(t("game.needYears", { done: next.years, needed: next.years_needed }));
  }
  return parts.join(" · ");
}

export function SkillList({ skills }: { skills: GameSkill[] }) {
  const { t } = useTranslation();
  const hulls = new Set(skills.map((s) => s.hull).filter(Boolean));

  return (
    <ul className={styles.list}>
      {skills.map((skill) => {
        const name = t(`game.skills.${skill.key}`);
        const level = t("game.level", { level: skill.level, max: skill.max_level });
        return (
          <li key={`${skill.key}:${skill.hull}`} className={styles.skill}>
            <div className={styles.head}>
              <h3 className={styles.name}>
                {name}
                {hulls.size > 1 && skill.hull && (
                  <span className={styles.hull}> {t(`game.hulls.${skill.hull}`)}</span>
                )}
              </h3>
              <span className={styles.level}>{level}</span>
            </div>
            <div className={styles.marks} aria-hidden="true">
              {Array.from({ length: skill.max_level }, (_, i) => (
                <span key={i} className={i < skill.level ? styles.markOn : styles.mark} />
              ))}
            </div>
            {skill.form !== null && (
              <p className={styles.now}>
                {t("game.form", { form: skill.form })}
                {skill.lost_m !== null &&
                  ` · ${t("game.lost", { metres: fmtMetres(skill.lost_m) })}`}
              </p>
            )}
            {skill.next && needs(t, skill) && (
              <p className={styles.next}>
                {t("game.next", { level: skill.next.level, needs: needs(t, skill) })}
              </p>
            )}
            {skill.resting && <p className={styles.next}>{t("game.resting")}</p>}
          </li>
        );
      })}
    </ul>
  );
}
