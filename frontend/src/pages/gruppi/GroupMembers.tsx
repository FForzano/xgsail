import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { groupsService, groupKeys } from "@/services/groups";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/useToast";
import { MembersTable } from "@/components/gruppi/MembersTable";
import { useGroupContext } from "./GroupDetailLayout";
import type { GroupRole, UUID } from "@/types";

export function GroupMembers() {
  const { groupId, group, isOwner, manages } = useGroupContext();
  const { t } = useTranslation();
  const { user, refreshCaps } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [inviting, setInviting] = useState(false);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: groupKeys.all });
  };

  const invite = useMutation({
    mutationFn: (userId: UUID) => groupsService.addMember(groupId, { user_id: userId }),
    onSuccess: async () => {
      setInviting(false);
      notify(t("gruppi.joinRequested"), "success");
      await invalidate();
    },
    onError: () => notify(t("errors.generic"), "error"),
  });
  const setRole = useMutation({
    mutationFn: ({ userId, role }: { userId: UUID; role: GroupRole }) =>
      groupsService.updateMember(groupId, userId, { role }),
    onSuccess: invalidate,
    onError: () => notify(t("errors.generic"), "error"),
  });
  const approve = useMutation({
    mutationFn: (userId: UUID) => groupsService.updateMember(groupId, userId, { status: "active" }),
    onSuccess: invalidate,
  });
  const removeMember = useMutation({
    mutationFn: (userId: UUID) => groupsService.removeMember(groupId, userId),
    onSuccess: async () => {
      await invalidate();
      await refreshCaps();
    },
  });

  if (!group.members) return null;

  return (
    <MembersTable
      members={group.members}
      manages={manages}
      column={{
        header: t("common.role"),
        cell: (m) =>
          isOwner && m.status === "active" && m.user_id !== user?.id ? (
            <select
              className="sf-field__input sf-select sf-select--sm"
              aria-label={t("common.role")}
              value={m.role}
              onChange={(e) => setRole.mutate({ userId: m.user_id, role: e.target.value as GroupRole })}
            >
              {(["owner", "admin", "member"] as GroupRole[]).map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          ) : (
            m.role
          ),
      }}
      canApprove={(m) => m.status === "requested"}
      onApprove={approve.mutate}
      onRemove={removeMember.mutate}
      inviting={inviting}
      onInvitingChange={setInviting}
      invite={invite}
    />
  );
}
