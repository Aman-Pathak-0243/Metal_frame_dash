"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createStation, renameStation, setStationActive } from "@/lib/csv/stations";
import { logAudit } from "@/lib/csv/audit";

const STATIONS_PATH = "/admin/stations";

export async function createStationAction(formData: FormData): Promise<void> {
  const session = await getSession();
  const station_name = String(formData.get("station_name") ?? "").trim();
  const station_code = String(formData.get("station_code") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  let station;
  try {
    station = await createStation({ station_name, station_code, description });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create station.";
    redirect(`${STATIONS_PATH}?error=${encodeURIComponent(message)}`);
  }

  await logAudit({
    entity_type: "station",
    entity_id: station.station_id,
    action: "create",
    performed_by: session?.user_id ?? "unknown",
    new_value: `${station.station_name} (${station.station_code})`,
  });

  revalidatePath("/admin/stations");
}

export async function renameStationAction(stationId: string, formData: FormData): Promise<void> {
  const session = await getSession();
  const station_name = String(formData.get("station_name") ?? "").trim();
  const station_code = String(formData.get("station_code") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  try {
    await renameStation(stationId, { station_name, station_code, description });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to rename station.";
    redirect(`${STATIONS_PATH}?error=${encodeURIComponent(message)}`);
  }

  await logAudit({
    entity_type: "station",
    entity_id: stationId,
    action: "update",
    performed_by: session?.user_id ?? "unknown",
    field_changed: "station_name,station_code,description",
    new_value: `${station_name} (${station_code})`,
  });

  revalidatePath("/admin/stations");
  revalidatePath(`/admin/stations/${stationId}`);
}

export async function setStationActiveAction(stationId: string, isActive: boolean): Promise<void> {
  const session = await getSession();

  try {
    await setStationActive(stationId, isActive);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update station status.";
    redirect(`${STATIONS_PATH}?error=${encodeURIComponent(message)}`);
  }

  await logAudit({
    entity_type: "station",
    entity_id: stationId,
    action: "update",
    performed_by: session?.user_id ?? "unknown",
    field_changed: "is_active",
    new_value: String(isActive),
  });

  revalidatePath("/admin/stations");
  revalidatePath(`/admin/stations/${stationId}`);
}
