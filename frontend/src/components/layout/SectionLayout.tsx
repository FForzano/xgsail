import { NavLink, Outlet, matchPath, useLocation } from "react-router-dom";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { PullRefreshIndicator } from "@/components/layout/PullRefreshIndicator";

export interface SectionTab {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  /** Small count pill on the tab (e.g. pending join requests) — omitted
   * when 0/undefined. */
  badge?: number;
  /** `data-tour` anchor for the guided-tour "here are the section's tabs"
   * step (see onboarding/tours.ts) — set on one tab per section, enough to
   * anchor the step. */
  dataTour?: string;
}

/** Up to three entries share the width; more become a scrolling icon strip. */
const MAX_SEGMENTS = 3;

function Tabs({ tabs, sticky }: { tabs: SectionTab[]; sticky: boolean }) {
  const { pathname } = useLocation();
  const track = useRef<HTMLDivElement>(null);
  const matches = (tab: SectionTab) => !!matchPath({ path: tab.to, end: !!tab.end }, pathname);
  const active = tabs.findIndex(matches);
  const segmented = tabs.length <= MAX_SEGMENTS;

  // Brings the current entry into view, so nobody has to scroll to find it.
  useEffect(() => {
    const strip = track.current;
    const item = strip?.querySelector<HTMLElement>(".active");
    if (!strip || !item) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.scrollTo({
      left: item.offsetLeft - (strip.clientWidth - item.clientWidth) / 2,
      behavior: calm ? "auto" : "smooth",
    });
  }, [active, tabs.length]);

  const variant = `sf-tabs--${segmented ? "segmented" : "strip"}`;

  return (
    <nav
      className={`sf-tabs ${variant}${sticky ? "" : " sf-tabs--static"}`}
      aria-label="Section"
    >
      <div
        ref={track}
        className="sf-tabs__track"
        style={{ "--sf-tab-count": tabs.length, "--sf-tab-active": active } as CSSProperties}
      >
        {segmented && active >= 0 && <span className="sf-tabs__thumb" aria-hidden="true" />}
        {tabs.map(({ to, end, label, icon: Icon, badge, dataTour }) => (
          <NavLink key={to} to={to} end={end} data-tour={dataTour} className="sf-tab">
            <span className="sf-tab__icon" aria-hidden="true">
              <Icon size={segmented ? 20 : 22} strokeWidth={1.8} />
            </span>
            {label}
            {!!badge && <span className="sf-tab__badge">{badge}</span>}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

/** Macro-section layout: sub-page tabs (real routes, not UI tabs) + outlet.
 * `header` renders below the tabs, above the outlet, on every sub-page of
 * the section (used by Gruppi for the shared invites/discovery strip) —
 * the tabs come first so they're the first scrollable element and can
 * stick to the top immediately (see `.sf-tabs` in global.css), rather than
 * a variable-height header transiting under a device notch/status bar
 * while it scrolls out of view. */
export function SectionLayout({
  tabs,
  header,
  context,
  sticky = true,
}: {
  tabs: SectionTab[];
  header?: ReactNode;
  /** Forwarded to the internal `<Outlet>` — read by child routes via
   * `useOutletContext()` (e.g. club sub-pages reading clubId/permissions
   * from `ClubDetailLayout`). */
  context?: unknown;
  /** Set false for a SectionLayout nested inside another one (e.g. club
   * sub-tabs inside Gruppi/Circoli) — only the outermost tab bar should
   * pin to the viewport top on mobile. */
  sticky?: boolean;
}) {
  return (
    <div className="sf-section">
      <Tabs tabs={tabs} sticky={sticky} />
      {/* Only the outermost SectionLayout shows the indicator — a nested one
          (e.g. club sub-tabs inside Gruppi/Circoli) would otherwise stack a
          second copy right below the first. */}
      {sticky && <PullRefreshIndicator />}
      {header}
      <div className="sf-section__body">
        <Outlet context={context} />
      </div>
    </div>
  );
}
