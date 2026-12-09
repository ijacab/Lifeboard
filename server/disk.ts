import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Saved } from "./core";

/** A phone or other screen allowed to sync. Only a hash of its token is kept. */
export interface Device {
  id: string;
  name: string;
  hash: string;
  createdAt: number;
  lastSeen?: number;
}

/** How many daily backups to keep. */
const BACKUPS = 7;

/** The hub's files: state.json, devices.json and a backups folder, in one directory. */
export class Disk {
  constructor(readonly dir: string) {
    mkdirSync(join(dir, "backups"), { recursive: true });
  }

  private read<T>(name: string): T | undefined {
    const file = join(this.dir, name);
    if (!existsSync(file)) return undefined;
    try {
      return JSON.parse(readFileSync(file, "utf8")) as T;
    } catch {
      // a damaged file: keep it for a person to look at, and start again from the last backup or empty
      renameSync(file, `${file}.damaged-${Date.now()}`);
      return undefined;
    }
  }

  /** Written to a temporary file and renamed over the old one, so a power cut never leaves half a file. */
  private write(name: string, data: unknown) {
    const file = join(this.dir, name);
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, JSON.stringify(data));
    renameSync(tmp, file);
  }

  readState(): Saved | undefined {
    return this.read<Saved>("state.json") ?? this.latestBackup();
  }

  /** Saves the state, first keeping yesterday's (or whenever it was) as the day's backup. */
  writeState(saved: Saved, today: string) {
    const file = join(this.dir, "state.json");
    const backup = join(this.dir, "backups", `state-${today}.json`);
    if (existsSync(file) && !existsSync(backup)) {
      copyFileSync(file, backup);
      const all = this.backups();
      for (const old of all.slice(0, Math.max(0, all.length - BACKUPS))) unlinkSync(join(this.dir, "backups", old));
    }
    this.write("state.json", saved);
  }

  backups(): string[] {
    return readdirSync(join(this.dir, "backups"))
      .filter((f) => /^state-\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .sort();
  }

  private latestBackup(): Saved | undefined {
    const last = this.backups().at(-1);
    return last ? this.read<Saved>(join("backups", last)) : undefined;
  }

  readDevices(): Device[] {
    return this.read<Device[]>("devices.json") ?? [];
  }

  writeDevices(devices: Device[]) {
    this.write("devices.json", devices);
  }
}
