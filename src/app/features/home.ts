import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { EntriesStore } from '../core/entries.store';
import { EmotionScores, strongestEmotion } from '../core/models';
import { SettingsService } from '../core/settings.service';
import { AppMark } from '../shared/app-mark';
import { Icon } from '../shared/icon';
import { InstallHint } from '../shared/install-hint';
import { localDayKey } from './dates';
import { allTrails, nextStep, trailLink } from './trail/trail-model';
import { MiniPetal } from '../shared/mini-petal';

/**
 * Overview. Deliberately no greeting, no date header and no automatic "insights":
 * it shows what was registered, so the user discovers patterns themselves.
 */
/** Most mini petals per day in the week strip; more records show as "+n". */
const WEEK_PETALS_MAX = 2;

interface WeekEntry {
  emotions: EmotionScores;
  strongest: ReturnType<typeof strongestEmotion>;
}

@Component({
  selector: 'app-home',
  imports: [RouterLink, TranslocoPipe, AppMark, Icon, InstallHint, MiniPetal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  protected readonly store = inject(EntriesStore);
  private readonly settings = inject(SettingsService);
  private readonly i18n = inject(TranslocoService);

  protected readonly today = localDayKey(new Date());
  protected readonly todayMood = computed(() => this.store.getMood(this.today));

  protected readonly hasEntries = computed(() => this.store.entries().length > 0);

  protected readonly week = computed(() => {
    const lang = this.settings.language();
    const weekday = new Intl.DateTimeFormat(lang, { weekday: 'short' });
    const long = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    const byDay = new Map<string, WeekEntry[]>();
    for (const e of this.store.entries()) {
      const key = localDayKey(new Date(e.occurredAt));
      const list = byDay.get(key) ?? [];
      list.push({ emotions: e.emotions, strongest: strongestEmotion(e.emotions) });
      byDay.set(key, list);
    }
    const days = [];
    const today = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      // Oldest first, so the petals read top to bottom in time.
      const dots = [...(byDay.get(localDayKey(d)) ?? [])].reverse();
      // Show each record's own petal (never an average across records); a day with
      // many records stays compact with a "+n" after the first ones.
      const shown = dots.slice(0, WEEK_PETALS_MAX);
      days.push({
        key: localDayKey(d),
        short: weekday.format(d),
        day: d.getDate(),
        label: long.format(d),
        dots,
        shown,
        more: dots.length - shown.length,
        mood: this.store.getMood(localDayKey(d))?.score ?? null,
        today: i === 0,
      });
    }
    return days;
  });

  protected readonly weekHasMood = computed(() => this.week().some((d) => d.mood !== null));
  protected readonly weekCount = computed(() => this.week().reduce((n, d) => n + d.dots.length, 0));

  protected readonly pinned = this.store.pinned;
  /** The running positive data log, while core beliefs are among My steps. */
  protected readonly openLog = computed(() =>
    this.settings.coreOn() ? this.store.openLog() : null,
  );

  /**
   * "Verder met": one card, for the most recently active trail with a next step waiting. One on
   * purpose: a list or a count would read as a backlog, and a backlog invites guilt and avoidance.
   */
  protected readonly next = computed(() => {
    const tools = {
      challenge: this.settings.challengeOn(),
      experiment: this.settings.experimentOn(),
    };
    const trails = allTrails({
      entries: this.store.entries(),
      challenges: this.store.challenges(),
      experiments: this.store.experiments(),
      arrows: this.store.arrows(),
    });
    for (const t of trails) {
      const step = nextStep(t, tools);
      if (!step) continue;
      const link = trailLink(t);
      const belief = this.i18n.translate('home.beliefSoFar', {
        value: t.beliefLatest ?? t.beliefStart,
      });
      return { trail: t, step, link, belief };
    }
    return null;
  });
}
