import { signal } from '@angular/core';
import { stepper } from './stepper';

describe('stepper', () => {
  afterEach(() => (document.body.innerHTML = ''));

  it('walks forward to the last step and back to the first', () => {
    const s = stepper(['a', 'b', 'c'] as const);
    expect([s.step(), s.total(), s.isLast()]).toEqual(['a', 3, false]);
    s.forward();
    s.forward();
    expect([s.step(), s.isLast()]).toEqual(['c', true]);
    s.forward();
    expect(s.index()).toBe(2);
    expect(s.backward()).toBe(true);
    expect(s.backward()).toBe(true);
    expect(s.step()).toBe('a');
    // On the first step there is nowhere back to: the wizard closes instead.
    expect(s.backward()).toBe(false);
    expect(s.index()).toBe(0);
  });

  it('follows a step list that changes', () => {
    const steps = signal<readonly string[]>(['belief', 'rate']);
    const s = stepper(steps);
    expect(s.total()).toBe(2);
    steps.set(['link', 'belief', 'rate']);
    expect([s.step(), s.total()]).toEqual(['link', 3]);
  });

  it('puts focus on the heading of the new step, both ways', async () => {
    document.body.innerHTML = '<main><h1 tabindex="-1" id="h">x</h1></main>';
    const s = stepper(['a', 'b']);
    s.forward();
    await new Promise((r) => setTimeout(r));
    expect(document.activeElement?.id).toBe('h');
    (document.activeElement as HTMLElement).blur();
    s.backward();
    await new Promise((r) => setTimeout(r));
    expect(document.activeElement?.id).toBe('h');
  });
});
