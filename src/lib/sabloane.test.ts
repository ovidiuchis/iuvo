import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuUtilizator, type Utilizator } from './db';
import { listeazaNomenclator } from './nomenclatoare';
import { arhiveazaSablon, citesteSablon, listeazaSabloane, optiuniSabloane, salveazaSablon, type DateSablon } from './sabloane';
import { mediuDeTest } from './test-utilitare';

// Șabloane inventate; niciun text medical real.
const mediu = mediuDeTest();
let a: Utilizator;
let b: Utilizator;

const DE_BAZA: DateSablon = {
  modalitate: 'CT',
  regiune: 'Regiune test',
  contrast: 'nativ',
  titlu: 'CT REGIUNE TEST NATIV',
  varianta: '',
  etichete: ['Urgenta', ' urgenta ', 'control'],
  text: 'Organul are {{d/d/d:Organ}} mm.\r\n? Rand optional\r\n\r\nConcluzie:',
  checklist: [{ id: 'p1', text: 'Primul punct' }, { id: 'p2', text: 'Al doilea punct' }],
};

beforeAll(async () => {
  await mediu.porneste();
  a = await mediu.medicAprobat('a');
  b = await mediu.medicAprobat('b');
});
afterAll(() => mediu.curata());

const versiuni = (u: Utilizator, id: string) =>
  cuUtilizator(u, async (db) => (await db.query('select numar, text_sablon, checklist, creat_la from sabloane_versiuni where sablon_id = $1 order by numar', [id])).rows);

describe('un șablon', () => {
  let id: string;

  it('se creează cu prima versiune și cu regiunea scrisă liber', async () => {
    const r = await salveazaSablon(a, null, DE_BAZA);
    id = r.id;
    expect(r).toMatchObject({ versiune: 1, versiuneNoua: true });
    expect(await citesteSablon(a, id)).toMatchObject({
      titlu: 'CT REGIUNE TEST NATIV', modalitate: 'CT', regiune: 'Regiune test', contrast: 'nativ', versiune: 1,
      etichete: ['control', 'urgenta'],
      text: 'Organul are {{d/d/d:Organ}} mm.\n? Rand optional\n\nConcluzie:',
      checklist: DE_BAZA.checklist, arhivat: false,
    });
    expect((await listeazaNomenclator(a, 'regiuni')).randuri).toMatchObject([{ modalitate: 'CT', nume: 'Regiune test' }]);
  });

  it('schimbarea doar a metadatelor nu creează versiune', async () => {
    const r = await salveazaSablon(a, id, { ...DE_BAZA, varianta: 'Reevaluare', contrast: 'cu_sc', etichete: ['control'] });
    expect(r).toMatchObject({ versiune: 1, versiuneNoua: false });
    // Același text, trimis de formular cu alte terminații de rând, tot nu e o schimbare.
    expect((await salveazaSablon(a, id, { ...DE_BAZA, varianta: 'Reevaluare', text: DE_BAZA.text.replace(/\r\n/g, '\n') + '\n' })).versiuneNoua).toBe(false);
    expect(await versiuni(a, id)).toHaveLength(1);
    expect(await citesteSablon(a, id)).toMatchObject({ varianta: 'Reevaluare', versiune: 1 });
  });

  it('schimbarea textului creează o versiune nouă și o lasă neatinsă pe cea veche', async () => {
    const inainte = await versiuni(a, id);
    const r = await salveazaSablon(a, id, { ...DE_BAZA, varianta: 'Reevaluare', text: 'Text rescris.\nConcluzie:' });
    expect(r).toMatchObject({ versiune: 2, versiuneNoua: true });
    const dupa = await versiuni(a, id);
    expect(dupa).toHaveLength(2);
    expect(dupa[0]).toEqual(inainte[0]);
    expect(dupa[1]).toMatchObject({ numar: 2, text_sablon: 'Text rescris.\nConcluzie:' });
  });

  it('schimbarea checklistului creează versiune; redenumirea unui punct îi păstrează id-ul', async () => {
    const text = 'Text rescris.\nConcluzie:';
    const r = await salveazaSablon(a, id, {
      ...DE_BAZA, varianta: 'Reevaluare', text,
      checklist: [{ id: 'p2', text: 'Al doilea, redenumit' }, { id: 'p1', text: 'Primul punct' }, { id: 'p3', text: '  ' }],
    });
    expect(r).toMatchObject({ versiune: 3, versiuneNoua: true });
    const toate = await versiuni(a, id);
    expect(toate[2].checklist).toEqual([{ id: 'p2', text: 'Al doilea, redenumit' }, { id: 'p1', text: 'Primul punct' }]);
    expect(toate[1].checklist).toEqual(DE_BAZA.checklist);
  });

  it('versiunile nu se pot șterge cu rolul aplicației', async () => {
    await expect(cuUtilizator(a, (db) => db.query('delete from sabloane_versiuni where sablon_id = $1', [id]))).rejects.toThrow(/permission denied/);
  });

  it('același titlu cu aceeași variantă dă un mesaj clar', async () => {
    await expect(salveazaSablon(a, null, { ...DE_BAZA, varianta: 'Reevaluare' })).rejects.toThrow(/Există deja un șablon/);
    await expect(salveazaSablon(a, null, { ...DE_BAZA, titlu: ' ' })).rejects.toThrow(/titlul/);
    await expect(salveazaSablon(a, null, { ...DE_BAZA, titlu: 'Alt titlu', checklist: [{ id: 'x', text: 'A' }, { id: 'x', text: 'B' }] })).rejects.toThrow(/identificator/);
  });

  it('lista se filtrează pe modalitate, regiune, etichetă și căutare', async () => {
    await salveazaSablon(a, null, { ...DE_BAZA, modalitate: 'IRM', regiune: 'Alta regiune', titlu: 'IRM ALTA REGIUNE', etichete: ['urgenta'] });
    const titluri = async (f: Parameters<typeof listeazaSabloane>[1]) => (await listeazaSabloane(a, f)).map((s) => s.titlu);
    expect(await titluri({})).toEqual(['IRM ALTA REGIUNE', 'CT REGIUNE TEST NATIV']);
    expect(await titluri({ modalitate: 'IRM' })).toEqual(['IRM ALTA REGIUNE']);
    expect(await titluri({ regiune: 'Regiune test' })).toEqual(['CT REGIUNE TEST NATIV']);
    expect(await titluri({ eticheta: 'control' })).toEqual(['CT REGIUNE TEST NATIV']);
    expect(await titluri({ eticheta: 'urgenta' })).toHaveLength(2);
    expect(await titluri({ cautare: 'reevaluare' })).toEqual(['CT REGIUNE TEST NATIV']);
    expect(await titluri({ cautare: 'nimic asa' })).toEqual([]);
    expect((await optiuniSabloane(a)).etichete).toEqual(['control', 'urgenta']);
  });

  it('arhivarea îl scoate din listă fără să îl șteargă', async () => {
    await arhiveazaSablon(a, id, true);
    expect((await listeazaSabloane(a)).map((s) => s.id)).not.toContain(id);
    expect((await listeazaSabloane(a, { arhivate: true })).find((s) => s.id === id)).toMatchObject({ arhivat: true, versiune: 3 });
    expect(await versiuni(a, id)).toHaveLength(3);
    await arhiveazaSablon(a, id, false);
  });

  it('schimbarea doar a metadatelor, pe un șablon cu mai multe versiuni, nu adaugă versiune', async () => {
    const altul = (await listeazaSabloane(a, { modalitate: 'IRM' }))[0];
    await salveazaSablon(a, id, { ...DE_BAZA, varianta: 'Reevaluare', text: 'Text rescris.\nConcluzie:', checklist: [{ id: 'p2', text: 'Al doilea, redenumit' }, { id: 'p1', text: 'Primul punct' }] });
    await salveazaSablon(a, altul.id, { ...DE_BAZA, modalitate: 'IRM', regiune: 'Alta regiune', titlu: 'IRM ALTA REGIUNE', etichete: ['urgenta'] });
    expect(await versiuni(a, id)).toHaveLength(3);
  });

  it('al doilea cont nu vede și nu poate modifica nimic din toate acestea', async () => {
    expect(await listeazaSabloane(b, { arhivate: true })).toEqual([]);
    expect(await citesteSablon(b, id)).toBeNull();
    expect(await optiuniSabloane(b)).toEqual({ regiuni: [], etichete: [] });
    expect(await versiuni(b, id)).toEqual([]);

    const inainte = await citesteSablon(a, id);
    await expect(salveazaSablon(b, id, { ...DE_BAZA, titlu: 'Schimbat de B', text: 'Text de la B' })).rejects.toThrow(/nu mai există/);
    await arhiveazaSablon(b, id, true);
    // Nici nu poate adăuga o versiune la șablonul lui A.
    await expect(cuUtilizator(b, (db) => db.query(
      `insert into sabloane_versiuni (user_id, sablon_id, numar, text_sablon) values (app_uid(), $1, 99, 'de la B')`, [id],
    ))).rejects.toThrow(/foreign key/);

    expect(await citesteSablon(a, id)).toEqual(inainte);
    expect(await versiuni(a, id)).toHaveLength(3);
    expect(await listeazaSabloane(b, { arhivate: true })).toEqual([]);
  });
});
