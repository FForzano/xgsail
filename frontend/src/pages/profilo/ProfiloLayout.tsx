import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Heart, Lock, Radio, Sailboat, User } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SectionLayout, type SectionTab } from "@/components/layout/SectionLayout";
import { PullRefreshIndicator } from "@/components/layout/PullRefreshIndicator";
import { GradeAvatar } from "@/components/game/GradeAvatar";
import { gradeName } from "@/components/game/labels";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import { useGamification } from "@/hooks/useGamification";
import { useIsPhone } from "@/hooks/useIsPhone";
import { useMe } from "@/hooks/useMe";
import { canShowSupportLinks } from "@/config/platform";
import styles from "./ProfiloLayout.module.css";

interface Entry extends SectionTab {
  key: "details" | "password" | "boats" | "devices" | "info";
  tone: "boats" | "devices" | "account" | "support";
}

function useEntries(): Entry[] {
  const { t } = useTranslation();
  const entry = (
    key: Entry["key"],
    path: string,
    icon: LucideIcon,
    tone: Entry["tone"],
  ): Entry => ({ key, to: `/profilo/${path}`, label: t(`profile.${key}`), icon, tone });

  return [
    { ...entry("details", "anagrafica", User, "account"), dataTour: "profilo-tabs" },
    entry("password", "password", Lock, "account"),
    entry("boats", "barche", Sailboat, "boats"),
    entry("devices", "devices", Radio, "devices"),
    // Store builds use the app stores' own donation systems instead.
    ...(canShowSupportLinks ? [entry("info", "info", Heart, "support")] : []),
  ];
}

const HUB_GROUPS: Entry["key"][][] = [
  ["boats", "devices"],
  ["details", "password", "info"],
];

function Who() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const me = useMe();
  const grade = useGamification().data?.grade;

  return (
    <header className={styles.who}>
      <GradeAvatar
        size={104}
        profileImage={me.data?.profile_image ?? null}
        firstName={user?.first_name}
        lastName={user?.last_name}
      />
      <h1 className={styles.name}>
        {[user?.first_name, user?.last_name].filter(Boolean).join(" ") || user?.email}
      </h1>
      {grade && (
        <Link to="/diario/progressi" className={styles.grade}>
          <strong>{gradeName(t, grade.index)}</strong>
          {grade.xp_next !== null && (
            <span>{t("profile.hub.toNext", { left: grade.xp_next - grade.xp })}</span>
          )}
        </Link>
      )}
    </header>
  );
}

function Row({ entry: { key, to, label, icon: Icon, tone } }: { entry: Entry }) {
  const { t } = useTranslation();
  return (
    <Link to={to} className={styles.row}>
      <span className={`${styles.icon} ${styles[tone]}`} aria-hidden="true">
        <Icon size={20} />
      </span>
      <span className={styles.text}>
        <span className={styles.label}>{label}</span>
        <span className={styles.hint}>{t(`profile.hub.${key}`)}</span>
      </span>
      <ChevronRight size={18} className={styles.chevron} aria-hidden="true" />
    </Link>
  );
}

/** The phone's profile home: who you are, then a settings-style list. */
function Hub({ entries }: { entries: Entry[] }) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className={styles.hub}>
      <Who />
      {HUB_GROUPS.map((keys) => (
        <ul key={keys[0]} className={styles.group}>
          {keys.flatMap((key) =>
            entries
              .filter((e) => e.key === key)
              .map((e) => (
                <li key={key}>
                  <Row entry={e} />
                </li>
              )),
          )}
        </ul>
      ))}
      <Button
        variant="danger"
        onClick={async () => {
          await logout();
          navigate("/login");
        }}
      >
        {t("auth.logout")}
      </Button>
    </div>
  );
}

/** Tabs on desktop (logout is in the navbar's avatar menu). On a phone, five
 * entries don't fit a tab bar: /profilo is a list and each page links back. */
export function ProfiloLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const isPhone = useIsPhone();
  const entries = useEntries();

  if (!isPhone) return <SectionLayout tabs={entries} />;

  const path = pathname.replace(/\/$/, "");
  return (
    <div className="sf-section">
      <PullRefreshIndicator />
      {path === "/profilo" ? (
        <Hub entries={entries} />
      ) : (
        <>
          {entries.some((e) => e.to === path) && (
            <Link to="/profilo" className={styles.back} data-tour="profilo-tabs">
              <ChevronLeft size={20} aria-hidden="true" />
              {t("nav.profilo")}
            </Link>
          )}
          <div className="sf-section__body">
            <Outlet />
          </div>
        </>
      )}
    </div>
  );
}
