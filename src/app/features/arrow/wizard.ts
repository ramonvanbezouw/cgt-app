import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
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
import { DownwardArrow } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { HelpToggle } from '../../shared/help-toggle';
import { Icon } from '../../shared/icon';
import { ToolIntro } from '../../shared/tool-intro';

type Step = 'layer' | 'core';

/** The draft as stored: answers without empty ones at the end. */
export function draftLayers(layers: readonly string[]): string[] {
  const out = [...layers];
  while (out.length && !out.at(-1)!.trim()) out.pop();
  return out;
}

/**
 * Splits the answers at the one the user marked as the core: everything above it are the layers.
 * Answers below it (only there if the user went back up) are dropped, since the user chose an
 * earlier core.
 */
export function splitAtCore(
  layers: readonly string[],
  index: number,
): { layers: string[]; core: string } {
  return {
    layers: layers.slice(0, index).map((l) => l.trim()),
    core: (layers[index] ?? '').trim(),
  };
}

/**
 * Pijltjestechniek, one layer per screen. Every layer asks the same question about the answer
 * above it; the chain so far stays in view. The user alone decides when the core is reached:
 * the app gives only a quiet hint how that often feels. Drafts save automatically.
 */
@Component({
  selector: 'app-arrow-wizard',
  imports: [RouterLink, TranslocoPipe, Icon, HelpToggle, ToolIntro],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './wizard.html',
  styleUrls: ['../challenge/wizard.css', './chain.css'],
  styles: `
    .head {
      flex-wrap: wrap;
    }
    .icon-only {
      flex: none;
      width: 44px;
      padding: 0;
      justify-content: center;
    }
    .foot .btn:not(.primary):not(.icon-only) {
      flex: none;
    }
    .write {
      border: 2px solid var(--acc);
      min-height: 5.5rem;
    }
    .tip {
      color: var(--soft);
      font-size: 0.9rem;
      margin: 0.6rem 0 0;
    }
    .core-text {
      font-size: 1.2rem;
      font-weight: 700;
      border-width: 2px;
      min-height: 4.5rem;
    }
    .notice {
      margin-top: 1.25rem;
    }
    .help-link {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      margin-top: 0.75rem;
      --icon-size: 20px;
    }
    .intro-help {
      margin-top: 2rem;
    }
  `,
})
export class ArrowWizard {
  private readonly store = inject(EntriesStore);
  private readonly router = inject(Router);
  private readonly settings = inject(SettingsService);

  /** New, from a thought in a 5G entry. */
  readonly entryId = input<string>();
  readonly thoughtId = input<string>();
  /** Continuing a draft. */
  readonly id = input<string>();

  protected readonly arrow = signal<DownwardArrow | null>(null);
  /** All answers while editing, the one being written included. */
  protected readonly layers = signal<string[]>(['']);
  /** The answer being written. */
  protected readonly index = signal(0);
  protected readonly step = signal<Step>('layer');
  protected readonly showIntro = signal(false);

  protected readonly above = computed(() => this.layers().slice(0, this.index()));
  protected readonly current = computed(() => this.layers()[this.index()] ?? '');
  protected readonly canGoOn = computed(() => !!this.current().trim());

  private saveTimer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      if (!this.store.loaded() || untracked(this.arrow)) return;
      const id = this.id();
      if (id) {
        const existing = this.store.getArrow(id);
        // A finished chain stays as it was.
        if (existing?.incomplete) {
          const layers = existing.layers.length ? [...existing.layers] : [''];
          this.arrow.set(structuredClone(existing));
          this.layers.set(layers);
          this.index.set(layers.length - 1);
        } else {
          void this.router.navigate(existing ? ['/arrow', id] : ['/thoughts'], {
            replaceUrl: true,
          });
        }
        return;
      }
      const entry = this.entryId() ? this.store.get(this.entryId()!) : undefined;
      const thought = entry?.thoughts.find((t) => t.id === this.thoughtId());
      if (!entry || !thought) {
        void this.router.navigate(['/thoughts'], { replaceUrl: true });
        return;
      }
      this.arrow.set(this.store.createArrow(entry, thought));
      this.showIntro.set(!this.settings.settings().seenIntro['arrow']);
    });

    effect(() => {
      const a = this.arrow();
      const layers = draftLayers(this.layers());
      if (!a || !a.incomplete || !layers.length) return;
      const draft = { ...a, layers };
      clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => void this.persist(draft), 400);
    });

    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.saveTimer);
      const a = this.arrow();
      const layers = draftLayers(this.layers());
      if (a?.incomplete && layers.length) void this.persist({ ...a, layers });
    });
  }

  protected setCurrent(text: string): void {
    const i = this.index();
    this.layers.update((l) => l.map((x, k) => (k === i ? text : x)));
  }

  protected setBelief(value: number): void {
    this.arrow.update((a) => (a ? { ...a, coreBelief: value } : a));
  }

  protected async closeIntro(): Promise<void> {
    this.showIntro.set(false);
    await this.settings.markIntroSeen('arrow');
  }

  /** "Nog een laag": the answer becomes a layer, and the same question is asked about it. */
  protected deeper(): void {
    if (!this.canGoOn()) return;
    if (this.index() === this.layers().length - 1) this.layers.update((l) => [...l, '']);
    this.index.update((i) => i + 1);
    this.focus('textarea');
  }

  /** "Dit is de kern": the user's own call, at any layer. */
  protected toCore(): void {
    if (!this.canGoOn()) return;
    this.step.set('core');
    this.focus('h1');
  }

  protected back(): void {
    if (this.step() === 'core') {
      this.step.set('layer');
      this.focus('textarea');
    } else if (this.index() > 0) {
      this.index.update((i) => i - 1);
      this.focus('textarea');
    } else {
      void this.close();
    }
  }

  protected async close(): Promise<void> {
    const a = this.arrow();
    await this.router.navigate(a ? ['/thoughts', a.entryId, a.thoughtId] : ['/thoughts']);
  }

  protected async finish(): Promise<void> {
    const a = this.arrow();
    if (!a || !this.canGoOn()) return;
    clearTimeout(this.saveTimer);
    const done: DownwardArrow = {
      ...a,
      ...splitAtCore(this.layers(), this.index()),
      incomplete: false,
      doneAt: new Date().toISOString(),
    };
    this.arrow.set(done);
    await this.persist(done);
    await this.router.navigate(['/arrow', done.id], { replaceUrl: true });
  }

  private async persist(a: DownwardArrow): Promise<void> {
    try {
      await this.store.saveArrow(a);
    } catch {
      // Locked in the meantime; the draft stays in memory and is saved on the next change.
    }
  }

  private focus(selector: string): void {
    setTimeout(() => document.querySelector<HTMLElement>('main ' + selector)?.focus());
  }
}
