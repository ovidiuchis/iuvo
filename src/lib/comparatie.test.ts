import { describe, expect, it } from 'vitest';
import { comparaTexte, corpRevizie } from './comparatie';

// Texte inventate; nimic real.
const REZULTAT = 'Organul unu are aspect obisnuit. Organul doi masoara 12 mm.\nFara lichid in cavitatea inventata.\n\nConcluzie: fara modificari.';

describe('compararea rezultatului cu revizia', () => {
  it('același text nu are diferențe, oricum ar fi rupte rândurile, spațiile, diacriticele și majusculele', () => {
    const lipit = 'Organul unu are aspect\r\nobișnuit.   Organul doi măsoară 12 mm. Fără lichid în cavitatea inventată.\n\n\nCONCLUZIE: fără modificări.';
    expect(comparaTexte(REZULTAT, lipit)).toEqual([]);
  });

  it('o frază adăugată, una tăiată și o valoare schimbată dau trei diferențe, cu tipurile lor, în ordinea din text', () => {
    const revizie = 'Organul unu are aspect obisnuit. Organul doi masoara 15 mm.\nApare o structura noua inventata.\n\nConcluzie: fara modificari.';
    expect(comparaTexte(REZULTAT, revizie)).toEqual([
      { tip: 'modificat', text_vechi: '12', text_nou: '15' },
      { tip: 'taiat', text_vechi: 'Fara lichid in cavitatea inventata.', text_nou: null },
      { tip: 'adaugat', text_vechi: null, text_nou: 'Apare o structura noua inventata.' },
    ]);
  });

  it('într-o frază păstrată, cuvintele adăugate și cele tăiate apar separat', () => {
    expect(comparaTexte('Organul doi masoara 12 mm, cu contur regulat.', 'Organul doi masoara aproximativ 12 mm, cu contur.')).toEqual([
      { tip: 'adaugat', text_vechi: null, text_nou: 'aproximativ' },
      { tip: 'taiat', text_vechi: 'regulat.', text_nou: null },
    ]);
  });

  it('un text gol de o parte dă doar adăugiri sau doar tăieturi', () => {
    expect(comparaTexte('', 'Fraza unu. Fraza doi.').map((d) => d.tip)).toEqual(['adaugat', 'adaugat']);
    expect(comparaTexte('Fraza unu.', '').map((d) => d.tip)).toEqual(['taiat']);
  });
});

describe('textul reviziei', () => {
  it('se păstrează fără titlul examinării, dacă a fost lipit cu el', () => {
    expect(corpRevizie('CT REGIUNE INVENTATĂ NATIV', '  ct regiune inventata nativ \r\n\r\nPrimul rand.\r\nAl doilea.  \n')).toBe('Primul rand.\nAl doilea.');
    expect(corpRevizie('CT REGIUNE INVENTATA NATIV', 'Primul rand.\nAl doilea.')).toBe('Primul rand.\nAl doilea.');
    expect(corpRevizie('CT REGIUNE INVENTATA NATIV', 'CT REGIUNE INVENTATA NATIV')).toBe('');
  });
});
