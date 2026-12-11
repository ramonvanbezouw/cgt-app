import { Injectable, inject } from '@angular/core';
import { EntriesStore } from './entries.store';
import { localDayKey } from '../features/dates';
import { RecordData, isValidRecordData, toRecords } from './record-types';
import { SettingsService } from './settings.service';
import { Sealed, deriveKey, open, seal } from './storage/crypto';
import { VaultService } from './storage/vault.service';

/** The file name for a backup, with the date as it is where the user is (not UTC). */
export function backupFileName(at: Date): string {
  return `cogito-backup-${localDayKey(at)}.json`;
}

/**
 * The data in a backup file: one field per record type (see RECORD_TYPES). Fields of types added
 * later may be missing in older backups.
 */
export type BackupData = Pick<RecordData, 'entries' | 'tags'> & Partial<RecordData>;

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
    if (!isValidRecordData(data)) throw new BackupError('invalid');
    const items = toRecords(data);
    await this.vault.replaceAll(items);
  }
}
