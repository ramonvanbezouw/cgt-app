import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';

/** A translation key, or a key with its parameters. */
export type ConfirmLine = string | [key: string, params: Record<string, unknown>];

/** A small modal confirmation using the native <dialog> element (focus trap and Esc for free). */
@Component({
  selector: 'app-confirm-dialog',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dlg (close)="onClose()" aria-labelledby="confirm-text">
      <p id="confirm-text">{{ message() }}</p>
      <div class="row actions">
        <button type="button" class="btn" (click)="answer(false)">
          {{ 'common.cancel' | transloco }}
        </button>
        <button
          type="button"
          class="btn primary"
          [class.danger-fill]="danger()"
          (click)="answer(true)"
        >
          {{ confirmLabel() }}
        </button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      border: 1px solid var(--line);
      border-radius: 1rem;
      background: var(--card);
      color: var(--ink);
      max-width: min(26rem, calc(100vw - 2rem));
      padding: 1.25rem;
      text-align: center;
    }
    dialog::backdrop {
      background: rgb(0 0 0 / 0.4);
    }
    .actions {
      justify-content: center;
    }
    .danger-fill {
      background: var(--danger);
      border-color: var(--danger);
      color: var(--card);
    }
  `,
})
export class ConfirmDialog {
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  protected readonly message = signal('');
  protected readonly confirmLabel = signal('');
  protected readonly danger = signal(false);
  private readonly i18n = inject(TranslocoService);
  private resolver: ((v: boolean) => void) | null = null;

  ask(message: string, confirmLabel: string, danger = false): Promise<boolean> {
    this.message.set(message);
    this.confirmLabel.set(confirmLabel);
    this.danger.set(danger);
    this.dlg().nativeElement.showModal();
    return new Promise((resolve) => (this.resolver = resolve));
  }

  /**
   * Asks before deleting or removing something, with the button in the danger colour. `lines`
   * are translation keys, joined into one message; a falsy line is left out, so a line about
   * related items only shows when there are any (`hasLog && 'log.arrowKept'`).
   */
  askDelete(
    lines: readonly (ConfirmLine | false | null | undefined)[],
    labelKey: 'common.delete' | 'common.remove' = 'common.delete',
  ): Promise<boolean> {
    const message = lines
      .filter((l): l is ConfirmLine => !!l)
      .map((l) => (typeof l === 'string' ? this.i18n.translate(l) : this.i18n.translate(...l)))
      .join(' ');
    return this.ask(message, this.i18n.translate(labelKey), true);
  }

  protected answer(v: boolean): void {
    this.resolver?.(v);
    this.resolver = null;
    this.dlg().nativeElement.close();
  }

  protected onClose(): void {
    this.resolver?.(false);
    this.resolver = null;
  }
}
