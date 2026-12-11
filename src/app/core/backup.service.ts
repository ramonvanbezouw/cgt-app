import { Injectable, inject } from '@angular/core';
import {
  ARROW_PREFIX,
  CHALLENGE_PREFIX,
  BEHAVIOURS_KEY,
  CIRCLE_PREFIX,
  EntriesStore,
  MOOD_PREFIX,
  ENTRY_PREFIX,
  EXPERIMENT_PREFIX,
  TAGS_KEY,
} from './entries.store';
import { localDayKey } from '../features/dates';
import { Challenge, Circle, DownwardArrow, Experiment, FiveGEntry, MoodDay } from './models';
import { SettingsService } from './settings.service';
import { Sealed, deriveKey, open, seal } from './storage/crypto';
import { VaultService } from './storage/vault.service';
import {
  isArrow,
  isChallenge,
  isCircle,
  isEntry,
  isExperiment,
  isMood,
  isStringList,
} from './validate';

/** The file name for a backup, with the date as it is where the user is (not UTC). */
export function backupFileName(at: Date): string {
  return `cogito-backup-${localDayKey(at)}.json`;
}

export interface BackupData {
  entries: FiveGEntry[];
  /** Missing in backups made before challenging existed. */
  challenges?: Challenge[];
  circles?: Circle[];
  moods?: MoodDay[];
  experiments?: Experiment[];
  /** Missing in backups made before the downward arrow existed. */
  arrows?: DownwardArrow[];
  tags: string[];
  /** Missing in backups made before behaviour labels were editable. */
  behaviourTags?: string[];
}

interface BackupFileBase {
  app: 'cogito';
  format: 1;
  exportedAt: string;
}
interface PlainBackup extends BackupFileBase {
  encrypted: false;
  data: BackupData;
}
interface EncryptedBackup extends BackupFileBase {
  encrypted: true;
  salt: string;
  iterations: number;
  sealed: Sealed;
}
export type BackupFile = PlainBackup | EncryptedBackup;

export class BackupError extends Error {
  constructor(readonly reason: 'invalid' | 'needsSecret' | 'wrongSecret') {
    super(reason);
  }
}

/**
 * Backups are a file the user saves and keeps themselves. When a pincode is set, the file is
 * encrypted with the same key, so it can only be restored with that pincode.
 */
@Injectable({ providedIn: 'root' })
export class BackupService {
  private readonly vault = inject(VaultService);
  private readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);

  async buildFile(): Promise<BackupFile> {
    const data: BackupData = this.store.snapshot();
    const base: BackupFileBase = { app: 'cogito', format: 1, exportedAt: new Date().toISOString() };
    const key = this.vault.currentKey();
    const params = await this.vault.lockParams();
    if (key && params) {
      return { ...base, encrypted: true, ...params, sealed: await seal(key, data) };
    }
    return { ...base, encrypted: false, data };
  }

  async download(): Promise<void> {
    const file = await this.buildFile();
    const blob = new Blob([JSON.stringify(file)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = backupFileName(new Date(file.exportedAt));
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    await this.settings.update({ lastBackupAt: file.exportedAt });
  }

  parse(text: string): BackupFile {
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      throw new BackupError('invalid');
    }
    const f = json as Partial<BackupFile>;
    if (f?.app !== 'cogito' || f.format !== 1) throw new BackupError('invalid');
    return f as BackupFile;
  }

  async decrypt(file: BackupFile, secret?: string): Promise<BackupData> {
    if (!file.encrypted) return file.data;
    if (!secret) throw new BackupError('needsSecret');
    try {
      const key = await deriveKey(secret, { salt: file.salt, iterations: file.iterations });
      return await open<BackupData>(key, file.sealed);
    } catch {
      throw new BackupError('wrongSecret');
    }
  }

  /**
   * Replaces all current data with the backup's content. Every item is checked first: a file
   * with anything broken in it is refused as a whole, before current data is touched. The data
   * as it was is kept, so the import can be undone once (see `VaultService.undoImport`).
   */
  async restore(data: BackupData): Promise<void> {
    if (!isValidBackupData(data)) throw new BackupError('invalid');
    const items = new Map<string, unknown>();
    for (const e of data.entries) items.set(ENTRY_PREFIX + e.id, e);
    for (const c of data.challenges ?? []) items.set(CHALLENGE_PREFIX + c.id, c);
    for (const c of data.circles ?? []) items.set(CIRCLE_PREFIX + c.id, c);
    for (const m of data.moods ?? []) items.set(MOOD_PREFIX + m.date, m);
    for (const x of data.experiments ?? []) items.set(EXPERIMENT_PREFIX + x.id, x);
    for (const a of data.arrows ?? []) items.set(ARROW_PREFIX + a.id, a);
    items.set(TAGS_KEY, data.tags);
    if (data.behaviourTags) items.set(BEHAVIOURS_KEY, data.behaviourTags);
    await this.vault.replaceAll(items);
  }
}

function isValidBackupData(d: unknown): d is BackupData {
  if (typeof d !== 'object' || d === null) return false;
  const data = d as Partial<Record<keyof BackupData, unknown>>;
  const listOf = (v: unknown, ok: (x: unknown) => boolean, optional: boolean) =>
    v === undefined ? optional : Array.isArray(v) && v.every(ok);
  return (
    listOf(data.entries, isEntry, false) &&
    isStringList(data.tags) &&
    listOf(data.challenges, isChallenge, true) &&
    listOf(data.circles, isCircle, true) &&
    listOf(data.moods, isMood, true) &&
    listOf(data.experiments, isExperiment, true) &&
    listOf(data.arrows, isArrow, true) &&
    (data.behaviourTags === undefined || isStringList(data.behaviourTags))
  );
}
