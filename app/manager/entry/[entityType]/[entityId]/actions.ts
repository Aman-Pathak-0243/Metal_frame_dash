"use server";

import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { setDailyTarget, manualOverrideHourlyTarget } from "@/lib/csv/targets";
import { upsertHourlyActual, upsertManpower } from "@/lib/csv/actuals";
import { upsertFieldValue } from "@/lib/csv/fields";
import { recomputeHourlyTargets } from "@/lib/services/redistribution";
import { todayISO, toMinutes, hhmmNow } from "@/lib/utils";
import type { EntityType, DailyTarget } from "@/lib/types";

export async function setDailyTargetAction(
  entityType: EntityType,
  entityId: string,
  formData: FormData
): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated.");

  const targetValue = Number(formData.get("target_value"));
  const redistributionStrategy = String(
    formData.get("redistribution_strategy")
  ) as DailyTarget["redistribution_strategy"];

  await setDailyTarget({
    entity_type: entityType,
    entity_id: entityId,
    target_date: todayISO(),
    target_value: targetValue,
    redistribution_strategy: redistributionStrategy,
    automatic_mode: "even",
    user_id: session.user_id,
  });

  await recomputeHourlyTargets(entityType, entityId, todayISO(), toMinutes(hhmmNow()));

  revalidatePath(`/manager/entry/${entityType}/${entityId}`);
}

export async function saveActualAction(
  entityType: EntityType,
  entityId: string,
  hourStart: string,
  hourEnd: string,
  formData: FormData
): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated.");

  const actualValue = Number(formData.get("actual_value"));
  const remarks = String(formData.get("remarks") ?? "");
  const date = todayISO();

  await upsertHourlyActual({
    entity_type: entityType,
    entity_id: entityId,
    actual_date: date,
    hour_start: hourStart,
    hour_end: hourEnd,
    actual_value: actualValue,
    remarks,
    user_id: session.user_id,
  });

  await recomputeHourlyTargets(entityType, entityId, date, toMinutes(hhmmNow()));

  revalidatePath(`/manager/entry/${entityType}/${entityId}`);
}

export async function overrideHourlyTargetAction(
  entityType: EntityType,
  entityId: string,
  hourStart: string,
  formData: FormData
): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated.");

  const newValue = Number(formData.get("adjusted_target"));
  const date = todayISO();

  await manualOverrideHourlyTarget(
    entityType,
    entityId,
    date,
    hourStart,
    newValue,
    session.user_id,
    session.role === "admin"
  );

  revalidatePath(`/manager/entry/${entityType}/${entityId}`);
}

export async function saveManpowerAction(
  entityType: EntityType,
  entityId: string,
  hourStart: string,
  hourEnd: string,
  formData: FormData
): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated.");

  const headcountPresent = Number(formData.get("headcount_present"));
  const headcountPlanned = Number(formData.get("headcount_planned"));
  const date = todayISO();

  await upsertManpower({
    entity_type: entityType,
    entity_id: entityId,
    manpower_date: date,
    hour_start: hourStart,
    hour_end: hourEnd,
    headcount_present: headcountPresent,
    headcount_planned: headcountPlanned,
    user_id: session.user_id,
  });

  revalidatePath(`/manager/entry/${entityType}/${entityId}`);
}

export async function saveFieldValueAction(
  fieldId: string,
  entityType: EntityType,
  entityId: string,
  hourStart: string,
  hourEnd: string,
  formData: FormData
): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated.");

  const numericValue = Number(formData.get("numeric_value"));
  const date = todayISO();

  await upsertFieldValue({
    field_id: fieldId,
    entity_type: entityType,
    entity_id: entityId,
    value_date: date,
    hour_start: hourStart,
    hour_end: hourEnd,
    numeric_value: numericValue,
    user_id: session.user_id,
  });

  revalidatePath(`/manager/entry/${entityType}/${entityId}`);
}
