import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuUtilizator, type Utilizator } from './db';
import { listeazaMasuratori, salveazaMasuratoare, stergeMasuratoare } from './masuratori';
import { salveazaInNomenclator } from './nomenclatoare';
import { cautaPacienti } from './pacienti';
import {
  ciorneDeschise, citesteRezultat, examinareaAnterioara, finalizeazaRezultat, folosiriSabloane, frazeleMele, pornesteRezultat, salveazaCiorna, stergeCiorna, type DateCiorna,
} from './rezultate';
import { salveazaSablon, type DateSablon } from './sabloane';
import { citesteSesiunea, optiuniSesiune, seteazaSesiunea } from './sesiune-zilei';
import { mediuDeTest } from './test-utilitare';
import { textDeCopiat } from './text-rezultat';

// Pacienți, șabloane și texte inventate; nimic real.
const mediu = mediuDeTest();
let a: Utilizator;
let b: Utilizator;
let sablonId: string;

const SABLON: DateSablon = {
  modalitate: 'CT',
  regiune: 'Regiune test',
  contrast: 'nativ',
  titlu: 'CT REGIUNE TEST NATIV',
  varianta: 'Control',
  etichete: [],
  text: '## Sectiune\nOrganul are {{d/d/d:Organ}} mm.\n? Rand optional\n\nConcluzie: fara modificari inventate.',
  checklist: [{ id: 'p1', text: 'Primul punct' }, { id: 'p2', text: 'Al doilea punct' }],
};

const ciorna = (r: { text_ciorna: string; pacient_id: string; data_examinarii: string; data_interpretarii: string }, peste: Partial<DateCiorna> = {}): DateCiorna => ({
  text: r.text_ciorna,
  checklist_stare: {},
  data_examinarii: r.data_examinarii,
  data_interpretarii: r.data_interpretarii,
  diagnostic_trimitere: '',
  categorie_patologie_id: null,
  pacient: { id: r.pacient_id, nume: '' },
  ...peste,
});

beforeAll(async () => {
  await mediu.porneste();
  a = await mediu.medicAprobat('ra');
  b = await mediu.medicAprobat('rb');
  sablonId = (await salveazaSablon(a, null, SABLON)).id;
});
afterAll(() => mediu.curata());

describe('sesiunea zilei', () => {
  it('lipsește la început, iar fără ea nu pornește niciun rezultat', async () => {
    expect(await citesteSesiunea(a)).toEqual({ spital: null, medic: null, azi: 0 });
    await expect(pornesteRezultat(a, sablonId, { nume: 'Pacient Inventat' })).rejects.toThrow(/sesiunea zilei/);
  });

  it('se alege din listele contului și nu primește rândurile altui cont', async () => {
    const spital = await salveazaInNomenclator(a, 'spitale', null, { nume: 'Spital test' });
    const medic = await salveazaInNomenclator(a, 'medici', null, { nume: 'Dr. Test' });
    const spitalB = await salveazaInNomenclator(b, 'spitale', null, { nume: 'Spitalul lui B' });
    expect(await optiuniSesiune(a)).toMatchObject({ spitale: [{ nume: 'Spital test' }], medici: [{ nume: 'Dr. Test' }] });
    await expect(seteazaSesiunea(a, spitalB, medic)).rejects.toThrow(/nu mai există/);
    await seteazaSesiunea(a, spital, medic);
    expect(await citesteSesiunea(a)).toMatchObject({ spital: { nume: 'Spital test' }, medic: { nume: 'Dr. Test' }, azi: 0 });
  });
});

describe('un rezultat', () => {
  let id: string;

  it('pornește din șablon, cu pacient nou, în sesiunea zilei', async () => {
    id = await pornesteRezultat(a, sablonId, { nume: '  Pacient   Inventat ', an: 1960 });
    const r = (await citesteRezultat(a, id))!;
    expect(r).toMatchObject({
      stare: 'ciorna', pacient: 'Pacient Inventat', an_nastere: 1960, spital: 'Spital test', medic: 'Dr. Test',
      modalitate: 'CT', regiune: 'Regiune test', contrast: 'nativ', titlu: 'CT REGIUNE TEST NATIV', varianta: 'Control', numar_in_zi: 1,
      text_ciorna: 'Organul are ___/___/___ mm.\n? Rand optional\n\nConcluzie: fara modificari inventate.',
      checklist: SABLON.checklist, text_final: null,
    });
    expect(r.data_examinarii).toBe(r.data_interpretarii);
    expect((await citesteSesiunea(a)).azi).toBe(1);
    expect(await ciorneDeschise(a)).toMatchObject([{ id, pacient: 'Pacient Inventat' }]);
    expect(Object.keys(await folosiriSabloane(a))).toEqual([sablonId]);
  });

  it('nu se vede din alt cont, nici prin adresă directă', async () => {
    expect(await citesteRezultat(b, id)).toBeNull();
    expect(await ciorneDeschise(b)).toEqual([]);
    expect(await cautaPacienti(b, 'Inventat')).toEqual([]);
    const r = (await citesteRezultat(a, id))!;
    await expect(salveazaCiorna(b, id, ciorna(r, { pacient: { nume: 'Alt Pacient' } }))).rejects.toThrow(/nu mai e ciornă/);
    await expect(finalizeazaRezultat(b, id)).rejects.toThrow(/deja finalizat/);
  });

  it('ciorna salvată se regăsește la redeschidere', async () => {
    const r = (await citesteRezultat(a, id))!;
    await salveazaCiorna(a, id, ciorna(r, {
      text: 'Organul are 10/20/30 mm.\r\n? Rand optional\r\n\r\nConcluzie: fara modificari inventate.',
      checklist_stare: { p1: true, p2: false } as Record<string, boolean>,
      diagnostic_trimitere: ' Diagnostic inventat ',
    }));
    expect(await citesteRezultat(a, id)).toMatchObject({
      text_ciorna: 'Organul are 10/20/30 mm.\n? Rand optional\n\nConcluzie: fara modificari inventate.',
      checklist_stare: { p1: true }, diagnostic_trimitere: 'Diagnostic inventat', stare: 'ciorna',
    });
  });

  it('modificarea șablonului nu schimbă rezultatul', async () => {
    const inainte = (await citesteRezultat(a, id))!;
    await salveazaSablon(a, sablonId, { ...SABLON, titlu: 'CT ALT TITLU', text: 'Text rescris complet.', checklist: [{ id: 'p9', text: 'Alt punct' }] });
    const dupa = (await citesteRezultat(a, id))!;
    expect(dupa).toMatchObject({ titlu: inainte.titlu, text_ciorna: inainte.text_ciorna, checklist: inainte.checklist });
  });

  it('măsurătorile se adaugă, se schimbă și se șterg cât e ciornă', async () => {
    await expect(salveazaMasuratoare(a, id, 'Organ', 'mare')).rejects.toThrow(/dimensiuni/);
    await salveazaMasuratoare(a, id, 'Organ', '10/20/30');
    await salveazaMasuratoare(a, id, 'organ', '11/20');
    await salveazaMasuratoare(a, id, 'De sters', '5');
    const randuri = await listeazaMasuratori(a, id);
    expect(randuri).toMatchObject([{ eticheta: 'De sters' }, { eticheta: 'organ', actual: { d1: 11, d2: 20, d3: null }, anterior: null }]);
    await stergeMasuratoare(b, randuri[0].id!);
    expect(await listeazaMasuratori(a, id)).toHaveLength(2);
    await stergeMasuratoare(a, randuri[0].id!);
    expect(await listeazaMasuratori(a, id)).toHaveLength(1);
    expect(await listeazaMasuratori(b, id)).toEqual([]);
  });

  it('la finalizare textul se fixează, e identic cu ce se copiază și nu mai poate fi schimbat', async () => {
    const f = await finalizeazaRezultat(a, id);
    expect(f.text_final).toBe('Organul are 10/20/30 mm.\n\nConcluzie: fara modificari inventate.');
    const r = (await citesteRezultat(a, id))!;
    expect(r).toMatchObject({ stare: 'finalizat', text_final: f.text_final });
    expect(r.finalizat_la).toBeInstanceOf(Date);
    // Ce ajunge în clipboard se compune mereu din titlu și text_final.
    expect(textDeCopiat(r.titlu, r.text_final!)).toBe('CT REGIUNE TEST NATIV\n\n' + f.text_final);
    await expect(finalizeazaRezultat(a, id)).rejects.toThrow(/deja finalizat/);
    await expect(salveazaCiorna(a, id, ciorna(r, { text: 'Alt text' }))).rejects.toThrow(/nu mai e ciornă/);
    await expect(salveazaMasuratoare(a, id, 'Organ', '1')).rejects.toThrow(/ciornă/);
    await expect(cuUtilizator(a, (db) => db.query(`update rezultate set text_final = 'altceva' where id = $1`, [id]))).rejects.toThrow(/nu se modifică/);
    expect((await citesteRezultat(a, id))!.text_final).toBe(f.text_final);
    expect(await ciorneDeschise(a)).toEqual([]);
  });

  it('un rezultat fără text nu se finalizează', async () => {
    const gol = await pornesteRezultat(a, sablonId, { nume: 'Alt Pacient Inventat' });
    const r = (await citesteRezultat(a, gol))!;
    await salveazaCiorna(a, gol, ciorna(r, { text: '? doar optional\n' }));
    await expect(finalizeazaRezultat(a, gol)).rejects.toThrow(/nu are text/);
  });

  it('marcajele automate se completează la finalizare, din datele de atunci; ce lipsește oprește finalizarea', async () => {
    const sablon = await salveazaSablon(a, null, {
      ...SABLON,
      titlu: 'CT REGIUNE TEST CU MARCAJE',
      text: 'Pacient: {{pacient}}. Examinat {{dataex}}, interpretat {{datain}}.\nTrimis pentru: {{diagnostic}}.\nOrganul are {{m:Organ marcat}} mm.\n\nConcluzie: fara modificari inventate.\n{{eu}}',
    });
    const cuMarcaje = await pornesteRezultat(a, sablon.id, { nume: 'Pacient Cu Marcaje Inventat' });
    const r = (await citesteRezultat(a, cuMarcaje))!;
    expect(r.text_ciorna).toContain('{{pacient}}');
    await salveazaCiorna(a, cuMarcaje, ciorna(r, { data_examinarii: '2026-02-01', data_interpretarii: '2026-02-03' }));
    await expect(finalizeazaRezultat(a, cuMarcaje)).rejects.toThrow(/Lipsește: diagnosticul de trimitere, măsurătoarea „Organ marcat”/);
    expect((await citesteRezultat(a, cuMarcaje))!.stare).toBe('ciorna');

    await salveazaCiorna(a, cuMarcaje, ciorna(r, { data_examinarii: '2026-02-01', data_interpretarii: '2026-02-03', diagnostic_trimitere: 'Diagnostic inventat' }));
    await salveazaMasuratoare(a, cuMarcaje, 'organ MARCAT', '12/8,5');
    const f = await finalizeazaRezultat(a, cuMarcaje);
    expect(f.text_final).toBe(
      `Pacient: Pacient Cu Marcaje Inventat. Examinat 01.02.2026, interpretat 03.02.2026.\nTrimis pentru: Diagnostic inventat.\nOrganul are 12/8,5 mm.\n\nConcluzie: fara modificari inventate.\n${a.nume}`,
    );
  });

  it('o ciornă se poate șterge doar de contul ei; un rezultat finalizat nu se șterge', async () => {
    const ciornaNoua = await pornesteRezultat(a, sablonId, { nume: 'Pacient De Sters Inventat' });
    await salveazaMasuratoare(a, ciornaNoua, 'Organ', '10/20');
    await expect(stergeCiorna(b, ciornaNoua)).rejects.toThrow(/Doar o ciornă/);
    expect(await citesteRezultat(a, ciornaNoua)).not.toBeNull();

    await stergeCiorna(a, ciornaNoua);
    expect(await citesteRezultat(a, ciornaNoua)).toBeNull();
    // Pacientul rămâne: pacienții nu se șterg.
    expect((await cautaPacienti(a, 'De Sters')).length).toBe(1);

    await expect(stergeCiorna(a, id)).rejects.toThrow(/Doar o ciornă/);
    // Nici ocolind biblioteca: baza de date nu lasă ștergerea unui rezultat finalizat.
    const direct = await cuUtilizator(a, (db) => db.query('delete from rezultate where id = $1', [id]));
    expect(direct.rowCount).toBe(0);
    expect((await citesteRezultat(a, id))!.stare).toBe('finalizat');
  });
});

describe('examinarea următoare a aceluiași pacient', () => {
  it('refolosește pacientul și arată singură examinarea anterioară și măsurătorile ei', async () => {
    const gasiti = await cautaPacienti(a, 'inventat');
    const pacient = gasiti.find((p) => p.nume === 'Pacient Inventat')!;
    expect(pacient).toMatchObject({ an_nastere: 1960, examinari: 1 });
    const id = await pornesteRezultat(a, sablonId, { id: pacient.id, nume: '' });
    expect(await examinareaAnterioara(a, id)).toMatchObject({
      titlu: 'CT REGIUNE TEST NATIV', medic: 'Dr. Test', concluzie: 'fara modificari inventate.',
      text: 'Organul are 10/20/30 mm.\n\nConcluzie: fara modificari inventate.',
    });
    expect(await examinareaAnterioara(b, id)).toBeNull();
    expect(await listeazaMasuratori(a, id)).toMatchObject([{ id: null, eticheta: 'organ', actual: null, anterior: { d1: 11, d2: 20, d3: null } }]);
    await salveazaMasuratoare(a, id, 'Organ', '12/20');
    expect(await listeazaMasuratori(a, id)).toMatchObject([{ eticheta: 'Organ', actual: { d1: 12 }, anterior: { d1: 11 } }]);
    // Același nume scris de mână, fără alegere din listă, nu creează un al doilea pacient.
    await pornesteRezultat(a, sablonId, { nume: 'pacient inventat' });
    expect((await cautaPacienti(a, 'Pacient Inventat')).filter((p) => p.nume.toLowerCase() === 'pacient inventat')).toHaveLength(1);
  });

  it('completarea folosește doar frazele medicului: fragmente și fraze repetate în rezultatele lui', async () => {
    await salveazaInNomenclator(a, 'fragmente', null, { tip: 'fraza', text: 'Fraza inventata din fragmente.' });
    const texte = (await frazeleMele(a)).map((f) => f.text);
    expect(texte).toContain('Fraza inventata din fragmente.');
    expect(texte).not.toContain('Organul are 10/20/30 mm.');
    expect(await frazeleMele(b)).toEqual([]);
  });
});
