import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { GameMedal } from "@/types";
import { Sheet } from "@/components/ui/Sheet";
import { fmtDate } from "@/utils/format";
import { Emblem, unlockIcon } from "./Emblem";
import styles from "./MedalDetail.module.css";

function Status({ medal }: { medal: GameMedal }) {
  const { t } = useTranslation();
  if (medal.unlocked_at) {
    const date = fmtDate(medal.unlocked_at);
    return <p className={styles.earned}>{t("game.medalEarned", { date })}</p>;
  }
  const { current, target } = medal;
  return (
    <div className={styles.progress}>
      <progress className={styles.bar} max={target} value={Math.min(current, target)} />
      <p>{t("game.medalProgress", { current, target })}</p>
    </div>
  );
}

/** What one medal means and how it is earned. */
export function MedalDetail({ medal, onClose }: { medal: GameMedal; onClose: () => void }) {
  const { t } = useTranslation();
  const outing =
    medal.session_id && medal.activity_id
      ? `/diario/activities/${medal.activity_id}/barche/${medal.session_id}`
      : null;
  return (
    <Sheet
      title={t(`game.medals.${medal.id}`)}
      onClose={onClose}
      footer={
        outing && (
          <Link to={outing} className="sf-btn">
            {t("game.medalOuting")}
          </Link>
        )
      }
    >
      <div className={styles.detail}>
        <span className={styles.emblem}>
          <Emblem
            icon={unlockIcon(medal.id, 0)}
            earned={!!medal.unlocked_at}
            progress={Math.min(1, medal.current / medal.target)}
            size={128}
          />
        </span>
        <Status medal={medal} />
        <p className={styles.how}>{t(`game.medalHow.${medal.id}`, { defaultValue: "" })}</p>
      </div>
    </Sheet>
  );
}
