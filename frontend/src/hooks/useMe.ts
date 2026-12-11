import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { usersService, userKeys } from "@/services/users";

/** The signed-in user's record: the capabilities payload has no image URL. */
export function useMe() {
  const { user } = useAuth();
  return useQuery({ queryKey: userKeys.me, queryFn: usersService.me, enabled: !!user });
}
