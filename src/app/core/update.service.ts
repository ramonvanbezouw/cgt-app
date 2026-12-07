import { Injectable, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';

/**
 * Shows a quiet banner when a new version is ready. The app never reloads by itself,
 * so an update can't interrupt someone halfway through an entry.
 */
@Injectable({ providedIn: 'root' })
export class UpdateService {
  private readonly sw = inject(SwUpdate);
  readonly available = signal(false);

  start(): void {
    if (!this.sw.isEnabled) return;
    this.sw.versionUpdates.subscribe((e) => {
      if (e.type === 'VERSION_READY') this.available.set(true);
    });
  }

  async apply(): Promise<void> {
    await this.sw.activateUpdate();
    location.reload();
  }
}
