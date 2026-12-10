import { ChangeDetectionStrategy, Component, DOCUMENT, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { filter, map } from 'rxjs';
import { AutoLockService } from './core/lock.service';
import { SettingsService } from './core/settings.service';
import { VaultService } from './core/storage/vault.service';
import { UpdateService } from './core/update.service';
import { LockScreen } from './features/lock';
import { Welcome } from './features/welcome';
import { Icon } from './shared/icon';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TranslocoPipe, Icon, LockScreen, Welcome],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly vault = inject(VaultService);
  protected readonly settings = inject(SettingsService);
  protected readonly update = inject(UpdateService);
  private readonly router = inject(Router);
  private readonly doc = inject(DOCUMENT);
  private readonly i18n = inject(TranslocoService);
  private navigations = 0;

  protected readonly tabs = [
    { path: '/', label: 'nav.home', icon: 'home', exact: true },
    { path: '/5g', label: 'nav.fiveG', icon: 'fiveG', exact: false },
    { path: '/challenge', label: 'nav.challenge', icon: 'challenge', exact: false },
    { path: '/circle', label: 'nav.circle', icon: 'circle', exact: false },
  ];

  /** Step-by-step flows take the whole screen, without the tab bar. */
  protected readonly fullscreen = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => {
        let r = this.router.routerState.snapshot.root;
        while (r.firstChild) r = r.firstChild;
        return !!r.data['fullscreen'];
      }),
    ),
    { initialValue: false },
  );

  constructor() {
    inject(AutoLockService).start();
    this.update.start();
    effect(() => this.i18n.setActiveLang(this.settings.language()));
    // Move focus to the new page's heading so screen readers announce the change.
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      if (this.navigations++ === 0) return;
      setTimeout(() =>
        this.doc.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: false }),
      );
    });
  }
}
