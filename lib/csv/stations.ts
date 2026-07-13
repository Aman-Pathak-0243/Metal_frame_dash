import { readCsvRaw, writeCsvRaw, str, bool, num } from "./core";
import { nextId, nowISO } from "../utils";
import type { Station, Substation } from "../types";

const STATION_FILE = "stations.csv";
const STATION_COLUMNS = [
  "station_id",
  "station_name",
  "station_code",
  "description",
  "display_order",
  "is_active",
  "created_at",
  "updated_at",
];

const SUBSTATION_FILE = "substations.csv";
const SUBSTATION_COLUMNS = [
  "substation_id",
  "station_id",
  "substation_name",
  "substation_code",
  "description",
  "display_order",
  "is_active",
  "created_at",
  "updated_at",
];

function rowToStation(r: Record<string, string>): Station {
  return {
    station_id: r.station_id,
    station_name: r.station_name,
    station_code: r.station_code,
    description: r.description ?? "",
    display_order: num(r.display_order),
    is_active: bool(r.is_active),
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

function stationToRow(s: Station): Record<string, string> {
  return {
    station_id: s.station_id,
    station_name: s.station_name,
    station_code: s.station_code,
    description: s.description,
    display_order: str(s.display_order),
    is_active: str(s.is_active),
    created_at: s.created_at,
    updated_at: s.updated_at,
  };
}

export function listStations(includeInactive = false): Station[] {
  const rows = readCsvRaw(STATION_FILE).map(rowToStation);
  const filtered = includeInactive ? rows : rows.filter((s) => s.is_active);
  return filtered.sort((a, b) => a.display_order - b.display_order);
}

export function getStation(stationId: string): Station | undefined {
  return listStations(true).find((s) => s.station_id === stationId);
}

export async function createStation(input: {
  station_name: string;
  station_code: string;
  description: string;
}): Promise<Station> {
  const all = readCsvRaw(STATION_FILE).map(rowToStation);
  const name = input.station_name.trim();
  const code = input.station_code.trim().toUpperCase();
  if (!name || !code) throw new Error("Station name and code are required.");
  const dup = all.some(
    (s) =>
      s.is_active &&
      (s.station_name.toLowerCase() === name.toLowerCase() ||
        s.station_code.toLowerCase() === code.toLowerCase())
  );
  if (dup) throw new Error(`A station named "${name}" or coded "${code}" already exists.`);

  const station: Station = {
    station_id: nextId("STN", all.map((s) => s.station_id)),
    station_name: name,
    station_code: code,
    description: input.description ?? "",
    display_order: all.length,
    is_active: true,
    created_at: nowISO(),
    updated_at: nowISO(),
  };
  all.push(station);
  await writeCsvRaw(STATION_FILE, STATION_COLUMNS, all.map(stationToRow));
  return station;
}

export async function renameStation(
  stationId: string,
  patch: { station_name?: string; station_code?: string; description?: string }
): Promise<void> {
  const all = readCsvRaw(STATION_FILE).map(rowToStation);
  const idx = all.findIndex((s) => s.station_id === stationId);
  if (idx === -1) throw new Error("Station not found.");
  const name = patch.station_name?.trim() ?? all[idx].station_name;
  const code = patch.station_code?.trim().toUpperCase() ?? all[idx].station_code;
  const dup = all.some(
    (s, i) =>
      i !== idx &&
      s.is_active &&
      (s.station_name.toLowerCase() === name.toLowerCase() ||
        s.station_code.toLowerCase() === code.toLowerCase())
  );
  if (dup) throw new Error(`A station named "${name}" or coded "${code}" already exists.`);
  all[idx] = {
    ...all[idx],
    station_name: name,
    station_code: code,
    description: patch.description ?? all[idx].description,
    updated_at: nowISO(),
  };
  await writeCsvRaw(STATION_FILE, STATION_COLUMNS, all.map(stationToRow));
}

export async function setStationActive(stationId: string, isActive: boolean): Promise<void> {
  const all = readCsvRaw(STATION_FILE).map(rowToStation);
  const idx = all.findIndex((s) => s.station_id === stationId);
  if (idx === -1) throw new Error("Station not found.");
  all[idx] = { ...all[idx], is_active: isActive, updated_at: nowISO() };
  await writeCsvRaw(STATION_FILE, STATION_COLUMNS, all.map(stationToRow));
}

// ---- Substations ----

function rowToSubstation(r: Record<string, string>): Substation {
  return {
    substation_id: r.substation_id,
    station_id: r.station_id,
    substation_name: r.substation_name,
    substation_code: r.substation_code,
    description: r.description ?? "",
    display_order: num(r.display_order),
    is_active: bool(r.is_active),
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

function substationToRow(s: Substation): Record<string, string> {
  return {
    substation_id: s.substation_id,
    station_id: s.station_id,
    substation_name: s.substation_name,
    substation_code: s.substation_code,
    description: s.description,
    display_order: str(s.display_order),
    is_active: str(s.is_active),
    created_at: s.created_at,
    updated_at: s.updated_at,
  };
}

export function listSubstations(stationId?: string, includeInactive = false): Substation[] {
  const rows = readCsvRaw(SUBSTATION_FILE).map(rowToSubstation);
  const filtered = rows
    .filter((s) => includeInactive || s.is_active)
    .filter((s) => !stationId || s.station_id === stationId);
  return filtered.sort((a, b) => a.display_order - b.display_order);
}

export function getSubstation(substationId: string): Substation | undefined {
  return listSubstations(undefined, true).find((s) => s.substation_id === substationId);
}

export async function createSubstation(input: {
  station_id: string;
  substation_name: string;
  substation_code: string;
  description: string;
}): Promise<Substation> {
  const all = readCsvRaw(SUBSTATION_FILE).map(rowToSubstation);
  const name = input.substation_name.trim();
  const code = input.substation_code.trim().toUpperCase();
  if (!name || !code) throw new Error("Substation name and code are required.");
  const siblings = all.filter((s) => s.station_id === input.station_id && s.is_active);
  const dup = siblings.some(
    (s) =>
      s.substation_name.toLowerCase() === name.toLowerCase() ||
      s.substation_code.toLowerCase() === code.toLowerCase()
  );
  if (dup) throw new Error(`A substation named "${name}" or coded "${code}" already exists here.`);

  const substation: Substation = {
    substation_id: nextId("SUB", all.map((s) => s.substation_id)),
    station_id: input.station_id,
    substation_name: name,
    substation_code: code,
    description: input.description ?? "",
    display_order: siblings.length,
    is_active: true,
    created_at: nowISO(),
    updated_at: nowISO(),
  };
  all.push(substation);
  await writeCsvRaw(SUBSTATION_FILE, SUBSTATION_COLUMNS, all.map(substationToRow));
  return substation;
}

export async function renameSubstation(
  substationId: string,
  patch: { substation_name?: string; substation_code?: string; description?: string }
): Promise<void> {
  const all = readCsvRaw(SUBSTATION_FILE).map(rowToSubstation);
  const idx = all.findIndex((s) => s.substation_id === substationId);
  if (idx === -1) throw new Error("Substation not found.");
  const name = patch.substation_name?.trim() ?? all[idx].substation_name;
  const code = patch.substation_code?.trim().toUpperCase() ?? all[idx].substation_code;
  const dup = all.some(
    (s, i) =>
      i !== idx &&
      s.station_id === all[idx].station_id &&
      s.is_active &&
      (s.substation_name.toLowerCase() === name.toLowerCase() ||
        s.substation_code.toLowerCase() === code.toLowerCase())
  );
  if (dup) throw new Error(`A substation named "${name}" or coded "${code}" already exists here.`);
  all[idx] = {
    ...all[idx],
    substation_name: name,
    substation_code: code,
    description: patch.description ?? all[idx].description,
    updated_at: nowISO(),
  };
  await writeCsvRaw(SUBSTATION_FILE, SUBSTATION_COLUMNS, all.map(substationToRow));
}

export async function setSubstationActive(substationId: string, isActive: boolean): Promise<void> {
  const all = readCsvRaw(SUBSTATION_FILE).map(rowToSubstation);
  const idx = all.findIndex((s) => s.substation_id === substationId);
  if (idx === -1) throw new Error("Substation not found.");
  all[idx] = { ...all[idx], is_active: isActive, updated_at: nowISO() };
  await writeCsvRaw(SUBSTATION_FILE, SUBSTATION_COLUMNS, all.map(substationToRow));
}
