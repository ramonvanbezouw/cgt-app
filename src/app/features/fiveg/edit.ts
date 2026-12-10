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
import { FiveGEntry } from '../../core/models';
import { HelpToggle } from '../../shared/help-toggle';
import { Icon } from '../../shared/icon';
import {
  BehaviourFields,
  ConsequencesFields,
  EventFields,
  FeelingsFields,
  ThoughtsFields,
  isComplete,
} from './fields';

/** Editing an existing record: all five G's on one page. */
@Component({
  selector: 'app-edit',
  imports: [
    RouterLink,
    TranslocoPipe,
    Icon,
    HelpToggle,
    EventFields,
    ThoughtsFields,
    FeelingsFields,
    BehaviourFields,
    ConsequencesFields,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-head">
        <a
          [routerLink]="['/5g', id()]"
          class="icon-btn"
          [attr.aria-label]="'common.cancel' | transloco"
          ><app-icon name="close"
        /></a>
        <h1 tabindex="-1">{{ 'common.edit' | transloco }}</h1>
      </div>
      @if (entry(); as e) {
        @for (s of sections; track s) {
          <section class="card" [attr.aria-labelledby]="'sec-' + s">
            <div class="row">
              <h2 [id]="'sec-' + s" style="flex: 1; margin: 0">
                {{ 'fiveG.steps.' + s + '.title' | transloco }}
              </h2>
              <app-help-toggle [text]="'fiveG.steps.' + s + '.help' | transloco" />
            </div>
            @switch (s) {
              @case ('event') {
                <app-event-fields [entry]="e" (entryChange)="entry.set($event)" />
              }
              @case ('thoughts') {
                <app-thoughts-fields
                  [entry]="e"
                  (entryChange)="entry.set($event)"
                  [lockedIds]="lockedIds()"
                />
              }
              @case ('feelings') {
                <app-feelings-fields
                  [entry]="e"
                  (entryChange)="entry.set($event)"
                  [locked]="e.scoresLocked"
                />
                @if (e.scoresLocked) {
                  <p class="muted small">{{ 'fiveG.detail.lockedScores' | transloco }}</p>
                }
              }
              @case ('behaviour') {
                <app-behaviour-fields [entry]="e" (entryChange)="entry.set($event)" />
              }
              @case ('consequences') {
                <app-consequences-fields [entry]="e" (entryChange)="entry.set($event)" />
              }
            }
          </section>
        }
        <div class="row foot">
          <a [routerLink]="['/5g', id()]" class="btn">{{ 'common.cancel' | transloco }}</a>
          <button type="button" class="btn primary" [disabled]="!e.event.trim()" (click)="save()">
            {{ 'common.save' | transloco }}
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .foot {
      justify-content: flex-end;
    }
  `,
})
export class Edit {
  private readonly store = inject(EntriesStore);
  private readonly router = inject(Router);
  readonly id = input.required<string>();
  protected readonly entry = signal<FiveGEntry | null>(null);
  protected readonly sections = [
    'event',
    'thoughts',
    'feelings',
    'behaviour',
    'consequences',
  ] as const;
  protected readonly lockedIds = computed(() => {
    const orig = this.store.get(this.id());
    return orig?.scoresLocked ? orig.thoughts.map((t) => t.id) : [];
  });

  constructor() {
    effect(() => {
      if (!this.store.loaded() || untracked(this.entry)) return;
      const e = this.store.get(this.id());
      if (!e) {
        void this.router.navigate(['/thoughts'], { replaceUrl: true });
        return;
      }
      this.entry.set(structuredClone(e));
    });
  }

  protected async save(): Promise<void> {
    const e = this.entry();
    if (!e) return;
    await this.store.save({ ...e, incomplete: !isComplete(e) });
    await this.router.navigate(['/5g', e.id], { replaceUrl: true });
  }
}
