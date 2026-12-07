import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/** Short, skippable explanation shown the first time a tool is used. */
@Component({
  selector: 'app-fiveg-intro',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="intro" aria-labelledby="intro-title">
      <h1 id="intro-title" tabindex="-1">{{ 'fiveG.intro.title' | transloco }}</h1>
      <p class="text" aria-live="polite">{{ 'fiveG.intro.p' + (page() + 1) | transloco }}</p>
      <div class="dots" aria-hidden="true">
        @for (p of pages; track p) {
          <span [class.on]="p === page()"></span>
        }
      </div>
      <div class="row nav">
        <button type="button" class="btn ghost" (click)="done.emit()">
          {{ 'common.skip' | transloco }}
        </button>
        @if (page() < pages.length - 1) {
          <button type="button" class="btn primary" (click)="page.set(page() + 1)">
            {{ 'common.next' | transloco }}
          </button>
        } @else {
          <button type="button" class="btn primary" (click)="done.emit()">
            {{ 'welcome.start' | transloco }}
          </button>
        }
      </div>
    </section>
  `,
  styles: `
    .intro {
      padding-top: 10vh;
    }
    .text {
      font-size: 1.2rem;
      min-height: 8rem;
    }
    .dots {
      display: flex;
      gap: 0.4rem;
      justify-content: center;
      margin: 1.5rem 0;
    }
    .dots span {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--line);
    }
    .dots span.on {
      background: var(--acc);
    }
    .nav {
      justify-content: space-between;
    }
  `,
})
export class FiveGIntro {
  readonly done = output<void>();
  protected readonly pages = [0, 1, 2];
  protected readonly page = signal(0);
}
