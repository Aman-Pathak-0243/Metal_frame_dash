import Link from "next/link";
import { getSession } from "@/lib/auth";
import { listStations } from "@/lib/csv/stations";
import { getDailyTarget } from "@/lib/csv/targets";
import { getHourlyActuals } from "@/lib/csv/actuals";
import { recomputeHourlyTargets } from "@/lib/services/redistribution";
import { todayISO, hhmmNow, toMinutes, formatNumber } from "@/lib/utils";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

interface StationRow {
  station_id: string;
  station_name: string;
  station_code: string;
  target: number;
  achieved: number;
  achievementPct: number;
}

function achievementTone(pct: number): "success" | "warning" | "danger" {
  if (pct >= 95) return "success";
  if (pct >= 80) return "warning";
  return "danger";
}

export default async function FactoryDashboardPage() {
  const session = await getSession();
  void session; // identity available for future audit/scoping use

  const date = todayISO();
  const nowMinutes = toMinutes(hhmmNow());
  const stations = listStations();

  const configured: StationRow[] = [];
  const notConfigured: { station_id: string; station_name: string; station_code: string }[] = [];

  for (const station of stations) {
    await recomputeHourlyTargets("station", station.station_id, date, nowMinutes);
    const daily = getDailyTarget("station", station.station_id, date);
    if (!daily) {
      notConfigured.push({
        station_id: station.station_id,
        station_name: station.station_name,
        station_code: station.station_code,
      });
      continue;
    }
    const actuals = getHourlyActuals("station", station.station_id, date);
    const achieved = actuals.reduce((sum, a) => sum + a.actual_value, 0);
    const target = daily.target_value;
    const achievementPct = target > 0 ? (achieved / target) * 100 : 0;
    configured.push({
      station_id: station.station_id,
      station_name: station.station_name,
      station_code: station.station_code,
      target,
      achieved,
      achievementPct,
    });
  }

  configured.sort((a, b) => b.achievementPct - a.achievementPct);

  const totalTarget = configured.reduce((sum, s) => sum + s.target, 0);
  const totalAchieved = configured.reduce((sum, s) => sum + s.achieved, 0);
  const factoryAchievementPct = totalTarget > 0 ? (totalAchieved / totalTarget) * 100 : 0;

  return (
    <div className="flex flex-col gap-6 max-w-6xl">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Factory Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Today&apos;s production performance across all active stations — {date}.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Target" value={formatNumber(totalTarget)} />
        <StatCard label="Total Achieved" value={formatNumber(totalAchieved)} />
        <StatCard
          label="Factory Achievement %"
          value={`${formatNumber(factoryAchievementPct, 1)}%`}
          tone={achievementTone(factoryAchievementPct)}
        />
        <StatCard label="# Stations Active Today" value={formatNumber(configured.length)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Stations Ranked by Achievement %</CardTitle>
          <CardDescription>
            {configured.length} station(s) with a target set for today.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {configured.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No stations have a target configured for today yet.
            </p>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Station</Th>
                  <Th>Target</Th>
                  <Th>Achieved</Th>
                  <Th>Achievement %</Th>
                </Tr>
              </Thead>
              <Tbody>
                {configured.map((s) => (
                  <Tr key={s.station_id}>
                    <Td className="font-medium text-foreground">
                      <Link
                        href={`/dashboard/station/${s.station_id}`}
                        className="hover:underline"
                      >
                        {s.station_name}{" "}
                        <span className="text-xs text-muted-foreground">({s.station_code})</span>
                      </Link>
                    </Td>
                    <Td>{formatNumber(s.target)}</Td>
                    <Td>{formatNumber(s.achieved)}</Td>
                    <Td>
                      <Badge variant={achievementTone(s.achievementPct)}>
                        {formatNumber(s.achievementPct, 1)}%
                      </Badge>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      {notConfigured.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Not Yet Configured Today</CardTitle>
            <CardDescription>
              These active stations don&apos;t have a daily target set for {date}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="flex flex-col gap-2">
              {notConfigured.map((s) => (
                <li key={s.station_id}>
                  <Link
                    href={`/dashboard/station/${s.station_id}`}
                    className="flex items-center justify-between rounded-lg border border-border px-4 py-3 text-sm hover:bg-surface-muted"
                  >
                    <span className="font-medium text-foreground">{s.station_name}</span>
                    <span className="text-xs text-muted-foreground">{s.station_code}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
