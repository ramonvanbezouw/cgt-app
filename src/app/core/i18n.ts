import { Injectable } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';

/** Translations are bundled with the app, so nothing is fetched from a server. */
@Injectable({ providedIn: 'root' })
export class BundledTranslationLoader implements TranslocoLoader {
  async getTranslation(lang: string): Promise<Translation> {
    const mod =
      lang === 'nl' ? await import('../../i18n/nl.json') : await import('../../i18n/en.json');
    return mod.default as Translation;
  }
}
