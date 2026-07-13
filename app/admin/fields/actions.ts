"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import {
  createField,
  updateField,
  retireField,
  assignField,
  unassignField,
} from "@/lib/csv/fields";
import { logAudit } from "@/lib/csv/audit";
import type { DynamicField, EntityType } from "@/lib/types";

function numOrNull(value: FormDataEntryValue | null): number | null {
  if (value === null) return null;
  const trimmed = String(value).trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function strOrEmpty(value: FormDataEntryValue | null): string {
  return value === null ? "" : String(value).trim();
}

export async function createFieldAction(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated.");

  const field_label = strOrEmpty(formData.get("field_label"));
  const field_level = strOrEmpty(formData.get("field_level")) as DynamicField["field_level"];
  const data_type = strOrEmpty(formData.get("data_type")) as DynamicField["data_type"];
  const unit = strOrEmpty(formData.get("unit"));
  const min_value = numOrNull(formData.get("min_value"));
  const max_value = numOrNull(formData.get("max_value"));
  const default_value = numOrNull(formData.get("default_value"));
  const is_required = formData.get("is_required") === "on";
  const aggregation_type = strOrEmpty(formData.get("aggregation_type")) as DynamicField["aggregation_type"];

  let field;
  try {
    field = await createField({
      field_label,
      field_level,
      data_type,
      unit,
      min_value,
      max_value,
      default_value,
      is_required,
      aggregation_type,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create field.";
    redirect(`/admin/fields?error=${encodeURIComponent(message)}`);
  }

  await logAudit({
    entity_type: "dynamic_field",
    entity_id: field.field_id,
    action: "create",
    new_value: field.field_label,
    performed_by: session.user_id,
  });

  revalidatePath("/admin/fields");
}

export async function updateFieldAction(fieldId: string, formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated.");

  await updateField(fieldId, {
    field_label: strOrEmpty(formData.get("field_label")),
    unit: strOrEmpty(formData.get("unit")),
    min_value: numOrNull(formData.get("min_value")),
    max_value: numOrNull(formData.get("max_value")),
    is_required: formData.get("is_required") === "on",
    aggregation_type: strOrEmpty(formData.get("aggregation_type")) as DynamicField["aggregation_type"],
  });

  await logAudit({
    entity_type: "dynamic_field",
    entity_id: fieldId,
    action: "update",
    performed_by: session.user_id,
  });

  revalidatePath("/admin/fields");
}

export async function retireFieldAction(fieldId: string): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated.");

  try {
    await retireField(fieldId);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retire field.";
    redirect(`/admin/fields?error=${encodeURIComponent(message)}`);
  }

  await logAudit({
    entity_type: "dynamic_field",
    entity_id: fieldId,
    action: "retire",
    performed_by: session.user_id,
  });

  revalidatePath("/admin/fields");
}

export async function assignFieldAction(fieldId: string, formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated.");

  const entity_type = strOrEmpty(formData.get("entity_type")) as EntityType;
  const entity_scope = strOrEmpty(formData.get("entity_scope"));
  if (!entity_type || !entity_scope) {
    redirect(`/admin/fields?error=${encodeURIComponent("Select an entity type and scope to assign this field.")}`);
  }

  await assignField(fieldId, entity_type, entity_scope);

  await logAudit({
    entity_type: "dynamic_field_assignment",
    entity_id: fieldId,
    action: "assign",
    new_value: `${entity_type}:${entity_scope}`,
    performed_by: session.user_id,
  });

  revalidatePath("/admin/fields");
}

export async function unassignFieldAction(assignmentId: string): Promise<void> {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated.");

  await unassignField(assignmentId);

  await logAudit({
    entity_type: "dynamic_field_assignment",
    entity_id: assignmentId,
    action: "unassign",
    performed_by: session.user_id,
  });

  revalidatePath("/admin/fields");
}
