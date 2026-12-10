import { TestBed } from '@angular/core/testing';
import { captureInstallPrompt, InstallService } from './install.service';
import { SettingsService } from './settings.service';

function promptEvent(outcome: 'accepted' | 'dismissed') {
  const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: string }>;
  };
  e.prompt = () => Promise.resolve();
  e.userChoice = Promise.resolve({ outcome });
  return e;
}

describe('InstallService', () => {
  const target = new EventTarget() as unknown as Window;
  captureInstallPrompt(target);

  function setup(): InstallService {
    TestBed.configureTestingModule({});
    return TestBed.inject(InstallService);
  }

  it('offers the install button once the browser allows it, and keeps the event', () => {
    const s = setup();
    const e = promptEvent('dismissed');
    target.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
    expect(s.hint()).toBe('prompt');
  });

  it('can use the prompt only once', async () => {
    const s = setup();
    target.dispatchEvent(promptEvent('dismissed'));
    await s.install();
    expect(s.hint()).not.toBe('prompt');
  });

  it('stays hidden after the user dismissed it', async () => {
    const s = setup();
    target.dispatchEvent(promptEvent('dismissed'));
    await TestBed.inject(SettingsService).update({ installHintDismissed: true });
    expect(s.hint()).toBeNull();
    // Settings still offers it.
    expect(s.method()).toBe('prompt');
  });

  it('hides for good once the app is installed', () => {
    const s = setup();
    target.dispatchEvent(promptEvent('accepted'));
    target.dispatchEvent(new Event('appinstalled'));
    expect(s.hint()).toBeNull();
    expect(s.method()).toBeNull();
  });
});
