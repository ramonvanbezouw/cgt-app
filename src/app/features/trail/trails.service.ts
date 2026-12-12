import { Injectable, computed, inject } from '@angular/core';
import { EntriesStore } from '../../core/entries.store';
import { SettingsService } from '../../core/settings.service';
import { TrailData, Tools, allTrails } from './trail-model';

/**
 * The trails of all thoughts, worked out once from the store and shared by the screens that
 * show them (Overzicht's "Verder met", the Gedachten list, a thought's Spoor).
 */
@Injectable({ providedIn: 'root' })
export class TrailsService {
  private readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);

  /** The records a trail is built from. */
  readonly data = computed<TrailData>(() => ({
    entries: this.store.entries(),
    challenges: this.store.challenges(),
    experiments: this.store.experiments(),
    arrows: this.store.arrows(),
  }));

  /** Every thought as a trail, newest activity first (see `allTrails`). */
  readonly all = computed(() => allTrails(this.data()));

  /** The tools switched on in Settings > Mijn stappen. */
  readonly tools = computed<Tools>(() => ({
    challenge: this.settings.challengeOn(),
    experiment: this.settings.experimentOn(),
    core: this.settings.coreOn(),
  }));
}
