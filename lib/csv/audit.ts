import { readCsvRaw, writeCsvRaw } from "./core";
import { nextId, nowISO } from "../utils";
import type { AuditLogEntry } from "../types";

const AUDIT_FILE = "audit_log.csv";
const AUDIT_COLUMNS = [
  "audit_id",
  "entity_type",
  "entity_id",
  "action",
  "field_changed",
  "old_value",
  "new_value",
  "performed_by",
  "performed_at",
  "remarks",
];

export async function logAudit(input: {
  entity_type: string;
  entity_id: string;
  action: string;
  field_changed?: string;
  old_value?: string;
  new_value?: string;
  performed_by: string;
  remarks?: string;
}): Promise<void> {
  const all = readCsvRaw(AUDIT_FILE) as unknown as AuditLogEntry[];
  const ids = all.map((a) => a.audit_id);
  const entry: AuditLogEntry = {
    audit_id: nextId("AUD", ids, 6),
    entity_type: input.entity_type,
    entity_id: input.entity_id,
    action: input.action,
    field_changed: input.field_changed ?? "",
    old_value: input.old_value ?? "",
    new_value: input.new_value ?? "",
    performed_by: input.performed_by,
    performed_at: nowISO(),
    remarks: input.remarks ?? "",
  };
  await writeCsvRaw(AUDIT_FILE, AUDIT_COLUMNS, [...all, entry] as unknown as Record<string, string>[]);
}

export function listRecentAudit(limit = 50): AuditLogEntry[] {
  const all = readCsvRaw(AUDIT_FILE) as unknown as AuditLogEntry[];
  return all.slice(-limit).reverse();
}
