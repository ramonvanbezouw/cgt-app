import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon } from './icon';

/**
 * Psycho-education on demand: an "i" button that opens a sheet with what a tool is, why it helps
 * in CGT, and how it works in Cogito. Different from the per-step "?" help, which explains one step.
 * Texts live under `info.<tool>`; no external links.
 */
@Component({
  selector: 'app-tool-info',
  imports: [Icon, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="icon-btn"
      [attr.aria-label]="
        'info.open' | transloco: { tool: ('info.' + tool() + '.title' | transloco) }
      "
      (click)="sheet.showModal()"
    >
      <app-icon name="info" />
    </button>
    <dialog #sheet [attr.aria-labelledby]="id" (click)="backdrop($event, sheet)">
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

  /** A tap on the dimmed area around the sheet closes it. */
  protected backdrop(e: MouseEvent, sheet: HTMLDialogElement): void {
    if (e.target === sheet) sheet.close();
  }
}
