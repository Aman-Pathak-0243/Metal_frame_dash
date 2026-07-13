import Link from "next/link";
import { getSession } from "@/lib/auth";
import { listStations, listSubstations } from "@/lib/csv/stations";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import { createStationAction, renameStationAction, setStationActiveAction } from "./actions";
import type { Station } from "@/lib/types";

function substationCount(stationId: string, allSubstations: ReturnType<typeof listSubstations>) {
  return allSubstations.filter((s) => s.station_id === stationId && s.is_active).length;
}

function StationRow({
  station,
  substationCountForStation,
}: {
  station: Station;
  substationCountForStation: number;
}) {
  const boundRename = renameStationAction.bind(null, station.station_id);
  const boundToggle = setStationActiveAction.bind(null, station.station_id, !station.is_active);

  return (
    <Tr>
      <Td className="font-medium text-foreground">{station.station_name}</Td>
      <Td>{station.station_code}</Td>
      <Td>{substationCountForStation}</Td>
      <Td>
        <Badge variant={station.is_active ? "success" : "danger"}>
          {station.is_active ? "Active" : "Inactive"}
        </Badge>
      </Td>
      <Td>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/admin/stations/${station.station_id}`}
            className="text-sm font-medium text-primary hover:underline"
          >
            Manage Substations
          </Link>
          <details className="inline-block">
            <summary className="cursor-pointer list-none rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-surface-muted">
              Rename
            </summary>
            <form
              action={boundRename}
              className="mt-2 flex flex-col gap-2 rounded-lg border border-border bg-surface-muted p-3"
            >
              <Input
                name="station_name"
                defaultValue={station.station_name}
                required
                placeholder="Station name"
              />
              <Input
                name="station_code"
                defaultValue={station.station_code}
                required
                placeholder="Station code"
              />
              <Input
                name="description"
                defaultValue={station.description}
                placeholder="Description"
              />
              <Button type="submit" size="sm">
                Save
              </Button>
            </form>
          </details>
          <form action={boundToggle}>
            <Button
              type="submit"
              size="sm"
              variant={station.is_active ? "destructive" : "secondary"}
            >
              {station.is_active ? "Deactivate" : "Reactivate"}
            </Button>
          </form>
        </div>
      </Td>
    </Tr>
  );
}

export default async function StationsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const session = await getSession();
  const allStations = listStations(true);
  const activeStations = allStations.filter((s) => s.is_active);
  const inactiveStations = allStations.filter((s) => !s.is_active);
  const allSubstations = listSubstations(undefined, true);

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Stations</h1>
        <p className="text-sm text-muted-foreground">
          Create and manage the top-level production stations for {session!.full_name}&apos;s
          factory.
        </p>
      </div>

      {error && (
        <p className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger">{error}</p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Create Station</CardTitle>
          <CardDescription>Add a new production station.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={createStationAction} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="station_name">Station Name</Label>
                <Input id="station_name" name="station_name" required placeholder="e.g. Cutting" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="station_code">Station Code</Label>
                <Input id="station_code" name="station_code" required placeholder="e.g. CUT" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="description">Description</Label>
                <Input id="description" name="description" placeholder="Optional" />
              </div>
            </div>
            <div>
              <Button type="submit">Create Station</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Active Stations</CardTitle>
          <CardDescription>{activeStations.length} station(s)</CardDescription>
        </CardHeader>
        <CardContent>
          {activeStations.length === 0 ? (
            <p className="text-sm text-muted-foreground">No stations yet — create one above.</p>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Name</Th>
                  <Th>Code</Th>
                  <Th># Substations</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {activeStations.map((station) => (
                  <StationRow
                    key={station.station_id}
                    station={station}
                    substationCountForStation={substationCount(station.station_id, allSubstations)}
                  />
                ))}
              </Tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      {inactiveStations.length > 0 && (
        <details>
          <summary className="cursor-pointer list-none text-sm font-medium text-muted-foreground hover:text-foreground">
            Inactive Stations ({inactiveStations.length})
          </summary>
          <Card className="mt-3">
            <CardContent className="pt-5">
              <Table>
                <Thead>
                  <Tr>
                    <Th>Name</Th>
                    <Th>Code</Th>
                    <Th># Substations</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {inactiveStations.map((station) => (
                    <StationRow
                      key={station.station_id}
                      station={station}
                      substationCountForStation={substationCount(
                        station.station_id,
                        allSubstations
                      )}
                    />
                  ))}
                </Tbody>
              </Table>
            </CardContent>
          </Card>
        </details>
      )}
    </div>
  );
}
