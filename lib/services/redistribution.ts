import { buildHourGrid, totalWorkingHourCount } from "./hourGrid";
import { getDailyTarget, getHourlyTargets, replaceHourlyTargets } from "../csv/targets";
import { getHourlyActuals } from "../csv/actuals";
import { toMinutes } from "../utils";
import type { EntityType, HourlyTarget } from "../types";

/**
 * Splits `total` (rounded to the nearest whole unit) across `n` slots as evenly
 * as possible, with any remainder unit going to the soonest slots first — the
 * largest-remainder rule from PLAN.md §15.9, specialized for an even split
 * (every slot has an identical raw quotient, so remainder order is arbitrary
 * among the tied slots; we assign it to the earliest ones by convention).
 */
function evenSplit(total: number, n: number): number[] {
  if (n <= 0) return [];
  const rounded = Math.round(total);
  const base = Math.floor(rounded / n);
  const remainder = rounded - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < remainder ? 1 : 0));
}

export interface RedistributionSummary {
  totalWorkingHours: number;
  hoursElapsed: number;
  remainingHours: number;
  totalAchieved: number;
  remainingTarget: number;
  surplus: number;
  sumMismatch: boolean;
}

/**
 * Recomputes (and persists) the hourly target grid for one entity/day, per
 * PLAN.md §15.8. Safe to call any time — on page load, after an actual is
 * saved, or after the daily target/strategy changes.
 */
export async function recomputeHourlyTargets(
  entityType: EntityType,
  entityId: string,
  date: string,
  nowMinutes: number
): Promise<RedistributionSummary | null> {
  const daily = getDailyTarget(entityType, entityId, date);
  if (!daily) return null;

  const grid = buildHourGrid(entityType, entityId, date);
  const totalWorkingHours = totalWorkingHourCount(grid);
  const actuals = getHourlyActuals(entityType, entityId, date);
  const actualByHour = new Map(actuals.map((a) => [a.hour_start, a.actual_value]));

  let existing = getHourlyTargets(entityType, entityId, date);
  if (existing.length === 0) {
    // First touch of the day: create the baseline even grid.
    const baselineValues = evenSplit(daily.target_value, totalWorkingHours);
    let workingSlotIdx = 0;
    existing = grid.map((slot) => {
      const baseline = slot.is_break_hour ? 0 : baselineValues[workingSlotIdx++] ?? 0;
      return {
        hourly_target_id: `${entityId}-${date}-${slot.hour_start}`.replace(/[^A-Za-z0-9-]/g, ""),
        daily_target_id: daily.daily_target_id,
        entity_type: entityType,
        entity_id: entityId,
        target_date: date,
        hour_index: slot.hour_index,
        hour_start: slot.hour_start,
        hour_end: slot.hour_end,
        baseline_target: baseline,
        adjusted_target: baseline,
        is_break_hour: slot.is_break_hour,
        is_redistributed: false,
        redistribution_reason: "none",
        locked: false,
        updated_by: "SYSTEM",
        updated_at: new Date(0).toISOString(),
      } satisfies HourlyTarget;
    });
  }

  const elapsed = existing.filter((h) => !h.is_break_hour && (actualByHour.has(h.hour_start) || toMinutes(h.hour_end) <= nowMinutes));
  const elapsedSet = new Set(elapsed.map((h) => h.hour_start));
  const remaining = existing.filter((h) => !h.is_break_hour && !elapsedSet.has(h.hour_start));

  const totalAchieved = elapsed.reduce((sum, h) => sum + (actualByHour.get(h.hour_start) ?? 0), 0);
  const rawRemaining = daily.target_value - totalAchieved;
  const remainingTarget = Math.max(0, rawRemaining);
  const surplus = rawRemaining < 0 ? -rawRemaining : 0;

  let sumMismatch = false;
  let updatedRemaining: HourlyTarget[];

  if (daily.redistribution_strategy === "fixed") {
    updatedRemaining = remaining.map((h) => ({ ...h }));
  } else if (daily.redistribution_strategy === "manual") {
    const sum = remaining.reduce((s, h) => s + h.adjusted_target, 0);
    sumMismatch = remaining.length > 0 && Math.round(sum) !== Math.round(remainingTarget);
    updatedRemaining = remaining.map((h) => ({ ...h }));
  } else {
    // automatic (Even Redistribution — the only automatic_mode implemented so far)
    const values = evenSplit(remainingTarget, remaining.length);
    updatedRemaining = remaining.map((h, i) => {
      const adjusted = values[i] ?? 0;
      return {
        ...h,
        adjusted_target: adjusted,
        is_redistributed: adjusted !== h.baseline_target,
        redistribution_reason: (adjusted > h.baseline_target ? "shortfall" : adjusted < h.baseline_target ? "surplus" : "none") as HourlyTarget["redistribution_reason"],
        updated_by: "SYSTEM",
        updated_at: new Date().toISOString(),
      };
    });
  }

  const finalRows: HourlyTarget[] = existing.map((h) => {
    if (h.is_break_hour) return { ...h, locked: true };
    if (elapsedSet.has(h.hour_start)) return { ...h, locked: true };
    const updated = updatedRemaining.find((u) => u.hour_start === h.hour_start);
    return updated ?? h;
  });

  await replaceHourlyTargets(entityType, entityId, date, finalRows);

  return {
    totalWorkingHours,
    hoursElapsed: elapsed.length,
    remainingHours: remaining.length,
    totalAchieved,
    remainingTarget,
    surplus,
    sumMismatch,
  };
}
