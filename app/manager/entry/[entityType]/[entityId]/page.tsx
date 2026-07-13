import { notFound, redirect } from "next/navigation";
import { getSession, canAccessStation } from "@/lib/auth";
import { getStation, getSubstation } from "@/lib/csv/stations";
import { getDailyTarget, getHourlyTargets } from "@/lib/csv/targets";
import { getHourlyActuals, getManpower } from "@/lib/csv/actuals";
import { fieldsForEntity, listFieldValues } from "@/lib/csv/fields";
import { resolveTargetWindow, isWithinTargetWindow } from "@/lib/csv/config";
import { recomputeHourlyTargets } from "@/lib/services/redistribution";
import { todayISO, toMinutes, hhmmNow, formatNumber } from "@/lib/utils";
import type { EntityType, TargetUpdateWindowSetting } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { StatCard } from "@/components/ui/stat-card";
import {
  setDailyTargetAction,
  saveActualAction,
  overrideHourlyTargetAction,
  saveManpowerAction,
  saveFieldValueAction,
} from "./actions";

function minutesToHHMM(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = ((mins % 60) + 60) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function windowRangeLabel(hourStart: string, window: TargetUpdateWindowSetting): string {
  const open = toMinutes(hourStart) + window.window_start_offset_minutes;
  const close = open + window.window_duration_minutes + window.grace_period_minutes;
  return `${minutesToHHMM(open)}-${minutesToHHMM(close)}`;
}

export default async function EntryPage({
  params,
}: {
  params: Promise<{ entityType: string; entityId: string }>;
}) {
  const { entityType: rawEntityType, entityId } = await params;
  const session = await getSession();

  if (rawEntityType !== "station" && rawEntityType !== "substation") notFound();
  const entityType = rawEntityType as EntityType;

  const entityName =
    entityType === "station" ? getStation(entityId)?.station_name : getSubstation(entityId)?.substation_name;
  if (!entityName) notFound();

  let stationId: string;
  if (entityType === "station") {
    stationId = entityId;
  } else {
    const sub = getSubstation(entityId);
    if (!sub) notFound();
    stationId = sub.station_id;
  }
  if (!canAccessStation(session!, stationId)) redirect("/manager");

  const date = todayISO();
  const summary = await recomputeHourlyTargets(entityType, entityId, date, toMinutes(hhmmNow()));

  const dailyTarget = getDailyTarget(entityType, entityId, date);

  if (!dailyTarget) {
    const boundSetTarget = setDailyTargetAction.bind(null, entityType, entityId);
    return (
      <div className="flex flex-col gap-6 max-w-5xl">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">{entityName}</h1>
          <p className="text-sm text-muted-foreground">Set today&apos;s production target to begin.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Set Today&apos;s Target</CardTitle>
            <CardDescription>No target has been set for {date} yet.</CardDescription>
          </CardHeader>
          <form action={boundSetTarget}>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="target_value">Target Value</Label>
                <Input
                  id="target_value"
                  name="target_value"
                  type="number"
                  min={0}
                  step="1"
                  required
                  placeholder="e.g. 500"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="redistribution_strategy">Redistribution Strategy</Label>
                <Select id="redistribution_strategy" name="redistribution_strategy" required defaultValue="automatic">
                  <option value="automatic">Automatic (Even Redistribution)</option>
                  <option value="manual">Manual</option>
                  <option value="fixed">Fixed</option>
                </Select>
              </div>
            </CardContent>
            <CardFooter>
              <Button type="submit" size="lg">
                Save Target
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    );
  }

  const hourlyTargets = getHourlyTargets(entityType, entityId, date);
  const actuals = getHourlyActuals(entityType, entityId, date);
  const actualByHour = new Map(actuals.map((a) => [a.hour_start, a]));
  const nowMin = toMinutes(hhmmNow());
  const window = resolveTargetWindow(stationId);

  const achieved = summary?.totalAchieved ?? 0;
  const remaining = summary?.remainingTarget ?? Math.max(0, dailyTarget.target_value - achieved);
  const achievementPct =
    dailyTarget.target_value > 0 ? Math.round((achieved / dailyTarget.target_value) * 100) : 0;

  const nonBreakRows = hourlyTargets.filter((r) => !r.is_break_hour);
  const currentHourRow =
    nonBreakRows.find((r) => nowMin >= toMinutes(r.hour_start) && nowMin < toMinutes(r.hour_end)) ??
    nonBreakRows.find((r) => nowMin < toMinutes(r.hour_start)) ??
    nonBreakRows[nonBreakRows.length - 1];

  const manpowerRows = currentHourRow ? getManpower(entityType, entityId, date) : [];
  const currentManpower = currentHourRow
    ? manpowerRows.find((m) => m.hour_start === currentHourRow.hour_start)
    : undefined;

  const customFields = fieldsForEntity(entityType, entityId);
  const fieldValues = currentHourRow ? listFieldValues(entityType, entityId, date) : [];

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{entityName}</h1>
        <p className="text-sm text-muted-foreground">Production entry for {date}</p>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Daily Target" value={formatNumber(dailyTarget.target_value)} />
        <StatCard label="Achieved So Far" value={formatNumber(achieved)} tone="success" />
        <StatCard label="Remaining Target" value={formatNumber(remaining)} tone="warning" />
        <StatCard label="Achievement %" value={`${achievementPct}%`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Hourly Breakdown</CardTitle>
          <CardDescription>Enter actual production for each elapsed hour.</CardDescription>
        </CardHeader>
        <CardContent>
          {hourlyTargets.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">
              No working-hour grid is configured for today.
            </p>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Hour</Th>
                  <Th>Target</Th>
                  <Th>Actual</Th>
                  <Th>Status</Th>
                </Tr>
              </Thead>
              <Tbody>
                {hourlyTargets.map((row) => {
                  const status = row.is_break_hour
                    ? "Break"
                    : nowMin >= toMinutes(row.hour_end)
                      ? "Elapsed"
                      : nowMin >= toMinutes(row.hour_start) && nowMin < toMinutes(row.hour_end)
                        ? "Now"
                        : "Upcoming";

                  const statusVariant =
                    status === "Break"
                      ? "default"
                      : status === "Elapsed"
                        ? "success"
                        : status === "Now"
                          ? "primary"
                          : "default";

                  const actual = actualByHour.get(row.hour_start);
                  const windowOpen = isWithinTargetWindow(toMinutes(row.hour_start), nowMin, window);
                  const boundOverride = overrideHourlyTargetAction.bind(null, entityType, entityId, row.hour_start);
                  const boundActual = saveActualAction.bind(null, entityType, entityId, row.hour_start, row.hour_end);

                  return (
                    <Tr key={row.hour_start}>
                      <Td className="whitespace-nowrap font-medium text-foreground">
                        {row.hour_start} - {row.hour_end}
                      </Td>
                      <Td>
                        <div className="flex flex-col gap-1">
                          <span className="tabular-nums">{formatNumber(row.adjusted_target)}</span>
                          {!row.is_break_hour && windowOpen && !row.locked && (
                            <form action={boundOverride} className="flex items-center gap-1">
                              <Input
                                name="adjusted_target"
                                type="number"
                                min={0}
                                step="1"
                                defaultValue={row.adjusted_target}
                                className="h-8 w-20 px-2 py-1 text-xs"
                              />
                              <Button type="submit" size="sm" variant="secondary">
                                Set
                              </Button>
                            </form>
                          )}
                          {!row.is_break_hour && !windowOpen && window.is_restriction_enabled && (
                            <span className="text-xs text-muted-foreground">
                              Target locked outside {windowRangeLabel(row.hour_start, window)} window
                            </span>
                          )}
                        </div>
                      </Td>
                      <Td>
                        {row.is_break_hour ? (
                          <span className="text-muted-foreground">—</span>
                        ) : (
                          <form action={boundActual} className="flex items-center gap-1">
                            <Input
                              name="actual_value"
                              type="number"
                              min={0}
                              step="1"
                              defaultValue={actual?.actual_value ?? ""}
                              placeholder="0"
                              required
                              className="h-9 w-24"
                            />
                            <Button type="submit" size="sm">
                              Save
                            </Button>
                          </form>
                        )}
                      </Td>
                      <Td>
                        <Badge variant={statusVariant}>{status}</Badge>
                        {row.is_break_hour && row.hour_start && (
                          <span className="ml-2 text-xs text-muted-foreground">Break hour</span>
                        )}
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      {currentHourRow && (
        <Card>
          <CardHeader>
            <CardTitle>Manpower</CardTitle>
            <CardDescription>
              Current hour: {currentHourRow.hour_start} - {currentHourRow.hour_end}
            </CardDescription>
          </CardHeader>
          <form
            action={saveManpowerAction.bind(
              null,
              entityType,
              entityId,
              currentHourRow.hour_start,
              currentHourRow.hour_end
            )}
          >
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="headcount_present">Headcount Present</Label>
                <Input
                  id="headcount_present"
                  name="headcount_present"
                  type="number"
                  min={0}
                  step="1"
                  required
                  defaultValue={currentManpower?.headcount_present ?? ""}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="headcount_planned">Headcount Planned</Label>
                <Input
                  id="headcount_planned"
                  name="headcount_planned"
                  type="number"
                  min={0}
                  step="1"
                  required
                  defaultValue={currentManpower?.headcount_planned ?? ""}
                />
              </div>
            </CardContent>
            <CardFooter>
              <Button type="submit">Save Manpower</Button>
            </CardFooter>
          </form>
        </Card>
      )}

      {currentHourRow && customFields.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Additional Metrics</CardTitle>
            <CardDescription>
              Current hour: {currentHourRow.hour_start} - {currentHourRow.hour_end}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            {customFields.map((field) => {
              const existingValue = fieldValues.find(
                (v) => v.field_id === field.field_id && v.hour_start === currentHourRow.hour_start
              );
              const boundSaveField = saveFieldValueAction.bind(
                null,
                field.field_id,
                entityType,
                entityId,
                currentHourRow.hour_start,
                currentHourRow.hour_end
              );
              return (
                <form key={field.field_id} action={boundSaveField} className="flex items-end gap-3">
                  <div className="flex flex-1 flex-col gap-2">
                    <Label htmlFor={`field_${field.field_id}`}>
                      {field.field_label}
                      {field.unit ? ` (${field.unit})` : ""}
                    </Label>
                    <Input
                      id={`field_${field.field_id}`}
                      name="numeric_value"
                      type="number"
                      min={field.min_value ?? undefined}
                      max={field.max_value ?? undefined}
                      step="any"
                      required={field.is_required}
                      defaultValue={existingValue?.numeric_value ?? field.default_value ?? ""}
                    />
                  </div>
                  <Button type="submit">Save</Button>
                </form>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
