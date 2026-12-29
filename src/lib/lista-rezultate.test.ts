import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { cuUtilizator, type Utilizator } from './db';
import { adaugaRevizie, marcheazaVerificat, completariRezultat, listeazaRezultate, optiuniRezultate, PAGINA_REZULTATE, pornesteCaLaCaz } from './lista-rezultate';
import { salveazaInNomenclator } from './nomenclatoare';
import { citesteRezultat } from './rezultate';
import { seteazaSesiunea } from './sesiune-zilei';
import { mediuDeTest } from './test-utilitare';

// Pacienți, spitale și texte inventate; nimic real.
const mediu = mediuDeTest();
let a: Utilizator;
let b: Utilizator;
let spital1: string;
let spital2: string;
let medic1: string;
let categorie: string;
let cuRevizie: string;

type Caz = {
  pacient: string;
  modalitate?: string;
  titlu?: string;
  examinat?: string;
  interpretat?: string;
  spital?: string | null;
  medic?: string | null;
  stare?: 'ciorna' | 'finalizat' | 'verificat';
  categorie?: string | null;
  arhivat?: boolean;
  diagnostic?: string;
};

/** Un rezultat pus direct în tabel, cum le pune importul: fără șablon, fără regiune, fără contrast. */
async function adauga(u: Utilizator, c: Caz): Promise<string> {
  return cuUtilizator(u, async (db) => {
    const pacient = (await db.query('insert into pacienti (user_id, nume) values (app_uid(), $1) returning id', [c.pacient])).rows[0].id;
    const stare = c.stare ?? 'finalizat';
    const { rows } = await db.query(
      `insert into rezultate (user_id, pacient_id, spital_id, medic_coordonator_id, modalitate, titlu, data_examinarii, data_interpretarii,
                              text_ciorna, text_final, stare, categorie_patologie_id, arhivat, diagnostic_trimitere, sursa)
       values (app_uid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'import') returning id`,
      [
        pacient, c.spital ?? null, c.medic ?? null, c.modalitate ?? 'CT', c.titlu ?? 'CT REGIUNE INVENTATA NATIV',
        c.examinat ?? '2026-03-10', c.interpretat ?? '2026-03-11',
        'Text inventat de ciorna.', stare === 'ciorna' ? null : 'Text inventat, final.', stare, c.categorie ?? null, c.arhivat ?? false, c.diagnostic ?? null,
      ],
    );
    return rows[0].id as string;
  });
}

beforeAll(async () => {
  await mediu.porneste();
  a = await mediu.medicAprobat('ia');
  b = await mediu.medicAprobat('ib');
  spital1 = await salveazaInNomenclator(a, 'spitale', null, { nume: 'Spital Unu' });
  spital2 = await salveazaInNomenclator(a, 'spitale', null, { nume: 'Spital Doi' });
  medic1 = await salveazaInNomenclator(a, 'medici', null, { nume: 'Dr. Inventat' });
  categorie = await salveazaInNomenclator(a, 'categorii', null, { nume: 'Categorie test' });

  await adauga(a, { pacient: 'Popescu Ștefan Inventat', modalitate: 'IRM', spital: spital1, medic: medic1, interpretat: '2026-01-05', examinat: '2026-01-04' });
  await adauga(a, { pacient: 'Popescu Maria Inventata', modalitate: 'CT', spital: spital2, interpretat: '2026-02-10', categorie });
  await adauga(a, { pacient: 'Ionescu Dan Inventat', modalitate: 'CT', spital: spital1, medic: medic1, interpretat: '2026-02-20', stare: 'ciorna' });
  await adauga(a, { pacient: 'Arhivat Inventat', arhivat: true });
  cuRevizie = await adauga(a, { pacient: 'Georgescu Ana Inventata', modalitate: 'RX', interpretat: '2026-03-01', stare: 'verificat', diagnostic: 'Trimitere inventata' });
  await cuUtilizator(a, async (db) => {
    const revizie = (
      await db.query(
        `insert into rezultate_revizii (user_id, rezultat_id, numar, text, sursa) values (app_uid(), $1, 1, 'Text inventat, revizuit.', 'import') returning id`,
        [cuRevizie],
      )
    ).rows[0].id;
    await db.query(
      `insert into revizii_diferente (user_id, revizie_id, ordine, tip, text_vechi, text_nou)
       values (app_uid(), $1, 1, 'modificat', 'final', 'revizuit'), (app_uid(), $1, 2, 'adaugat', null, 'Fraza adaugata.')`,
      [revizie],
    );
    await db.query(`update rezultate set notita = 'Notita inventata' where id = $1`, [cuRevizie]);
  });
  await adauga(b, { pacient: 'Popescu Al Altui Cont' });
});
afterAll(() => mediu.curata());

const nume = (r: { randuri: { pacient: string }[] }) => r.randuri.map((x) => x.pacient);

describe('lista de rezultate', () => {
  it('arată rezultatele contului, cele mai recente întâi, fără cele arhivate și fără ale altui cont', async () => {
    const r = await listeazaRezultate(a);
    expect(r.total).toBe(4);
    expect(nume(r)).toEqual(['Georgescu Ana Inventata', 'Ionescu Dan Inventat', 'Popescu Maria Inventata', 'Popescu Ștefan Inventat']);
    expect(r.randuri[0]).toMatchObject({ stare: 'verificat', are_revizie: true, spital: null, medic: null, an_nastere: null });
    expect(r.randuri[3]).toMatchObject({ are_revizie: false, spital: 'Spital Unu', medic: 'Dr. Inventat', data_examinarii: '2026-01-04', data_interpretarii: '2026-01-05' });
    expect((await listeazaRezultate(b)).total).toBe(1);
  });

  it('caută după bucăți de nume, fără diacritice și fără majuscule, în orice ordine', async () => {
    expect((await listeazaRezultate(a, { q: 'popescu' })).total).toBe(2);
    expect(nume(await listeazaRezultate(a, { q: 'stefan POP' }))).toEqual(['Popescu Ștefan Inventat']);
    expect(nume(await listeazaRezultate(a, { q: 'ștefan' }))).toEqual(['Popescu Ștefan Inventat']);
    expect((await listeazaRezultate(a, { q: 'nimeni' })).total).toBe(0);
    expect((await listeazaRezultate(a, { q: 'Altui' })).total).toBe(0);
  });

  it('filtrează pe modalitate, stare, spital, medic, categorie și perioadă, și le combină', async () => {
    expect((await listeazaRezultate(a, { modalitate: 'CT' })).total).toBe(2);
    expect(nume(await listeazaRezultate(a, { stare: 'ciorna' }))).toEqual(['Ionescu Dan Inventat']);
    expect((await listeazaRezultate(a, { spital: spital1 })).total).toBe(2);
    expect((await listeazaRezultate(a, { medic: medic1 })).total).toBe(2);
    expect(nume(await listeazaRezultate(a, { categorie }))).toEqual(['Popescu Maria Inventata']);
    expect(nume(await listeazaRezultate(a, { de_la: '2026-02-10', pana_la: '2026-02-20' }))).toEqual(['Ionescu Dan Inventat', 'Popescu Maria Inventata']);
    expect(nume(await listeazaRezultate(a, { spital: spital1, modalitate: 'CT', q: 'ion' }))).toEqual(['Ionescu Dan Inventat']);
    expect((await listeazaRezultate(a, { spital: spital2, modalitate: 'IRM' })).total).toBe(0);
  });

  it('ignoră valorile de filtru nevalide în loc să dea eroare', async () => {
    expect((await listeazaRezultate(a, { modalitate: 'PET', stare: 'altceva', spital: 'nu-e-uuid', de_la: '2026-13-45' })).total).toBe(4);
  });

  it('filtrul pe un spital al altui cont nu găsește nimic', async () => {
    expect((await listeazaRezultate(b, { spital: spital1 })).total).toBe(0);
  });

  it('vine în trepte, cu totalul întreg', async () => {
    await cuUtilizator(a, (db) =>
      db.query(
        `with p as (insert into pacienti (user_id, nume) select app_uid(), 'Serie Inventata ' || n from generate_series(1, 55) n returning id, nume)
         insert into rezultate (user_id, pacient_id, modalitate, titlu, data_examinarii, data_interpretarii, text_final, stare, sursa)
         select app_uid(), id, 'US', 'US INVENTAT', '2025-06-01', '2025-06-01', 'Text inventat.', 'finalizat', 'import' from p`,
      ),
    );
    const prima = await listeazaRezultate(a, { modalitate: 'US' });
    expect(prima.total).toBe(55);
    expect(prima.randuri).toHaveLength(PAGINA_REZULTATE);
    const aDoua = await listeazaRezultate(a, { modalitate: 'US' }, PAGINA_REZULTATE);
    expect(aDoua.randuri).toHaveLength(5);
    expect(new Set([...prima.randuri, ...aDoua.randuri].map((r) => r.id)).size).toBe(55);
  });

  it('opțiunile de filtru sunt doar ale contului', async () => {
    expect(await optiuniRezultate(a)).toMatchObject({ spitale: [{ nume: 'Spital Doi' }, { nume: 'Spital Unu' }], medici: [{ nume: 'Dr. Inventat' }], categorii: [{ nume: 'Categorie test' }] });
    expect(await optiuniRezultate(b)).toEqual({ spitale: [], medici: [], categorii: [] });
  });
});

describe('pagina unui rezultat', () => {
  it('arată revizia importată cu diferențele ei, notița și sursa', async () => {
    const c = await completariRezultat(a, cuRevizie);
    expect(c).toMatchObject({ notita: 'Notita inventata', sursa: 'import', categorie: null, caz_interesant: false });
    expect(c!.revizii).toHaveLength(1);
    expect(c!.revizii[0]).toMatchObject({ numar: 1, sursa: 'import', text: 'Text inventat, revizuit.' });
    expect(c!.revizii[0].diferente).toEqual([
      { ordine: 1, tip: 'modificat', text_vechi: 'final', text_nou: 'revizuit', eticheta: null },
      { ordine: 2, tip: 'adaugat', text_vechi: null, text_nou: 'Fraza adaugata.', eticheta: null },
    ]);
  });

  it('merge și pe un rezultat importat fără șablon, regiune și contrast', async () => {
    expect(await citesteRezultat(a, cuRevizie)).toMatchObject({ regiune: null, contrast: null, varianta: null, checklist: [], text_final: 'Text inventat, final.' });
  });

  it('al doilea cont nu poate deschide prin adresă un rezultat al primului', async () => {
    expect(await citesteRezultat(b, cuRevizie)).toBeNull();
    expect(await completariRezultat(b, cuRevizie)).toBeNull();
    expect(await completariRezultat(a, 'nu-e-uuid')).toBeNull();
  });
});

describe('„Fă ca la cazul acesta”', () => {
  it('cere sesiunea zilei', async () => {
    await expect(pornesteCaLaCaz(a, cuRevizie, { nume: 'Pacient Nou Inventat' })).rejects.toThrow(/sesiunea zilei/);
  });

  it('pornește o ciornă cu textul cazului, pentru alt pacient, fără datele celui vechi', async () => {
    await seteazaSesiunea(a, spital1, medic1);
    const id = await pornesteCaLaCaz(a, cuRevizie, { nume: 'Pacient Nou Inventat' });
    const nou = await citesteRezultat(a, id);
    expect(nou).toMatchObject({
      stare: 'ciorna', pacient: 'Pacient Nou Inventat', modalitate: 'RX', titlu: 'CT REGIUNE INVENTATA NATIV',
      text_ciorna: 'Text inventat, final.', text_final: null, diagnostic_trimitere: null, spital: 'Spital Unu', medic: 'Dr. Inventat',
    });
    expect(nou!.data_examinarii).not.toBe('2026-03-10');
    expect(await completariRezultat(a, id)).toMatchObject({ notita: null, revizii: [] });
    // Cazul de la care s-a pornit a rămas neatins.
    expect(await citesteRezultat(a, cuRevizie)).toMatchObject({ pacient: 'Georgescu Ana Inventata', stare: 'verificat', text_final: 'Text inventat, final.' });
  });

  it('nu pornește de la un rezultat al altui cont', async () => {
    const spitalB = await salveazaInNomenclator(b, 'spitale', null, { nume: 'Spital B' });
    const medicB = await salveazaInNomenclator(b, 'medici', null, { nume: 'Dr. B' });
    await seteazaSesiunea(b, spitalB, medicB);
    await expect(pornesteCaLaCaz(b, cuRevizie, { nume: 'Pacient Inventat' })).rejects.toThrow(/nu mai există/);
  });
});

describe('revizia medicului coordonator, adăugată din Rezultate', () => {
  let id: string;
  const numeDin = async (revizie: string) => (await listeazaRezultate(a, { q: 'De Revizuit', revizie })).randuri.map((r) => r.pacient);

  it('filtrul „fără revizie” arată rezultatele încheiate care nu au una, nu și ciornele', async () => {
    id = await adauga(a, { pacient: 'Pacient De Revizuit Inventat', interpretat: '2026-03-20' });
    await adauga(a, { pacient: 'Ciorna De Revizuit Inventata', stare: 'ciorna' });
    expect(await numeDin('fara')).toEqual(['Pacient De Revizuit Inventat']);
    expect(await numeDin('cu')).toEqual([]);
    expect((await listeazaRezultate(a, { revizie: 'cu' })).randuri.map((r) => r.id)).toEqual([cuRevizie]);
  });

  it('se salvează cu diferențele ei, fără titlul lipit, iar textul final rămâne neschimbat', async () => {
    const inainte = (await citesteRezultat(a, id))!;
    expect(await adaugaRevizie(a, id, `${inainte.titlu}\r\n\r\nText inventat, revizuit.\r\nFraza adaugata de coordonator.`)).toEqual({ numar: 1, diferente: 2 });
    const dupa = (await citesteRezultat(a, id))!;
    expect(dupa.text_final).toBe(inainte.text_final);
    expect(dupa.stare).toBe('verificat');
    const { revizii } = (await completariRezultat(a, id))!;
    expect(revizii).toHaveLength(1);
    expect(revizii[0]).toMatchObject({ numar: 1, sursa: 'lipit', text: 'Text inventat, revizuit.\nFraza adaugata de coordonator.' });
    expect(revizii[0].diferente).toEqual([
      { ordine: 1, tip: 'modificat', text_vechi: 'final.', text_nou: 'revizuit.', eticheta: null },
      { ordine: 2, tip: 'adaugat', text_vechi: null, text_nou: 'Fraza adaugata de coordonator.', eticheta: null },
    ]);
    expect(await numeDin('fara')).toEqual([]);
    expect(await numeDin('cu')).toEqual(['Pacient De Revizuit Inventat']);
  });

  it('a doua revizie primește numărul următor; același text ca rezultatul nu are diferențe', async () => {
    expect(await adaugaRevizie(a, id, 'Text  inventat,\nfinal.')).toEqual({ numar: 2, diferente: 0 });
    expect((await completariRezultat(a, id))!.revizii.map((v) => v.numar)).toEqual([2, 1]);
  });

  it('nu se adaugă la o ciornă, la rezultatul altui cont, fără text sau doar cu titlul', async () => {
    const ciorna = await adauga(a, { pacient: 'Alta Ciorna Inventata', stare: 'ciorna' });
    await expect(adaugaRevizie(a, ciorna, 'Text inventat.')).rejects.toThrow(/ciornă/);
    await expect(adaugaRevizie(b, id, 'Text inventat.')).rejects.toThrow(/nu mai există/);
    await expect(adaugaRevizie(a, 'nu-e-uuid', 'Text inventat.')).rejects.toThrow(/nu mai există/);
    await expect(adaugaRevizie(a, id, '  \n ')).rejects.toThrow(/Lipește/);
    await expect(adaugaRevizie(a, id, 'CT REGIUNE INVENTATA NATIV')).rejects.toThrow(/doar titlul/);
    await expect(adaugaRevizie(a, id, 'x'.repeat(100_001))).rejects.toThrow(/prea lung/);
    expect((await completariRezultat(a, id))!.revizii).toHaveLength(2);
    expect(await completariRezultat(b, id)).toBeNull();
  });
});

describe('„Marchează verificat”, fără revizie', () => {
  it('trece rezultatul în verificat fără revizie și fără să atingă textul; filtrul „fără revizie” nu-l mai arată', async () => {
    const id = await adauga(a, { pacient: 'Pacient Acceptat Inventat', interpretat: '2026-03-21' });
    const fara = async () => (await listeazaRezultate(a, { q: 'Acceptat', revizie: 'fara' })).randuri.length;
    expect(await fara()).toBe(1);
    await expect(marcheazaVerificat(b, id)).rejects.toThrow(/nu mai există/);
    await expect(marcheazaVerificat(a, 'nu-e-uuid')).rejects.toThrow(/nu mai există/);
    const inainte = (await citesteRezultat(a, id))!;
    await marcheazaVerificat(a, id);
    await marcheazaVerificat(a, id);
    const dupa = (await citesteRezultat(a, id))!;
    expect(dupa).toMatchObject({ stare: 'verificat', text_final: inainte.text_final });
    expect((await completariRezultat(a, id))!.revizii).toEqual([]);
    expect(await fara()).toBe(0);
    expect((await listeazaRezultate(a, { q: 'Acceptat', revizie: 'cu' })).randuri).toEqual([]);
    const jurnal = await cuUtilizator(a, (db) => db.query(`select detalii from audit_log where actiune = 'rezultat.verificat' and tinta = $1`, [`rezultate:${id}`]));
    expect(jurnal.rows).toEqual([{ detalii: null }]);
    // O revizie venită mai târziu se poate adăuga în continuare.
    expect((await adaugaRevizie(a, id, 'Text inventat, final.')).numar).toBe(1);
  });

  it('o ciornă nu se marchează', async () => {
    const ciorna = await adauga(a, { pacient: 'Ciorna Nemarcata Inventata', stare: 'ciorna' });
    await expect(marcheazaVerificat(a, ciorna)).rejects.toThrow(/ciornă/);
  });
});

