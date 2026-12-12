import {
  ChangeDetectionStrategy,
  Component,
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
import { HelpToggle } from '../../shared/help-toggle';
import { Icon } from '../../shared/icon';

/** "Opnieuw inschatten": both beliefs again, sliders starting where they were last time. */
@Component({
  selector: 'app-log-rate',
  imports: [RouterLink, TranslocoPipe, Icon, HelpToggle],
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
          <span class="muted small">{{ 'log.rate.again' | transloco }}</span>
        </div>
        <div class="row head">
          <h1 tabindex="-1" class="grow">{{ 'log.rate.title' | transloco }}</h1>
          <app-help-toggle [text]="'log.rate.help' | transloco" />
        </div>
        <p class="hint">{{ 'log.rate.hintAgain' | transloco }}</p>
        <p class="thought small">{{ l.oldBelief }}</p>
        <label class="field">
          <span class="label"
            >{{ 'log.rate.old' | transloco }}
            <span class="muted small note"
              >({{ 'log.rate.lastTime' | transloco: { value: last(l).old } }})</span
            >
            <span class="val" aria-hidden="true">{{ old() }}%</span></span
          >
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            [value]="old()"
            [attr.aria-valuetext]="old() + '%'"
            (input)="old.set(+$any($event.target).value)"
          />
        </label>
        <p class="thought small helpful sub">{{ l.newBelief }}</p>
        <label class="field">
          <span class="label"
            >{{ 'log.rate.new' | transloco }}
            <span class="muted small note"
              >({{ 'log.rate.lastTime' | transloco: { value: last(l).new } }})</span
            >
            <span class="val" aria-hidden="true">{{ now() }}%</span></span
          >
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            [value]="now()"
            [attr.aria-valuetext]="now() + '%'"
            (input)="now.set(+$any($event.target).value)"
          />
        </label>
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
})
export class LogRate {
  private readonly store = inject(EntriesStore);
  private readonly router = inject(Router);
  readonly id = input.required<string>();
  protected readonly log = signal<PositiveLog | null>(null);
  protected readonly old = signal(50);
  protected readonly now = signal(50);

  constructor() {
    effect(() => {
      if (!this.store.loaded() || untracked(this.log)) return;
      const l = this.store.getLog(this.id());
      if (!l || l.closedAt) {
        void this.router.navigate(l ? ['/log', l.id] : ['/thoughts'], { replaceUrl: true });
        return;
      }
      this.log.set(l);
      this.old.set(this.last(l).old);
      this.now.set(this.last(l).new);
    });
  }

  protected last(l: PositiveLog) {
    return l.ratings.at(-1)!;
  }

  protected async save(): Promise<void> {
    await this.store.rateLog(this.id(), this.old(), this.now());
    await this.close();
  }

  protected async close(): Promise<void> {
    await this.router.navigate(['/log', this.id()], { replaceUrl: true });
  }
}
