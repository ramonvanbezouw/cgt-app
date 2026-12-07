import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-soon',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="page-head">
        <h1 tabindex="-1">{{ 'soon.' + tool() + 'Title' | transloco }}</h1>
      </div>
      <p class="muted">{{ 'soon.text' | transloco }}</p>
    </div>
  `,
})
export class Soon {
  readonly tool = input<'challenge' | 'circle'>('challenge');
}
