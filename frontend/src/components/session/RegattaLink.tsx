import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronRight, Flag } from "lucide-react";
import { sessionsService } from "@/services/sessions";
import { raceKeys } from "@/services/races";
import { useAuth } from "@/hooks/useAuth";
import { isDemoId } from "@/demo";
import { regattaDayLabel } from "@/utils/regattaDay";
import type { UUID } from "@/types";
import styles from "./RegattaLink.module.css";

/** On a track sailed at a regatta, the way on to the whole event. */
export function RegattaLink({ sessionId }: { sessionId: UUID }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: [...raceKeys.regattas, "session", sessionId],
    queryFn: () => sessionsService.regatta(sessionId),
    enabled: !!user && !isDemoId(sessionId),
  });
  if (!data) return null;
  return (
    <Link to={`/diario/regate/regatta/${data.id}`} className={styles.link}>
      <Flag size={18} aria-hidden="true" />
      <span className={styles.text}>
        <strong>{data.name}</strong>
        <span className={styles.day}>{regattaDayLabel(t, data)}</span>
      </span>
      <span className={styles.open}>{t("diario.regattaDay.open")}</span>
      <ChevronRight size={18} aria-hidden="true" />
    </Link>
  );
}
