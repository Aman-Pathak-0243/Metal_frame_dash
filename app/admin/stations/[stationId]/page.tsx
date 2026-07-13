import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSession } from "@/lib/auth";
import { getStation, listSubstations } from "@/lib/csv/stations";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, Thead, Tbody, Tr, Th, Td } from "@/components/ui/table";
import {
  createSubstationAction,
  renameSubstationAction,
  setSubstationActiveAction,
} from "./actions";
import type { Substation } from "@/lib/types";

function SubstationRow({ stationId, substation }: { stationId: string; substation: Substation }) {
  const boundRename = renameSubstationAction.bind(null, stationId, substation.substation_id);
  const boundToggle = setSubstationActiveAction.bind(
    null,
    stationId,
    substation.substation_id,
    !substation.is_active
  );

  return (
    <Tr>
      <Td className="font-medium text-foreground">{substation.substation_name}</Td>
      <Td>{substation.substation_code}</Td>
      <Td>
        <Badge variant={substation.is_active ? "success" : "danger"}>
          {substation.is_active ? "Active" : "Inactive"}
        </Badge>
      </Td>
      <Td>
        <div className="flex flex-wrap items-center gap-2">
          <details className="inline-block">
            <summary className="cursor-pointer list-none rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-surface-muted">
              Rename
            </summary>
            <form
              action={boundRename}
              className="mt-2 flex flex-col gap-2 rounded-lg border border-border bg-surface-muted p-3"
            >
              <Input
                name="substation_name"
                defaultValue={substation.substation_name}
                required
                placeholder="Substation name"
              />
              <Input
                name="substation_code"
                defaultValue={substation.substation_code}
                required
                placeholder="Substation code"
              />
              <Input
                name="description"
                defaultValue={substation.description}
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
              variant={substation.is_active ? "destructive" : "secondary"}
            >
              {substation.is_active ? "Deactivate" : "Reactivate"}
            </Button>
          </form>
        </div>
      </Td>
    </Tr>
  );
}

export default async function StationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ stationId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { stationId } = await params;
  const { error } = await searchParams;
  const session = await getSession();
  void session;

  const station = getStation(stationId);
  if (!station) notFound();

  const allSubstations = listSubstations(stationId, true);
  const activeSubstations = allSubstations.filter((s) => s.is_active);
  const inactiveSubstations = allSubstations.filter((s) => !s.is_active);

  const boundCreate = createSubstationAction.bind(null, stationId);

  return (
    <div className="flex flex-col gap-6 max-w-5xl">
      <div className="flex flex-col gap-2">
        <Link
          href="/admin/stations"
          className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Stations
        </Link>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold text-foreground">{station.station_name}</h1>
          <Badge variant="default">{station.station_code}</Badge>
          <Badge variant={station.is_active ? "success" : "danger"}>
            {station.is_active ? "Active" : "Inactive"}
          </Badge>
        </div>
        {error && (
          <p className="rounded-lg bg-danger-bg px-4 py-3 text-sm text-danger">{error}</p>
        )}
        {station.description && (
          <p className="text-sm text-muted-foreground">{station.description}</p>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Create Substation</CardTitle>
          <CardDescription>Add a new substation under {station.station_name}.</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={boundCreate} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="substation_name">Substation Name</Label>
                <Input
                  id="substation_name"
                  name="substation_name"
                  required
                  placeholder="e.g. Cutting Line 1"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="substation_code">Substation Code</Label>
                <Input id="substation_code" name="substation_code" required placeholder="e.g. CUT-1" />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="description">Description</Label>
                <Input id="description" name="description" placeholder="Optional" />
              </div>
            </div>
            <div>
              <Button type="submit">Create Substation</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Substations</CardTitle>
          <CardDescription>{activeSubstations.length} active substation(s)</CardDescription>
        </CardHeader>
        <CardContent>
          {activeSubstations.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No substations yet — create one above.
            </p>
          ) : (
            <Table>
              <Thead>
                <Tr>
                  <Th>Name</Th>
                  <Th>Code</Th>
                  <Th>Status</Th>
                  <Th>Actions</Th>
                </Tr>
              </Thead>
              <Tbody>
                {activeSubstations.map((substation) => (
                  <SubstationRow
                    key={substation.substation_id}
                    stationId={stationId}
                    substation={substation}
                  />
                ))}
              </Tbody>
            </Table>
          )}
        </CardContent>
      </Card>

      {inactiveSubstations.length > 0 && (
        <details>
          <summary className="cursor-pointer list-none text-sm font-medium text-muted-foreground hover:text-foreground">
            Inactive Substations ({inactiveSubstations.length})
          </summary>
          <Card className="mt-3">
            <CardContent className="pt-5">
              <Table>
                <Thead>
                  <Tr>
                    <Th>Name</Th>
                    <Th>Code</Th>
                    <Th>Status</Th>
                    <Th>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {inactiveSubstations.map((substation) => (
                    <SubstationRow
                      key={substation.substation_id}
                      stationId={stationId}
                      substation={substation}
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
