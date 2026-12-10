import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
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
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../../core/entries.store';
import { Circle, CircleItem, RINGS, Ring, newId } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { CircleRings } from '../../shared/circle-rings';
import { HelpToggle } from '../../shared/help-toggle';
import { Icon } from '../../shared/icon';
import { ToolIntro } from '../../shared/tool-intro';
import { formatDateTime } from '../dates';
import { flushBeforeLock } from '../../shared/flush-before-lock';

export function circleHasContent(c: Circle): boolean {
  return c.items.length > 0;
}

/**
 * Making or editing a circle: place items in rings (the drawing fills live), then optionally
 * choose one or two concrete steps. Drafts are saved automatically.
 */
@Component({
  selector: 'app-circle-editor',
  imports: [TranslocoPipe, Icon, HelpToggle, ToolIntro, CircleRings],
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

  private saveTimer: ReturnType<typeof setTimeout> | undefined;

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

    effect(() => {
      const c = this.circle();
      if (!c || !circleHasContent(c)) return;
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => void this.persist(c), 400);
    });

    const flush = () => {
      clearTimeout(this.saveTimer);
      const c = this.circle();
      if (c && circleHasContent(c)) void this.persist(c);
    };
    inject(DestroyRef).onDestroy(flush);
    flushBeforeLock(flush);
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

  protected removeMoving(): void {
    const item = this.moving();
    const c = this.circle();
    if (!item || !c) return;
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
    clearTimeout(this.saveTimer);
    const steps = skipSteps ? [] : c.steps.filter((s) => s.text.trim());
    const done: Circle = { ...c, steps, incomplete: false };
    this.circle.set(done);
    await this.persist(done);
    await this.router.navigate(['/circle', done.id], { replaceUrl: true });
  }

  private async persist(c: Circle): Promise<void> {
    try {
      await this.store.saveCircle(c);
    } catch {
      // Locked in the meantime; kept in memory and saved on the next change.
    }
  }

  private focusHeading(): void {
    setTimeout(() => document.querySelector<HTMLElement>('main h1')?.focus());
  }
}
