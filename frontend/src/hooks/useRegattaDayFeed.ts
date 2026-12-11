import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { regattasService, raceKeys } from "@/services/races";
import type { useDiaryFeed } from "@/hooks/useDiaryFeed";
import type { EventItem, MyRegattaDay } from "@/types";

type Feed = ReturnType<typeof useDiaryFeed>;

export type DiaryItem =
  | EventItem
  | { kind: "regattaDay"; id: string; date: string | null; day: MyRegattaDay };

/** One card per recorded race day replaces both the plain outing it was
 * recorded as and the regatta's own poster card. */
function merge(items: EventItem[], days: MyRegattaDay[]): DiaryItem[] {
  const outings = new Set(
    days.flatMap((d) => [d.session.activity_id, ...d.others.map((o) => o.activity_id)]),
  );
  const regattas = new Set(days.map((d) => d.regatta.id));
  const rest = items.filter((i) =>
    i.kind === "activity" ? !outings.has(i.id) : !regattas.has(i.id),
  );
  const cards: DiaryItem[] = days.map((day) => ({
    kind: "regattaDay",
    id: day.race_day_id,
    date: day.session.started_at ?? day.date,
    day,
  }));
  const time = (i: DiaryItem) => new Date(i.date ?? 0).getTime();
  return [...rest, ...cards].sort((a, b) => time(b) - time(a));
}

export function useRegattaDayFeed(feed: Feed) {
  const days = useQuery({ queryKey: raceKeys.myDays, queryFn: regattasService.myDays });
  const items = useMemo(() => merge(feed.items, days.data ?? []), [feed.items, days.data]);
  return {
    ...feed,
    items,
    isLoading: feed.isLoading || days.isLoading,
    isError: feed.isError || days.isError,
    refetch: () => {
      feed.refetch();
      void days.refetch();
    },
  };
}
