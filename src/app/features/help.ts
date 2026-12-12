import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Location } from '@angular/common';
import { inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon } from '../shared/icon';

/** Always reachable. Main message: talk to someone you trust. Cogito never assesses or contacts anyone. */
@Component({
  selector: 'app-help-page',
  imports: [TranslocoPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-head">
        <button
          type="button"
          class="icon-btn"
          [attr.aria-label]="'common.back' | transloco"
          (click)="location.back()"
        >
          <app-icon name="back" />
        </button>
        <h1 tabindex="-1" class="with-icon">
          <app-icon name="helpNeeded" />{{ 'help.title' | transloco }}
        </h1>
      </div>
      <p class="lead">{{ 'help.lead' | transloco }}</p>
      <section class="card">
        <h2>{{ 'help.fallback' | transloco }}</h2>
        <ul>
          <li>
            {{ 'help.line113' | transloco }}
            <a href="https://www.113.nl" rel="noopener" target="_blank">113.nl</a>
          </li>
          <li>{{ 'help.gp' | transloco }}</li>
          <li>{{ 'help.emergency' | transloco }}</li>
        </ul>
      </section>
      <section class="card heavy" aria-labelledby="h-heavy">
        <h2 id="h-heavy">{{ 'help.heavyTitle' | transloco }}</h2>
        <p>{{ 'help.heavy' | transloco }}</p>
        <p>{{ 'help.pause' | transloco }}</p>
      </section>
      <p class="small muted">{{ 'help.note' | transloco }}</p>
    </div>
  `,
  styles: `
    .lead {
      font-size: 1.25rem;
      font-weight: 600;
      margin: 1rem 0 1.5rem;
    }
    ul {
      padding-left: 1.2rem;
      margin: 0;
    }
    li + li {
      margin-top: 0.6rem;
    }
    .heavy p:last-child {
      margin-bottom: 0;
    }
    li a {
      text-decoration: underline;
    }
  `,
})
export class HelpPage {
  protected readonly location = inject(Location);
}
