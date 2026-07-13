// Domain types — mirrors the CSV schema documented in PLAN.md Section 7.
// entity_type/entity_id is the polymorphic pair used across targets/actuals/manpower/field values.

export type EntityType = "station" | "substation";
export type Role = "admin" | "manager";
export type RedistributionStrategy = "automatic" | "manual" | "fixed";
export type AutomaticMode = "even" | "weighted_capacity" | "carry_forward_capped";
export type BreakType =
  | "lunch"
  | "gathering"
  | "tea"
  | "maintenance"
  | "meeting"
  | "power_shutdown"
  | "custom";
export type RecurrenceType = "daily" | "specific_date" | "weekly_days";
export type FieldLevel = "station" | "substation" | "both";
export type DataType = "integer" | "decimal" | "percentage";
export type AggregationType = "sum" | "average" | "max" | "min" | "last";

export interface Station {
  station_id: string;
  station_name: string;
  station_code: string;
  description: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Substation {
  substation_id: string;
  station_id: string;
  substation_name: string;
  substation_code: string;
  description: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DynamicField {
  field_id: string;
  field_key: string;
  field_label: string;
  field_level: FieldLevel;
  data_type: DataType;
  unit: string;
  min_value: number | null;
  max_value: number | null;
  default_value: number | null;
  is_required: boolean;
  aggregation_type: AggregationType;
  display_order: number;
  is_system_field: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DynamicFieldAssignment {
  assignment_id: string;
  field_id: string;
  entity_type: EntityType;
  entity_scope: string; // "ALL" or a specific station_id/substation_id
  is_active: boolean;
  created_at: string;
}

export interface DynamicFieldValue {
  value_id: string;
  field_id: string;
  entity_type: EntityType;
  entity_id: string;
  value_date: string;
  hour_start: string;
  hour_end: string;
  numeric_value: number;
  entered_by: string;
  entered_at: string;
  updated_by: string;
  updated_at: string;
}

export interface DailyTarget {
  daily_target_id: string;
  entity_type: EntityType;
  entity_id: string;
  target_date: string;
  target_value: number;
  redistribution_strategy: RedistributionStrategy;
  automatic_mode: AutomaticMode;
  is_locked: boolean;
  created_by: string;
  created_at: string;
  updated_by: string;
  updated_at: string;
}

export interface HourlyTarget {
  hourly_target_id: string;
  daily_target_id: string;
  entity_type: EntityType;
  entity_id: string;
  target_date: string;
  hour_index: number;
  hour_start: string;
  hour_end: string;
  baseline_target: number;
  adjusted_target: number;
  is_break_hour: boolean;
  is_redistributed: boolean;
  redistribution_reason: "shortfall" | "surplus" | "manual_override" | "none";
  locked: boolean;
  updated_by: string;
  updated_at: string;
}

export interface HourlyActual {
  hourly_actual_id: string;
  entity_type: EntityType;
  entity_id: string;
  actual_date: string;
  hour_start: string;
  hour_end: string;
  actual_value: number;
  remarks: string;
  entered_by: string;
  entered_at: string;
  updated_by: string;
  updated_at: string;
}

export interface Manpower {
  manpower_id: string;
  entity_type: EntityType;
  entity_id: string;
  manpower_date: string;
  hour_start: string;
  hour_end: string;
  headcount_present: number;
  headcount_planned: number;
  entered_by: string;
  entered_at: string;
}

export interface WorkingHours {
  working_hours_id: string;
  day_of_week: "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun" | "ALL";
  day_start_time: string;
  day_end_time: string;
  is_active: boolean;
}

export interface BreakConfig {
  break_id: string;
  station_id: string; // empty = factory-wide
  break_type: BreakType;
  break_name: string;
  start_time: string;
  end_time: string;
  recurrence_type: RecurrenceType;
  recurrence_days: string;
  specific_date: string;
  is_active: boolean;
}

export interface TargetUpdateWindowSetting {
  window_setting_id: string;
  scope_type: "global" | "station";
  station_id: string;
  is_restriction_enabled: boolean;
  window_start_offset_minutes: number;
  window_duration_minutes: number;
  grace_period_minutes: number;
  is_active: boolean;
}

export interface User {
  user_id: string;
  username: string;
  password_hash: string;
  full_name: string;
  role: Role;
  assigned_station_ids: string; // comma-separated, empty = all
  is_active: boolean;
  created_at: string;
}

export interface SettingRow {
  setting_key: string;
  setting_value: string;
  setting_type: "string" | "number" | "boolean" | "json";
  category: string;
  description: string;
}

export interface AuditLogEntry {
  audit_id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  field_changed: string;
  old_value: string;
  new_value: string;
  performed_by: string;
  performed_at: string;
  remarks: string;
}

export interface HourSlot {
  hour_index: number;
  hour_start: string;
  hour_end: string;
  is_break_hour: boolean;
  break_name?: string;
}

export interface SessionUser {
  user_id: string;
  username: string;
  full_name: string;
  role: Role;
  assigned_station_ids: string[];
}
