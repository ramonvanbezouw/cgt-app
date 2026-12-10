import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { InstallService } from '../core/install.service';
import { Icon } from './icon';

/** Quiet card on the overview while Cogito runs in a browser tab. Never a pop-up. */
@Component({
  selector: 'app-install-hint',
  imports: [TranslocoPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (install.hint(); as hint) {
      <aside class="install" [attr.aria-label]="'install.title' | transloco">
        <div class="text">
          <p class="title">{{ 'install.title' | transloco }}</p>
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
    .text p {
      margin: 0 0 0.25rem;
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
}
