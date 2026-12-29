// Setările de copiere și HTML-ul care ajunge în clipboard. Modul pur: fără bază de date, fără React,
// deci se poate importa și din componentele de client.

/** „simplu” = doar text: la lipire, textul ia formatarea documentului în care ajunge. */
export const FONTURI = ['simplu', 'Arial', 'Times New Roman', 'Calibri', 'Cambria', 'Verdana', 'Tahoma'] as const;
export type FontCopiere = (typeof FONTURI)[number];
export const MARIMI = [9, 10, 11, 12, 13, 14] as const;
export const SPATIERI = ['1', '1.15', '1.5'] as const;
export type Spatiere = (typeof SPATIERI)[number];

export type SetariCopiere = { font: FontCopiere; marime: number; titlu_ingrosat: boolean; spatiere: Spatiere };

export const SETARI_COPIERE_IMPLICITE: SetariCopiere = { font: 'simplu', marime: 11, titlu_ingrosat: true, spatiere: '1' };

// Familia generică de rezervă, pentru programele care nu au fontul ales.
const REZERVA: Record<Exclude<FontCopiere, 'simplu'>, string> = {
  Arial: 'sans-serif',
  'Times New Roman': 'serif',
  Calibri: 'sans-serif',
  Cambria: 'serif',
  Verdana: 'sans-serif',
  Tahoma: 'sans-serif',
};

export const familieCss = (font: Exclude<FontCopiere, 'simplu'>) => `'${font}', ${REZERVA[font]}`;

const escapat = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * HTML-ul pus în clipboard lângă textul simplu: câte un paragraf pe rând, cu stilul scris pe fiecare paragraf,
 * fiindcă Word și editoarele din sistemele de spital păstrează stilurile de pe paragraf mai sigur decât pe cele moștenite.
 * Primul rând e titlul examinării (așa îl compune `textDeCopiat`). Rândurile goale rămân rânduri goale.
 * Întoarce null pentru „simplu”: atunci în clipboard ajunge doar text.
 */
export function htmlDeCopiat(text: string, s: SetariCopiere): string | null {
  if (s.font === 'simplu') return null;
  // Fontul, mărimea și spațierea ajung în atributul style: se acceptă doar valorile din listele de mai sus,
  // chiar dacă setările au fost deja validate la salvare.
  if (!(s.font in REZERVA) || !(MARIMI as readonly number[]).includes(s.marime) || !(SPATIERI as readonly string[]).includes(s.spatiere)) return null;
  const stil = `margin:0;font-family:${familieCss(s.font)};font-size:${s.marime}pt;line-height:${Math.round(Number(s.spatiere) * 100)}%`;
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((rand, i) => {
      const continut = rand.trim() === '' ? '&nbsp;' : escapat(rand);
      return `<p style="${stil}">${i === 0 && s.titlu_ingrosat ? `<b>${continut}</b>` : continut}</p>`;
    })
    .join('');
}
