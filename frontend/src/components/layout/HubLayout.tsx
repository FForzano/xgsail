import type { ReactNode } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SectionLayout, type SectionTab } from "@/components/layout/SectionLayout";
import { PullRefreshIndicator } from "@/components/layout/PullRefreshIndicator";
import { useIsPhone } from "@/hooks/useIsPhone";
import styles from "./HubLayout.module.css";

export interface HubEntry extends SectionTab {
  hint: string;
  tone: "primary" | "success" | "muted" | "brass";
}

function Row({ entry: { to, label, hint, icon: Icon, tone } }: { entry: HubEntry }) {
  return (
    <Link to={to} className={styles.row}>
      <span className={`${styles.icon} ${styles[tone]}`} aria-hidden="true">
        <Icon size={20} />
      </span>
      <span className={styles.text}>
        <span className={styles.label}>{label}</span>
        <span className={styles.hint}>{hint}</span>
      </span>
      <ChevronRight size={18} className={styles.chevron} aria-hidden="true" />
    </Link>
  );
}

/** A section with too many pages for a phone tab bar: tabs on desktop; on a
 * phone the section root is a settings-style list and each page links back. */
export function HubLayout({
  root,
  title,
  groups,
  header,
  footer,
}: {
  root: string;
  /** Names the section on the way back to it. */
  title: string;
  /** Entries in tab order, split into the phone list's blocks. */
  groups: HubEntry[][];
  header: ReactNode;
  footer?: ReactNode;
}) {
  const { pathname } = useLocation();
  const isPhone = useIsPhone();
  const entries = groups.flat();

  if (!isPhone) return <SectionLayout tabs={entries} />;

  const path = pathname.replace(/\/$/, "");
  return (
    <div className="sf-section">
      <PullRefreshIndicator />
      {path === root ? (
        <div className={styles.hub}>
          {header}
          {groups.map((group) => (
            <ul key={group[0]?.to} className={styles.group}>
              {group.map((entry) => (
                <li key={entry.to}>
                  <Row entry={entry} />
                </li>
              ))}
            </ul>
          ))}
          {footer}
        </div>
      ) : (
        <>
          {entries.some((e) => e.to === path) && (
            <Link to={root} className={styles.back} data-tour="profilo-tabs">
              <ChevronLeft size={20} aria-hidden="true" />
              {title}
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
