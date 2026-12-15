import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Language } from '../core/models';
import { SettingsService } from '../core/settings.service';
import { isIos, isStandalone, isWebKit } from './platform';

/** First launch: what Cogito is, that data stays on the device, and how to install it. */
@Component({
  selector: 'app-welcome',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page welcome">
      <div class="lang segmented" role="group" aria-label="Language / Taal">
        @for (l of langs; track l.code) {
          <button
            type="button"
            [attr.aria-pressed]="settings.language() === l.code"
            [attr.lang]="l.code"
            (click)="setLang(l.code)"
          >
            {{ l.label }}
          </button>
        }
      </div>
      <img src="favicon.svg" alt="" width="80" height="80" />
      <h1 tabindex="-1">{{ 'welcome.title' | transloco }}</h1>
      <p>{{ 'home.emptyText' | transloco }}</p>
      <p class="notice">{{ 'welcome.local' | transloco }}</p>

      @if (!standalone) {
        <section class="card" [class.strong]="ios">
          <h2>{{ 'welcome.installTitle' | transloco }}</h2>
          <p>
            {{ 'welcome.installText' | transloco }}
            @if (webKit) {
              {{ 'welcome.installWebKit' | transloco }}
            }
          </p>
          <p class="small muted">
            {{ (ios ? 'welcome.installIos' : 'welcome.installAndroid') | transloco }}
          </p>
        </section>
      }

      <p class="small muted">{{ 'welcome.disclaimer' | transloco }}</p>
      <button type="button" class="btn primary block" (click)="start()">
        {{ 'welcome.start' | transloco }}
      </button>
    </main>
  `,
  styles: `
    .welcome {
      text-align: center;
      padding-top: 2rem;
    }
    .welcome img {
      margin: 1rem auto;
      display: block;
    }
    .lang {
      display: flex;
      width: fit-content;
      margin-left: auto;
    }
    .card {
      text-align: left;
    }
    .card.strong {
      border-color: var(--acc);
    }
  `,
})
export class Welcome {
  protected readonly settings = inject(SettingsService);
  protected readonly standalone = isStandalone();
  protected readonly ios = isIos();
  protected readonly webKit = isWebKit();
  protected readonly langs: { code: Language; label: string }[] = [
    { code: 'en', label: 'English' },
    { code: 'nl', label: 'Nederlands' },
  ];

  protected setLang(code: Language): Promise<void> {
    return this.settings.update({ language: code });
  }

  protected start(): Promise<void> {
    return this.settings.update({ onboarded: true });
  }
}
