import { describe, expect, it } from 'vitest';
import {
  compuneCopierea, dateDeCopiat, mesajSablonGresit, sablonCurat, verificaSablonul,
  SABLON_COPIERE_CU_TITLU_INGROSAT, SABLON_COPIERE_IMPLICIT, SETARI_COPIERE_IMPLICITE, type DateCopiere, type SetariCopiere,
} from './copiere';
import { textDeCopiat } from './text-rezultat';

// Date inventate; niciun pacient și niciun rezultat real.
const DATE: DateCopiere = {
  pacient: 'PACIENT TEST',
  dataex: '02.03.2026',
  datain: '03.03.2026',
  diagnostic: 'Obs. <litiaza> & "colica"',
  sablon: 'CT TEST <NATIV>',
  rezultat: 'Primul rand & "al doilea".\nRand lipit.\n\nConcluzii:\nFara modificari.',
  eu: 'Dr. Medic Test',
  spital: 'Spitalul Test',
  medic: 'Dr. Coordonator Test',
};
const s = (schimbari: Partial<SetariCopiere> = {}): SetariCopiere => ({ ...SETARI_COPIERE_IMPLICITE, ...schimbari });
const cu = (sablon: string, schimbari: Partial<SetariCopiere> = {}) => compuneCopierea(DATE, s({ sablon, ...schimbari }));

describe('șablonul de export implicit', () => {
  it('pune pacientul, datele, diagnosticul, titlul și textul, fără HTML', () => {
    const { text, html } = compuneCopierea(DATE, SETARI_COPIERE_IMPLICITE);
    expect(text).toBe(
      'PACIENT TEST\n02.03.2026/03.03.2026\n\nDg de trimitere: Obs. <litiaza> & "colica"\n\nCT TEST <NATIV>\n\n' + DATE.rezultat,
    );
    expect(html).toBeNull();
  });

  it('fără diagnostic, rândul lui dispare și nu rămân două rânduri libere', () => {
    const { text } = compuneCopierea({ ...DATE, diagnostic: '  ' }, SETARI_COPIERE_IMPLICITE);
    expect(text).toBe('PACIENT TEST\n02.03.2026/03.03.2026\n\nCT TEST <NATIV>\n\n' + DATE.rezultat);
  });

  it('e bun și nu are nimic de semnalat', () => {
    expect(mesajSablonGresit(SABLON_COPIERE_IMPLICIT)).toBeNull();
    expect(verificaSablonul(SABLON_COPIERE_IMPLICIT).faraRezultat).toBe(false);
    expect(mesajSablonGresit(SABLON_COPIERE_CU_TITLU_INGROSAT)).toBeNull();
  });
});

describe('compunerea după șablon', () => {
  it('„titlu, rând liber, text” dă exact ce se copia înainte de șablon, cu textul final neatins', () => {
    expect(cu('{{sablon}}\n\n{{rezultat}}').text).toBe(textDeCopiat(DATE.sablon, DATE.rezultat));
    // Spațiile și rândurile textului final nu se ating, nici la capete.
    const brut = '  Rand cu spatii.  \n\n\nAlt rand.\n';
    expect(compuneCopierea({ ...DATE, rezultat: brut }, s({ sablon: 'X\n{{rezultat}}' })).text).toBe('X\n' + brut);
  });

  it('copiază textul liber ca atare și cunoaște toate marcajele, cu sau fără spații și majuscule', () => {
    expect(cu('Medic: {{ eu }} | {{SPITAL}} | {{medic}}').text).toBe('Medic: Dr. Medic Test | Spitalul Test | Dr. Coordonator Test');
  });

  it('omite rândul cu toate marcajele goale, dar îl păstrează dacă măcar unul are valoare', () => {
    const fara = { ...DATE, diagnostic: '', spital: '' };
    expect(compuneCopierea(fara, s({ sablon: 'A\n{{diagnostic}} {{spital}}\nB' })).text).toBe('A\nB');
    expect(compuneCopierea(fara, s({ sablon: 'A\n{{diagnostic}} ({{medic}})\nB' })).text).toBe('A\n (Dr. Coordonator Test)\nB');
    // Un rând fără marcaje rămâne mereu, iar rândurile libere puse de medic nu se strâng.
    expect(compuneCopierea(fara, s({ sablon: 'A\n\n\nB' })).text).toBe('A\n\n\nB');
  });

  it('rândul omis nu lasă rânduri libere la început sau la sfârșit', () => {
    const fara = { ...DATE, diagnostic: '' };
    expect(compuneCopierea(fara, s({ sablon: '{{diagnostic}}\n\n{{sablon}}' })).text).toBe('CT TEST <NATIV>');
    expect(compuneCopierea(fara, s({ sablon: '{{sablon}}\n\n{{diagnostic}}' })).text).toBe('CT TEST <NATIV>');
  });

  it('îngroșatul și cursivul apar în HTML și lipsesc din text', () => {
    const { text, html } = cu('**{{pacient}}**\n_Dg: {{diagnostic}}_\n**_{{sablon}}_** simplu\n{{rezultat}}', { font: 'Arial' });
    expect(text).toBe('PACIENT TEST\nDg: Obs. <litiaza> & "colica"\nCT TEST <NATIV> simplu\n' + DATE.rezultat);
    expect(text).not.toMatch(/\*\*|_/);
    expect(html).toContain('<b>PACIENT TEST</b></p>');
    expect(html).toContain('<i>Dg: Obs. &lt;litiaza&gt; &amp; &quot;colica&quot;</i></p>');
    expect(html).toContain('<b><i>CT TEST &lt;NATIV&gt;</i></b> simplu</p>');
    expect(html!.match(/<b>/g)).toHaveLength(2);
  });

  it('formatarea pusă pe {{rezultat}} ține pe fiecare rând al lui', () => {
    const { html } = cu('**{{rezultat}}**', { font: 'Arial' });
    expect(html!.match(/<p /g)).toHaveLength(5);
    expect(html!.match(/<b>/g)).toHaveLength(4); // rândul liber nu are ce îngroșa
    expect(html).toContain('>&nbsp;</p>');
  });

  it('semnele din textul rezultatului nu sunt formatare, iar un semn fără pereche rămâne text', () => {
    const date = { ...DATE, rezultat: 'Leziune **stabila**, _fara_ evolutie. a_b_c' };
    const { text, html } = compuneCopierea(date, s({ sablon: '{{rezultat}}\n** nota\nnume_de_camp', font: 'Arial' }));
    expect(text).toBe('Leziune **stabila**, _fara_ evolutie. a_b_c\n** nota\nnume_de_camp');
    expect(html).not.toMatch(/<b>|<i>/);
  });

  it('escapează textul în HTML și scrie câte un paragraf pe rând', () => {
    const { html } = cu('{{sablon}}\n\n{{rezultat}}\n<script>&', { font: 'Arial' });
    expect(html!.match(/<p /g)).toHaveLength(8);
    expect(html).toContain('>CT TEST &lt;NATIV&gt;</p>');
    expect(html).toContain('>Primul rand &amp; &quot;al doilea&quot;.</p>');
    expect(html).toContain('>&lt;script&gt;&amp;</p>');
    expect(html).not.toContain('<script');
  });

  it('scrie fontul, mărimea și spațierea pe fiecare paragraf', () => {
    const { html } = cu('{{sablon}}\n{{pacient}}', { font: 'Times New Roman', marime: 12, spatiere: '1.15' });
    expect(html!.match(/font-family:'Times New Roman', serif;font-size:12pt;line-height:115%/g)).toHaveLength(2);
    expect(html!.match(/margin:0/g)).toHaveLength(2);
  });

  it('fără font, dar cu îngroșări: HTML fără font impus; fără nicio formatare: doar text', () => {
    const { text, html } = cu('**{{sablon}}**\n{{pacient}}');
    expect(text).toBe('CT TEST <NATIV>\nPACIENT TEST');
    expect(html).toBe('<p style="margin:0"><b>CT TEST &lt;NATIV&gt;</b></p><p style="margin:0">PACIENT TEST</p>');
    expect(cu('{{sablon}}\n{{pacient}}').html).toBeNull();
    // O îngroșare pe un marcaj gol nu cere HTML.
    expect(compuneCopierea({ ...DATE, medic: '' }, s({ sablon: '{{sablon}} **{{medic}}**' })).html).toBeNull();
  });

  it('nu scrie HTML cu valori de stil din afara listelor', () => {
    expect(cu('{{sablon}}', { font: 'Arial;color:red' as never }).html).toBeNull();
    expect(cu('{{sablon}}', { font: 'Arial', marime: 72 }).html).toBeNull();
  });

  it('cu titlul îngroșat și font ales, titlul iese ca înainte de șablon', () => {
    const { html } = compuneCopierea(DATE, s({ font: 'Arial', sablon: SABLON_COPIERE_CU_TITLU_INGROSAT }));
    expect(html!.match(/<b>/g)).toHaveLength(1);
    expect(html).toContain('<b>CT TEST &lt;NATIV&gt;</b></p>');
  });
});

describe('verificarea șablonului', () => {
  it('semnalează marcajele necunoscute, cu mesaj în română', () => {
    expect(verificaSablonul('{{pacient}} {{varsta}} {{m:Nodul}} {{varsta}}').necunoscute).toEqual(['varsta', 'm:Nodul']);
    const mesaj = mesajSablonGresit('{{pacient}}\n{{varsta}}\n{{rezultat}}')!;
    expect(mesaj).toContain('Marcaj necunoscut: {{varsta}}');
    expect(mesaj).toContain('{{rezultat}}');
  });

  it('semnalează marcajul scris pe jumătate și șablonul gol', () => {
    expect(mesajSablonGresit('{{pacient\n{{rezultat}}')).toMatch(/nu e scris întreg/);
    expect(mesajSablonGresit('{{rezultat}} }}')).toMatch(/nu e scris întreg/);
    expect(mesajSablonGresit('  \n ')).toMatch(/e gol/);
    expect(mesajSablonGresit('x'.repeat(4001))).toMatch(/prea lung/);
  });

  it('lipsa lui {{rezultat}} e doar de avertizat', () => {
    expect(verificaSablonul('{{pacient}}\n{{sablon}}').faraRezultat).toBe(true);
    expect(mesajSablonGresit('{{pacient}}\n{{sablon}}')).toBeNull();
  });

  it('un marcaj necunoscut rămâne text la compunere, nu dispare', () => {
    expect(cu('{{varsta}} {{pacient}}').text).toBe('{{varsta}} PACIENT TEST');
  });

  it('curăță doar sfârșiturile de rând și coada', () => {
    expect(sablonCurat('  {{pacient}}\r\n\r\n{{rezultat}}\n\n  ')).toBe('  {{pacient}}\n\n{{rezultat}}');
  });
});

describe('datele de copiat ale unui rezultat', () => {
  it('scriu datele zz.ll.aaaa și lasă gol ce lipsește', () => {
    expect(
      dateDeCopiat({
        pacient: 'PACIENT TEST', data_examinarii: '2026-03-02', data_interpretarii: '2026-03-03', diagnostic_trimitere: null,
        titlu: 'CT TEST', text_final: 'Text.', spital: null, medic: 'Dr. Coordonator Test', eu: 'Dr. Medic Test',
      }),
    ).toEqual({
      pacient: 'PACIENT TEST', dataex: '02.03.2026', datain: '03.03.2026', diagnostic: '', sablon: 'CT TEST', rezultat: 'Text.',
      eu: 'Dr. Medic Test', spital: '', medic: 'Dr. Coordonator Test',
    });
  });
});
