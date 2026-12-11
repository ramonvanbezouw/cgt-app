import { EnvironmentInjector, createEnvironmentInjector, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { VaultService } from '../core/storage/vault.service';
import { AUTOSAVE_DELAY_MS, autosave } from './autosave';

interface Draft {
  text: string;
  done: boolean;
}

describe('autosave', () => {
  let flushes: (() => void)[];
  let injector: EnvironmentInjector;

  beforeEach(() => {
    vi.useFakeTimers();
    flushes = [];
    TestBed.configureTestingModule({
      providers: [
        {
          provide: VaultService,
          useValue: {
            onBeforeLock: (f: () => void) => {
              flushes.push(f);
              return () => flushes.splice(flushes.indexOf(f), 1);
            },
          },
        },
      ],
    });
    injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
  });

  afterEach(() => vi.useRealTimers());

  function setup(save: (d: Draft) => Promise<void>) {
    const draft = signal<Draft | null>(null);
    const saver = injector.runInContext(() =>
      autosave(draft, {
        save,
        hasContent: (d) => !!d.text,
        isDraft: (d) => !d.done,
      }),
    );
    return { draft, saver };
  }

  it('saves shortly after the last change, and not while nothing was written', () => {
    const saved: string[] = [];
    const { draft } = setup(async (d) => void saved.push(d.text));
    draft.set({ text: '', done: false });
    TestBed.tick();
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(saved).toEqual([]);

    draft.set({ text: 'a', done: false });
    TestBed.tick();
    draft.set({ text: 'ab', done: false });
    TestBed.tick();
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS - 1);
    expect(saved).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(saved).toEqual(['ab']);
  });

  it('saves the open draft right before the app locks', () => {
    const saved: string[] = [];
    const { draft } = setup(async (d) => void saved.push(d.text));
    draft.set({ text: 'net getypt', done: false });
    TestBed.tick();
    flushes.forEach((f) => f());
    expect(saved).toEqual(['net getypt']);
    vi.advanceTimersByTime(AUTOSAVE_DELAY_MS);
    expect(saved).toEqual(['net getypt']);
  });

  it('saves on close, leaves a finished record alone, and unregisters', () => {
    const saved: string[] = [];
    const { draft, saver } = setup(async (d) => void saved.push(d.text));
    draft.set({ text: 'klaar', done: true });
    void saver.saveNow(draft()!);
    expect(saved).toEqual(['klaar']);
    injector.destroy();
    expect(saved).toEqual(['klaar']);
    expect(flushes).toEqual([]);
  });

  it('keeps going when a save fails because the app locked', async () => {
    const { draft, saver } = setup(() => Promise.reject(new Error('Vault is locked')));
    draft.set({ text: 'x', done: false });
    await expect(saver.saveNow(draft()!)).resolves.toBeUndefined();
  });
});
