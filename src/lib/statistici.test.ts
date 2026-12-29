import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuUtilizator, type Utilizator } from './db';
import { calculeazaStatistici, capetePerioada } from './statistici';
import { mediuDeTest } from './test-utilitare';

// Date inventate: pacienți, texte și nume de test.
const mediu = mediuDeTest();
let a: Utilizator;
let b: Utilizator;

type Caz = {
  modalitate?: string;
  titlu?: string;
  data: string;
  stare?: 'ciorna' | 'finalizat' | 'verificat';
  spital?: string;
  medic?: string;
  categorie?: string;
  arhivat?: boolean;
  /** Reviziile, în ordine; fiecare e lista tipurilor de diferențe, cu eticheta opțională după „:”. */
  revizii?: string[][];
};

async function populeaza(u: Utilizator, cazuri: Caz[]) {
  return cuUtilizator(u, async (db) => {
    const unul = async (sql: string, v: unknown[]) => (await db.query(sql, v)).rows[0].id as string;
    const dinLista = async (tabel: string, nume: string | undefined) =>
      nume
        ? unul(`insert into ${tabel} (user_id, nume) values (app_uid(), $1) on conflict (user_id, nume) do update set nume = excluded.nume returning id`, [nume])
        : null;
    const pacient = await unul(`insert into pacienti (user_id, nume) values (app_uid(), 'Pacient De Test') returning id`, []);
    for (const c of cazuri) {
      const stare = c.stare ?? 'finalizat';
      const rezultat = await unul(
        `insert into rezultate (user_id, pacient_id, spital_id, medic_coordonator_id, categorie_patologie_id, modalitate, titlu,
                                data_examinarii, data_interpretarii, text_final, stare, arhivat)
         values (app_uid(), $1, $2, $3, $4, $5, $6, $7, $7, $8, $9, $10) returning id`,
        [
          pacient,
          await dinLista('spitale', c.spital),
          await dinLista('medici_coordonatori', c.medic),
          await dinLista('categorii_patologie', c.categorie),
          c.modalitate ?? 'CT',
          c.titlu ?? 'CT DE TEST',
          c.data,
          stare === 'ciorna' ? null : 'Text de test.',
          stare,
          !!c.arhivat,
        ],
      );
      for (const [i, diferente] of (c.revizii ?? []).entries()) {
        const revizie = await unul(
          `insert into rezultate_revizii (user_id, rezultat_id, numar, text, sursa) values (app_uid(), $1, $2, 'Text revizuit de test.', 'manual') returning id`,
          [rezultat, i + 1],
        );
        for (const [j, d] of diferente.entries()) {
          const [tip, eticheta] = d.split(':');
          await db.query(
            `insert into revizii_diferente (user_id, revizie_id, ordine, tip, text_nou, eticheta_id)
             values (app_uid(), $1, $2, $3, 'x', (select id from etichete_diferente where nume = $4))`,
            [revizie, j + 1, tip, eticheta ?? null],
          );
        }
      }
    }
  });
}

beforeAll(async () => {
  await mediu.porneste();
  a = await mediu.medicAprobat('a');
  b = await mediu.medicAprobat('b');
  await cuUtilizator(a, (db) => db.query(`insert into etichete_diferente (user_id, nume, ordine) values (app_uid(), 'Ratat', 1) on conflict do nothing`));
  await populeaza(a, [
    { data: '2031-01-10', modalitate: 'CT', titlu: 'CT UNU', spital: 'Spital Unu', medic: 'Dr. Unu', categorie: 'Categoria Unu', stare: 'verificat', revizii: [['adaugat:Ratat', 'taiat']] },
    // Contează ultima revizie: prima avea trei diferențe, a doua niciuna.
    { data: '2031-01-20', modalitate: 'CT', titlu: 'CT UNU', spital: 'Spital Unu', medic: 'Dr. Unu', stare: 'verificat', revizii: [['adaugat', 'adaugat', 'taiat'], []] },
    { data: '2031-02-05', modalitate: 'IRM', titlu: 'IRM DOI', spital: 'Spital Doi', medic: 'Dr. Unu', stare: 'verificat', revizii: [['modificat']] },
    { data: '2031-02-06', modalitate: 'IRM', titlu: 'IRM DOI', spital: 'Spital Doi', medic: 'Dr. Doi', stare: 'verificat' }, // verificat fără modificări
    { data: '2031-03-01', modalitate: 'RX', titlu: 'RX TREI' }, // finalizat, nerevizuit, fără spital și medic
    { data: '2031-03-02', modalitate: 'RX', titlu: 'RX TREI', stare: 'ciorna' },
    { data: '2031-03-03', modalitate: 'RX', titlu: 'RX TREI', arhivat: true },
  ]);
});
afterAll(() => mediu.curata());

const numere = (g: { rezultate: number; revizuite: number; cuDiferente: number; diferente: number }) => [g.rezultate, g.revizuite, g.cuDiferente, g.diferente];

describe('statisticile unui cont', () => {
  it('numără rezultatele finalizate, fără ciorne și fără arhivate, cu ultima revizie', async () => {
    const s = await calculeazaStatistici(a);
    expect(numere(s.total)).toEqual([5, 4, 2, 3]);
    expect(s.total).toMatchObject({ ciorne: 1, prima: '2031-01-10', ultima: '2031-03-01' });
  });

  it('grupează pe modalitate, spital, medic, categorie și tip de examinare', async () => {
    const s = await calculeazaStatistici(a);
    const dupaNume = (lista: typeof s.modalitati) => Object.fromEntries(lista.map((g) => [g.nume ?? '(gol)', numere(g)]));
    expect(dupaNume(s.modalitati)).toEqual({ CT: [2, 2, 1, 2], IRM: [2, 2, 1, 1], RX: [1, 0, 0, 0] });
    expect(dupaNume(s.spitale)).toEqual({ 'Spital Unu': [2, 2, 1, 2], 'Spital Doi': [2, 2, 1, 1], '(gol)': [1, 0, 0, 0] });
    expect(dupaNume(s.medici)).toEqual({ 'Dr. Unu': [3, 3, 2, 3], 'Dr. Doi': [1, 1, 0, 0], '(gol)': [1, 0, 0, 0] });
    expect(dupaNume(s.categorii)).toEqual({ 'Categoria Unu': [1, 1, 1, 2], '(gol)': [4, 3, 1, 1] });
    expect(dupaNume(s.examinari)).toEqual({ 'CT UNU': [2, 2, 1, 2], 'IRM DOI': [2, 2, 1, 1], 'RX TREI': [1, 0, 0, 0] });
  });

  it('numără diferențele pe etichetă și pe tip, cu cele neetichetate la urmă', async () => {
    const s = await calculeazaStatistici(a);
    expect(s.etichete.map((e) => [e.nume, e.total, e.adaugat, e.taiat, e.modificat])).toEqual([
      ['Ratat', 1, 1, 0, 0],
      [null, 2, 0, 1, 1],
    ]);
  });

  it('împarte pe luni și respectă perioada și filtrele', async () => {
    const s = await calculeazaStatistici(a);
    expect(s.pas).toBe('month');
    expect(s.inTimp.map((i) => [i.inceput, i.rezultate])).toEqual([
      ['2031-01-01', 2],
      ['2031-02-01', 2],
      ['2031-03-01', 1],
    ]);
    const februarie = await calculeazaStatistici(a, { de: '2031-02-01', pana: '2031-02-28' });
    expect(numere(februarie.total)).toEqual([2, 2, 1, 1]);
    expect(februarie.pas).toBe('day');
    expect(numere((await calculeazaStatistici(a, { modalitate: 'CT' })).total)).toEqual([2, 2, 1, 2]);
    const spitalDoi = s.spitale.find((g) => g.nume === 'Spital Doi')!.cheie;
    expect(numere((await calculeazaStatistici(a, { spitalId: spitalDoi })).total)).toEqual([2, 2, 1, 1]);
    const drDoi = s.medici.find((g) => g.nume === 'Dr. Doi')!.cheie;
    expect(numere((await calculeazaStatistici(a, { medicId: drDoi })).total)).toEqual([1, 1, 0, 0]);
  });

  it('ignoră filtrele care nu sunt date sau identificatori valizi', async () => {
    const s = await calculeazaStatistici(a, { de: "2031'; drop", modalitate: 'XX', spitalId: 'nu-e-uuid', medicId: '1 or 1=1' });
    expect(numere(s.total)).toEqual([5, 4, 2, 3]);
  });

  it('nu se schimbă când alt cont adaugă date, iar celălalt cont nu le vede pe ale primului', async () => {
    const inainte = await calculeazaStatistici(a);
    expect(numere((await calculeazaStatistici(b)).total)).toEqual([0, 0, 0, 0]);
    await populeaza(b, [
      { data: '2031-01-11', modalitate: 'CT', titlu: 'CT UNU', spital: 'Spital Unu', medic: 'Dr. Unu', stare: 'verificat', revizii: [['adaugat', 'taiat', 'modificat']] },
      { data: '2031-02-07', modalitate: 'US', titlu: 'US ALTUL' },
    ]);
    expect(await calculeazaStatistici(a)).toEqual(inainte);
    const alDoilea = await calculeazaStatistici(b);
    expect(numere(alDoilea.total)).toEqual([2, 1, 1, 3]);
    expect(alDoilea.examinari.map((g) => g.nume).sort()).toEqual(['CT UNU', 'US ALTUL']);
  });
});

describe('perioadele predefinite', () => {
  it('se calculează față de ziua curentă', () => {
    const azi = new Date(2031, 2, 15);
    expect(capetePerioada('luna', azi)).toEqual({ de: '2031-03-01', pana: '2031-03-15' });
    expect(capetePerioada('3luni', azi)).toEqual({ de: '2031-01-01', pana: '2031-03-15' });
    expect(capetePerioada('an', azi)).toEqual({ de: '2031-01-01', pana: '2031-03-15' });
    expect(capetePerioada('12luni', azi)).toEqual({ de: '2030-04-01', pana: '2031-03-15' });
    expect(capetePerioada('tot', azi)).toEqual({ de: null, pana: null });
  });
});
