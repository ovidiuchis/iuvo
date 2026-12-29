import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuUtilizator, type Utilizator } from './db';
import { EroareValidare } from './erori';
import {
  arhiveazaInNomenclator, listeazaNomenclator, salveazaInNomenclator, stergePrescurtare, TIPURI,
} from './nomenclatoare';
import { mediuDeTest } from './test-utilitare';

// Toate numele de mai jos sunt inventate.
const mediu = mediuDeTest();
let a: Utilizator;
let b: Utilizator;

beforeAll(async () => {
  await mediu.porneste();
  a = await mediu.medicAprobat('a');
  b = await mediu.medicAprobat('b');
});
afterAll(() => mediu.curata());

const numele = async (u: Utilizator, tip: (typeof TIPURI)[number], cuArhivate = false) =>
  (await listeazaNomenclator(u, tip, cuArhivate)).randuri.map((r) => r.nume ?? r.scurt ?? r.text);

describe('nomenclatoarele unui cont', () => {
  it('se adaugă și se redenumesc', async () => {
    const id = await salveazaInNomenclator(a, 'spitale', null, { nume: '  Spital   Exemplu ' });
    await salveazaInNomenclator(a, 'medici', null, { nume: 'Dr. Exemplu' });
    await salveazaInNomenclator(a, 'categorii', null, { nume: 'Categorie test' });
    expect(await numele(a, 'spitale')).toEqual(['Spital Exemplu']);
    await salveazaInNomenclator(a, 'spitale', id, { nume: 'Spital Redenumit' });
    expect(await numele(a, 'spitale')).toEqual(['Spital Redenumit']);
  });

  it('regiunile țin de modalitate: același nume poate exista la două modalități', async () => {
    await salveazaInNomenclator(a, 'regiuni', null, { modalitate: 'CT', nume: 'Regiune test' });
    await salveazaInNomenclator(a, 'regiuni', null, { modalitate: 'IRM', nume: 'Regiune test' });
    await expect(salveazaInNomenclator(a, 'regiuni', null, { modalitate: 'CT', nume: 'Regiune test' })).rejects.toBeInstanceOf(EroareValidare);
    await expect(salveazaInNomenclator(a, 'regiuni', null, { modalitate: 'PET', nume: 'X' })).rejects.toBeInstanceOf(EroareValidare);
    expect((await listeazaNomenclator(a, 'regiuni')).randuri.map((r) => r.modalitate)).toEqual(['IRM', 'CT']);
  });

  it('un nume repetat sau gol dă un mesaj, nu o eroare brută', async () => {
    await expect(salveazaInNomenclator(a, 'spitale', null, { nume: 'Spital Redenumit' })).rejects.toThrow(/Există deja/);
    await expect(salveazaInNomenclator(a, 'spitale', null, { nume: '   ' })).rejects.toThrow(/Completează/);
  });

  it('arhivarea ascunde rândul, dar nu îl șterge', async () => {
    const id = await salveazaInNomenclator(a, 'spitale', null, { nume: 'Spital De Arhivat' });
    await arhiveazaInNomenclator(a, 'spitale', id, true);
    expect(await numele(a, 'spitale')).toEqual(['Spital Redenumit']);
    const cuArhivate = await listeazaNomenclator(a, 'spitale', true);
    expect(cuArhivate.arhivate).toBe(1);
    expect(cuArhivate.randuri.find((r) => r.id === id)).toMatchObject({ arhivat: true });
    await arhiveazaInNomenclator(a, 'spitale', id, false);
    expect(await numele(a, 'spitale')).toEqual(['Spital De Arhivat', 'Spital Redenumit']);
    // Rolul aplicației nu are drept de ștergere pe tabelele cu istoric.
    await expect(cuUtilizator(a, (db) => db.query('delete from spitale where id = $1', [id]))).rejects.toThrow(/permission denied/);
  });

  it('prescurtările cer forma lungă doar la „extinde” și se pot șterge', async () => {
    await expect(salveazaInNomenclator(a, 'prescurtari', null, { scurt: 'abc', mod: 'extinde' })).rejects.toThrow(/forma lungă/);
    const id = await salveazaInNomenclator(a, 'prescurtari', null, { scurt: 'abc', lung: 'forma lunga inventata', mod: 'extinde' });
    await salveazaInNomenclator(a, 'prescurtari', null, { scurt: 'XYZ', mod: 'tolereaza' });
    expect(await numele(a, 'prescurtari')).toEqual(['abc', 'XYZ']);
    await expect(arhiveazaInNomenclator(a, 'prescurtari', id, true)).rejects.toBeInstanceOf(EroareValidare);
    await stergePrescurtare(a, id);
    expect(await numele(a, 'prescurtari')).toEqual(['XYZ']);
  });

  it('fragmentele sunt fraze sau recomandări', async () => {
    await salveazaInNomenclator(a, 'fragmente', null, { tip: 'recomandare', text: 'Recomandare inventata.' });
    await salveazaInNomenclator(a, 'fragmente', null, { tip: 'fraza', text: 'Fraza inventata.' });
    expect((await listeazaNomenclator(a, 'fragmente')).randuri.map((r) => r.tip)).toEqual(['fraza', 'recomandare']);
    await expect(salveazaInNomenclator(a, 'fragmente', null, { tip: 'altceva', text: 'X' })).rejects.toBeInstanceOf(EroareValidare);
  });
});

describe('al doilea cont', () => {
  it('nu vede nimic din nomenclatoarele primului', async () => {
    for (const tip of TIPURI) expect((await listeazaNomenclator(b, tip, true)).randuri).toEqual([]);
  });

  it('nu poate modifica, arhiva sau șterge rândurile primului, nici cunoscându-le id-ul', async () => {
    const spital = (await listeazaNomenclator(a, 'spitale')).randuri[0];
    const prescurtare = (await listeazaNomenclator(a, 'prescurtari')).randuri[0];
    await expect(salveazaInNomenclator(b, 'spitale', spital.id, { nume: 'Schimbat de B' })).rejects.toThrow(/nu mai există/);
    await arhiveazaInNomenclator(b, 'spitale', spital.id, true);
    await stergePrescurtare(b, prescurtare.id);
    expect((await listeazaNomenclator(a, 'spitale')).randuri[0]).toEqual(spital);
    expect((await listeazaNomenclator(a, 'prescurtari')).randuri).toHaveLength(1);
  });

  it('poate folosi aceleași nume, fără să se ciocnească de ale primului', async () => {
    await salveazaInNomenclator(b, 'spitale', null, { nume: 'Spital Redenumit' });
    expect(await numele(b, 'spitale')).toEqual(['Spital Redenumit']);
  });
});
