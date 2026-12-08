import { DOCUMENT, Injectable, inject } from '@angular/core';
import { SettingsService } from './settings.service';
import { VaultService } from './storage/vault.service';

/** Locks the vault again after the app has been in the background for the chosen time. */
@Injectable({ providedIn: 'root' })
export class AutoLockService {
  private readonly doc = inject(DOCUMENT);
  private readonly vault = inject(VaultService);
  private readonly settings = inject(SettingsService);
  private hiddenAt: number | null = null;

  start(): void {
    this.doc.addEventListener('visibilitychange', () => this.onVisibility());
  }

  private onVisibility(): void {
    if (!this.vault.hasPin()) return;
    const minutes = this.settings.settings().autoLockMinutes;
    if (this.doc.visibilityState === 'hidden') {
      this.hiddenAt = Date.now();
      if (minutes === 0) this.vault.lock();
    } else if (this.hiddenAt !== null) {
      if (Date.now() - this.hiddenAt >= minutes * 60_000) this.vault.lock();
      this.hiddenAt = null;
    }
  }
}
