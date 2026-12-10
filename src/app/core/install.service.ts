import { Injectable, computed, inject, signal } from '@angular/core';
import { isAndroid, isIos, isStandalone } from '../features/platform';
import { SettingsService } from './settings.service';

/** Chrome's install prompt event; not in the TypeScript DOM types yet. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const deferredPrompt = signal<InstallPromptEvent | null>(null);
const installed = signal(false);

/**
 * Chrome can fire `beforeinstallprompt` before Angular has started, so main.ts calls this
 * first and keeps the event until the user taps "Install".
 */
export function captureInstallPrompt(target: Window = window): void {
  target.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt.set(e as InstallPromptEvent);
  });
  target.addEventListener('appinstalled', () => {
    installed.set(true);
    deferredPrompt.set(null);
  });
}

/** How the hint can help on this browser. */
export type InstallHint = 'prompt' | 'ios' | 'menu';

/**
 * A quiet "add to home screen" hint for when Cogito is opened in a browser tab. Shown until
 * the user installs or dismisses it once; the dismissal is remembered with the settings.
 * Settings keeps offering the same steps for as long as the app runs in a browser tab.
 */
@Injectable({ providedIn: 'root' })
export class InstallService {
  private readonly settings = inject(SettingsService);
  private readonly standalone = isStandalone();
  private readonly ios = isIos();
  private readonly android = isAndroid();

  /** How this browser can install Cogito; null when installed or it can't. */
  readonly method = computed<InstallHint | null>(() => {
    if (this.standalone || installed()) return null;
    if (deferredPrompt()) return 'prompt';
    if (this.ios) return 'ios';
    // Android browsers without the prompt (e.g. Firefox) still offer it in their menu.
    // Desktop browsers without the prompt often can't install at all, so stay quiet there.
    if (this.android) return 'menu';
    return null;
  });

  /** The card on the overview, until dismissed. Settings keeps showing `method`. */
  readonly hint = computed(() =>
    this.settings.settings().installHintDismissed ? null : this.method(),
  );

  async install(): Promise<void> {
    const e = deferredPrompt();
    if (!e) return;
    // The event can be used only once.
    deferredPrompt.set(null);
    await e.prompt();
    const { outcome } = await e.userChoice;
    if (outcome === 'accepted') installed.set(true);
  }

  dismiss(): Promise<void> {
    return this.settings.update({ installHintDismissed: true });
  }
}
