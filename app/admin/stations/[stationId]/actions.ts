"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { createSubstation, renameSubstation, setSubstationActive } from "@/lib/csv/stations";
import { logAudit } from "@/lib/csv/audit";

function substationsPath(stationId: string) {
  return `/admin/stations/${stationId}`;
}

export async function createSubstationAction(stationId: string, formData: FormData): Promise<void> {
  const session = await getSession();
  const substation_name = String(formData.get("substation_name") ?? "").trim();
  const substation_code = String(formData.get("substation_code") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  let substation;
  try {
    substation = await createSubstation({
      station_id: stationId,
      substation_name,
      substation_code,
      description,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create substation.";
    redirect(`${substationsPath(stationId)}?error=${encodeURIComponent(message)}`);
  }

  await logAudit({
    entity_type: "substation",
    entity_id: substation.substation_id,
    action: "create",
    performed_by: session?.user_id ?? "unknown",
    new_value: `${substation.substation_name} (${substation.substation_code})`,
  });

  revalidatePath(`/admin/stations/${stationId}`);
}

export async function renameSubstationAction(
  stationId: string,
  substationId: string,
  formData: FormData
): Promise<void> {
  const session = await getSession();
  const substation_name = String(formData.get("substation_name") ?? "").trim();
  const substation_code = String(formData.get("substation_code") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  try {
    await renameSubstation(substationId, { substation_name, substation_code, description });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to rename substation.";
    redirect(`${substationsPath(stationId)}?error=${encodeURIComponent(message)}`);
  }

  await logAudit({
    entity_type: "substation",
    entity_id: substationId,
    action: "update",
    performed_by: session?.user_id ?? "unknown",
    field_changed: "substation_name,substation_code,description",
    new_value: `${substation_name} (${substation_code})`,
  });

  revalidatePath(`/admin/stations/${stationId}`);
}

export async function setSubstationActiveAction(
  stationId: string,
  substationId: string,
  isActive: boolean
): Promise<void> {
  const session = await getSession();

  try {
    await setSubstationActive(substationId, isActive);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update substation status.";
    redirect(`${substationsPath(stationId)}?error=${encodeURIComponent(message)}`);
  }

  await logAudit({
    entity_type: "substation",
    entity_id: substationId,
    action: "update",
    performed_by: session?.user_id ?? "unknown",
    field_changed: "is_active",
    new_value: String(isActive),
  });

  revalidatePath(`/admin/stations/${stationId}`);
}
