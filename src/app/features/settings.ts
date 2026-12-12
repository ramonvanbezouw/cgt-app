import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { BackupError, BackupFile, BackupService } from '../core/backup.service';
import { EntriesStore, LabelKind } from '../core/entries.store';
import { Language, Settings, ThemePreference, Phase } from '../core/models';
import { SettingsService } from '../core/settings.service';
import { UpdateService } from '../core/update.service';
import { VaultService } from '../core/storage/vault.service';
import { ConfirmDialog } from '../shared/confirm-dialog';
import { Icon } from '../shared/icon';
import { InstallHint } from '../shared/install-hint';
import { buildReminderIcs } from './reminder';
import { downloadFile } from '../shared/dom';

@Component({
  selector: 'app-settings',
  imports: [RouterLink, TranslocoPipe, Icon, ConfirmDialog, InstallHint],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.html',
  styles: `
    .tags {
      list-style: none;
      padding: 0;
      margin: 0 0 0.75rem;
    }
    .tags li {
      display: flex;
      gap: 0.25rem;
      align-items: center;
      border-top: 1px solid var(--line);
      padding: 0.25rem 0;
    }
    .tags li:first-child {
      border-top: none;
    }
    .tags input {
      flex: 1;
      border-color: transparent;
      background: transparent;
    }
    .tags input:focus {
      border-color: var(--line);
      background: var(--card);
    }
    .status {
      min-height: 1.5em;
    }
    .error {
      color: var(--danger);
    }
  `,
})
export class SettingsPage {
  protected readonly settings = inject(SettingsService);
  /** The CBT steps as one stepped choice: each includes the ones before it. */
  protected readonly phases: { v: Phase; icons: string[] }[] = [
    { v: 'record', icons: ['fiveG'] },
    { v: 'challenge', icons: ['fiveG', 'challenge'] },
    { v: 'experiment', icons: ['fiveG', 'challenge', 'experiment'] },
    { v: 'core', icons: ['fiveG', 'challenge', 'experiment', 'arrow', 'log'] },
  ];
  protected readonly vault = inject(VaultService);
  protected readonly store = inject(EntriesStore);
  protected readonly update = inject(UpdateService);
  private readonly backup = inject(BackupService);
  private readonly i18n = inject(TranslocoService);
  private readonly confirm = viewChild.required(ConfirmDialog);

  protected readonly themes: { v: ThemePreference; k: string }[] = [
    { v: 'auto', k: 'settings.themeAuto' },
    { v: 'light', k: 'settings.themeLight' },
    { v: 'dark', k: 'settings.themeDark' },
  ];
  protected readonly langs: { v: Language; label: string }[] = [
    { v: 'en', label: 'English' },
    { v: 'nl', label: 'Nederlands' },
  ];
  protected readonly lockOptions: Settings['autoLockMinutes'][] = [0, 1, 5, 15];

  protected readonly pinFormOpen = signal(false);
  protected readonly pin1 = signal('');
  protected readonly pin2 = signal('');
  protected readonly pinError = computed(() => {
    if (!this.pin1()) return '';
    if (this.pin1().length < 4) return 'settings.pinTooShort';
    if (this.pin2() && this.pin1() !== this.pin2()) return 'settings.pinMismatch';
    return '';
  });
  protected readonly pinValid = computed(
    () => this.pin1().length >= 4 && this.pin1() === this.pin2(),
  );
  protected readonly busy = signal(false);
  /** Setting, changing or removing the pincode failed; nothing changed (it is all or nothing). */
  protected readonly pinFailed = signal(false);

  protected readonly labelKinds: { kind: LabelKind; title: string; hint: string; add: string }[] = [
    {
      kind: 'situation',
      title: 'settings.tags',
      hint: 'settings.tagsHint',
      add: 'settings.newTag',
    },
    {
      kind: 'behaviour',
      title: 'settings.behaviours',
      hint: 'settings.behavioursHint',
      add: 'settings.newBehaviour',
    },
  ];
  protected readonly newTag = signal<Record<LabelKind, string>>({ situation: '', behaviour: '' });
  protected readonly reminderTime = signal('20:00');

  protected readonly pendingImport = signal<BackupFile | null>(null);
  protected readonly importSecret = signal('');
  protected readonly status = signal<{ key: string; error?: boolean } | null>(null);

  protected readonly lastBackup = computed(() => {
    const at = this.settings.settings().lastBackupAt;
    return at
      ? new Intl.DateTimeFormat(this.settings.language(), { dateStyle: 'long' }).format(
          new Date(at),
        )
      : null;
  });

  protected readonly importUndoDate = computed(() => {
    const at = this.vault.importUndoAt();
    return at
      ? new Intl.DateTimeFormat(this.settings.language(), {
          dateStyle: 'long',
          timeStyle: 'short',
        }).format(new Date(at))
      : null;
  });

  private t(k: string): string {
    return this.i18n.translate(k);
  }

  protected setTheme(theme: ThemePreference): Promise<void> {
    return this.settings.update({ theme });
  }
  protected setLanguage(language: Language): Promise<void> {
    return this.settings.update({ language });
  }
  protected setAutoLock(autoLockMinutes: Settings['autoLockMinutes']): Promise<void> {
    return this.settings.update({ autoLockMinutes });
  }

  protected async savePin(): Promise<void> {
    if (!this.pinValid()) return;
    this.busy.set(true);
    this.pinFailed.set(false);
    try {
      await this.vault.setPin(this.pin1());
      this.pin1.set('');
      this.pin2.set('');
      this.pinFormOpen.set(false);
    } catch {
      this.pinFailed.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  protected async removePin(): Promise<void> {
    if (!(await this.confirm().ask(this.t('settings.removePin') + '?', this.t('common.remove'))))
      return;
    this.busy.set(true);
    this.pinFailed.set(false);
    try {
      await this.vault.removePin();
    } catch {
      this.pinFailed.set(true);
    } finally {
      this.busy.set(false);
    }
  }

  protected setNewTag(kind: LabelKind, value: string): void {
    this.newTag.update((n) => ({ ...n, [kind]: value }));
  }
  protected async addTag(kind: LabelKind): Promise<void> {
    const tag = this.newTag()[kind].trim();
    if (!tag) return;
    await this.store.setTags([...this.store.labels(kind), tag], kind);
    this.setNewTag(kind, '');
  }
  protected renameTag(from: string, to: string, kind: LabelKind): Promise<void> {
    return this.store.renameTag(from, to, kind);
  }
  /** Asks first; says records keep the label only when some actually use it. */
  protected async removeTag(tag: string, kind: LabelKind): Promise<void> {
    const field = kind === 'situation' ? 'situationTags' : 'behaviourTags';
    const used =
      this.store.entries().some((e) => e[field].includes(tag)) ||
      (kind === 'situation' && this.store.moods().some((m) => tag in m.areas));
    const message =
      this.i18n.translate('settings.confirmRemoveTag', { tag }) +
      (used ? ' ' + this.t('settings.tagKept') : '');
    if (!(await this.confirm().ask(message, this.t('common.remove'), true))) return;
    await this.store.removeTag(tag, kind);
  }

  protected async exportBackup(): Promise<void> {
    await this.backup.download();
  }

  protected async pickBackup(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.status.set(null);
    let parsed: BackupFile;
    try {
      parsed = this.backup.parse(await file.text());
    } catch {
      this.status.set({ key: 'settings.importInvalid', error: true });
      return;
    }
    if (!(await this.confirm().ask(this.t('settings.importConfirm'), this.t('settings.import'))))
      return;
    if (parsed.encrypted) {
      this.pendingImport.set(parsed);
      return;
    }
    await this.restore(parsed);
  }

  protected async restore(file: BackupFile, secret?: string): Promise<void> {
    try {
      const data = await this.backup.decrypt(file, secret);
      await this.backup.restore(data);
      this.pendingImport.set(null);
      this.importSecret.set('');
      this.status.set({ key: 'settings.importDone' });
    } catch (e) {
      const reason = e instanceof BackupError ? e.reason : 'invalid';
      this.status.set({
        key: reason === 'wrongSecret' ? 'settings.importWrong' : 'settings.importInvalid',
        error: true,
      });
    }
  }

  protected async undoImport(): Promise<void> {
    if (
      !(await this.confirm().ask(
        this.t('settings.importUndoConfirm'),
        this.t('settings.importUndo'),
      ))
    )
      return;
    this.status.set((await this.vault.undoImport()) ? { key: 'settings.importUndone' } : null);
  }

  protected addReminder(): void {
    const ics = buildReminderIcs(this.reminderTime(), this.t('settings.reminderTitle'));
    downloadFile(new Blob([ics], { type: 'text/calendar' }), 'reminder.ics');
  }

  protected async wipe(): Promise<void> {
    if (!(await this.confirm().ask(this.t('settings.wipeConfirm'), this.t('settings.wipe'), true)))
      return;
    await this.vault.wipe();
    await this.settings.reset();
  }
}
