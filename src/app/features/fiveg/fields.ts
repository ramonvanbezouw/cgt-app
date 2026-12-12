import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { EmotionScores, FiveGEntry, newId } from '../../core/models';
import { EmotionSliders } from '../../shared/emotion-sliders';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { Icon } from '../../shared/icon';
import { fromLocalInput, toLocalInput } from '../dates';

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

/** Gebeurtenis: what happened, when, and in which kind of situation. */
@Component({
  selector: 'app-event-fields',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack">
      <label class="field">
        <span class="visually-hidden">{{ 'fiveG.steps.event.title' | transloco }}</span>
        <textarea
          class="input"
          [value]="entry().event"
          [placeholder]="'fiveG.steps.event.placeholder' | transloco"
          (input)="patch({ event: $any($event.target).value })"
        ></textarea>
      </label>
      <label class="field">
        <span class="label">{{ 'fiveG.steps.event.when' | transloco }}</span>
        <input
          class="input"
          type="datetime-local"
          [value]="when()"
          (change)="setWhen($any($event.target).value)"
        />
      </label>
      <fieldset>
        <legend class="label">{{ 'fiveG.steps.event.tags' | transloco }}</legend>
        <div class="chips">
          @for (t of store.tags(); track t) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="entry().situationTags.includes(t)"
              (click)="patch({ situationTags: toggle(entry().situationTags, t) })"
            >
              {{ t }}
            </button>
          }
        </div>
        <form class="row add" (submit)="$event.preventDefault(); addTag()">
          <label class="grow">
            <span class="visually-hidden">{{ 'fiveG.steps.event.newTag' | transloco }}</span>
            <input
              class="input"
              [value]="newTag()"
              (input)="newTag.set($any($event.target).value)"
              [placeholder]="'fiveG.steps.event.newTag' | transloco"
            />
          </label>
          <button class="btn" [disabled]="!newTag().trim()">{{ 'common.add' | transloco }}</button>
        </form>
      </fieldset>
    </div>
  `,
  styles: `
    fieldset {
      border: none;
      padding: 0;
      /* Keep the top margin from .stack, so a group sits as far from the field above as any. */
      margin-inline: 0;
      margin-bottom: 0;
    }
    .label {
      font-weight: 600;
      margin-bottom: 0.4rem;
    }
    legend.label {
      padding: 0;
    }
    .add {
      margin-top: 0.6rem;
      flex-wrap: nowrap;
    }
    .grow {
      flex: 1;
    }
  `,
})
export class EventFields {
  protected readonly store = inject(EntriesStore);
  readonly entry = model.required<FiveGEntry>();
  protected readonly newTag = signal('');
  protected readonly when = computed(() => toLocalInput(this.entry().occurredAt));
  protected readonly toggle = toggle;

  protected patch(p: Partial<FiveGEntry>): void {
    this.entry.update((e) => ({ ...e, ...p }));
  }

  protected setWhen(v: string): void {
    const iso = fromLocalInput(v);
    if (iso) this.patch({ occurredAt: iso });
  }

  protected async addTag(): Promise<void> {
    const tag = this.newTag().trim();
    if (!tag) return;
    if (!this.store.tags().includes(tag)) await this.store.setTags([...this.store.tags(), tag]);
    if (!this.entry().situationTags.includes(tag))
      this.patch({ situationTags: [...this.entry().situationTags, tag] });
    this.newTag.set('');
  }
}

/** Gedachten: separate thoughts, each with how strongly it is believed (0-100%). */
@Component({
  selector: 'app-thoughts-fields',
  imports: [TranslocoPipe, Icon, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="thoughts">
      @for (t of entry().thoughts; track t.id; let i = $index) {
        <li class="card">
          <div class="row top">
            <label class="grow">
              <span class="visually-hidden"
                >{{ 'fiveG.steps.thoughts.title' | transloco }} {{ i + 1 }}</span
              >
              <textarea
                class="input"
                rows="2"
                [value]="t.text"
                [placeholder]="'fiveG.steps.thoughts.placeholder' | transloco"
                (input)="set(t.id, { text: $any($event.target).value })"
              ></textarea>
            </label>
            <button
              type="button"
              class="icon-btn"
              [attr.aria-label]="('common.remove' | transloco) + ' ' + (i + 1)"
              [disabled]="locked(t.id)"
              (click)="remove(t.id)"
            >
              <app-icon name="close" />
            </button>
          </div>
          <label class="field belief">
            <span class="label small"
              >{{ 'fiveG.steps.thoughts.belief' | transloco }}
              <span class="val" aria-hidden="true">{{ t.belief }}%</span></span
            >
            <input
              type="range"
              min="0"
              max="100"
              step="5"
              [value]="t.belief"
              [disabled]="locked(t.id)"
              [attr.aria-valuetext]="t.belief + '%'"
              (input)="set(t.id, { belief: +$any($event.target).value })"
            />
          </label>
        </li>
      } @empty {
        <li class="muted">{{ 'fiveG.steps.thoughts.none' | transloco }}</li>
      }
    </ol>
    <button type="button" class="btn" (click)="add()">
      <app-icon name="plus" />{{ 'fiveG.steps.thoughts.add' | transloco }}
    </button>
    <app-confirm-dialog />
  `,
  styles: `
    .thoughts {
      list-style: none;
      padding: 0;
      margin: 0 0 0.75rem;
    }
    .top {
      flex-wrap: nowrap;
      align-items: flex-start;
    }
    .grow {
      flex: 1;
    }
    .belief {
      margin-top: 0.5rem;
    }
    .val {
      font-weight: 700;
      float: right;
    }
  `,
})
export class ThoughtsFields {
  private readonly store = inject(EntriesStore);
  private readonly i18n = inject(TranslocoService);
  private readonly confirm = viewChild.required(ConfirmDialog);
  readonly entry = model.required<FiveGEntry>();
  /** Thought ids whose original belief is locked (after challenging). */
  readonly lockedIds = input<string[]>([]);

  protected locked(id: string): boolean {
    return this.lockedIds().includes(id);
  }

  protected set(id: string, p: { text?: string; belief?: number }): void {
    this.entry.update((e) => ({
      ...e,
      thoughts: e.thoughts.map((t) => (t.id === id ? { ...t, ...p } : t)),
    }));
  }

  protected add(): void {
    this.entry.update((e) => ({
      ...e,
      thoughts: [...e.thoughts, { id: newId(), text: '', belief: 50 }],
    }));
  }

  /**
   * Removing a written thought is confirmed. When work hangs off it, the user hears that the
   * work stays (on the thought's Spoor); an empty, just-added thought goes without asking.
   */
  protected async remove(id: string): Promise<void> {
    const e = this.entry();
    const thought = e.thoughts.find((t) => t.id === id);
    if (thought?.text.trim()) {
      const on = (x: { entryId: string | null; thoughtId: string | null }) =>
        x.entryId === e.id && x.thoughtId === id;
      const hasWork =
        this.store.challenges().some(on) ||
        this.store.experiments().some(on) ||
        this.store.arrows().some(on);
      const t = (k: string) => this.i18n.translate(k);
      const message =
        t('fiveG.steps.thoughts.confirmRemove') +
        (hasWork ? ' ' + t('fiveG.steps.thoughts.workKept') : '');
      if (!(await this.confirm().ask(message, t('common.remove'), true))) return;
    }
    this.entry.update((x) => ({ ...x, thoughts: x.thoughts.filter((t) => t.id !== id) }));
  }
}

/** Gevoelens: the 5 B's, each 0-10. Sliders start at 0 (not felt). */
@Component({
  selector: 'app-feelings-fields',
  imports: [EmotionSliders],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-emotion-sliders
    [scores]="entry().emotions"
    (scoresChange)="set($event)"
    [locked]="locked()"
  />`,
})
export class FeelingsFields {
  readonly entry = model.required<FiveGEntry>();
  readonly locked = input(false);

  protected set(emotions: EmotionScores): void {
    this.entry.update((x) => ({ ...x, emotions }));
  }
}

/** Gedrag: free text plus optional labels that are only used for filtering. */
@Component({
  selector: 'app-behaviour-fields',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack">
      <label class="field">
        <span class="visually-hidden">{{ 'fiveG.steps.behaviour.title' | transloco }}</span>
        <textarea
          class="input"
          [value]="entry().behaviour"
          [placeholder]="'fiveG.steps.behaviour.placeholder' | transloco"
          (input)="entry.set({ ...entry(), behaviour: $any($event.target).value })"
        ></textarea>
      </label>
      <fieldset>
        <legend class="label">
          {{ 'fiveG.steps.behaviour.tags' | transloco }}
          <span class="muted small">({{ 'common.optional' | transloco }})</span>
        </legend>
        <div class="chips">
          @for (t of tags(); track t) {
            <button
              type="button"
              class="chip"
              [attr.aria-pressed]="entry().behaviourTags.includes(t)"
              (click)="toggleTag(t)"
            >
              {{ t }}
            </button>
          }
        </div>
        <form class="row add" (submit)="$event.preventDefault(); addTag()">
          <label class="grow">
            <span class="visually-hidden">{{ 'fiveG.steps.behaviour.newTag' | transloco }}</span>
            <input
              class="input"
              [value]="newTag()"
              (input)="newTag.set($any($event.target).value)"
              [placeholder]="'fiveG.steps.behaviour.newTag' | transloco"
            />
          </label>
          <button class="btn" [disabled]="!newTag().trim()">{{ 'common.add' | transloco }}</button>
        </form>
      </fieldset>
    </div>
  `,
  styles: `
    fieldset {
      border: none;
      padding: 0;
      /* Keep the top margin from .stack, so a group sits as far from the field above as any. */
      margin-inline: 0;
      margin-bottom: 0;
    }
    .label {
      font-weight: 600;
      margin-bottom: 0.4rem;
    }
    legend.label {
      padding: 0;
    }
    .add {
      margin-top: 0.6rem;
      flex-wrap: nowrap;
    }
    .grow {
      flex: 1;
    }
  `,
})
export class BehaviourFields {
  readonly entry = model.required<FiveGEntry>();
  private readonly store = inject(EntriesStore);
  /** The user's labels, plus any older label this record still has. */
  protected readonly tags = computed(() => [
    ...new Set([...this.store.behaviourTags(), ...this.entry().behaviourTags]),
  ]);

  protected toggleTag(t: string): void {
    this.entry.update((e) => ({ ...e, behaviourTags: toggle(e.behaviourTags, t) }));
  }

  protected readonly newTag = signal('');

  protected async addTag(): Promise<void> {
    const tag = this.newTag().trim();
    if (!tag) return;
    const list = this.store.behaviourTags();
    if (!list.includes(tag)) await this.store.setTags([...list, tag], 'behaviour');
    if (!this.entry().behaviourTags.includes(tag))
      this.entry.update((e) => ({ ...e, behaviourTags: [...e.behaviourTags, tag] }));
    this.newTag.set('');
  }
}

/** Gevolgen: short term (required to finish) and long term (optional). */
@Component({
  selector: 'app-consequences-fields',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stack">
      <label class="field">
        <span class="label">{{ 'fiveG.steps.consequences.short' | transloco }}</span>
        <textarea
          class="input"
          [value]="entry().consequenceShort"
          required
          [placeholder]="'fiveG.steps.consequences.shortPlaceholder' | transloco"
          (input)="entry.set({ ...entry(), consequenceShort: $any($event.target).value })"
        ></textarea>
      </label>
      <label class="field">
        <span class="label"
          >{{ 'fiveG.steps.consequences.long' | transloco }}
          <span class="muted small">({{ 'common.optional' | transloco }})</span></span
        >
        <textarea
          class="input"
          [value]="entry().consequenceLong"
          [placeholder]="'fiveG.steps.consequences.longPlaceholder' | transloco"
          (input)="entry.set({ ...entry(), consequenceLong: $any($event.target).value })"
        ></textarea>
      </label>
    </div>
  `,
})
export class ConsequencesFields {
  readonly entry = model.required<FiveGEntry>();
}

/** A record counts as complete once the situation and the short-term consequence are filled in. */
export function isComplete(e: FiveGEntry): boolean {
  return !!e.event.trim() && !!e.consequenceShort.trim();
}

export function hasContent(e: FiveGEntry): boolean {
  return (
    !!e.event.trim() ||
    e.thoughts.some((t) => t.text.trim()) ||
    Object.values(e.emotions).some((v) => v > 0) ||
    !!e.behaviour.trim() ||
    !!e.consequenceShort.trim()
  );
}
