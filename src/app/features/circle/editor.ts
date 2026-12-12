import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { Circle, CircleItem, RINGS, Ring, newId } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { CircleRings } from '../../shared/circle-rings';
import { ConfirmDialog } from '../../shared/confirm-dialog';
import { HelpToggle } from '../../shared/help-toggle';
import { Icon } from '../../shared/icon';
import { ToolIntro } from '../../shared/tool-intro';
import { formatDateTime } from '../dates';
import { autosave } from '../../shared/autosave';

export function circleHasContent(c: Circle): boolean {
  return c.items.length > 0;
}

/**
 * Making or editing a circle: place items in rings (the drawing fills live), then optionally
 * choose one or two concrete steps. Drafts are saved automatically.
 */
@Component({
  selector: 'app-circle-editor',
  imports: [TranslocoPipe, Icon, HelpToggle, ToolIntro, CircleRings, ConfirmDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './editor.html',
  styleUrl: './editor.css',
})
export class CircleEditor {
  private readonly store = inject(EntriesStore);
  private readonly router = inject(Router);
  private readonly settings = inject(SettingsService);
  private readonly moveDialog = viewChild<ElementRef<HTMLDialogElement>>('moveDialog');
  private readonly itemInput = viewChild<ElementRef<HTMLInputElement>>('itemInput');
  private readonly confirm = viewChild.required(ConfirmDialog);
  private readonly i18n = inject(TranslocoService);

  /** Starting from a 5G entry. */
  readonly entryId = input<string>();
  /** Editing an existing circle. */
  readonly id = input<string>();

  protected readonly rings = RINGS;
  protected readonly circle = signal<Circle | null>(null);
  protected readonly stage = signal<'place' | 'steps'>('place');
  protected readonly draft = signal('');
  protected readonly moving = signal<CircleItem | null>(null);
  protected readonly showIntro = signal(!this.settings.settings().seenIntro['circle']);

  protected readonly entry = computed(() => {
    const c = this.circle();
    return c?.entryId ? this.store.get(c.entryId) : undefined;
  });
  protected readonly from = computed(() => {
    const e = this.entry();
    return e ? formatDateTime(e.occurredAt, this.settings.language()) : '';
  });
  protected readonly groups = computed(() => {
    const items = this.circle()?.items ?? [];
    return RINGS.map((ring) => ({ ring, items: items.filter((i) => i.ring === ring) })).filter(
      (g) => g.items.length,
    );
  });
  protected readonly actionable = computed(() =>
    (this.circle()?.items ?? []).filter((i) => i.ring !== 'none'),
  );

  private readonly autosave = autosave(this.circle, {
    save: (v) => this.store.saveCircle(v),
    hasContent: circleHasContent,
  });

  constructor() {
    effect(() => {
      if (!this.store.loaded() || untracked(this.circle)) return;
      const id = this.id();
      if (id) {
        const existing = this.store.getCircle(id);
        if (existing) this.circle.set(structuredClone(existing));
        else void this.router.navigate(['/circle'], { replaceUrl: true });
        return;
      }
      const entryId = this.entryId();
      const entry = entryId ? this.store.get(entryId) : undefined;
      if (entryId && !entry) {
        void this.router.navigate(['/circle'], { replaceUrl: true });
        return;
      }
      this.circle.set(this.store.createCircle(entry));
    });
  }

  protected patch(p: Partial<Circle>): void {
    this.circle.update((c) => (c ? { ...c, ...p } : c));
  }

  protected addItem(ring: Ring): void {
    const text = this.draft().trim();
    const c = this.circle();
    if (!text || !c) return;
    this.patch({ items: [...c.items, { id: newId(), text, ring }] });
    this.draft.set('');
    this.itemInput()?.nativeElement.focus();
  }

  protected openMove(item: CircleItem): void {
    this.moving.set(item);
    this.moveDialog()?.nativeElement.showModal();
  }

  protected moveTo(ring: Ring): void {
    const item = this.moving();
    const c = this.circle();
    if (!item || !c) return;
    this.patch({ items: c.items.map((i) => (i.id === item.id ? { ...i, ring } : i)) });
    this.moving.set({ ...item, ring });
  }

  /** Asks first; mentions the step that goes with the item only when there is one. */
  protected async removeMoving(): Promise<void> {
    const item = this.moving();
    const c = this.circle();
    if (!item || !c) return;
    const t = (k: string) => this.i18n.translate(k);
    const hasStep = c.steps.some((s) => s.itemId === item.id && s.text.trim());
    const message = t('circle.confirmRemoveItem') + (hasStep ? ' ' + t('circle.stepGoesToo') : '');
    if (!(await this.confirm().ask(message, t('common.delete'), true))) return;
    this.patch({
      items: c.items.filter((i) => i.id !== item.id),
      steps: c.steps.filter((s) => s.itemId !== item.id),
    });
    this.closeMove();
  }

  protected closeMove(): void {
    this.moveDialog()?.nativeElement.close();
  }

  protected stepFor(itemId: string): string | null {
    const s = this.circle()?.steps.find((x) => x.itemId === itemId);
    return s ? s.text : null;
  }

  protected toggleStep(item: CircleItem): void {
    const c = this.circle();
    if (!c) return;
    const has = c.steps.some((s) => s.itemId === item.id);
    this.patch({
      steps: has
        ? c.steps.filter((s) => s.itemId !== item.id)
        : [...c.steps, { id: newId(), itemId: item.id, text: '', done: false }],
    });
  }

  protected setStepText(itemId: string, text: string): void {
    const c = this.circle();
    if (c) this.patch({ steps: c.steps.map((s) => (s.itemId === itemId ? { ...s, text } : s)) });
  }

  protected async closeIntro(): Promise<void> {
    this.showIntro.set(false);
    await this.settings.markIntroSeen('circle');
  }

  protected toSteps(): void {
    this.stage.set('steps');
    this.focusHeading();
  }

  protected back(): void {
    if (this.stage() === 'steps') {
      this.stage.set('place');
      this.focusHeading();
    } else {
      void this.close();
    }
  }

  protected async close(): Promise<void> {
    const c = this.circle();
    await this.router.navigate(c && !c.incomplete ? ['/circle', c.id] : ['/circle']);
  }

  protected async finish(skipSteps: boolean): Promise<void> {
    const c = this.circle();
    if (!c) return;
    const steps = skipSteps ? [] : c.steps.filter((s) => s.text.trim());
    const done: Circle = { ...c, steps, incomplete: false };
    this.circle.set(done);
    await this.autosave.saveNow(done);
    await this.router.navigate(['/circle', done.id], { replaceUrl: true });
  }

  private focusHeading(): void {
    setTimeout(() => document.querySelector<HTMLElement>('main h1')?.focus());
  }
}
