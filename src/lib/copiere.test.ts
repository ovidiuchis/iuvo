import { describe, expect, it } from 'vitest';
import { htmlDeCopiat, SETARI_COPIERE_IMPLICITE, type SetariCopiere } from './copiere';

// Text inventat; niciun rezultat real.
const TEXT = 'CT TEST <NATIV>\n\nPrimul rand & "al doilea".\nRand lipit.';
const s = (schimbari: Partial<SetariCopiere>): SetariCopiere => ({ ...SETARI_COPIERE_IMPLICITE, font: 'Arial', ...schimbari });

describe('HTML-ul de copiat', () => {
  it('lipsește la „simplu”: se copiază doar text', () => {
    expect(htmlDeCopiat(TEXT, SETARI_COPIERE_IMPLICITE)).toBeNull();
  });
  it('are câte un paragraf pe rând, cu rândurile goale păstrate și textul escapat', () => {
    const html = htmlDeCopiat(TEXT, s({ titlu_ingrosat: false }))!;
    expect(html.match(/<p /g)).toHaveLength(4);
    expect(html).toContain('>CT TEST &lt;NATIV&gt;</p>');
    expect(html).toContain('>&nbsp;</p>');
    expect(html).toContain('>Primul rand &amp; &quot;al doilea&quot;.</p>');
    expect(html).not.toContain('<b>');
  });
  it('scrie fontul, mărimea și spațierea pe fiecare paragraf', () => {
    const html = htmlDeCopiat(TEXT, s({ font: 'Times New Roman', marime: 12, spatiere: '1.15' }))!;
    expect(html.match(/font-family:'Times New Roman', serif;font-size:12pt;line-height:115%/g)).toHaveLength(4);
    expect(html.match(/margin:0/g)).toHaveLength(4);
  });
  it('îngroașă doar titlul, adică primul rând', () => {
    const html = htmlDeCopiat(TEXT, s({ titlu_ingrosat: true }))!;
    expect(html.match(/<b>/g)).toHaveLength(1);
    expect(html.startsWith('<p style="')).toBe(true);
    expect(html).toContain('<b>CT TEST &lt;NATIV&gt;</b>');
  });
});
