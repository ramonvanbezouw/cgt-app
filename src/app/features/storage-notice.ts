import { ChangeDetectionStrategy, Component, inject, input, OnInit } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { StorageProblem } from '../core/storage/idb';
import { UpdateService } from '../core/update.service';

/**
 * Shown instead of the app when the database can't be used right now, e.g. while another tab
 * upgrades it. Calm and short: nothing is lost, and the way on is one tap (or none).
 */
@Component({
  selector: 'app-storage-notice',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="page problem" role="alert">
      <img src="favicon.svg" alt="" width="72" height="72" />
      <h1>{{ 'storage.' + problem() + '.title' | transloco }}</h1>
      <p class="muted">{{ 'storage.' + problem() + '.body' | transloco }}</p>
      @if (problem() !== 'blocked') {
        <button type="button" class="btn primary" (click)="reload()">
          {{ 'storage.reload' | transloco }}
        </button>
      }
    </main>
  `,
  styles: `
    .problem {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      padding-top: 15vh;
    }
    p {
      max-width: 22rem;
      margin-top: 0;
    }
  `,
})
export class StorageNotice implements OnInit {
  readonly problem = input.required<StorageProblem>();
  private readonly update = inject(UpdateService);

  ngOnInit(): void {
    // Data from a newer version: fetch that version, so the reload brings it.
    if (this.problem() === 'newer') void this.update.check();
  }

  protected reload(): void {
    if (this.update.available()) void this.update.apply();
    else location.reload();
  }
}
