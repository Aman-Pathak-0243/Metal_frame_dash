import { readCsvRaw, writeCsvRaw, str, bool, num } from "./core";
import { nextId, nowISO } from "../utils";
import type { DailyTarget, HourlyTarget, EntityType } from "../types";

const DAILY_FILE = "daily_targets.csv";
const DAILY_COLUMNS = [
  "daily_target_id",
  "entity_type",
  "entity_id",
  "target_date",
  "target_value",
  "redistribution_strategy",
  "automatic_mode",
  "is_locked",
  "created_by",
  "created_at",
  "updated_by",
  "updated_at",
];

const HOURLY_FILE = "hourly_targets.csv";
const HOURLY_COLUMNS = [
  "hourly_target_id",
  "daily_target_id",
  "entity_type",
  "entity_id",
  "target_date",
  "hour_index",
  "hour_start",
  "hour_end",
  "baseline_target",
  "adjusted_target",
  "is_break_hour",
  "is_redistributed",
  "redistribution_reason",
  "locked",
  "updated_by",
  "updated_at",
];

function rowToDaily(r: Record<string, string>): DailyTarget {
  return {
    daily_target_id: r.daily_target_id,
    entity_type: r.entity_type as EntityType,
    entity_id: r.entity_id,
    target_date: r.target_date,
    target_value: num(r.target_value),
    redistribution_strategy: r.redistribution_strategy as DailyTarget["redistribution_strategy"],
    automatic_mode: (r.automatic_mode || "even") as DailyTarget["automatic_mode"],
    is_locked: bool(r.is_locked),
    created_by: r.created_by,
    created_at: r.created_at,
    updated_by: r.updated_by,
    updated_at: r.updated_at,
  };
}

function dailyToRow(d: DailyTarget): Record<string, string> {
  return {
    daily_target_id: d.daily_target_id,
    entity_type: d.entity_type,
    entity_id: d.entity_id,
    target_date: d.target_date,
    target_value: str(d.target_value),
    redistribution_strategy: d.redistribution_strategy,
    automatic_mode: d.automatic_mode,
    is_locked: str(d.is_locked),
    created_by: d.created_by,
    created_at: d.created_at,
    updated_by: d.updated_by,
    updated_at: d.updated_at,
  };
}

export function getDailyTarget(entityType: EntityType, entityId: string, date: string): DailyTarget | undefined {
  return readCsvRaw(DAILY_FILE)
    .map(rowToDaily)
    .find((d) => d.entity_type === entityType && d.entity_id === entityId && d.target_date === date);
}

export async function setDailyTarget(input: {
  entity_type: EntityType;
  entity_id: string;
  target_date: string;
  target_value: number;
  redistribution_strategy: DailyTarget["redistribution_strategy"];
  automatic_mode: DailyTarget["automatic_mode"];
  user_id: string;
}): Promise<DailyTarget> {
  if (input.target_value < 0) throw new Error("Target cannot be negative.");
  const all = readCsvRaw(DAILY_FILE).map(rowToDaily);
  const idx = all.findIndex(
    (d) => d.entity_type === input.entity_type && d.entity_id === input.entity_id && d.target_date === input.target_date
  );
  const now = nowISO();
  let row: DailyTarget;
  if (idx === -1) {
    row = {
      daily_target_id: nextId("DT", all.map((d) => d.daily_target_id), 6),
      entity_type: input.entity_type,
      entity_id: input.entity_id,
      target_date: input.target_date,
      target_value: input.target_value,
      redistribution_strategy: input.redistribution_strategy,
      automatic_mode: input.automatic_mode,
      is_locked: false,
      created_by: input.user_id,
      created_at: now,
      updated_by: input.user_id,
      updated_at: now,
    };
    all.push(row);
  } else {
    if (all[idx].is_locked) throw new Error("Today's target is locked and cannot be edited.");
    row = {
      ...all[idx],
      target_value: input.target_value,
      redistribution_strategy: input.redistribution_strategy,
      automatic_mode: input.automatic_mode,
      updated_by: input.user_id,
      updated_at: now,
    };
    all[idx] = row;
  }
  await writeCsvRaw(DAILY_FILE, DAILY_COLUMNS, all.map(dailyToRow));
  return row;
}

// ---- Hourly targets ----

function rowToHourly(r: Record<string, string>): HourlyTarget {
  return {
    hourly_target_id: r.hourly_target_id,
    daily_target_id: r.daily_target_id,
    entity_type: r.entity_type as EntityType,
    entity_id: r.entity_id,
    target_date: r.target_date,
    hour_index: num(r.hour_index),
    hour_start: r.hour_start,
    hour_end: r.hour_end,
    baseline_target: num(r.baseline_target),
    adjusted_target: num(r.adjusted_target),
    is_break_hour: bool(r.is_break_hour),
    is_redistributed: bool(r.is_redistributed),
    redistribution_reason: r.redistribution_reason as HourlyTarget["redistribution_reason"],
    locked: bool(r.locked),
    updated_by: r.updated_by,
    updated_at: r.updated_at,
  };
}

function hourlyToRow(h: HourlyTarget): Record<string, string> {
  return {
    hourly_target_id: h.hourly_target_id,
    daily_target_id: h.daily_target_id,
    entity_type: h.entity_type,
    entity_id: h.entity_id,
    target_date: h.target_date,
    hour_index: str(h.hour_index),
    hour_start: h.hour_start,
    hour_end: h.hour_end,
    baseline_target: str(h.baseline_target),
    adjusted_target: str(h.adjusted_target),
    is_break_hour: str(h.is_break_hour),
    is_redistributed: str(h.is_redistributed),
    redistribution_reason: h.redistribution_reason,
    locked: str(h.locked),
    updated_by: h.updated_by,
    updated_at: h.updated_at,
  };
}

export function getHourlyTargets(entityType: EntityType, entityId: string, date: string): HourlyTarget[] {
  return readCsvRaw(HOURLY_FILE)
    .map(rowToHourly)
    .filter((h) => h.entity_type === entityType && h.entity_id === entityId && h.target_date === date)
    .sort((a, b) => a.hour_index - b.hour_index);
}

export async function replaceHourlyTargets(
  entityType: EntityType,
  entityId: string,
  date: string,
  rows: HourlyTarget[]
): Promise<void> {
  const all = readCsvRaw(HOURLY_FILE).map(rowToHourly);
  const rest = all.filter((h) => !(h.entity_type === entityType && h.entity_id === entityId && h.target_date === date));
  await writeCsvRaw(HOURLY_FILE, HOURLY_COLUMNS, [...rest, ...rows].map(hourlyToRow));
}

export async function manualOverrideHourlyTarget(
  entityType: EntityType,
  entityId: string,
  date: string,
  hourStart: string,
  newValue: number,
  userId: string,
  isAdminOverride = false
): Promise<void> {
  const all = readCsvRaw(HOURLY_FILE).map(rowToHourly);
  const idx = all.findIndex(
    (h) => h.entity_type === entityType && h.entity_id === entityId && h.target_date === date && h.hour_start === hourStart
  );
  if (idx === -1) throw new Error("Hour not found.");
  if (all[idx].locked && !isAdminOverride) throw new Error("This hour is locked.");
  all[idx] = {
    ...all[idx],
    adjusted_target: newValue,
    is_redistributed: newValue !== all[idx].baseline_target,
    redistribution_reason: "manual_override",
    updated_by: userId,
    updated_at: nowISO(),
  };
  await writeCsvRaw(HOURLY_FILE, HOURLY_COLUMNS, all.map(hourlyToRow));
}
