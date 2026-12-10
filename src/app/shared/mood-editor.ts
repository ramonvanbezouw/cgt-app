import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon } from './icon';
import { EntriesStore } from '../core/entries.store';
import { LOW_MOOD } from '../core/models';

/**
 * Score one day's mood, 0-10, with optional scores per area (the situation labels) and a note.
 * Re-opening a scored day starts every slider at the earlier value.
 */
@Component({
  selector: 'app-mood-editor',
  imports: [TranslocoPipe, RouterLink, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="stack" (submit)="$event.preventDefault(); save()">
      <label class="field">
        <span class="label row-label">
          {{ 'mood.question' | transloco }}
          <span class="val" aria-hidden="true">{{ score() }}</span>
        </span>
        <input
          type="range"
          min="0"
          max="10"
          step="1"
          [value]="score()"
          [attr.aria-valuetext]="score() + ' / 10'"
          (input)="score.set(+$any($event.target).value)"
        />
        <span class="anchors small muted" aria-hidden="true">
          <span>{{ 'mood.low' | transloco }}</span><span>{{ 'mood.high' | transloco }}</span>
        </span>
      </label>
      @if (score() <= low) {
        <p class="notice small">
          {{ 'fiveG.detail.helpLine' | transloco }}
          <a routerLink="/help">{{ 'fiveG.detail.helpLink' | transloco }}</a>
        </p>
      }

      <details [open]="hasExtras()">
        <summary><app-icon name="down" class="caret" />{{ 'mood.more' | transloco }}</summary>
        <div class="stack extras">
          <fieldset>
            <legend class="small muted">{{ 'mood.areasHint' | transloco }}</legend>
            <div class="chips">
              @for (t of store.tags(); track t) {
                <button
                  type="button"
                  class="chip"
                  [attr.aria-pressed]="t in areas()"
                  (click)="toggleArea(t)"
                >
                  {{ t }}
                </button>
              }
            </div>
          </fieldset>
          @for (a of areaList(); track a.name) {
            <label class="field">
              <span class="label row-label">
                {{ a.name }}
                <span class="val" aria-hidden="true">{{ a.value }}</span>
              </span>
              <input
                type="range"
                min="0"
                max="10"
                step="1"
                [value]="a.value"
                [attr.aria-valuetext]="a.value + ' / 10'"
                (input)="setArea(a.name, +$any($event.target).value)"
              />
            </label>
          }
          <label class="field">
            <span class="label">{{ 'mood.note' | transloco }}</span>
            <textarea
              class="input"
              rows="2"
              [value]="note()"
              (input)="note.set($any($event.target).value)"
              [placeholder]="'mood.notePlaceholder' | transloco"
            ></textarea>
          </label>
        </div>
      </details>

      <button class="btn primary block">
        {{ (existing() ? 'mood.update' : 'mood.save') | transloco }}
      </button>
    </form>
  `,
  styles: `
    .row-label {
      display: flex !important;
      align-items: center;
    }
    .val {
      margin-left: auto;
      font-weight: 700;
      font-size: 1.2rem;
    }
    input[type='range'] {
      accent-color: var(--acc);
    }
    .anchors {
      display: flex;
      justify-content: space-between;
    }
    summary {
      cursor: pointer;
      color: var(--acc);
      font-weight: 600;
      padding: 0.25rem 0;
      list-style: none;
      display: flex;
      align-items: center;
      gap: 0.35rem;
    }
    summary::-webkit-details-marker {
      display: none;
    }
    .caret {
      --icon-size: 18px;
      transition: transform 0.15s;
      transform: rotate(-90deg);
    }
    details[open] .caret {
      transform: none;
    }
    .extras {
      margin-top: 0.5rem;
    }
    fieldset {
      border: none;
      margin: 0;
      padding: 0;
    }
    legend {
      margin-bottom: 0.4rem;
    }
  `,
})
export class MoodEditor {
  protected readonly store = inject(EntriesStore);
  protected readonly low = LOW_MOOD;

  /** Local date, YYYY-MM-DD. */
  readonly date = input.required<string>();
  readonly saved = output<void>();

  protected readonly existing = computed(() => this.store.getMood(this.date()));
  protected readonly score = signal(5);
  protected readonly areas = signal<Record<string, number>>({});
  protected readonly note = signal('');
  protected readonly areaList = computed(() =>
    Object.entries(this.areas()).map(([name, value]) => ({ name, value })),
  );
  protected readonly hasExtras = computed(
    () =>
      !!this.existing() &&
      (!!this.existing()!.note || Object.keys(this.existing()!.areas).length > 0),
  );

  constructor() {
    // Load the day's earlier scores whenever the day changes (or once the store has loaded).
    effect(() => {
      const m = this.existing();
      untracked(() => {
        this.score.set(m?.score ?? 5);
        this.areas.set({ ...(m?.areas ?? {}) });
        this.note.set(m?.note ?? '');
      });
    });
  }

  protected toggleArea(name: string): void {
    this.areas.update((a) => {
      const next = { ...a };
      if (name in next) delete next[name];
      // A new area starts at the overall score, the closest earlier value there is.
      else next[name] = this.existing()?.areas[name] ?? this.score();
      return next;
    });
  }

  protected setArea(name: string, value: number): void {
    this.areas.update((a) => ({ ...a, [name]: value }));
  }

  protected async save(): Promise<void> {
    await this.store.saveMood({
      date: this.date(),
      score: this.score(),
      areas: this.areas(),
      note: this.note(),
    });
    this.saved.emit();
  }
}
