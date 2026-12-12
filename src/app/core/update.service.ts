import { Injectable, inject, signal } from '@angular/core';
import { SwUpdate } from '@angular/service-worker';
import { version as APP_VERSION } from '../../../package.json';
import { UPDATED_FLAG } from './storage/vault.service';

/** Set at build time with `ng build --define`; absent in local and test builds. */
declare const BUILD_ID: string | undefined;

/** Outcome of a check the user started from settings. */
export type UpdateCheck = 'checking' | 'ready' | 'latest' | 'failed' | 'unsupported';

/**
 * Shows a quiet banner when a new version is ready. The app never reloads by itself,
 * so an update can't interrupt someone halfway through an entry.
 */
@Injectable({ providedIn: 'root' })
export class UpdateService {
  private readonly sw = inject(SwUpdate);
  readonly available = signal(false);
  readonly lastCheck = signal<UpdateCheck | null>(null);
  /** Semantic version from package.json, e.g. 0.1.0. */
  readonly version = APP_VERSION;
  /** Date and commit of the deployed build, or dev for local builds. */
  readonly build = typeof BUILD_ID === 'string' && BUILD_ID ? BUILD_ID : 'dev';

  start(): void {
    if (!this.sw.isEnabled) return;
    this.sw.versionUpdates.subscribe((e) => {
      if (e.type === 'VERSION_READY') this.available.set(true);
    });
  }

  /** Looks for a new version now. It is downloaded, but only applied when the user taps. */
  async check(): Promise<UpdateCheck> {
    let result: UpdateCheck;
    if (!this.sw.isEnabled) {
      result = 'unsupported';
    } else if (this.available()) {
      result = 'ready';
    } else {
      this.lastCheck.set('checking');
      try {
        const found = await this.sw.checkForUpdate();
        if (found) this.available.set(true);
        result = found ? 'ready' : 'latest';
      } catch {
        result = 'failed';
      }
    }
    this.lastCheck.set(result);
    return result;
  }

  async apply(): Promise<void> {
    await this.sw.activateUpdate();
    try {
      sessionStorage.setItem(UPDATED_FLAG, '1');
    } catch {
      // Without session storage the lock screen just won't mention the update.
    }
    location.reload();
  }
}
