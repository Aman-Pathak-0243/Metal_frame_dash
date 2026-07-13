import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";

const DATA_DIR = path.join(process.cwd(), "data");

function filePath(name: string): string {
  return path.join(DATA_DIR, name);
}

// Per-file async mutex — serializes concurrent writes to the same CSV within
// this Node process (Section 18 "File Lock" / "Concurrent Editing", simplified
// for a single-instance deployment with no external lock manager).
const locks = new Map<string, Promise<unknown>>();

async function withLock<T>(name: string, fn: () => Promise<T> | T): Promise<T> {
  const prior = locks.get(name) ?? Promise.resolve();
  const run = prior.then(fn, fn);
  locks.set(
    name,
    run.catch(() => undefined)
  );
  return run;
}

export function readCsvRaw(name: string): Record<string, string>[] {
  const p = filePath(name);
  if (!fs.existsSync(p)) return [];
  const text = fs.readFileSync(p, "utf-8");
  if (!text.trim()) return [];
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  return parsed.data;
}

export async function writeCsvRaw(
  name: string,
  columns: string[],
  rows: Record<string, string>[]
): Promise<void> {
  await withLock(name, () => {
    const csv = Papa.unparse(
      { fields: columns, data: rows.map((r) => columns.map((c) => r[c] ?? "")) },
      { newline: "\n" }
    );
    const p = filePath(name);
    const tmp = `${p}.tmp-${process.pid}-${Date.now()}`;
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(tmp, csv + "\n", "utf-8");
    fs.renameSync(tmp, p); // atomic on the same filesystem
  });
}

export function str(v: unknown): string {
  return v === null || v === undefined ? "" : String(v);
}

export function bool(v: string | undefined): boolean {
  return v === "true";
}

export function num(v: string | undefined, fallback = 0): number {
  if (v === undefined || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

export function numOrNull(v: string | undefined): number | null {
  if (v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
