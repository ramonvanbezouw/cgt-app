import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { Icon } from './icon';

/** A "?" button that shows (or hides) a short explanation, so it can be reread at any step. */
@Component({
  selector: 'app-help-toggle',
  imports: [Icon, TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="icon-btn"
      [attr.aria-expanded]="open()"
      [attr.aria-controls]="id"
      [attr.aria-label]="'common.help' | transloco"
      (click)="open.set(!open())"
    >
      <app-icon name="help" />
    </button>
    <div [id]="id" class="notice small help" [hidden]="!open()">{{ text() }}</div>
  `,
  styles: `
    :host {
      display: contents;
    }
    .help {
      flex-basis: 100%;
      margin: 0.25rem 0 1rem;
    }
  `,
})
export class HelpToggle {
  private static seq = 0;
  readonly text = input.required<string>();
  protected readonly open = signal(false);
  protected readonly id = `help-${++HelpToggle.seq}`;
}
