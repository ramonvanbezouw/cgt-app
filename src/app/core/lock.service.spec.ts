import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AutoLockService } from './lock.service';
import { SettingsService } from './settings.service';
import { VaultService } from './storage/vault.service';

/** A page that can be hidden and shown again, as when the user switches to another app. */
class FakePage extends EventTarget {
  visibilityState: DocumentVisibilityState = 'visible';
  readonly defaultView = new EventTarget();
  hide(): void {
    this.visibilityState = 'hidden';
    this.dispatchEvent(new Event('visibilitychange'));
  }
  show(): void {
    this.visibilityState = 'visible';
    this.dispatchEvent(new Event('visibilitychange'));
  }
}

describe('AutoLockService', () => {
  let page: FakePage;
  let vault: {
    hasPin: ReturnType<typeof vi.fn>;
    lock: ReturnType<typeof vi.fn>;
    markSeen: ReturnType<typeof vi.fn>;
  };
  let minutes: 0 | 1 | 5 | 15;
  let now: number;

  beforeEach(() => {
    page = new FakePage();
    vault = { hasPin: vi.fn(() => true), lock: vi.fn(), markSeen: vi.fn() };
    minutes = 5;
    now = 1_000_000;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    TestBed.configureTestingModule({
      providers: [
        { provide: DOCUMENT, useValue: page },
        { provide: VaultService, useValue: vault },
        { provide: SettingsService, useValue: { settings: () => ({ autoLockMinutes: minutes }) } },
      ],
    });
    TestBed.inject(AutoLockService).start();
  });

  afterEach(() => vi.restoreAllMocks());

  it('locks when the app comes back after the auto-lock time', () => {
    page.hide();
    now += 5 * 60_000;
    page.show();
    expect(vault.lock).toHaveBeenCalledTimes(1);
  });

  it('stays open when the app comes back within the auto-lock time', () => {
    page.hide();
    now += 5 * 60_000 - 1;
    page.show();
    expect(vault.lock).not.toHaveBeenCalled();
  });

  it('locks at once on hiding when auto-lock is set to immediately', () => {
    minutes = 0;
    page.hide();
    expect(vault.lock).toHaveBeenCalledTimes(1);
    expect(vault.markSeen).not.toHaveBeenCalled();
  });

  it('notes when the app was last seen on hiding, so a refresh within the time stays open', () => {
    page.hide();
    expect(vault.markSeen).toHaveBeenCalledTimes(1);
    expect(vault.lock).not.toHaveBeenCalled();
  });

  it('notes the last seen time on refresh or close too', () => {
    page.defaultView.dispatchEvent(new Event('pagehide'));
    expect(vault.markSeen).toHaveBeenCalledTimes(1);
  });

  it('does nothing without a pincode', () => {
    vault.hasPin.mockReturnValue(false);
    minutes = 0;
    page.hide();
    now += 60 * 60_000;
    page.show();
    expect(vault.lock).not.toHaveBeenCalled();
    expect(vault.markSeen).not.toHaveBeenCalled();
  });

  it('counts from the latest time the app was hidden', () => {
    page.hide();
    now += 4 * 60_000;
    page.show();
    page.hide();
    now += 4 * 60_000;
    page.show();
    expect(vault.lock).not.toHaveBeenCalled();
  });

  it('uses the auto-lock time as it is when the app comes back', () => {
    page.hide();
    minutes = 1;
    now += 2 * 60_000;
    page.show();
    expect(vault.lock).toHaveBeenCalledTimes(1);
  });
});
