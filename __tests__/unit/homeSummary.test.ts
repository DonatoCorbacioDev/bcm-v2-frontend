import { summarySentence } from '@/components/dashboard/HomeNow';
import type { HomeAttentionItem } from '@/types';

const later = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ type: 'EXPIRY', daysLeft: 20 + i, contractId: `c${i}` }) as unknown as HomeAttentionItem);

describe('summarySentence: the line under "Ciao"', () => {
  it('says there is nothing to do when the window is empty', () => {
    expect(summarySentence([], 30)).toBe('Niente da fare nei prossimi 30 giorni.');
  });

  it('speaks of one deadline in the singular, never "tutte"', () => {
    expect(summarySentence(later(1), 30)).toBe("Niente di urgente. Nei prossimi 30 giorni c'è una sola scadenza, sulla linea qui sotto.");
  });

  it('counts several deadlines', () => {
    expect(summarySentence(later(3), 30)).toBe('Niente di urgente. Nei prossimi 30 giorni ci sono 3 scadenze, sulla linea qui sotto.');
  });
});
