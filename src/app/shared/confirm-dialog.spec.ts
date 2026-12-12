import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { ConfirmDialog } from './confirm-dialog';

describe('ConfirmDialog.askDelete', () => {
  beforeEach(() => {
    // jsdom has no modal dialogs.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.open = false;
    };
    TestBed.configureTestingModule({
      imports: [
        ConfirmDialog,
        TranslocoTestingModule.forRoot({
          langs: {
            en: {
              'a.ask': 'Delete this?',
              'a.kept': 'Its log stays.',
              'a.tag': 'Remove {{tag}}?',
              'common.delete': 'Delete',
              'common.remove': 'Remove',
              'common.cancel': 'Cancel',
            },
          },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
          preloadLangs: true,
        }),
      ],
    });
  });

  function open() {
    const f = TestBed.createComponent(ConfirmDialog);
    f.detectChanges();
    const text = () => {
      f.detectChanges();
      return (f.nativeElement as HTMLElement).querySelector('#confirm-text')?.textContent?.trim();
    };
    const button = () =>
      (f.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.btn.primary')!;
    return { dlg: f.componentInstance, text, button };
  }

  it('leaves out a line about related items when there are none', async () => {
    const { dlg, text, button } = open();
    const answer = dlg.askDelete(['a.ask', false && 'a.kept']);
    expect(text()).toBe('Delete this?');
    expect(button().textContent?.trim()).toBe('Delete');
    expect(button().classList).toContain('danger-fill');
    button().click();
    expect(await answer).toBe(true);
  });

  it('adds the line when there are related items, with parameters and another label', async () => {
    const { dlg, text, button } = open();
    const answer = dlg.askDelete([['a.tag', { tag: 'werk' }], 'a.kept'], 'common.remove');
    expect(text()).toBe('Remove werk? Its log stays.');
    expect(button().textContent?.trim()).toBe('Remove');
    const cancel = button().parentElement!.querySelector<HTMLButtonElement>('.btn:not(.primary)')!;
    cancel.click();
    expect(await answer).toBe(false);
  });
});
