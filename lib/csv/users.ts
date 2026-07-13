import { readCsvRaw, writeCsvRaw, str, bool } from "./core";
import { nextId, nowISO } from "../utils";
import type { User } from "../types";

const USERS_FILE = "users.csv";
const USERS_COLUMNS = [
  "user_id",
  "username",
  "password_hash",
  "full_name",
  "role",
  "assigned_station_ids",
  "is_active",
  "created_at",
];

function rowToUser(r: Record<string, string>): User {
  return {
    user_id: r.user_id,
    username: r.username,
    password_hash: r.password_hash,
    full_name: r.full_name,
    role: r.role as User["role"],
    assigned_station_ids: r.assigned_station_ids ?? "",
    is_active: bool(r.is_active),
    created_at: r.created_at,
  };
}

function userToRow(u: User): Record<string, string> {
  return {
    user_id: u.user_id,
    username: u.username,
    password_hash: u.password_hash,
    full_name: u.full_name,
    role: u.role,
    assigned_station_ids: u.assigned_station_ids,
    is_active: str(u.is_active),
    created_at: u.created_at,
  };
}

export function listUsers(): User[] {
  return readCsvRaw(USERS_FILE).map(rowToUser);
}

export function findUserByUsername(username: string): User | undefined {
  return listUsers().find((u) => u.username.toLowerCase() === username.toLowerCase() && u.is_active);
}

export function getUser(userId: string): User | undefined {
  return listUsers().find((u) => u.user_id === userId);
}

export async function createUser(input: {
  username: string;
  password_hash: string;
  full_name: string;
  role: User["role"];
  assigned_station_ids: string;
}): Promise<User> {
  const all = readCsvRaw(USERS_FILE).map(rowToUser);
  if (all.some((u) => u.username.toLowerCase() === input.username.toLowerCase())) {
    throw new Error(`Username "${input.username}" is already taken.`);
  }
  const user: User = {
    user_id: nextId("USR", all.map((u) => u.user_id)),
    username: input.username,
    password_hash: input.password_hash,
    full_name: input.full_name,
    role: input.role,
    assigned_station_ids: input.assigned_station_ids,
    is_active: true,
    created_at: nowISO(),
  };
  all.push(user);
  await writeCsvRaw(USERS_FILE, USERS_COLUMNS, all.map(userToRow));
  return user;
}
