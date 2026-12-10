import { DestroyRef, inject } from '@angular/core';
import { VaultService } from '../core/storage/vault.service';

/**
 * Saves a screen's open draft right before the app locks, while it still can. Without this the
 * screen closes on lock and its last save fails, dropping whatever was typed since the last
 * autosave. Call from a constructor; it unregisters when the screen is destroyed.
 */
export function flushBeforeLock(flush: () => void): void {
  const off = inject(VaultService).onBeforeLock(flush);
  inject(DestroyRef).onDestroy(off);
}
