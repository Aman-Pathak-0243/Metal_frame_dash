import { readCsvRaw, writeCsvRaw, str, bool, num, numOrNull } from "./core";
import { nextId, nowISO } from "../utils";
import type {
  DynamicField,
  DynamicFieldAssignment,
  DynamicFieldValue,
  EntityType,
} from "../types";

const FIELD_FILE = "dynamic_fields.csv";
const FIELD_COLUMNS = [
  "field_id",
  "field_key",
  "field_label",
  "field_level",
  "data_type",
  "unit",
  "min_value",
  "max_value",
  "default_value",
  "is_required",
  "aggregation_type",
  "display_order",
  "is_system_field",
  "is_active",
  "created_at",
  "updated_at",
];

const ASSIGNMENT_FILE = "dynamic_field_assignments.csv";
const ASSIGNMENT_COLUMNS = ["assignment_id", "field_id", "entity_type", "entity_scope", "is_active", "created_at"];

const VALUE_FILE = "dynamic_field_values.csv";
const VALUE_COLUMNS = [
  "value_id",
  "field_id",
  "entity_type",
  "entity_id",
  "value_date",
  "hour_start",
  "hour_end",
  "numeric_value",
  "entered_by",
  "entered_at",
  "updated_by",
  "updated_at",
];

function rowToField(r: Record<string, string>): DynamicField {
  return {
    field_id: r.field_id,
    field_key: r.field_key,
    field_label: r.field_label,
    field_level: r.field_level as DynamicField["field_level"],
    data_type: r.data_type as DynamicField["data_type"],
    unit: r.unit ?? "",
    min_value: numOrNull(r.min_value),
    max_value: numOrNull(r.max_value),
    default_value: numOrNull(r.default_value),
    is_required: bool(r.is_required),
    aggregation_type: r.aggregation_type as DynamicField["aggregation_type"],
    display_order: num(r.display_order),
    is_system_field: bool(r.is_system_field),
    is_active: bool(r.is_active),
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

function fieldToRow(f: DynamicField): Record<string, string> {
  return {
    field_id: f.field_id,
    field_key: f.field_key,
    field_label: f.field_label,
    field_level: f.field_level,
    data_type: f.data_type,
    unit: f.unit,
    min_value: f.min_value === null ? "" : str(f.min_value),
    max_value: f.max_value === null ? "" : str(f.max_value),
    default_value: f.default_value === null ? "" : str(f.default_value),
    is_required: str(f.is_required),
    aggregation_type: f.aggregation_type,
    display_order: str(f.display_order),
    is_system_field: str(f.is_system_field),
    is_active: str(f.is_active),
    created_at: f.created_at,
    updated_at: f.updated_at,
  };
}

export function listFields(includeInactive = false): DynamicField[] {
  const rows = readCsvRaw(FIELD_FILE).map(rowToField);
  return (includeInactive ? rows : rows.filter((f) => f.is_active)).sort(
    (a, b) => a.display_order - b.display_order
  );
}

export function getField(fieldId: string): DynamicField | undefined {
  return listFields(true).find((f) => f.field_id === fieldId);
}

export async function createField(input: {
  field_label: string;
  field_level: DynamicField["field_level"];
  data_type: DynamicField["data_type"];
  unit: string;
  min_value: number | null;
  max_value: number | null;
  default_value: number | null;
  is_required: boolean;
  aggregation_type: DynamicField["aggregation_type"];
}): Promise<DynamicField> {
  const all = readCsvRaw(FIELD_FILE).map(rowToField);
  const label = input.field_label.trim();
  if (!label) throw new Error("Field label is required.");
  const key = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (all.some((f) => f.field_key === key && f.is_active)) {
    throw new Error(`A field named "${label}" already exists.`);
  }
  const field: DynamicField = {
    field_id: nextId("FLD", all.map((f) => f.field_id)),
    field_key: key,
    field_label: label,
    field_level: input.field_level,
    data_type: input.data_type,
    unit: input.unit ?? "",
    min_value: input.min_value,
    max_value: input.max_value,
    default_value: input.default_value,
    is_required: input.is_required,
    aggregation_type: input.aggregation_type,
    display_order: all.length,
    is_system_field: false,
    is_active: true,
    created_at: nowISO(),
    updated_at: nowISO(),
  };
  if (field.min_value !== null && field.max_value !== null && field.min_value > field.max_value) {
    throw new Error("Min value cannot be greater than max value.");
  }
  all.push(field);
  await writeCsvRaw(FIELD_FILE, FIELD_COLUMNS, all.map(fieldToRow));
  return field;
}

export async function updateField(
  fieldId: string,
  patch: Partial<Pick<DynamicField, "field_label" | "unit" | "min_value" | "max_value" | "default_value" | "is_required" | "aggregation_type">>
): Promise<void> {
  const all = readCsvRaw(FIELD_FILE).map(rowToField);
  const idx = all.findIndex((f) => f.field_id === fieldId);
  if (idx === -1) throw new Error("Field not found.");
  all[idx] = { ...all[idx], ...patch, updated_at: nowISO() };
  await writeCsvRaw(FIELD_FILE, FIELD_COLUMNS, all.map(fieldToRow));
}

export async function retireField(fieldId: string): Promise<void> {
  const all = readCsvRaw(FIELD_FILE).map(rowToField);
  const idx = all.findIndex((f) => f.field_id === fieldId);
  if (idx === -1) throw new Error("Field not found.");
  if (all[idx].is_system_field) throw new Error("System fields cannot be retired.");
  all[idx] = { ...all[idx], is_active: false, updated_at: nowISO() };
  await writeCsvRaw(FIELD_FILE, FIELD_COLUMNS, all.map(fieldToRow));
}

// ---- Assignments ----

function rowToAssignment(r: Record<string, string>): DynamicFieldAssignment {
  return {
    assignment_id: r.assignment_id,
    field_id: r.field_id,
    entity_type: r.entity_type as EntityType,
    entity_scope: r.entity_scope,
    is_active: bool(r.is_active),
    created_at: r.created_at,
  };
}

function assignmentToRow(a: DynamicFieldAssignment): Record<string, string> {
  return {
    assignment_id: a.assignment_id,
    field_id: a.field_id,
    entity_type: a.entity_type,
    entity_scope: a.entity_scope,
    is_active: str(a.is_active),
    created_at: a.created_at,
  };
}

export function listAssignments(): DynamicFieldAssignment[] {
  return readCsvRaw(ASSIGNMENT_FILE).map(rowToAssignment).filter((a) => a.is_active);
}

export async function assignField(
  fieldId: string,
  entityType: EntityType,
  entityScope: string
): Promise<void> {
  const all = readCsvRaw(ASSIGNMENT_FILE).map(rowToAssignment);
  const dup = all.some(
    (a) => a.is_active && a.field_id === fieldId && a.entity_type === entityType && a.entity_scope === entityScope
  );
  if (dup) return;
  all.push({
    assignment_id: nextId("FDA", all.map((a) => a.assignment_id)),
    field_id: fieldId,
    entity_type: entityType,
    entity_scope: entityScope,
    is_active: true,
    created_at: nowISO(),
  });
  await writeCsvRaw(ASSIGNMENT_FILE, ASSIGNMENT_COLUMNS, all.map(assignmentToRow));
}

export async function unassignField(assignmentId: string): Promise<void> {
  const all = readCsvRaw(ASSIGNMENT_FILE).map(rowToAssignment);
  const idx = all.findIndex((a) => a.assignment_id === assignmentId);
  if (idx === -1) return;
  all[idx] = { ...all[idx], is_active: false };
  await writeCsvRaw(ASSIGNMENT_FILE, ASSIGNMENT_COLUMNS, all.map(assignmentToRow));
}

/** Fields (custom, non-system) that apply to a given station/substation. */
export function fieldsForEntity(entityType: EntityType, entityId: string): DynamicField[] {
  const assignments = listAssignments().filter(
    (a) => a.entity_type === entityType && (a.entity_scope === "ALL" || a.entity_scope === entityId)
  );
  const fieldIds = new Set(assignments.map((a) => a.field_id));
  return listFields().filter((f) => !f.is_system_field && fieldIds.has(f.field_id));
}

// ---- Values ----

function rowToValue(r: Record<string, string>): DynamicFieldValue {
  return {
    value_id: r.value_id,
    field_id: r.field_id,
    entity_type: r.entity_type as EntityType,
    entity_id: r.entity_id,
    value_date: r.value_date,
    hour_start: r.hour_start,
    hour_end: r.hour_end,
    numeric_value: num(r.numeric_value),
    entered_by: r.entered_by,
    entered_at: r.entered_at,
    updated_by: r.updated_by,
    updated_at: r.updated_at,
  };
}

function valueToRow(v: DynamicFieldValue): Record<string, string> {
  return {
    value_id: v.value_id,
    field_id: v.field_id,
    entity_type: v.entity_type,
    entity_id: v.entity_id,
    value_date: v.value_date,
    hour_start: v.hour_start,
    hour_end: v.hour_end,
    numeric_value: str(v.numeric_value),
    entered_by: v.entered_by,
    entered_at: v.entered_at,
    updated_by: v.updated_by,
    updated_at: v.updated_at,
  };
}

export function listFieldValues(
  entityType: EntityType,
  entityId: string,
  date: string
): DynamicFieldValue[] {
  return readCsvRaw(VALUE_FILE)
    .map(rowToValue)
    .filter((v) => v.entity_type === entityType && v.entity_id === entityId && v.value_date === date);
}

export async function upsertFieldValue(input: {
  field_id: string;
  entity_type: EntityType;
  entity_id: string;
  value_date: string;
  hour_start: string;
  hour_end: string;
  numeric_value: number;
  user_id: string;
}): Promise<void> {
  if (input.numeric_value < 0) throw new Error("Value cannot be negative.");
  const field = getField(input.field_id);
  if (field?.min_value !== null && field?.min_value !== undefined && input.numeric_value < field.min_value) {
    throw new Error(`Value must be at least ${field.min_value}.`);
  }
  if (field?.max_value !== null && field?.max_value !== undefined && input.numeric_value > field.max_value) {
    throw new Error(`Value must be at most ${field.max_value}.`);
  }
  const all = readCsvRaw(VALUE_FILE).map(rowToValue);
  const idx = all.findIndex(
    (v) =>
      v.field_id === input.field_id &&
      v.entity_type === input.entity_type &&
      v.entity_id === input.entity_id &&
      v.value_date === input.value_date &&
      v.hour_start === input.hour_start
  );
  const now = nowISO();
  if (idx === -1) {
    all.push({
      value_id: nextId("DFV", all.map((v) => v.value_id), 6),
      field_id: input.field_id,
      entity_type: input.entity_type,
      entity_id: input.entity_id,
      value_date: input.value_date,
      hour_start: input.hour_start,
      hour_end: input.hour_end,
      numeric_value: input.numeric_value,
      entered_by: input.user_id,
      entered_at: now,
      updated_by: input.user_id,
      updated_at: now,
    });
  } else {
    all[idx] = {
      ...all[idx],
      numeric_value: input.numeric_value,
      updated_by: input.user_id,
      updated_at: now,
    };
  }
  await writeCsvRaw(VALUE_FILE, VALUE_COLUMNS, all.map(valueToRow));
}
