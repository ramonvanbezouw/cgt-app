import { TestBed } from '@angular/core/testing';
import { Phase } from './models';
import { SettingsService, THEME_KEY } from './settings.service';

describe('SettingsService phase', () => {
  it('each phase switches on its own step and the ones before it', async () => {
    const s = TestBed.inject(SettingsService);
    const flags = async (phase: Phase | undefined) => {
      await s.update({ phase });
      return [s.challengeOn(), s.experimentOn(), s.coreOn()];
    };
    expect(await flags('record')).toEqual([false, false, false]);
    expect(await flags('challenge')).toEqual([true, false, false]);
    expect(await flags('experiment')).toEqual([true, true, false]);
    expect(await flags('core')).toEqual([true, true, true]);
    // Missing means everything.
    expect(await flags(undefined)).toEqual([true, true, true]);
  });
});

describe('SettingsService theme', () => {
  afterEach(() => localStorage.removeItem(THEME_KEY));

  it('mirrors an explicit theme for the pre-start script, and forgets it for auto', async () => {
    const s = TestBed.inject(SettingsService);
    await s.load();
    await s.update({ theme: 'dark' });
    TestBed.tick();
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    await s.update({ theme: 'auto' });
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });

  it('leaves the pre-start colours alone until stored settings are read', () => {
    document.documentElement.dataset['theme'] = 'dark';
    TestBed.inject(SettingsService);
    TestBed.tick();
    expect(document.documentElement.dataset['theme']).toBe('dark');
  });
});
