/** Starting tables per boat class: control names and wind bands only. The
 * values are the sailor's own — tuning guides belong to sailmakers and class
 * associations. Labels live in i18n under `rig.controls`. */

export interface RigTemplate {
  id: string;
  /** Matched against the boat class name; the first hit wins. */
  match: RegExp;
  controls: string[];
}

export const DEFAULT_BANDS = [
  { from: 0, to: 6 },
  { from: 6, to: 10 },
  { from: 10, to: 14 },
  { from: 14, to: 18 },
  { from: 18, to: null },
];

const SKIFF = [
  "capShrouds", "lowers", "mastRake", "vang", "cunningham", "outhaul", "jibTack", "jibLead",
];
const TWO_CREW = [
  "shrouds", "mastRake", "chocks", "spreaderLength", "spreaderDeflection", "vang",
  "cunningham", "outhaul", "jibSheet", "jibCunningham", "centreboard",
];
const BEACH_CAT = [
  "rigTension", "mastRake", "diamonds", "spreaderRake", "mastRotation", "downhaul",
  "outhaul", "traveller", "battens", "jibLead", "jibTension",
];

export const RIG_TEMPLATES: RigTemplate[] = [
  { id: "ilca", match: /^ILCA/i,
    controls: ["vang", "cunningham", "outhaul", "mainsheet", "traveller", "daggerboard"] },
  { id: "470", match: /^470/, controls: TWO_CREW },
  { id: "420", match: /^C?420/, controls: TWO_CREW },
  { id: "49er", match: /^49er/i, controls: SKIFF },
  { id: "29er", match: /^29er/i, controls: SKIFF },
  { id: "nacra17", match: /^Nacra 17/i,
    controls: [...BEACH_CAT, "daggerboards", "rudderRake"] },
  { id: "cat", match: /^(Tornado|F1[68]|Formula 18|F20|Nacra)/i,
    controls: [...BEACH_CAT, "daggerboards"] },
  { id: "beachcat", match: /^(Hobie (?!405)|Dart)/i, controls: BEACH_CAT },
];

export const GENERIC_TEMPLATE: RigTemplate = {
  id: "generic",
  match: /(?!)/,
  controls: ["shrouds", "mastRake", "vang", "cunningham", "outhaul", "traveller", "jibLead"],
};

export function templateFor(className: string | null | undefined): RigTemplate {
  return RIG_TEMPLATES.find((t) => t.match.test(className ?? "")) ?? GENERIC_TEMPLATE;
}
