import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon } from './icon';

/**
 * Psycho-education on demand: an "i" button that opens a sheet with what a tool is, why it helps
 * in CGT, and how it works in Cogito. Different from the per-step "?" help, which explains one step.
 * Texts live under `info.<tool>`; no external links.
 *
 * The first time someone starts new work with a tool, the tool sets `firstUse` and the sheet opens
 * by itself, once, with a "Beginnen" button and a line saying where to find it again. This
 * replaces the separate intro screens: psycho-education once, then no friction on return.
 */
@Component({
  selector: 'app-tool-info',
  imports: [Icon, RouterLink, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="icon-btn"
      [attr.aria-label]="
        'info.open' | transloco: { tool: ('info.' + tool() + '.title' | transloco) }
      "
      (click)="open()"
    >
      <app-icon name="info" />
    </button>
    <dialog #sheet [attr.aria-labelledby]="id" (click)="backdrop($event, sheet)" (close)="closed()">
      <div class="sheet">
        <div class="head">
          <div class="top">
            <span class="grip" aria-hidden="true"></span>
          </div>
          <div class="title-row">
            <h2 [id]="id" class="with-icon">
              <app-icon [name]="icon()" />{{ 'info.' + tool() + '.title' | transloco }}
            </h2>
            <button
              type="button"
              class="icon-btn"
              [attr.aria-label]="'common.close' | transloco"
              (click)="sheet.close()"
            >
              <app-icon name="close" />
            </button>
          </div>
        </div>
        @for (part of parts; track part) {
          <section>
            <h3>{{ 'info.labels.' + part | transloco }}</h3>
            <p>{{ 'info.' + tool() + '.' + part | transloco }}</p>
          </section>
        }
        @if (care()) {
          <div class="care">
            <p class="small muted">{{ 'info.care' | transloco }}</p>
            <a routerLink="/help" class="btn" (click)="sheet.close()"
              ><app-icon name="helpNeeded" />{{ 'fiveG.detail.helpLink' | transloco }}</a
            >
          </div>
        }
        @if (first()) {
          <div class="first">
            <p class="small muted with-icon">
              <app-icon name="info" />{{ 'info.findAgain' | transloco }}
            </p>
            <button type="button" class="btn primary" autofocus (click)="sheet.close()">
              {{ 'welcome.start' | transloco }}
            </button>
          </div>
        }
      </div>
    </dialog>
  `,
  styles: `
    :host {
      display: contents;
    }
    dialog {
      margin: auto auto 0;
      width: 100%;
      max-width: 34rem;
      max-height: 88dvh;
      padding: 0;
      border: 1px solid var(--line);
      border-bottom: none;
      border-radius: 1.25rem 1.25rem 0 0;
      background: var(--card);
      color: var(--ink);
    }
    dialog {
      overflow-y: auto;
      overscroll-behavior: contain;
    }
    dialog::backdrop {
      background: rgb(0 0 0 / 0.4);
    }
    .sheet {
      padding: 0.5rem 1.25rem calc(1.5rem + env(safe-area-inset-bottom));
    }
    .top {
      display: flex;
      justify-content: center;
    }
    .grip {
      width: 2.5rem;
      height: 4px;
      border-radius: 2px;
      background: var(--line);
    }
    /* Title and close stay in view while a long text scrolls underneath. */
    .head {
      position: sticky;
      top: 0;
      z-index: 1;
      background: var(--card);
      margin: -0.5rem -1.25rem 0;
      padding: 0.5rem 1.25rem 0.25rem;
      border-bottom: 1px solid transparent;
    }
    .title-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin: 0.25rem -0.5rem 0.25rem 0;
    }
    h2 {
      flex: 1;
      margin: 0;
      font-size: 1.35rem;
    }
    h3 {
      margin: 1.1rem 0 0.25rem;
      font-size: 0.85rem;
      font-weight: 700;
      color: var(--soft);
    }
    p {
      margin: 0;
      line-height: 1.5;
    }
    .care {
      margin-top: 1.25rem;
      display: grid;
      justify-items: start;
      gap: 0.5rem;
    }
    /* The first-use button stays in view, so a long text never hides the way into the tool. */
    .first {
      position: sticky;
      bottom: 0;
      margin: 1.25rem -1.25rem calc(-1.5rem - env(safe-area-inset-bottom));
      padding: 0.75rem 1.25rem calc(1rem + env(safe-area-inset-bottom));
      background: var(--card);
      border-top: 1px solid var(--line);
      display: grid;
      gap: 0.6rem;
      --icon-size: 16px;
    }
    .first .btn {
      width: 100%;
      justify-content: center;
    }
  `,
})
export class ToolInfo {
  private static seq = 0;
  /** Key under `info.`: fiveG, challenge, experiment, arrow, log, circle, mood or trail. */
  readonly tool = input.required<string>();
  /** The tool's own icon name, shown beside the sheet title. */
  readonly icon = input.required<string>();
  protected readonly parts = ['what', 'why', 'how'];
  protected readonly id = `info-${++ToolInfo.seq}`;
  /** Opens the sheet by itself, as the tool's first-use explanation. */
  readonly firstUse = input(false);
  /** Adds a line pointing to the help page, for tools that can come close (the arrow). */
  readonly care = input(false);
  /** The first-use sheet was closed, by its button, the cross, Escape or the backdrop. */
  readonly seen = output<void>();
  protected readonly first = signal(false);
  private readonly injector = inject(Injector);
  private readonly sheet = viewChild.required<ElementRef<HTMLDialogElement>>('sheet');

  constructor() {
    effect(() => {
      const dialog = this.sheet().nativeElement;
      if (this.firstUse() && !dialog.open && !this.first()) {
        this.first.set(true);
        // Open once the "Beginnen" button is rendered, so it gets the focus.
        afterNextRender(() => dialog.showModal(), { injector: this.injector });
      }
    });
  }

  protected open(): void {
    this.first.set(false);
    this.sheet().nativeElement.showModal();
  }

  protected closed(): void {
    if (!this.first()) return;
    this.first.set(false);
    this.seen.emit();
  }

  /** A tap on the dimmed area around the sheet closes it. */
  protected backdrop(e: MouseEvent, sheet: HTMLDialogElement): void {
    if (e.target === sheet) sheet.close();
  }
}
