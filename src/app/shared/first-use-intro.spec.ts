import { EnvironmentInjector, createEnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SettingsService } from '../core/settings.service';
import { firstUseIntro } from './first-use-intro';

describe('firstUseIntro', () => {
  const make = (tool: string) => {
    const injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    return injector.runInContext(() => firstUseIntro(tool));
  };

  beforeEach(async () => {
    await TestBed.inject(SettingsService).update({ seenIntro: {} });
  });

  it('stays hidden until new work offers it', () => {
    const intro = make('fiveG');
    expect(intro.show()).toBe(false);
    intro.offer();
    expect(intro.show()).toBe(true);
  });

  it('is offered once per tool', async () => {
    const intro = make('arrow');
    intro.offer();
    await intro.close();
    expect(intro.show()).toBe(false);
    const again = make('arrow');
    again.offer();
    expect(again.show()).toBe(false);
    // Other tools keep their own intro.
    const other = make('challenge');
    other.offer();
    expect(other.show()).toBe(true);
  });
});
