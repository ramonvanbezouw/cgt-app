import { TestBed } from '@angular/core/testing';
import { SwUpdate, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { UpdateService } from './update.service';

function setup(sw: Partial<SwUpdate>): UpdateService {
  TestBed.configureTestingModule({
    providers: [{ provide: SwUpdate, useValue: { versionUpdates: new Subject(), ...sw } }],
  });
  return TestBed.inject(UpdateService);
}

describe('UpdateService.check', () => {
  it('says so when the service worker is off', async () => {
    const s = setup({ isEnabled: false });
    expect(await s.check()).toBe('unsupported');
  });

  it('reports the latest version when nothing new is found', async () => {
    const s = setup({ isEnabled: true, checkForUpdate: () => Promise.resolve(false) });
    expect(await s.check()).toBe('latest');
    expect(s.available()).toBe(false);
  });

  it('marks a found version as ready, without applying it', async () => {
    const s = setup({ isEnabled: true, checkForUpdate: () => Promise.resolve(true) });
    expect(await s.check()).toBe('ready');
    expect(s.available()).toBe(true);
    expect(s.lastCheck()).toBe('ready');
  });

  it('reports a failed check, for example when offline', async () => {
    const s = setup({
      isEnabled: true,
      checkForUpdate: () => Promise.reject(new Error('offline')),
    });
    expect(await s.check()).toBe('failed');
  });

  it('shows the package version, and dev as build in local builds', () => {
    const s = setup({ isEnabled: false });
    expect(s.version).toMatch(/^0\.\d+\.\d+$/);
    expect(s.build).toBe('dev');
  });

  it('does not go online again once a version is ready', async () => {
    const checkForUpdate = vi.fn(() => Promise.resolve(true));
    const s = setup({ isEnabled: true, checkForUpdate });
    await s.check();
    expect(await s.check()).toBe('ready');
    expect(checkForUpdate).toHaveBeenCalledTimes(1);
  });
});

describe('UpdateService.start', () => {
  it('shows the banner once a new version is ready, not when it is only found', () => {
    const versionUpdates = new Subject<VersionEvent>();
    const s = setup({ isEnabled: true, versionUpdates });
    s.start();
    versionUpdates.next({ type: 'VERSION_DETECTED', version: { hash: 'b' } });
    expect(s.available()).toBe(false);
    versionUpdates.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'a' },
      latestVersion: { hash: 'b' },
    });
    expect(s.available()).toBe(true);
  });
});
