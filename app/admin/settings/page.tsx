import { getSession } from "@/lib/auth";
import { listStations } from "@/lib/csv/stations";
import {
  listWorkingHours,
  listBreaks,
  resolveTargetWindow,
  getSetting,
} from "@/lib/csv/config";
import {
  updateWorkingHoursAction,
  createBreakAction,
  deleteBreakAction,
  updateTargetWindowAction,
  updateDefaultStrategyAction,
} from "./actions";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import type { BreakType, RecurrenceType } from "@/lib/types";

const BREAK_TYPE_OPTIONS: { value: BreakType; label: string }[] = [
  { value: "lunch", label: "Lunch" },
  { value: "gathering", label: "Gathering" },
  { value: "tea", label: "Tea" },
  { value: "maintenance", label: "Maintenance" },
  { value: "meeting", label: "Meeting" },
  { value: "power_shutdown", label: "Power Shutdown" },
  { value: "custom", label: "Custom" },
];

const BREAK_TYPE_LABELS: Record<BreakType, string> = Object.fromEntries(
  BREAK_TYPE_OPTIONS.map((o) => [o.value, o.label])
) as Record<BreakType, string>;

const RECURRENCE_LABELS: Record<RecurrenceType, string> = {
  daily: "Daily",
  specific_date: "Specific Date",
  weekly_days: "Weekly",
};

export default async function AdminSettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ breakError?: string; workingHoursError?: string }>;
}) {
  const session = await getSession();
  const { breakError, workingHoursError } = await searchParams;

  const workingHours = listWorkingHours().find((w) => w.day_of_week === "ALL");
  const breaks = listBreaks();
  const stations = listStations(true);
  const stationNameById = new Map(stations.map((s) => [s.station_id, s.station_name]));
  const targetWindow = resolveTargetWindow("");
  const defaultStrategy = getSetting("default_redistribution_strategy", "automatic");

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Settings</h1>
        <p className="text-sm text-muted-foreground">
          Factory-wide configuration for working hours, breaks, target update windows, and redistribution defaults.
        </p>
      </div>

      {/* 1. Working Hours */}
      <Card>
        <CardHeader>
          <CardTitle>Working Hours</CardTitle>
          <CardDescription>
            Factory-wide start and end time used for hourly target slot generation.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={updateWorkingHoursAction} className="flex flex-col gap-4">
            {workingHoursError && (
              <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{workingHoursError}</p>
            )}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="day_start_time">Day Start Time</Label>
                <Input
                  id="day_start_time"
                  name="day_start_time"
                  type="time"
                  required
                  defaultValue={workingHours?.day_start_time ?? "08:00"}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="day_end_time">Day End Time</Label>
                <Input
                  id="day_end_time"
                  name="day_end_time"
                  type="time"
                  required
                  defaultValue={workingHours?.day_end_time ?? "18:00"}
                />
              </div>
            </div>
            <div>
              <Button type="submit">Save Working Hours</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 2. Breaks */}
      <Card>
        <CardHeader>
          <CardTitle>Breaks</CardTitle>
          <CardDescription>
            Factory-wide or station-specific breaks that are excluded from hourly production targets.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {breakError && (
            <p className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{breakError}</p>
          )}

          {breaks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No breaks configured yet — add one below.</p>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Name</Th>
                  <Th>Type</Th>
                  <Th>Scope</Th>
                  <Th>Time Range</Th>
                  <Th>Recurrence</Th>
                  <Th className="text-right">Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {breaks.map((b) => {
                  const boundDelete = deleteBreakAction.bind(null, b.break_id);
                  return (
                    <Tr key={b.break_id}>
                      <Td>{b.break_name}</Td>
                      <Td>{BREAK_TYPE_LABELS[b.break_type] ?? b.break_type}</Td>
                      <Td>{b.station_id ? stationNameById.get(b.station_id) ?? b.station_id : "Factory-wide"}</Td>
                      <Td>
                        {b.start_time} – {b.end_time}
                      </Td>
                      <Td>{RECURRENCE_LABELS[b.recurrence_type] ?? b.recurrence_type}</Td>
                      <Td className="text-right">
                        <form action={boundDelete}>
                          <Button type="submit" variant="destructive" size="sm">
                            Delete
                          </Button>
                        </form>
                      </Td>
                    </Tr>
                  );
                })}
              </Tbody>
            </Table>
          )}

          <form action={createBreakAction} className="flex flex-col gap-4 border-t border-border pt-5">
            <p className="text-sm font-medium text-foreground">Add Break</p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="break_name">Break Name</Label>
                <Input id="break_name" name="break_name" required placeholder="e.g. Lunch" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="break_type">Break Type</Label>
                <Select id="break_type" name="break_type" required defaultValue="custom">
                  {BREAK_TYPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="station_id">Scope</Label>
                <Select id="station_id" name="station_id" defaultValue="">
                  <option value="">Factory-wide</option>
                  {stations
                    .filter((s) => s.is_active)
                    .map((s) => (
                      <option key={s.station_id} value={s.station_id}>
                        {s.station_name}
                      </option>
                    ))}
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="start_time">Start Time</Label>
                  <Input id="start_time" name="start_time" type="time" required />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="end_time">End Time</Label>
                  <Input id="end_time" name="end_time" type="time" required />
                </div>
              </div>
            </div>
            <div>
              <Button type="submit">Add Break</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 3. Target Update Window */}
      <Card>
        <CardHeader>
          <CardTitle>Target Update Window</CardTitle>
          <CardDescription>
            When enabled, Managers can only edit an hour&apos;s target during the window after that hour starts
            (default: first 15 minutes). Automatic recompute always runs regardless of this setting.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={updateTargetWindowAction} className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <input
                id="is_restriction_enabled"
                name="is_restriction_enabled"
                type="checkbox"
                defaultChecked={targetWindow.is_restriction_enabled}
                className="h-5 w-9 cursor-pointer appearance-none rounded-full bg-surface-muted border border-border transition-colors checked:bg-primary relative before:absolute before:left-0.5 before:top-0.5 before:h-3.5 before:w-3.5 before:rounded-full before:bg-white before:transition-transform checked:before:translate-x-4"
              />
              <Label htmlFor="is_restriction_enabled">Restrict target edits to the update window</Label>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="window_duration_minutes">Window Duration (minutes)</Label>
                <Input
                  id="window_duration_minutes"
                  name="window_duration_minutes"
                  type="number"
                  min={1}
                  required
                  defaultValue={targetWindow.window_duration_minutes}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="grace_period_minutes">Grace Period (minutes)</Label>
                <Input
                  id="grace_period_minutes"
                  name="grace_period_minutes"
                  type="number"
                  min={0}
                  required
                  defaultValue={targetWindow.grace_period_minutes}
                />
              </div>
            </div>
            <div>
              <Button type="submit">Save Target Update Window</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* 4. Redistribution Default */}
      <Card>
        <CardHeader>
          <CardTitle>Redistribution Default</CardTitle>
          <CardDescription>
            Default redistribution strategy applied to new daily targets.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={updateDefaultStrategyAction} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="default_redistribution_strategy">Default Strategy</Label>
              <Select
                id="default_redistribution_strategy"
                name="default_redistribution_strategy"
                defaultValue={defaultStrategy}
              >
                <option value="automatic">Automatic (Even Redistribution)</option>
                <option value="manual">Manual</option>
                <option value="fixed">Fixed</option>
              </Select>
            </div>
            <div>
              <Button type="submit">Save Default Strategy</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
