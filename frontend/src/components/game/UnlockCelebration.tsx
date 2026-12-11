import { useTranslation } from "react-i18next";
import type { GameUnlock } from "@/types";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Emblem, GradeEmblem, unlockIcon } from "./Emblem";
import { unlockText } from "./labels";
import styles from "./UnlockCelebration.module.css";

/** One summary for everything unlocked since last time: the highest tier of
 * each achievement, led by the grade when it moved. */
function latest(unseen: GameUnlock[]): GameUnlock[] {
  const best = new Map<string, GameUnlock>();
  for (const unlock of unseen) {
    if ((best.get(unlock.id)?.tier ?? -1) < unlock.tier) best.set(unlock.id, unlock);
  }
  return [...best.values()].sort((a, b) => Number(b.id === "grade") - Number(a.id === "grade"));
}

export function UnlockCelebration({
  unseen,
  onClose,
  onOpenProgress,
}: {
  unseen: GameUnlock[];
  onClose: () => void;
  /** Omitted on the progress page itself. */
  onOpenProgress?: () => void;
}) {
  const { t } = useTranslation();
  const [first, ...rest] = latest(unseen);
  if (!first) return null;

  return (
    <Modal
      title={
        rest.length
          ? t("game.celebrateTitleMany", { count: rest.length + 1 })
          : t("game.celebrateTitle")
      }
      onClose={onClose}
      footer={
        <>
          {onOpenProgress && (
            <Button variant="ghost" onClick={onOpenProgress}>
              {t("game.openProgress")}
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            {t("game.continue")}
          </Button>
        </>
      }
    >
      <div className={styles.stage}>
        <div className={styles.splash}>
          <span className={styles.ripple} aria-hidden="true" />
          <span className={styles.ripple} aria-hidden="true" />
          <span className={styles.ripple} aria-hidden="true" />
          <span className={styles.drop}>
            {first.id === "grade" ? (
              <GradeEmblem index={first.tier} size={112} />
            ) : (
              <Emblem icon={unlockIcon(first.id, first.tier)} size={112} />
            )}
          </span>
        </div>
        <p className={styles.headline}>{unlockText(t, first)}</p>
        {rest.length > 0 && (
          <ul className={styles.others}>
            {rest.map((unlock) => {
              const Icon = unlockIcon(unlock.id, unlock.tier);
              return (
                <li key={unlock.id}>
                  <Icon size={16} aria-hidden="true" />
                  {unlockText(t, unlock)}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
