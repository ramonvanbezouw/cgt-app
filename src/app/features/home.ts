import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { EntriesStore } from '../core/entries.store';
import { strongestEmotion } from '../core/models';
import { SettingsService } from '../core/settings.service';
import { EmotionShape } from '../shared/emotion-shape';
import { Icon } from '../shared/icon';
import { InstallHint } from '../shared/install-hint';
import { MoodEditor } from '../shared/mood-editor';
import { localDayKey } from './dates';

/**
 * Overview. Deliberately no greeting, no date header and no automatic "insights":
 * it shows what was registered, so the user discovers patterns themselves.
 */
@Component({
  selector: 'app-home',
  imports: [RouterLink, TranslocoPipe, EmotionShape, Icon, InstallHint, MoodEditor],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);

  protected readonly today = localDayKey(new Date());
  protected readonly todayMood = computed(() => this.store.getMood(this.today));

  protected readonly hasEntries = computed(() => this.store.entries().length > 0);

  protected readonly week = computed(() => {
    const lang = this.settings.language();
    const weekday = new Intl.DateTimeFormat(lang, { weekday: 'short' });
    const long = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    const byDay = new Map<string, ReturnType<typeof strongestEmotion>[]>();
    for (const e of this.store.entries()) {
      const key = localDayKey(new Date(e.occurredAt));
      const list = byDay.get(key) ?? [];
      list.push(strongestEmotion(e.emotions));
      byDay.set(key, list);
    }
    const days = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      // Oldest first, so the dots read left to right in time.
      const dots = [...(byDay.get(localDayKey(d)) ?? [])].reverse();
      days.push({
        key: localDayKey(d),
        short: weekday.format(d),
        day: d.getDate(),
        label: long.format(d),
        dots,
        mood: this.store.getMood(localDayKey(d))?.score ?? null,
        today: i === 0,
      });
    }
    return days;
  });

  protected readonly weekHasMood = computed(() => this.week().some((d) => d.mood !== null));
  protected readonly weekCount = computed(() => this.week().reduce((n, d) => n + d.dots.length, 0));

  protected readonly toChallenge = computed(() => this.store.toChallenge().slice(0, 5));
  /** Challenged thoughts with belief before and after: progress the user can see, without judging it. */
  protected readonly challenged = computed(() =>
    this.store
      .challenges()
      .filter((c) => !c.incomplete)
      .slice(0, 3),
  );
  protected readonly pinned = this.store.pinned;
  /** Planned experiments still waiting for their outcome. A quiet line, never a reminder. */
  protected readonly awaiting = computed(() => this.store.awaitingOutcome().slice(0, 3));

  protected readonly unfinished = computed(() => this.store.entries().filter((e) => e.incomplete));
}
