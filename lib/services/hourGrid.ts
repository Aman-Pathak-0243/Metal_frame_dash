import { resolveWorkingHours, breaksForDate } from "../csv/config";
import { getSubstation } from "../csv/stations";
import { toMinutes } from "../utils";
import type { EntityType, HourSlot } from "../types";

function minutesToHHMM(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Resolves the owning station id for break lookups (substations inherit their parent station's breaks). */
function ownerStationId(entityType: EntityType, entityId: string): string {
  if (entityType === "station") return entityId;
  return getSubstation(entityId)?.station_id ?? entityId;
}

/**
 * Builds the day's hour-slot grid (Section 16.2 / 17.1): nominal working hours
 * split into 1-hour buckets, with any bucket that fully or partially overlaps
 * a configured break flagged is_break_hour = true and excluded downstream.
 */
export function buildHourGrid(entityType: EntityType, entityId: string, date: string): HourSlot[] {
  const wh = resolveWorkingHours(date);
  if (!wh) return [];
  const stationId = ownerStationId(entityType, entityId);
  const breaks = breaksForDate(stationId, date).map((b) => ({
    start: toMinutes(b.start_time),
    end: toMinutes(b.end_time),
    name: b.break_name,
  }));

  const startMin = toMinutes(wh.day_start_time);
  const endMin = toMinutes(wh.day_end_time);
  const slots: HourSlot[] = [];
  let idx = 0;
  for (let t = startMin; t < endMin; t += 60) {
    const slotEnd = Math.min(t + 60, endMin);
    const overlapping = breaks.find((b) => t < b.end && b.start < slotEnd);
    idx += 1;
    slots.push({
      hour_index: idx,
      hour_start: minutesToHHMM(t),
      hour_end: minutesToHHMM(slotEnd),
      is_break_hour: Boolean(overlapping),
      break_name: overlapping?.name,
    });
  }
  return slots;
}

export function totalWorkingHourCount(slots: HourSlot[]): number {
  return slots.filter((s) => !s.is_break_hour).length;
}
