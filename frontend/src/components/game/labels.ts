import type { TFunction } from "i18next";
import type { GameGoal, GameUnlock } from "@/types";
import { fmtDate } from "@/utils/format";

export const GRADE_KEYS = [
  "mozzo",
  "marinaio",
  "gabbiere",
  "nostromo",
  "capitano",
  "ammiraglio",
] as const;

export const ROMAN = ["I", "II", "III"];

/** Grade steps are numbered 0-17: six grades of three steps each. */
export function gradeName(t: TFunction, index: number): string {
  const key = GRADE_KEYS[Math.floor(index / 3)];
  return `${t(`game.grades.${key}`)} ${ROMAN[index % 3]}`;
}

export function fmtMetres(metres: number): string {
  return metres.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

export function goalText(t: TFunction, goal: GameGoal): string {
  return goal.kind === "count"
    ? t(`game.goal.count.${goal.skill}`, { count: goal.target })
    : t(`game.goal.score.${goal.skill}`, { metres: fmtMetres(goal.target_lost_m ?? 0) });
}

export function unlockText(t: TFunction, { id, tier }: GameUnlock): string {
  if (id === "grade") return t("game.unlock.grade", { grade: gradeName(t, tier) });
  if (id.startsWith("skill:")) {
    const skill = t(`game.skills.${id.split(":")[1]}`);
    return t("game.unlock.skill", { skill, level: tier });
  }
  // A met goal or a personal record, one per day: "goal:2026-08-01".
  const [kind, day] = id.split(":");
  if (day) return t(`game.unlock.${kind}`, { date: fmtDate(day) });
  return t(`game.medals.${id}`);
}
