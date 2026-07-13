import { readCsvRaw, writeCsvRaw, str, bool, num } from "./core";
import { nextId } from "../utils";
import type { WorkingHours, BreakConfig, TargetUpdateWindowSetting, SettingRow } from "../types";

// ---- Working Hours ----

const WORKING_HOURS_FILE = "working_hours.csv";
const WORKING_HOURS_COLUMNS = ["working_hours_id", "day_of_week", "day_start_time", "day_end_time", "is_active"];

function rowToWorkingHours(r: Record<string, string>): WorkingHours {
  return {
    working_hours_id: r.working_hours_id,
    day_of_week: r.day_of_week as WorkingHours["day_of_week"],
    day_start_time: r.day_start_time,
    day_end_time: r.day_end_time,
    is_active: bool(r.is_active),
  };
}

function workingHoursToRow(w: WorkingHours): Record<string, string> {
  return {
    working_hours_id: w.working_hours_id,
    day_of_week: w.day_of_week,
    day_start_time: w.day_start_time,
    day_end_time: w.day_end_time,
    is_active: str(w.is_active),
  };
}

export function listWorkingHours(): WorkingHours[] {
  return readCsvRaw(WORKING_HOURS_FILE).map(rowToWorkingHours).filter((w) => w.is_active);
}

/** Resolves the effective working-hours row for a given date (day-of-week match, falling back to ALL). */
export function resolveWorkingHours(date: string): WorkingHours | undefined {
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(date + "T00:00:00").getDay()];
  const all = listWorkingHours();
  return all.find((w) => w.day_of_week === dow) ?? all.find((w) => w.day_of_week === "ALL");
}

export async function setWorkingHours(input: {
  day_of_week: WorkingHours["day_of_week"];
  day_start_time: string;
  day_end_time: string;
}): Promise<void> {
  const all = readCsvRaw(WORKING_HOURS_FILE).map(rowToWorkingHours);
  const idx = all.findIndex((w) => w.day_of_week === input.day_of_week && w.is_active);
  if (idx === -1) {
    all.push({
      working_hours_id: nextId("WH", all.map((w) => w.working_hours_id)),
      day_of_week: input.day_of_week,
      day_start_time: input.day_start_time,
      day_end_time: input.day_end_time,
      is_active: true,
    });
  } else {
    all[idx] = { ...all[idx], day_start_time: input.day_start_time, day_end_time: input.day_end_time };
  }
  await writeCsvRaw(WORKING_HOURS_FILE, WORKING_HOURS_COLUMNS, all.map(workingHoursToRow));
}

// ---- Breaks ----

const BREAK_FILE = "breaks.csv";
const BREAK_COLUMNS = [
  "break_id",
  "station_id",
  "break_type",
  "break_name",
  "start_time",
  "end_time",
  "recurrence_type",
  "recurrence_days",
  "specific_date",
  "is_active",
];

function rowToBreak(r: Record<string, string>): BreakConfig {
  return {
    break_id: r.break_id,
    station_id: r.station_id ?? "",
    break_type: r.break_type as BreakConfig["break_type"],
    break_name: r.break_name,
    start_time: r.start_time,
    end_time: r.end_time,
    recurrence_type: r.recurrence_type as BreakConfig["recurrence_type"],
    recurrence_days: r.recurrence_days ?? "",
    specific_date: r.specific_date ?? "",
    is_active: bool(r.is_active),
  };
}

function breakToRow(b: BreakConfig): Record<string, string> {
  return {
    break_id: b.break_id,
    station_id: b.station_id,
    break_type: b.break_type,
    break_name: b.break_name,
    start_time: b.start_time,
    end_time: b.end_time,
    recurrence_type: b.recurrence_type,
    recurrence_days: b.recurrence_days,
    specific_date: b.specific_date,
    is_active: str(b.is_active),
  };
}

export function listBreaks(): BreakConfig[] {
  return readCsvRaw(BREAK_FILE).map(rowToBreak).filter((b) => b.is_active);
}

/** Active breaks applying to a station (factory-wide + station-specific) on a given date. */
export function breaksForDate(stationId: string, date: string): BreakConfig[] {
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(date + "T00:00:00").getDay()];
  return listBreaks().filter((b) => {
    if (b.station_id && b.station_id !== stationId) return false;
    if (b.recurrence_type === "daily") return true;
    if (b.recurrence_type === "specific_date") return b.specific_date === date;
    if (b.recurrence_type === "weekly_days") return b.recurrence_days.split(",").includes(dow);
    return false;
  });
}

export async function createBreak(input: Omit<BreakConfig, "break_id" | "is_active">): Promise<void> {
  if (input.end_time <= input.start_time) throw new Error("Break end time must be after start time.");
  const all = readCsvRaw(BREAK_FILE).map(rowToBreak);
  const overlap = all.some(
    (b) =>
      b.is_active &&
      b.station_id === input.station_id &&
      !(input.end_time <= b.start_time || input.start_time >= b.end_time)
  );
  if (overlap) throw new Error("This break overlaps an existing break in the same scope.");
  all.push({ ...input, break_id: nextId("BRK", all.map((b) => b.break_id)), is_active: true });
  await writeCsvRaw(BREAK_FILE, BREAK_COLUMNS, all.map(breakToRow));
}

export async function deleteBreak(breakId: string): Promise<void> {
  const all = readCsvRaw(BREAK_FILE).map(rowToBreak);
  const idx = all.findIndex((b) => b.break_id === breakId);
  if (idx === -1) return;
  all[idx] = { ...all[idx], is_active: false };
  await writeCsvRaw(BREAK_FILE, BREAK_COLUMNS, all.map(breakToRow));
}

// ---- Target Update Window ----

const WINDOW_FILE = "target_update_window_settings.csv";
const WINDOW_COLUMNS = [
  "window_setting_id",
  "scope_type",
  "station_id",
  "is_restriction_enabled",
  "window_start_offset_minutes",
  "window_duration_minutes",
  "grace_period_minutes",
  "is_active",
];

function rowToWindow(r: Record<string, string>): TargetUpdateWindowSetting {
  return {
    window_setting_id: r.window_setting_id,
    scope_type: r.scope_type as TargetUpdateWindowSetting["scope_type"],
    station_id: r.station_id ?? "",
    is_restriction_enabled: bool(r.is_restriction_enabled),
    window_start_offset_minutes: num(r.window_start_offset_minutes),
    window_duration_minutes: num(r.window_duration_minutes, 15),
    grace_period_minutes: num(r.grace_period_minutes),
    is_active: bool(r.is_active),
  };
}

function windowToRow(w: TargetUpdateWindowSetting): Record<string, string> {
  return {
    window_setting_id: w.window_setting_id,
    scope_type: w.scope_type,
    station_id: w.station_id,
    is_restriction_enabled: str(w.is_restriction_enabled),
    window_start_offset_minutes: str(w.window_start_offset_minutes),
    window_duration_minutes: str(w.window_duration_minutes),
    grace_period_minutes: str(w.grace_period_minutes),
    is_active: str(w.is_active),
  };
}

/** Station override if present, else the global row. */
export function resolveTargetWindow(stationId: string): TargetUpdateWindowSetting {
  const all = readCsvRaw(WINDOW_FILE).map(rowToWindow).filter((w) => w.is_active);
  return (
    all.find((w) => w.scope_type === "station" && w.station_id === stationId) ??
    all.find((w) => w.scope_type === "global") ?? {
      window_setting_id: "TUW-000",
      scope_type: "global",
      station_id: "",
      is_restriction_enabled: false,
      window_start_offset_minutes: 0,
      window_duration_minutes: 15,
      grace_period_minutes: 0,
      is_active: true,
    }
  );
}

export async function setGlobalTargetWindow(input: {
  is_restriction_enabled: boolean;
  window_duration_minutes: number;
  grace_period_minutes: number;
}): Promise<void> {
  const all = readCsvRaw(WINDOW_FILE).map(rowToWindow);
  const idx = all.findIndex((w) => w.scope_type === "global" && w.is_active);
  if (idx === -1) {
    all.push({
      window_setting_id: nextId("TUW", all.map((w) => w.window_setting_id)),
      scope_type: "global",
      station_id: "",
      is_restriction_enabled: input.is_restriction_enabled,
      window_start_offset_minutes: 0,
      window_duration_minutes: input.window_duration_minutes,
      grace_period_minutes: input.grace_period_minutes,
      is_active: true,
    });
  } else {
    all[idx] = {
      ...all[idx],
      is_restriction_enabled: input.is_restriction_enabled,
      window_duration_minutes: input.window_duration_minutes,
      grace_period_minutes: input.grace_period_minutes,
    };
  }
  await writeCsvRaw(WINDOW_FILE, WINDOW_COLUMNS, all.map(windowToRow));
}

/** Inclusive start, exclusive end — matches PLAN.md §15.5 / §16.4 convention. */
export function isWithinTargetWindow(
  hourStartMinutes: number,
  nowMinutes: number,
  window: TargetUpdateWindowSetting
): boolean {
  if (!window.is_restriction_enabled) return true;
  const open = hourStartMinutes + window.window_start_offset_minutes;
  const close = open + window.window_duration_minutes + window.grace_period_minutes;
  return nowMinutes >= open && nowMinutes < close;
}

// ---- Settings ----

const SETTINGS_FILE = "settings.csv";
const SETTINGS_COLUMNS = ["setting_key", "setting_value", "setting_type", "category", "description"];

function rowToSetting(r: Record<string, string>): SettingRow {
  return {
    setting_key: r.setting_key,
    setting_value: r.setting_value,
    setting_type: r.setting_type as SettingRow["setting_type"],
    category: r.category ?? "",
    description: r.description ?? "",
  };
}

export function getSetting(key: string, fallback = ""): string {
  const row = readCsvRaw(SETTINGS_FILE).map(rowToSetting).find((s) => s.setting_key === key);
  return row?.setting_value ?? fallback;
}

export function listSettings(): SettingRow[] {
  return readCsvRaw(SETTINGS_FILE).map(rowToSetting);
}

export async function setSetting(key: string, value: string): Promise<void> {
  const all = readCsvRaw(SETTINGS_FILE).map(rowToSetting);
  const idx = all.findIndex((s) => s.setting_key === key);
  if (idx === -1) throw new Error(`Unknown setting "${key}".`);
  all[idx] = { ...all[idx], setting_value: value };
  await writeCsvRaw(SETTINGS_FILE, SETTINGS_COLUMNS, all.map((s) => ({ ...s })));
}
