import { readCsvRaw, writeCsvRaw, str, num } from "./core";
import { nextId, nowISO } from "../utils";
import type { HourlyActual, Manpower, EntityType } from "../types";

const ACTUAL_FILE = "hourly_actual.csv";
const ACTUAL_COLUMNS = [
  "hourly_actual_id",
  "entity_type",
  "entity_id",
  "actual_date",
  "hour_start",
  "hour_end",
  "actual_value",
  "remarks",
  "entered_by",
  "entered_at",
  "updated_by",
  "updated_at",
];

function rowToActual(r: Record<string, string>): HourlyActual {
  return {
    hourly_actual_id: r.hourly_actual_id,
    entity_type: r.entity_type as EntityType,
    entity_id: r.entity_id,
    actual_date: r.actual_date,
    hour_start: r.hour_start,
    hour_end: r.hour_end,
    actual_value: num(r.actual_value),
    remarks: r.remarks ?? "",
    entered_by: r.entered_by,
    entered_at: r.entered_at,
    updated_by: r.updated_by,
    updated_at: r.updated_at,
  };
}

function actualToRow(a: HourlyActual): Record<string, string> {
  return {
    hourly_actual_id: a.hourly_actual_id,
    entity_type: a.entity_type,
    entity_id: a.entity_id,
    actual_date: a.actual_date,
    hour_start: a.hour_start,
    hour_end: a.hour_end,
    actual_value: str(a.actual_value),
    remarks: a.remarks,
    entered_by: a.entered_by,
    entered_at: a.entered_at,
    updated_by: a.updated_by,
    updated_at: a.updated_at,
  };
}

export function getHourlyActuals(entityType: EntityType, entityId: string, date: string): HourlyActual[] {
  return readCsvRaw(ACTUAL_FILE)
    .map(rowToActual)
    .filter((a) => a.entity_type === entityType && a.entity_id === entityId && a.actual_date === date)
    .sort((a, b) => a.hour_start.localeCompare(b.hour_start));
}

export async function upsertHourlyActual(input: {
  entity_type: EntityType;
  entity_id: string;
  actual_date: string;
  hour_start: string;
  hour_end: string;
  actual_value: number;
  remarks?: string;
  user_id: string;
}): Promise<void> {
  if (input.actual_value < 0) throw new Error("Actual production cannot be negative.");
  const all = readCsvRaw(ACTUAL_FILE).map(rowToActual);
  const idx = all.findIndex(
    (a) =>
      a.entity_type === input.entity_type &&
      a.entity_id === input.entity_id &&
      a.actual_date === input.actual_date &&
      a.hour_start === input.hour_start
  );
  const now = nowISO();
  if (idx === -1) {
    all.push({
      hourly_actual_id: nextId("HA", all.map((a) => a.hourly_actual_id), 6),
      entity_type: input.entity_type,
      entity_id: input.entity_id,
      actual_date: input.actual_date,
      hour_start: input.hour_start,
      hour_end: input.hour_end,
      actual_value: input.actual_value,
      remarks: input.remarks ?? "",
      entered_by: input.user_id,
      entered_at: now,
      updated_by: input.user_id,
      updated_at: now,
    });
  } else {
    all[idx] = {
      ...all[idx],
      actual_value: input.actual_value,
      remarks: input.remarks ?? all[idx].remarks,
      updated_by: input.user_id,
      updated_at: now,
    };
  }
  await writeCsvRaw(ACTUAL_FILE, ACTUAL_COLUMNS, all.map(actualToRow));
}

// ---- Manpower ----

const MANPOWER_FILE = "manpower.csv";
const MANPOWER_COLUMNS = [
  "manpower_id",
  "entity_type",
  "entity_id",
  "manpower_date",
  "hour_start",
  "hour_end",
  "headcount_present",
  "headcount_planned",
  "entered_by",
  "entered_at",
];

function rowToManpower(r: Record<string, string>): Manpower {
  return {
    manpower_id: r.manpower_id,
    entity_type: r.entity_type as EntityType,
    entity_id: r.entity_id,
    manpower_date: r.manpower_date,
    hour_start: r.hour_start,
    hour_end: r.hour_end,
    headcount_present: num(r.headcount_present),
    headcount_planned: num(r.headcount_planned),
    entered_by: r.entered_by,
    entered_at: r.entered_at,
  };
}

function manpowerToRow(m: Manpower): Record<string, string> {
  return {
    manpower_id: m.manpower_id,
    entity_type: m.entity_type,
    entity_id: m.entity_id,
    manpower_date: m.manpower_date,
    hour_start: m.hour_start,
    hour_end: m.hour_end,
    headcount_present: str(m.headcount_present),
    headcount_planned: str(m.headcount_planned),
    entered_by: m.entered_by,
    entered_at: m.entered_at,
  };
}

export function getManpower(entityType: EntityType, entityId: string, date: string): Manpower[] {
  return readCsvRaw(MANPOWER_FILE)
    .map(rowToManpower)
    .filter((m) => m.entity_type === entityType && m.entity_id === entityId && m.manpower_date === date)
    .sort((a, b) => a.hour_start.localeCompare(b.hour_start));
}

export async function upsertManpower(input: {
  entity_type: EntityType;
  entity_id: string;
  manpower_date: string;
  hour_start: string;
  hour_end: string;
  headcount_present: number;
  headcount_planned: number;
  user_id: string;
}): Promise<void> {
  if (input.headcount_present < 0 || input.headcount_planned < 0) {
    throw new Error("Headcount cannot be negative.");
  }
  const all = readCsvRaw(MANPOWER_FILE).map(rowToManpower);
  const idx = all.findIndex(
    (m) =>
      m.entity_type === input.entity_type &&
      m.entity_id === input.entity_id &&
      m.manpower_date === input.manpower_date &&
      m.hour_start === input.hour_start
  );
  const now = nowISO();
  if (idx === -1) {
    all.push({
      manpower_id: nextId("MP", all.map((m) => m.manpower_id), 6),
      entity_type: input.entity_type,
      entity_id: input.entity_id,
      manpower_date: input.manpower_date,
      hour_start: input.hour_start,
      hour_end: input.hour_end,
      headcount_present: input.headcount_present,
      headcount_planned: input.headcount_planned,
      entered_by: input.user_id,
      entered_at: now,
    });
  } else {
    all[idx] = {
      ...all[idx],
      headcount_present: input.headcount_present,
      headcount_planned: input.headcount_planned,
      entered_by: input.user_id,
      entered_at: now,
    };
  }
  await writeCsvRaw(MANPOWER_FILE, MANPOWER_COLUMNS, all.map(manpowerToRow));
}
