import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Check, LogOut, Search, UserMinus, UserPlus } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Avatar } from "@/components/ui/Avatar";
import { UserPicker } from "@/components/common/UserPicker";
import { userLabel } from "@/utils/format";
import { smartSearch } from "@/utils/smartSearch";
import type { ClubMember, GroupMember, UUID } from "@/types";
import entitySearchStyles from "@/components/gruppi/entitySearch.module.css";

/** Roster shared by the club and group "members" tabs: pending filter,
 * search, member rows and the invite modal. Mutations and permissions stay
 * with the caller. */
export function MembersTable<M extends ClubMember | GroupMember>({
  members,
  manages,
  column,
  canApprove,
  onApprove,
  onRemove,
  inviting,
  onInvitingChange,
  invite,
}: {
  members: M[];
  /** Shows the invite toolbar and the per-row approve/remove actions. */
  manages: boolean;
  /** Optional column between the name and the actions. */
  column?: { header: string; cell: (member: M) => ReactNode };
  canApprove: (member: M) => boolean;
  onApprove: (userId: UUID) => void;
  onRemove: (userId: UUID) => void;
  inviting: boolean;
  onInvitingChange: (inviting: boolean) => void;
  invite: { mutate: (userId: UUID) => void; isPending: boolean };
}) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [pendingOnly, setPendingOnly] = useState(false);

  const pendingCount = members.filter((m) => m.status === "requested").length;
  const filtered = pendingOnly ? members.filter((m) => m.status === "requested") : members;
  const showSearch = members.length > 6;
  const visible: M[] = showSearch
    ? smartSearch(query, filtered, (m) => [userLabel(m.user)])
    : filtered;

  return (
    <>
      {manages && (
        <div className="sf-toolbar" style={{ justifyContent: "flex-end" }}>
          {pendingCount > 0 && (
            <Button
              variant={pendingOnly ? "primary" : "ghost"}
              className="sf-btn--sm"
              aria-pressed={pendingOnly}
              onClick={() => setPendingOnly((v) => !v)}
            >
              {t("gruppi.pendingOnly")} ({pendingCount})
            </Button>
          )}
          <Button
            variant="ghost"
            className="sf-btn--icon-sm"
            aria-label={t("gruppi.invite")}
            onClick={() => onInvitingChange(true)}
          >
            <UserPlus size={16} />
          </Button>
        </div>
      )}
      {showSearch && (
        <div className={entitySearchStyles.search} style={{ marginBottom: "0.75rem" }}>
          <Search size={16} className={entitySearchStyles.icon} />
          <input
            className={entitySearchStyles.input}
            type="search"
            placeholder={t("common.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}
      <div className="sf-tablewrap">
        <table className="sf-table">
          <thead>
            <tr>
              <th>{t("common.name")}</th>
              {column && <th>{column.header}</th>}
              {manages && <th />}
            </tr>
          </thead>
          <tbody>
            {visible.map((m) => (
              <tr key={m.user_id} className={m.status !== "active" ? "sf-row--pending" : undefined}>
                <td>
                  <div className="sf-crew-row">
                    <Avatar
                      size="sm"
                      profileImage={m.user?.profile_image}
                      firstName={m.user?.first_name}
                      lastName={m.user?.last_name}
                    />
                    <div>
                      <div>{userLabel(m.user)}</div>
                      {m.status !== "active" && (
                        <span className="sf-badge sf-badge--warning sf-badge--sm">{m.status}</span>
                      )}
                    </div>
                  </div>
                </td>
                {column && <td>{column.cell(m)}</td>}
                {manages && (
                  <td className="sf-row-actions">
                    {canApprove(m) && (
                      <Button
                        className="sf-btn--icon-sm"
                        aria-label={t("gruppi.approve")}
                        onClick={() => onApprove(m.user_id)}
                      >
                        <Check size={16} />
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      className="sf-btn--icon-sm"
                      aria-label={m.user_id === user?.id ? t("gruppi.leave") : t("common.remove")}
                      onClick={() => onRemove(m.user_id)}
                    >
                      {m.user_id === user?.id ? <LogOut size={16} /> : <UserMinus size={16} />}
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {inviting && (
        <Modal title={t("gruppi.invite")} onClose={() => onInvitingChange(false)}>
          <UserPicker
            busy={invite.isPending}
            pickLabel={t("gruppi.invite")}
            onPick={(u) => invite.mutate(u.id)}
          />
        </Modal>
      )}
    </>
  );
}
