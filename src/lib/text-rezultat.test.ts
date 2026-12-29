import { describe, expect, it } from 'vitest';
import {
  citesteDimensiuni, comparaDimensiuni, completeazaMarcaje, concluzie, corpFinal, eticheteCerute, fraze, inceputDeFraza, opriri, scrieDimensiuni,
  textDeCopiat, textDePornire, textFinalDin,
} from './text-rezultat';

// Texte inventate; niciun rezultat real.
const SABLON = '## Varianta scurta\nOrganul are {{d/d/d:Organ}} mm si {{d}} cm.\n/ Organul lipseste din {{data}}.\n\n? Rand de pastrat sau de sters\n\nValoare {{nr:X}}, raport {{=raport(X, volum(Organ))}}.\nConcluzie:';

describe('textul de pornire', () => {
  it('scoate secțiunile, transformă golurile în liniuțe și păstrează marcajul rândurilor opționale', () => {
    expect(textDePornire(SABLON)).toBe(
      'Organul are ___/___/___ mm si ___ cm.\nOrganul lipseste din ___.\n\n? Rand de pastrat sau de sters\n\nValoare ___, raport ___.\nConcluzie:',
    );
  });
  it('găsește opririle pentru Tab în ordinea din text', () => {
    const o = opriri(textDePornire(SABLON));
    expect(o.map((x) => x.fel)).toEqual(['gol', 'gol', 'gol', 'gol', 'gol', 'optional', 'gol', 'gol']);
    expect(o[0]).toMatchObject({ inceput: 12, sfarsit: 15 });
  });
});

describe('textul final', () => {
  it('lasă deoparte rândurile opționale neatinse și nu lasă goluri duble', () => {
    expect(corpFinal('Primul rand.  \r\n\r\n? Optional neatins\r\n\r\nAl doilea rand.\n\n\n')).toBe('Primul rand.\n\nAl doilea rand.');
  });
  it('se copiază cu titlul examinării deasupra', () => {
    expect(textDeCopiat(' CT TEST ', corpFinal('Text.\n? optional'))).toBe('CT TEST\n\nText.');
  });
});

describe('marcajele care se completează singure', () => {
  const VALORI = { eu: 'Dr. Inventat', pacient: 'Pacient Inventat', dataex: '01.02.2026', datain: '03.02.2026', diagnostic: 'Diagnostic inventat', masuratori: { 'organ test': '12/8/5' } };
  it('rămân marcaje în ciornă, scrise uniform', () => {
    expect(textDePornire('Pacient: {{ pacient }}, examinat la {{dataex}}.\nOrganul are {{m: Organ   test}} mm.\n{{eu}}')).toBe(
      'Pacient: {{pacient}}, examinat la {{dataex}}.\nOrganul are {{m:Organ test}} mm.\n{{eu}}',
    );
  });
  it('primesc valorile la finalizare, iar marcajele necunoscute rămân neatinse', () => {
    const r = completeazaMarcaje('{{pacient}}, {{dataex}}/{{datain}}, {{diagnostic}}. Organ {{m:Organ Test}} mm. {{altceva}} {{eu}}', VALORI);
    expect(r).toEqual({ text: 'Pacient Inventat, 01.02.2026/03.02.2026, Diagnostic inventat. Organ 12/8/5 mm. {{altceva}} Dr. Inventat', lipsa: [] });
  });
  it('spun ce lipsește, o singură dată, și lasă marcajul în text', () => {
    const r = completeazaMarcaje('{{diagnostic}} {{diagnostic}} {{m:Alt organ}}', { ...VALORI, diagnostic: ' ' });
    expect(r.lipsa).toEqual(['diagnosticul de trimitere', 'măsurătoarea „Alt organ”']);
    expect(r.text).toBe('{{diagnostic}} {{diagnostic}} {{m:Alt organ}}');
  });
  it('un marcaj de pe un rând opțional neatins nu cere nimic', () => {
    const ciorna = 'Text.\n? Organ {{m:Alt organ}} mm, {{diagnostic}}\nOrgan {{m:Organ test}} mm.';
    expect(eticheteCerute(ciorna)).toEqual(['Organ test']);
    expect(textFinalDin(ciorna, { ...VALORI, diagnostic: '' })).toEqual({ text: 'Text.\nOrgan 12/8/5 mm.', lipsa: [] });
  });
});

describe('ajutoare', () => {
  it('extrage concluzia', () => {
    expect(concluzie('Descriere.\n\nConcluzie: fara modificari.\nRecomandare control.')).toBe('fara modificari.\nRecomandare control.');
    expect(concluzie('Un paragraf.\n\nUltimul paragraf.')).toBe('Ultimul paragraf.');
  });
  it('citește și compară dimensiuni', () => {
    expect(citesteDimensiuni('12/8,5x5')).toEqual({ d1: 12, d2: 8.5, d3: 5 });
    expect(citesteDimensiuni('12 8')).toEqual({ d1: 12, d2: 8, d3: null });
    expect(citesteDimensiuni('abc')).toBeNull();
    expect(citesteDimensiuni('1/2/3/4')).toBeNull();
    expect(scrieDimensiuni({ d1: 12, d2: 8.5, d3: null })).toBe('12/8,5');
    expect(comparaDimensiuni({ d1: 10, d2: 5, d3: null }, { d1: 12, d2: 5, d3: null })).toBe('crescut');
    expect(comparaDimensiuni({ d1: 10, d2: 5, d3: null }, { d1: 10, d2: 5, d3: null })).toBe('egal');
    expect(comparaDimensiuni({ d1: 10, d2: null, d3: null }, { d1: 8, d2: null, d3: null })).toBe('scăzut');
    expect(comparaDimensiuni({ d1: 10, d2: null, d3: null }, null)).toBe('de completat');
  });
  it('desparte frazele și găsește începutul frazei curente', () => {
    expect(fraze('Fara leziuni focale hepatice. Scurt.\nSplina de dimensiuni normale.')).toEqual(['Fara leziuni focale hepatice.', 'Splina de dimensiuni normale.']);
    const t = 'Prima fraza. A doua';
    expect(inceputDeFraza(t, t.length)).toBe(13);
    expect(inceputDeFraza('Rand\nSpl', 8)).toBe(5);
  });
});
