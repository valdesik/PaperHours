export type RoundingRule = "none" | "5min" | "15min" | "30min" | "1hour";

export function loadRoundingRule(): RoundingRule {
  return (localStorage.getItem("roundingRule") as RoundingRule) || "none";
}

export function saveRoundingRule(rule: RoundingRule) {
  localStorage.setItem("roundingRule", rule);
}

const INCREMENTS: Record<RoundingRule, number> = {
  none: 0,
  "5min": 5 / 60,
  "15min": 15 / 60,
  "30min": 30 / 60,
  "1hour": 1,
};

/** Round hours according to the configured rule (for export only) */
export function roundHours(hours: number, rule?: RoundingRule): number {
  const r = rule ?? loadRoundingRule();
  if (r === "none") return hours;
  const increment = INCREMENTS[r];
  return Math.ceil(hours / increment) * increment;
}
