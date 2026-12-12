import { TestBed } from '@angular/core/testing';
import { Phase } from './models';
import { SettingsService } from './settings.service';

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
