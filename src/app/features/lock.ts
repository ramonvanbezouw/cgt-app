import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { SettingsService } from '../core/settings.service';
import { VaultService } from '../core/storage/vault.service';
import { ConfirmDialog } from '../shared/confirm-dialog';

@Component({
  selector: 'app-lock',
  imports: [TranslocoPipe, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page lock">
      <img src="favicon.svg" alt="" width="72" height="72" />
      <h1>{{ 'lock.title' | transloco }}</h1>
      @switch (vault.lockReason()) {
        @case ('update') {
          <p class="muted reason">{{ 'lock.afterUpdate' | transloco }}</p>
        }
        @case ('background') {
          <p class="muted reason">
            {{
              (minutes() === 0 ? 'lock.afterBackgroundNow' : 'lock.afterBackground')
                | transloco: { minutes: minutes() }
            }}
          </p>
        }
      }
      <form (submit)="$event.preventDefault(); submit(pin.value)">
        <label class="field">
          <span class="label">{{ 'lock.label' | transloco }}</span>
          <input
            #pin
            class="input"
            type="password"
            autocomplete="current-password"
            autofocus
            [attr.aria-invalid]="wrong()"
            aria-describedby="lock-error"
            (input)="wrong.set(false)"
          />
        </label>
        <p id="lock-error" class="error" aria-live="polite">
          @if (wrong()) {
            {{ 'lock.wrong' | transloco }}
          }
        </p>
        <button class="btn primary block" [disabled]="busy()">
          {{ 'lock.unlock' | transloco }}
        </button>
      </form>
      <p class="muted small forgot">{{ 'lock.forgot' | transloco }}</p>
      <button type="button" class="reset" (click)="reset()">
        {{ 'lock.reset' | transloco }}
      </button>
      <app-confirm-dialog />
    </main>
  `,
  styles: `
    .lock {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      /* dvh: shrinks with the keyboard open, so the form stays in view. No room for tabs needed. */
      padding-top: 15dvh;
      padding-bottom: 1.5rem;
    }
    /* The app icon is a rounded square; on this screen it is shown as a circle. */
    .lock img {
      border-radius: 50%;
      margin-bottom: 1.25rem;
    }
    .reason {
      max-width: 20rem;
      margin-top: 0;
    }
    form {
      width: 100%;
      max-width: 20rem;
    }
    /* More air than the shared 0.25rem: label and input are the only content here. */
    .lock .field > .label {
      margin-bottom: 0.75rem;
    }
    /* Centred like the rest of the screen; dots stay centred while typing. */
    .lock input {
      text-align: center;
      letter-spacing: 0.15em;
    }
    .error {
      min-height: 1.5em;
      color: var(--danger);
      margin: 0.25rem 0;
    }
    .forgot {
      margin-top: 2rem;
      max-width: 24rem;
    }
    /* Deliberately quiet: a destructive escape hatch, not a call to action. */
    .reset {
      min-height: 44px;
      padding: 0.5rem 0.75rem;
      border: none;
      background: transparent;
      color: var(--soft);
      font-size: 0.85rem;
      text-decoration: underline;
      text-underline-offset: 0.2em;
      cursor: pointer;
    }
    .reset:hover {
      color: var(--ink);
    }
  `,
})
export class LockScreen {
  protected readonly vault = inject(VaultService);
  private readonly settings = inject(SettingsService);
  protected readonly minutes = computed(() => this.settings.settings().autoLockMinutes);
  private readonly confirm = viewChild.required(ConfirmDialog);
  protected readonly wrong = signal(false);
  protected readonly busy = signal(false);

  constructor() {
    // While locked, let the keyboard shrink the page (Android Chrome, Firefox) instead of
    // laying over it: otherwise the page keeps the full screen height and the form can be
    // scrolled out of view. Only here, so the tab bar elsewhere stays under the keyboard.
    const meta = inject(DOCUMENT).querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta) return;
    const original = meta.content;
    meta.content = `${original}, interactive-widget=resizes-content`;
    inject(DestroyRef).onDestroy(() => (meta.content = original));
  }

  protected async submit(secret: string): Promise<void> {
    if (!secret) return;
    this.busy.set(true);
    const ok = await this.vault.unlock(secret);
    this.busy.set(false);
    this.wrong.set(!ok);
  }

  protected async reset(): Promise<void> {
    if (!(await this.confirm().askDelete(['lock.confirmReset']))) return;
    await this.vault.wipe();
    await this.settings.reset();
  }
}
