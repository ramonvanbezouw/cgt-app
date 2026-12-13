import { EnvironmentInjector, createEnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SettingsService } from '../core/settings.service';
import { firstUseIntro } from './first-use-intro';

describe('firstUseIntro', () => {
  const make = (tool: string, atStart?: boolean) => {
    const injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    return injector.runInContext(() =>
      firstUseIntro(tool, atStart === undefined ? undefined : { atStart }),
    );
  };

  beforeEach(async () => {
    await TestBed.inject(SettingsService).update({ seenIntro: {} });
  });

  it('shows right away the first time, and not again once closed', async () => {
    const intro = make('fiveG');
    expect(intro.show()).toBe(true);
    await intro.close();
    expect(intro.show()).toBe(false);
    expect(make('fiveG').show()).toBe(false);
    // Other tools keep their own intro.
    expect(make('challenge').show()).toBe(true);
  });

  it('waits for offer() when it is only for new work, and only offers it once', async () => {
    const intro = make('arrow', false);
    expect(intro.show()).toBe(false);
    intro.offer();
    expect(intro.show()).toBe(true);
    await intro.close();
    const again = make('arrow', false);
    again.offer();
    expect(again.show()).toBe(false);
  });
});
