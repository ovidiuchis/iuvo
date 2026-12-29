import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SETARI_COPIERE_IMPLICITE } from './copiere';
import { cuUtilizator, type Utilizator } from './db';
import { EroareValidare } from './erori';
import { citesteSetarileDeCopiere, salveazaSetarileDeCopiere } from './setari-copiere';
import { mediuDeTest } from './test-utilitare';

const mediu = mediuDeTest();
let a: Utilizator;
let b: Utilizator;

beforeAll(async () => {
  await mediu.porneste();
  a = await mediu.medicAprobat('a');
  b = await mediu.medicAprobat('b');
});
afterAll(() => mediu.curata());

describe('setările de copiere', () => {
  it('pornesc de la text simplu, fără formatare', async () => {
    expect(await citesteSetarileDeCopiere(a)).toEqual(SETARI_COPIERE_IMPLICITE);
  });

  it('se salvează și se regăsesc, fără să atingă alt cont', async () => {
    const alese = { font: 'Times New Roman', marime: 12, titlu_ingrosat: false, spatiere: '1.15' } as const;
    expect(await salveazaSetarileDeCopiere(a, alese)).toEqual(alese);
    expect(await citesteSetarileDeCopiere(a)).toEqual(alese);
    expect(await citesteSetarileDeCopiere(b)).toEqual(SETARI_COPIERE_IMPLICITE);
    // Nici direct în bază contul B nu ajunge la rândul lui A.
    const schimbat = await cuUtilizator(b, (db) => db.query(`update setari_user set copiere_font = 'Arial' where user_id = $1`, [a.id]));
    expect(schimbat.rowCount).toBe(0);
    expect((await citesteSetarileDeCopiere(a)).font).toBe('Times New Roman');
  });

  it('valorile din afara listelor sunt respinse, și de bibliotecă, și de baza de date', async () => {
    const bune = { font: 'Arial', marime: 11, titlu_ingrosat: true, spatiere: '1' };
    for (const rele of [{ font: 'Comic Sans MS' }, { marime: 72 }, { marime: '11pt' }, { spatiere: '3' }, { titlu_ingrosat: 'da' }]) {
      await expect(salveazaSetarileDeCopiere(a, { ...bune, ...rele })).rejects.toBeInstanceOf(EroareValidare);
    }
    await expect(cuUtilizator(a, (db) => db.query(`update setari_user set copiere_marime = 72`))).rejects.toThrow(/check/);
    await expect(cuUtilizator(a, (db) => db.query(`update setari_user set copiere_font = 'Comic Sans MS'`))).rejects.toThrow(/check/);
    expect((await citesteSetarileDeCopiere(a)).font).toBe('Times New Roman');
  });
});
