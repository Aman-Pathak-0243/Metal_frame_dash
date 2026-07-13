import Link from "next/link";
import { getSession } from "@/lib/auth";
import { canAccessStation } from "@/lib/auth";
import { listStations, listSubstations } from "@/lib/csv/stations";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChevronRight, Factory, Layers } from "lucide-react";

export default async function ManagerHomePage() {
  const session = await getSession();
  const stations = listStations().filter((s) => canAccessStation(session!, s.station_id));

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          Welcome, {session!.full_name}
        </h1>
        <p className="text-sm text-muted-foreground">
          Select a station or substation to start entering today&apos;s production data.
        </p>
      </div>

      {stations.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            No stations are assigned to you yet — contact your admin.
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-5">
          {stations.map((station) => {
            const substations = listSubstations(station.station_id);
            return (
              <Card key={station.station_id}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <Factory className="h-5 w-5" />
                      </div>
                      <div>
                        <CardTitle>{station.station_name}</CardTitle>
                        <CardDescription>{station.station_code}</CardDescription>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-3">
                  <Link
                    href={`/manager/entry/station/${station.station_id}`}
                    className="flex items-center justify-between rounded-lg border border-border bg-surface-muted px-4 py-4 text-base font-medium text-foreground hover:bg-border/40"
                  >
                    <span>Enter station-level data</span>
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                  </Link>

                  {substations.length > 0 && (
                    <div className="flex flex-col gap-2">
                      <p className="flex items-center gap-2 text-xs font-medium uppercase text-muted-foreground">
                        <Layers className="h-4 w-4" /> Substations
                      </p>
                      {substations.map((sub) => (
                        <Link
                          key={sub.substation_id}
                          href={`/manager/entry/substation/${sub.substation_id}`}
                          className="flex items-center justify-between rounded-lg border border-border px-4 py-3 hover:bg-surface-muted"
                        >
                          <span className="flex items-center gap-2">
                            <span className="font-medium text-foreground">{sub.substation_name}</span>
                            <Badge>{sub.substation_code}</Badge>
                          </span>
                          <ChevronRight className="h-5 w-5 text-muted-foreground" />
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
