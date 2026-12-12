import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { PositiveLog } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { Icon } from '../../shared/icon';
import { formatDay, localDayKey } from '../dates';

/** At most this many things per day: small, not a list to fill. */
export const PER_DAY = 3;

/** "Wat zag je vandaag dat hierbij past?": one to three small things for today. */
@Component({
  selector: 'app-log-write',
  imports: [RouterLink, TranslocoPipe, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrls: ['../challenge/wizard.css', './log.css'],
  template: `
    <div class="page">
      @if (log(); as l) {
        <div class="page-head">
          <button
            type="button"
            class="icon-btn"
            [attr.aria-label]="'common.close' | transloco"
            (click)="close()"
          >
            <app-icon name="close" />
          </button>
          <span class="muted small">{{ today }}</span>
        </div>
        <h1 tabindex="-1">{{ 'log.write.title' | transloco }}</h1>
        <p class="thought small helpful">{{ l.newBelief }}</p>
        <p class="hint">{{ 'log.write.hint' | transloco }}</p>
        @for (t of texts(); track $index; let i = $index) {
          <label class="field">
            <span class="visually-hidden">{{ 'log.write.label' | transloco: { n: i + 1 } }}</span>
            <textarea
              class="input"
              [class.write]="i === texts().length - 1"
              rows="2"
              [value]="t"
              [placeholder]="i > 0 ? ('log.write.placeholder' | transloco) : ''"
              (input)="setText(i, $any($event.target).value)"
            ></textarea>
          </label>
        }
        @if (texts().length < perDay) {
          <button type="button" class="btn ghost more" (click)="more()">
            <app-icon name="plus" />{{ 'log.write.more' | transloco }}
          </button>
        }
        <p class="small muted">{{ 'log.write.enough' | transloco }}</p>
        <p class="small muted help-line">{{ 'log.helpLine' | transloco }}</p>
        <a routerLink="/help" class="btn"
          ><app-icon name="helpNeeded" />{{ 'fiveG.detail.helpLink' | transloco }}</a
        >
        <div class="foot">
          <button
            type="button"
            class="btn icon-only"
            [attr.aria-label]="'common.back' | transloco"
            (click)="close()"
          >
            <app-icon name="back" />
          </button>
          <button type="button" class="btn primary" (click)="save()">
            {{ 'common.save' | transloco }}
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .more {
      margin-top: 0.25rem;
    }
    .field + .field {
      margin-top: 0.6rem;
    }
  `,
})
export class LogWrite {
  private readonly store = inject(EntriesStore);
  private readonly router = inject(Router);
  private readonly settings = inject(SettingsService);
  readonly id = input.required<string>();
  protected readonly perDay = PER_DAY;
  protected readonly log = signal<PositiveLog | null>(null);
  protected readonly texts = signal<string[]>(['']);
  private readonly date = localDayKey(new Date());
  protected readonly today = formatDay(new Date().toISOString(), this.settings.language());
  protected readonly filled = computed(() => this.texts().filter((t) => t.trim()).length);

  constructor() {
    effect(() => {
      if (!this.store.loaded() || untracked(this.log)) return;
      const l = this.store.getLog(this.id());
      if (!l || l.closedAt) {
        void this.router.navigate(l ? ['/log', l.id] : ['/thoughts'], { replaceUrl: true });
        return;
      }
      this.log.set(l);
      // Today's things can be added to or changed; earlier days stay as they were.
      const mine = l.entries.filter((e) => e.date === this.date).map((e) => e.text);
      this.texts.set(mine.length ? mine : ['']);
    });
  }

  protected setText(i: number, text: string): void {
    this.texts.update((l) => l.map((x, k) => (k === i ? text : x)));
  }

  protected more(): void {
    this.texts.update((l) => (l.length < PER_DAY ? [...l, ''] : l));
    setTimeout(() =>
      document
        .querySelectorAll<HTMLElement>('main textarea')
        .item(this.texts().length - 1)
        ?.focus(),
    );
  }

  protected async save(): Promise<void> {
    const l = this.log();
    if (!l) return;
    await this.store.setLogDay(l.id, this.date, this.texts());
    await this.close();
  }

  protected async close(): Promise<void> {
    await this.router.navigate(['/log', this.id()], { replaceUrl: true });
  }
}
