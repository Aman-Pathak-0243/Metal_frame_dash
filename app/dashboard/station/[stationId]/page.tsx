import { notFound } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getStation, listSubstations } from "@/lib/csv/stations";
import { getDailyTarget, getHourlyTargets } from "@/lib/csv/targets";
import { getHourlyActuals } from "@/lib/csv/actuals";
import { recomputeHourlyTargets } from "@/lib/services/redistribution";
import { todayISO, hhmmNow, toMinutes, formatNumber } from "@/lib/utils";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { TargetVsActualChart, type TargetVsActualPoint } from "@/components/charts/target-vs-actual-chart";
import {
  AchievementTrendChart,
  type AchievementTrendPoint,
} from "@/components/charts/achievement-trend-chart";
import type { EntityType } from "@/lib/types";

function achievementTone(pct: number): "success" | "warning" | "danger" {
  if (pct >= 95) return "success";
  if (pct >= 80) return "warning";
  return "danger";
}

interface EntityStats {
  target: number;
  achieved: number;
  remaining: number;
  achievementPct: number;
}

async function computeEntityStats(
  entityType: EntityType,
  entityId: string,
  date: string,
  nowMinutes: number
): Promise<EntityStats | null> {
  await recomputeHourlyTargets(entityType, entityId, date, nowMinutes);
  const daily = getDailyTarget(entityType, entityId, date);
  if (!daily) return null;
  const actuals = getHourlyActuals(entityType, entityId, date);
  const achieved = actuals.reduce((sum, a) => sum + a.actual_value, 0);
  const target = daily.target_value;
  const remaining = Math.max(0, target - achieved);
  const achievementPct = target > 0 ? (achieved / target) * 100 : 0;
  return { target, achieved, remaining, achievementPct };
}

export default async function StationDashboardPage({
  params,
}: {
  params: Promise<{ stationId: string }>;
}) {
  const { stationId } = await params;
  const session = await getSession();
  void session;

  const station = getStation(stationId);
  if (!station) notFound();

  const date = todayISO();
  const nowMinutes = toMinutes(hhmmNow());

  const stats = await computeEntityStats("station", stationId, date, nowMinutes);

  const hourlyTargets = getHourlyTargets("station", stationId, date);
  const actuals = getHourlyActuals("station", stationId, date);
  const actualByHour = new Map(actuals.map((a) => [a.hour_start, a.actual_value]));

  const workingHours = hourlyTargets.filter((h) => !h.is_break_hour);

  const targetVsActualData: TargetVsActualPoint[] = workingHours.map((h) => ({
    hour: h.hour_start,
    target: h.adjusted_target,
    actual: actualByHour.has(h.hour_start) ? actualByHour.get(h.hour_start)! : null,
  }));

  const achievementTrendData: AchievementTrendPoint[] = workingHours
    .filter((h) => actualByHour.has(h.hour_start) && h.adjusted_target > 0)
    .map((h) => ({
      hour: h.hour_start,
      achievementPct: ((actualByHour.get(h.hour_start) ?? 0) / h.adjusted_target) * 100,
    }));

  const substations = listSubstations(stationId);
  const substationRows = await Promise.all(
    substations.map(async (sub) => ({
      substation: sub,
      stats: await computeEntityStats("substation", sub.substation_id, date, nowMinutes),
    }))
  );

  return (
    <div className="flex flex-col gap-6 max-w-6xl">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{station.station_name}</h1>
        <p className="text-sm text-muted-foreground">
          {station.station_code} — today&apos;s production performance, {date}.
        </p>
      </div>

      {!stats ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            No daily target has been configured for this station today.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Daily Target" value={formatNumber(stats.target)} />
          <StatCard label="Achieved" value={formatNumber(stats.achieved)} />
          <StatCard label="Remaining" value={formatNumber(stats.remaining)} />
          <StatCard
            label="Achievement %"
            value={`${formatNumber(stats.achievementPct, 1)}%`}
            tone={achievementTone(stats.achievementPct)}
          />
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Target vs Actual by Hour</CardTitle>
            <CardDescription>Hourly production against the redistributed target.</CardDescription>
          </CardHeader>
          <CardContent>
            <TargetVsActualChart data={targetVsActualData} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Achievement Trend</CardTitle>
            <CardDescription>Hour-by-hour achievement percentage.</CardDescription>
          </CardHeader>
          <CardContent>
            <AchievementTrendChart data={achievementTrendData} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Substations</CardTitle>
          <CardDescription>
            {substations.length} substation(s) under {station.station_name}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {substationRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No substations yet — add one from the admin section.
            </p>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Substation</Th>
                  <Th>Target</Th>
                  <Th>Achieved</Th>
                  <Th>Achievement %</Th>
                </Tr>
              </Thead>
              <Tbody>
                {substationRows.map(({ substation, stats: subStats }) => (
                  <Tr key={substation.substation_id}>
                    <Td className="font-medium text-foreground">
                      {substation.substation_name}{" "}
                      <span className="text-xs text-muted-foreground">
                        ({substation.substation_code})
                      </span>
                    </Td>
                    {subStats ? (
                      <>
                        <Td>{formatNumber(subStats.target)}</Td>
                        <Td>{formatNumber(subStats.achieved)}</Td>
                        <Td>
                          <Badge variant={achievementTone(subStats.achievementPct)}>
                            {formatNumber(subStats.achievementPct, 1)}%
                          </Badge>
                        </Td>
                      </>
                    ) : (
                      <Td colSpan={3} className="text-muted-foreground">
                        Not yet configured today
                      </Td>
                    )}
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
