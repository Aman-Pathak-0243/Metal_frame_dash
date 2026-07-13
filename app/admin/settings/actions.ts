"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { logAudit } from "@/lib/csv/audit";
import {
  listWorkingHours,
  setWorkingHours,
  createBreak,
  deleteBreak,
  resolveTargetWindow,
  setGlobalTargetWindow,
  getSetting,
  setSetting,
} from "@/lib/csv/config";
import type { BreakType } from "@/lib/types";

const SETTINGS_PATH = "/admin/settings";

export async function updateWorkingHoursAction(formData: FormData): Promise<void> {
  const session = await getSession();
  const day_start_time = String(formData.get("day_start_time") ?? "").trim();
  const day_end_time = String(formData.get("day_end_time") ?? "").trim();

  if (!day_start_time || !day_end_time) {
    redirect(`${SETTINGS_PATH}?workingHoursError=${encodeURIComponent("Start and end time are required.")}`);
  }
  if (day_end_time <= day_start_time) {
    redirect(`${SETTINGS_PATH}?workingHoursError=${encodeURIComponent("End time must be after start time.")}`);
  }

  const before = listWorkingHours().find((w) => w.day_of_week === "ALL");

  try {
    await setWorkingHours({ day_of_week: "ALL", day_start_time, day_end_time });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update working hours.";
    redirect(`${SETTINGS_PATH}?workingHoursError=${encodeURIComponent(message)}`);
  }

  await logAudit({
    entity_type: "settings",
    entity_id: "WORKING_HOURS_ALL",
    action: "update",
    field_changed: "working_hours",
    old_value: before ? `${before.day_start_time}-${before.day_end_time}` : "",
    new_value: `${day_start_time}-${day_end_time}`,
    performed_by: session!.user_id,
  });

  revalidatePath(SETTINGS_PATH);
}

export async function createBreakAction(formData: FormData): Promise<void> {
  const session = await getSession();
  const station_id = String(formData.get("station_id") ?? "");
  const break_type = String(formData.get("break_type") ?? "custom") as BreakType;
  const break_name = String(formData.get("break_name") ?? "").trim();
  const start_time = String(formData.get("start_time") ?? "").trim();
  const end_time = String(formData.get("end_time") ?? "").trim();

  if (!break_name || !start_time || !end_time) {
    redirect(`${SETTINGS_PATH}?breakError=${encodeURIComponent("Break name, start time, and end time are required.")}`);
  }

  try {
    await createBreak({
      station_id,
      break_type,
      break_name,
      start_time,
      end_time,
      recurrence_type: "daily",
      recurrence_days: "",
      specific_date: "",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create break.";
    redirect(`${SETTINGS_PATH}?breakError=${encodeURIComponent(message)}`);
  }

  await logAudit({
    entity_type: "settings",
    entity_id: "BREAK",
    action: "create",
    field_changed: "breaks",
    new_value: `${break_name} (${start_time}-${end_time}) scope=${station_id || "factory-wide"}`,
    performed_by: session!.user_id,
  });

  revalidatePath(SETTINGS_PATH);
}

export async function deleteBreakAction(breakId: string): Promise<void> {
  const session = await getSession();

  await deleteBreak(breakId);

  await logAudit({
    entity_type: "settings",
    entity_id: breakId,
    action: "delete",
    field_changed: "breaks",
    old_value: breakId,
    performed_by: session!.user_id,
  });

  revalidatePath(SETTINGS_PATH);
}

export async function updateTargetWindowAction(formData: FormData): Promise<void> {
  const session = await getSession();
  const is_restriction_enabled = formData.get("is_restriction_enabled") === "on";
  const window_duration_minutes = Number(formData.get("window_duration_minutes") ?? 15);
  const grace_period_minutes = Number(formData.get("grace_period_minutes") ?? 0);

  const before = resolveTargetWindow("");

  await setGlobalTargetWindow({
    is_restriction_enabled,
    window_duration_minutes,
    grace_period_minutes,
  });

  await logAudit({
    entity_type: "settings",
    entity_id: "TARGET_UPDATE_WINDOW_GLOBAL",
    action: "update",
    field_changed: "target_update_window",
    old_value: `enabled=${before.is_restriction_enabled}, duration=${before.window_duration_minutes}, grace=${before.grace_period_minutes}`,
    new_value: `enabled=${is_restriction_enabled}, duration=${window_duration_minutes}, grace=${grace_period_minutes}`,
    performed_by: session!.user_id,
  });

  revalidatePath(SETTINGS_PATH);
}

export async function updateDefaultStrategyAction(formData: FormData): Promise<void> {
  const session = await getSession();
  const strategy = String(formData.get("default_redistribution_strategy") ?? "automatic");

  const before = getSetting("default_redistribution_strategy", "automatic");

  await setSetting("default_redistribution_strategy", strategy);

  await logAudit({
    entity_type: "settings",
    entity_id: "default_redistribution_strategy",
    action: "update",
    field_changed: "default_redistribution_strategy",
    old_value: before,
    new_value: strategy,
    performed_by: session!.user_id,
  });

  revalidatePath(SETTINGS_PATH);
}
