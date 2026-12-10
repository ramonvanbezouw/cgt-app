import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { InstallService } from '../core/install.service';
import { Icon } from './icon';

/**
 * Quiet card on the overview while Cogito runs in a browser tab, never a pop-up. In settings
 * (`inSettings`) it stays available after the card was dismissed, as a section without ✕.
 */
@Component({
  selector: 'app-install-hint',
  imports: [TranslocoPipe, Icon, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (inSettings()) {
      @if (install.method(); as hint) {
        <section class="card stack" aria-labelledby="s-install">
          <h2 id="s-install" class="with-icon">
            <app-icon name="install" />{{ 'install.title' | transloco }}
          </h2>
          <ng-container *ngTemplateOutlet="body; context: { $implicit: hint }" />
        </section>
      }
    } @else if (install.hint(); as hint) {
      <aside class="install" [attr.aria-label]="'install.title' | transloco">
        <div class="text">
          <p class="title">{{ 'install.title' | transloco }}</p>
          <ng-container *ngTemplateOutlet="body; context: { $implicit: hint }" />
        </div>
        <button
          type="button"
          class="icon-btn"
          [attr.aria-label]="'install.dismiss' | transloco"
          [attr.title]="'install.dismiss' | transloco"
          (click)="install.dismiss()"
        >
          <app-icon name="close" />
        </button>
      </aside>
    }

    <ng-template #body let-hint>
      <p class="small">{{ 'install.why' | transloco }}</p>
      @switch (hint) {
        @case ('prompt') {
          <button type="button" class="btn primary" (click)="install.install()">
            {{ 'install.button' | transloco }}
          </button>
        }
        @case ('ios') {
          <p class="small how">
            {{ 'install.iosBefore' | transloco }}
            <app-icon name="share" class="inline" />
            {{ 'install.iosAfter' | transloco }}
          </p>
        }
        @case ('menu') {
          <p class="small how">{{ 'install.menu' | transloco }}</p>
        }
      }
    </ng-template>
  `,
  styles: `
    .install {
      display: flex;
      align-items: flex-start;
      gap: 0.5rem;
      padding: 0.75rem 0.25rem 0.75rem 1rem;
      margin-bottom: 1rem;
      border-radius: 1rem;
      background: var(--acc-soft);
    }
    .text {
      flex: 1;
    }
    p {
      margin: 0 0 0.25rem;
    }
    .btn {
      width: fit-content;
    }
    .title {
      font-weight: 700;
    }
    .how {
      font-weight: 600;
    }
    .btn {
      margin-top: 0.5rem;
    }
    .inline {
      --icon-size: 1.2em;
      vertical-align: -0.25em;
    }
    .icon-btn {
      margin-top: -0.4rem;
      color: var(--ink);
    }
  `,
})
export class InstallHint {
  protected readonly install = inject(InstallService);
  readonly inSettings = input(false);
}
