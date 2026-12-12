import en from '../../../i18n/en.json';
import nl from '../../../i18n/nl.json';
import { DeleteCounts, deleteMessage } from './delete-message';

function translator(lang: unknown) {
  return (key: string, params: Record<string, unknown> = {}) => {
    let v: unknown = lang;
    for (const k of key.split('.')) v = (v as Record<string, unknown>)[k];
    return (v as string).replace(/\{\{(\w+)\}\}/g, (_, p: string) => String(params[p]));
  };
}

const none: DeleteCounts = { challenges: 0, arrows: 0, experiments: 0, circles: 0 };

describe('delete warning for a 5G record', () => {
  it('asks the plain question when nothing else is involved', () => {
    expect(deleteMessage(none, translator(nl))).toBe(
      'Dit schema verwijderen? Dit kan niet ongedaan worden gemaakt.',
    );
  });

  it('names exactly what is deleted along with it', () => {
    expect(deleteMessage({ ...none, challenges: 2, arrows: 1 }, translator(nl))).toBe(
      'Dit schema verwijderen? Dan verdwijnt ook: 2 uitdagingen en 1 pijltjestechniek. Dit kan niet ongedaan worden gemaakt.',
    );
    expect(deleteMessage({ ...none, arrows: 3 }, translator(en))).toBe(
      'Delete this record? This also deletes: 3 downward arrows. This cannot be undone.',
    );
  });

  it('says what is kept, only when there is any', () => {
    expect(deleteMessage({ ...none, challenges: 1, experiments: 1 }, translator(nl))).toBe(
      'Dit schema verwijderen? Dan verdwijnt ook: 1 uitdaging. Dit kan niet ongedaan worden gemaakt. 1 experiment blijft bewaard, los van dit schema.',
    );
    expect(deleteMessage({ ...none, experiments: 2, circles: 1 }, translator(en))).toBe(
      'Delete this record? This cannot be undone. 2 experiments and 1 circle are kept, apart from this record.',
    );
  });

  it('uses plural words and verbs for more than one, in Dutch and English', () => {
    const many = { challenges: 3, arrows: 2, experiments: 2, circles: 2 };
    expect(deleteMessage(many, translator(nl))).toBe(
      'Dit schema verwijderen? Dan verdwijnt ook: 3 uitdagingen en 2 pijltjestechnieken. Dit kan niet ongedaan worden gemaakt. 2 experimenten en 2 cirkels blijven bewaard, los van dit schema.',
    );
    expect(deleteMessage(many, translator(en))).toBe(
      'Delete this record? This also deletes: 3 challenges and 2 downward arrows. This cannot be undone. 2 experiments and 2 circles are kept, apart from this record.',
    );
    // One of each kept item still makes two, so the verb is plural.
    expect(deleteMessage({ ...none, experiments: 1, circles: 1 }, translator(nl))).toBe(
      'Dit schema verwijderen? Dit kan niet ongedaan worden gemaakt. 1 experiment en 1 cirkel blijven bewaard, los van dit schema.',
    );
  });

  it('counts logs made from its arrows as kept', () => {
    expect(deleteMessage({ ...none, arrows: 1, logs: 1 }, translator(nl))).toBe(
      'Dit schema verwijderen? Dan verdwijnt ook: 1 pijltjestechniek. Dit kan niet ongedaan worden gemaakt. 1 logboek blijft bewaard, los van dit schema.',
    );
  });
});
