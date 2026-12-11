import {
  ApplicationConfig,
  inject,
  isDevMode,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withComponentInputBinding, withHashLocation } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { provideTransloco } from '@jsverse/transloco';
import { provideEchartsCore } from 'ngx-echarts';
import { routes } from './app.routes';
import { BundledTranslationLoader } from './core/i18n';
import { SettingsService } from './core/settings.service';
import { storageReady } from './core/storage/idb';
import { VaultService } from './core/storage/vault.service';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Hash routing keeps deep links working on GitHub Pages without server rewrites.
    provideRouter(routes, withComponentInputBinding(), withHashLocation()),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideTransloco({
      config: {
        availableLangs: ['en', 'nl'],
        defaultLang: 'en',
        fallbackLang: 'en',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
        missingHandler: { logMissingKey: isDevMode() },
      },
      loader: BundledTranslationLoader,
    }),
    // Loaded lazily, so the chart library isn't part of the first download.
    provideEchartsCore({ echarts: () => import('./core/echarts').then((m) => m.echarts) }),
    provideAppInitializer(async () => {
      const settings = inject(SettingsService);
      const vault = inject(VaultService);
      // When the database can't be used, the app shows why instead of starting.
      if (!(await storageReady())) return;
      await settings.load();
      await vault.init();
      // Ask the browser not to evict our data under storage pressure.
      await navigator.storage?.persist?.().catch(() => false);
    }),
  ],
};
