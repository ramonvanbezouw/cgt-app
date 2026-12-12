import { focusInMain } from './dom';

describe('focusInMain', () => {
  afterEach(() => (document.body.innerHTML = ''));

  it('focuses the first match inside main, not outside it', async () => {
    document.body.innerHTML = `
      <h1 tabindex="-1" id="out">x</h1>
      <main><h2 class="screen-title" tabindex="-1" id="in">y</h2></main>`;
    focusInMain('h1, h2.screen-title');
    await new Promise((r) => setTimeout(r));
    expect(document.activeElement?.id).toBe('in');
  });
});
