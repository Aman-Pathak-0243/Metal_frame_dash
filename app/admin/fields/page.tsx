import { X } from "lucide-react";
import { getSession } from "@/lib/auth";
import { listFields, listAssignments } from "@/lib/csv/fields";
import { listStations, listSubstations } from "@/lib/csv/stations";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import type { DynamicField, EntityType } from "@/lib/types";
import {
  createFieldAction,
  updateFieldAction,
  retireFieldAction,
  assignFieldAction,
  unassignFieldAction,
} from "./actions";

const LEVEL_LABELS: Record<DynamicField["field_level"], string> = {
  station: "Station",
  substation: "Substation",
  both: "Both",
};

const DATA_TYPE_LABELS: Record<DynamicField["data_type"], string> = {
  integer: "Integer",
  decimal: "Decimal",
  percentage: "Percentage",
};

const AGGREGATION_LABELS: Record<DynamicField["aggregation_type"], string> = {
  sum: "Sum",
  average: "Average",
  max: "Max",
  min: "Min",
  last: "Last (Most Recent)",
};

export default async function AdminFieldsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await getSession();

  const fields = listFields();
  const assignments = listAssignments();
  const stations = listStations();
  const substations = listSubstations();

  const systemFields = fields.filter((f) => f.is_system_field);
  const customFields = fields.filter((f) => !f.is_system_field);

  function entityName(entityType: EntityType, entityScope: string): string {
    if (entityScope === "ALL") return entityType === "station" ? "All Stations" : "All Substations";
    if (entityType === "station") {
      return stations.find((s) => s.station_id === entityScope)?.station_name ?? "Unknown station";
    }
    return substations.find((s) => s.substation_id === entityScope)?.substation_name ?? "Unknown substation";
  }

  return (
    <div className="flex flex-col gap-6 max-w-6xl">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Dynamic Fields</h1>
        <p className="text-sm text-muted-foreground">
          Signed in as {session!.full_name}. Define custom production metrics beyond the built-in system
          fields, and assign them to the stations or substations that should track them.
        </p>
      </div>

      {error && (
        <p className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger">{error}</p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Create Custom Field</CardTitle>
          <CardDescription>
            New fields are not collected anywhere until you assign them to a station or substation below.
          </CardDescription>
        </CardHeader>
        <form action={createFieldAction}>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="field_label">Label</Label>
              <Input id="field_label" name="field_label" required placeholder="e.g. Rework Count" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="field_level">Level</Label>
              <Select id="field_level" name="field_level" defaultValue="station" required>
                <option value="station">Station</option>
                <option value="substation">Substation</option>
                <option value="both">Both</option>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="data_type">Data Type</Label>
              <Select id="data_type" name="data_type" defaultValue="integer" required>
                <option value="integer">Integer</option>
                <option value="decimal">Decimal</option>
                <option value="percentage">Percentage</option>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="unit">Unit</Label>
              <Input id="unit" name="unit" placeholder="e.g. pcs, %, kg" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="min_value">Min Value</Label>
              <Input id="min_value" name="min_value" type="number" step="any" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="max_value">Max Value</Label>
              <Input id="max_value" name="max_value" type="number" step="any" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="default_value">Default Value</Label>
              <Input id="default_value" name="default_value" type="number" step="any" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="aggregation_type">Aggregation</Label>
              <Select id="aggregation_type" name="aggregation_type" defaultValue="sum" required>
                <option value="sum">Sum</option>
                <option value="average">Average</option>
                <option value="max">Max</option>
                <option value="min">Min</option>
                <option value="last">Last (Most Recent)</option>
              </Select>
            </div>
            <div className="flex items-center gap-2 self-end pb-2.5">
              <input id="is_required" name="is_required" type="checkbox" className="h-5 w-5 rounded border-border" />
              <Label htmlFor="is_required">Required at entry</Label>
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit">Create Field</Button>
          </CardFooter>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>All Fields</CardTitle>
          <CardDescription>System fields are built-in and cannot be edited or retired.</CardDescription>
        </CardHeader>
        <CardContent>
          {fields.length === 0 ? (
            <p className="text-sm text-muted-foreground">No fields yet — create one above.</p>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Label</Th>
                  <Th>Level</Th>
                  <Th>Type</Th>
                  <Th>Unit</Th>
                  <Th>Min</Th>
                  <Th>Max</Th>
                  <Th>Required</Th>
                  <Th>Aggregation</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {systemFields.map((f) => (
                  <Tr key={f.field_id}>
                    <Td className="font-medium text-foreground">{f.field_label}</Td>
                    <Td>{LEVEL_LABELS[f.field_level]}</Td>
                    <Td>{DATA_TYPE_LABELS[f.data_type]}</Td>
                    <Td>{f.unit || "—"}</Td>
                    <Td>{f.min_value ?? "—"}</Td>
                    <Td>{f.max_value ?? "—"}</Td>
                    <Td>{f.is_required ? "Yes" : "No"}</Td>
                    <Td>{AGGREGATION_LABELS[f.aggregation_type]}</Td>
                    <Td>
                      <Badge variant="primary">System</Badge>
                    </Td>
                  </Tr>
                ))}
                {customFields.map((f) => {
                  const formId = `update-field-${f.field_id}`;
                  return (
                    <Tr key={f.field_id}>
                      <Td>
                        <form id={formId} action={updateFieldAction.bind(null, f.field_id)} />
                        <Input
                          form={formId}
                          name="field_label"
                          defaultValue={f.field_label}
                          required
                          className="min-w-[10rem]"
                        />
                      </Td>
                      <Td>{LEVEL_LABELS[f.field_level]}</Td>
                      <Td>{DATA_TYPE_LABELS[f.data_type]}</Td>
                      <Td>
                        <Input form={formId} name="unit" defaultValue={f.unit} className="w-20" />
                      </Td>
                      <Td>
                        <Input
                          form={formId}
                          name="min_value"
                          type="number"
                          step="any"
                          defaultValue={f.min_value ?? ""}
                          className="w-24"
                        />
                      </Td>
                      <Td>
                        <Input
                          form={formId}
                          name="max_value"
                          type="number"
                          step="any"
                          defaultValue={f.max_value ?? ""}
                          className="w-24"
                        />
                      </Td>
                      <Td>
                        <input
                          form={formId}
                          name="is_required"
                          type="checkbox"
                          defaultChecked={f.is_required}
                          className="h-5 w-5 rounded border-border"
                        />
                      </Td>
                      <Td>
                        <Select form={formId} name="aggregation_type" defaultValue={f.aggregation_type} className="w-36">
                          <option value="sum">Sum</option>
                          <option value="average">Average</option>
                          <option value="max">Max</option>
                          <option value="min">Min</option>
                          <option value="last">Last</option>
                        </Select>
                      </Td>
                      <Td>
                        <div className="flex items-center gap-2">
                          <Button type="submit" form={formId} size="sm" variant="secondary">
                            Save
                          </Button>
                          <form action={retireFieldAction.bind(null, f.field_id)}>
                            <Button type="submit" size="sm" variant="destructive">
                              Retire
                            </Button>
                          </form>
                        </div>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Field Assignments</CardTitle>
          <CardDescription>Choose which stations or substations should collect data for each custom field.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {customFields.length === 0 ? (
            <p className="text-sm text-muted-foreground">No custom fields yet — create one above to assign it.</p>
          ) : (
            customFields.map((f) => {
              const fieldAssignments = assignments.filter((a) => a.field_id === f.field_id);
              const showStation = f.field_level === "station" || f.field_level === "both";
              const showSubstation = f.field_level === "substation" || f.field_level === "both";
              return (
                <div key={f.field_id} className="flex flex-col gap-3 rounded-lg border border-border p-4">
                  <p className="text-sm font-semibold text-foreground">{f.field_label}</p>

                  <div className="flex flex-wrap gap-2">
                    {fieldAssignments.length === 0 ? (
                      <span className="text-sm text-muted-foreground">Not assigned to any station or substation yet.</span>
                    ) : (
                      fieldAssignments.map((a) => (
                        <div key={a.assignment_id} className="inline-flex items-center gap-1">
                          <Badge>{entityName(a.entity_type, a.entity_scope)}</Badge>
                          <form action={unassignFieldAction.bind(null, a.assignment_id)}>
                            <button
                              type="submit"
                              aria-label={`Remove assignment for ${f.field_label}`}
                              className="text-muted-foreground hover:text-danger"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </form>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    {showStation && (
                      <form action={assignFieldAction.bind(null, f.field_id)} className="flex items-end gap-2">
                        <input type="hidden" name="entity_type" value="station" />
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor={`station-scope-${f.field_id}`} className="text-xs">
                            Assign to station
                          </Label>
                          <Select id={`station-scope-${f.field_id}`} name="entity_scope" className="w-48" required>
                            <option value="ALL">All Stations</option>
                            {stations.map((s) => (
                              <option key={s.station_id} value={s.station_id}>
                                {s.station_name}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <Button type="submit" size="sm" variant="secondary">
                          Assign
                        </Button>
                      </form>
                    )}
                    {showSubstation && (
                      <form action={assignFieldAction.bind(null, f.field_id)} className="flex items-end gap-2">
                        <input type="hidden" name="entity_type" value="substation" />
                        <div className="flex flex-col gap-1.5">
                          <Label htmlFor={`substation-scope-${f.field_id}`} className="text-xs">
                            Assign to substation
                          </Label>
                          <Select id={`substation-scope-${f.field_id}`} name="entity_scope" className="w-48" required>
                            <option value="ALL">All Substations</option>
                            {substations.map((s) => (
                              <option key={s.substation_id} value={s.substation_id}>
                                {s.substation_name}
                              </option>
                            ))}
                          </Select>
                        </div>
                        <Button type="submit" size="sm" variant="secondary">
                          Assign
                        </Button>
                      </form>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
