import { useLocation, useNavigate } from "react-router-dom";
import { useGamification, useMarkAchievementsSeen } from "@/hooks/useGamification";
import { useOnboarding } from "@/onboarding/OnboardingContext";
import { UnlockCelebration } from "./UnlockCelebration";

const PROGRESS = "/diario/progressi";

/** Celebrates what is new wherever the sailor lands, holding back while the
 * navigation display or a guided tour has the screen. */
export function CelebrationHost({ suspended }: { suspended: boolean }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { activeTour } = useOnboarding();
  const { data } = useGamification(!suspended);
  const markSeen = useMarkAchievementsSeen();
  if (!data || suspended || activeTour) return null;

  const close = () => markSeen.mutate();
  return (
    <UnlockCelebration
      unseen={data.unseen}
      onClose={close}
      onOpenProgress={
        pathname === PROGRESS
          ? undefined
          : () => {
              close();
              navigate(PROGRESS);
            }
      }
    />
  );
}
