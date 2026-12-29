import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SABLON_COPIERE_CU_TITLU_INGROSAT, SABLON_COPIERE_IMPLICIT, SETARI_COPIERE_IMPLICITE } from './copiere';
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
  it('pornesc de la text simplu, fără formatare, cu șablonul de export implicit', async () => {
    expect(await citesteSetarileDeCopiere(a)).toEqual(SETARI_COPIERE_IMPLICITE);
  });

  it('se salvează și se regăsesc, fără să atingă alt cont', async () => {
    const alese = { font: 'Times New Roman', marime: 12, spatiere: '1.15', sablon: '**{{pacient}}**\n_{{sablon}}_\n\n{{rezultat}}' } as const;
    expect(await salveazaSetarileDeCopiere(a, alese)).toEqual(alese);
    expect(await citesteSetarileDeCopiere(a)).toEqual(alese);
    expect(await citesteSetarileDeCopiere(b)).toEqual(SETARI_COPIERE_IMPLICITE);
    // Nici direct în bază contul B nu ajunge la rândul lui A.
    const schimbat = await cuUtilizator(b, (db) => db.query(`update setari_user set copiere_font = 'Arial' where user_id = $1`, [a.id]));
    expect(schimbat.rowCount).toBe(0);
    expect((await citesteSetarileDeCopiere(a)).font).toBe('Times New Roman');
  });

  it('valorile din afara listelor sunt respinse, și de bibliotecă, și de baza de date', async () => {
    const bune = { font: 'Arial', marime: 11, spatiere: '1', sablon: '{{sablon}}\n\n{{rezultat}}' };
    for (const rele of [{ font: 'Comic Sans MS' }, { marime: 72 }, { marime: '11pt' }, { spatiere: '3' }, { sablon: 7 }, { sablon: undefined }]) {
      await expect(salveazaSetarileDeCopiere(a, { ...bune, ...rele })).rejects.toBeInstanceOf(EroareValidare);
    }
    await expect(cuUtilizator(a, (db) => db.query(`update setari_user set copiere_marime = 72`))).rejects.toThrow(/check/);
    await expect(cuUtilizator(a, (db) => db.query(`update setari_user set copiere_font = 'Comic Sans MS'`))).rejects.toThrow(/check/);
    expect((await citesteSetarileDeCopiere(a)).font).toBe('Times New Roman');
  });

  it('șablonul cu marcaj necunoscut, neînchis, gol sau prea lung nu se salvează, cu mesaj în română', async () => {
    const inainte = await citesteSetarileDeCopiere(a);
    const bune = { font: 'Arial', marime: 11, spatiere: '1' };
    await expect(salveazaSetarileDeCopiere(a, { ...bune, sablon: '{{pacient}}\n{{varsta}}\n{{rezultat}}' })).rejects.toThrow(/Marcaj necunoscut: \{\{varsta\}\}/);
    await expect(salveazaSetarileDeCopiere(a, { ...bune, sablon: '{{pacient\n{{rezultat}}' })).rejects.toThrow(/nu e scris întreg/);
    await expect(salveazaSetarileDeCopiere(a, { ...bune, sablon: ' \n ' })).rejects.toThrow(/e gol/);
    await expect(salveazaSetarileDeCopiere(a, { ...bune, sablon: '{{rezultat}}' + 'x'.repeat(4000) })).rejects.toBeInstanceOf(EroareValidare);
    expect(await citesteSetarileDeCopiere(a)).toEqual(inainte);
    // Limita de lungime e și în baza de date.
    await expect(cuUtilizator(a, (db) => db.query(`update setari_user set copiere_sablon = repeat('x', 4001)`))).rejects.toThrow(/check/);
    await expect(cuUtilizator(a, (db) => db.query(`update setari_user set copiere_sablon = ''`))).rejects.toThrow(/check/);
  });

  it('fără {{rezultat}} șablonul se salvează (în pagină e doar un avertisment), curățat la coadă', async () => {
    const s = await salveazaSetarileDeCopiere(a, { font: 'Arial', marime: 11, spatiere: '1', sablon: '{{pacient}}\r\n{{sablon}}\n\n  ' });
    expect(s.sablon).toBe('{{pacient}}\n{{sablon}}');
    expect((await citesteSetarileDeCopiere(a)).sablon).toBe('{{pacient}}\n{{sablon}}');
  });

  it('șablonul implicit se ține ca NULL, deci „Revino la șablonul implicit” urmează implicitul din cod', async () => {
    await salveazaSetarileDeCopiere(a, { font: 'Arial', marime: 11, spatiere: '1', sablon: SABLON_COPIERE_IMPLICIT });
    expect((await citesteSetarileDeCopiere(a)).sablon).toBe(SABLON_COPIERE_IMPLICIT);
    const { rows } = await cuUtilizator(a, (db) => db.query('select copiere_sablon, copiere_titlu_ingrosat from setari_user'));
    expect(rows).toEqual([{ copiere_sablon: null, copiere_titlu_ingrosat: false }]);
  });

  it('contul care avea font și „Titlul examinării îngroșat” dinaintea șablonului copiază tot cu titlul îngroșat', async () => {
    // Starea lăsată de versiunea veche: font ales, bifa pusă, niciun șablon scris.
    await cuUtilizator(b, (db) =>
      db.query(`insert into setari_user (user_id, copiere_font, copiere_titlu_ingrosat) values (app_uid(), 'Calibri', true)
                on conflict (user_id) do update set copiere_font = 'Calibri', copiere_titlu_ingrosat = true, copiere_sablon = null`),
    );
    expect((await citesteSetarileDeCopiere(b)).sablon).toBe(SABLON_COPIERE_CU_TITLU_INGROSAT);
    // Fără font ales nu se îngroșa nimic nici înainte.
    await cuUtilizator(b, (db) => db.query(`update setari_user set copiere_font = 'simplu'`));
    expect((await citesteSetarileDeCopiere(b)).sablon).toBe(SABLON_COPIERE_IMPLICIT);
    // Bifa fără titlu îngroșat: șablonul implicit, neîngroșat.
    await cuUtilizator(b, (db) => db.query(`update setari_user set copiere_font = 'Calibri', copiere_titlu_ingrosat = false`));
    expect((await citesteSetarileDeCopiere(b)).sablon).toBe(SABLON_COPIERE_IMPLICIT);
    // După prima salvare hotărăște doar șablonul: cel îngroșat rămâne scris, iar revenirea la implicit nu îl mai readuce.
    await cuUtilizator(b, (db) => db.query(`update setari_user set copiere_titlu_ingrosat = true`));
    const citite = await citesteSetarileDeCopiere(b);
    await salveazaSetarileDeCopiere(b, { ...citite, marime: 12 });
    expect((await citesteSetarileDeCopiere(b)).sablon).toBe(SABLON_COPIERE_CU_TITLU_INGROSAT);
    await salveazaSetarileDeCopiere(b, { ...citite, sablon: SABLON_COPIERE_IMPLICIT });
    expect((await citesteSetarileDeCopiere(b)).sablon).toBe(SABLON_COPIERE_IMPLICIT);
  });
});
