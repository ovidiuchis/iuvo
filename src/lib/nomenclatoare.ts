import { cuUtilizator, type Utilizator } from './db';
import { cereId, cereLungime, EroareValidare, esteDuplicat } from './erori';

import { MODALITATI, TIPURI, type RandNomenclator, type TipNomenclator } from './domeniu';

export { MODALITATI, TIPURI, type Modalitate, type RandNomenclator, type TipNomenclator } from './domeniu';

// Numele de tabele și de coloane vin doar de aici, niciodată din cerere.
const DEFINITII: Record<TipNomenclator, { tabel: string; ordine: string; arhivabil: boolean }> = {
  spitale: { tabel: 'spitale', ordine: 'lower(nume)', arhivabil: true },
  medici: { tabel: 'medici_coordonatori', ordine: 'lower(nume)', arhivabil: true },
  regiuni: { tabel: 'regiuni', ordine: "array_position(array['IRM','CT','US','RX'], modalitate), lower(nume)", arhivabil: true },
  categorii: { tabel: 'categorii_patologie', ordine: 'lower(nume)', arhivabil: true },
  prescurtari: { tabel: 'prescurtari', ordine: 'lower(scurt)', arhivabil: false },
  fragmente: { tabel: 'fragmente', ordine: 'tip, folosiri desc, lower(text)', arhivabil: true },
};

export const esteTip = (t: string): t is TipNomenclator => (TIPURI as readonly string[]).includes(t);
export const esteArhivabil = (tip: TipNomenclator) => DEFINITII[tip].arhivabil;

function cerut(valoare: unknown, eticheta: string) {
  const text = String(valoare ?? '').trim().replace(/\s+/g, ' ');
  if (!text) throw new EroareValidare(`Completează ${eticheta}.`);
  return cereLungime(text, 5000, 'Textul');
}

function dinLista<T extends string>(valoare: unknown, lista: readonly T[], eticheta: string): T {
  if (!lista.includes(valoare as T)) throw new EroareValidare(`Alege ${eticheta}.`);
  return valoare as T;
}

/** Validează datele primite și întoarce exact coloanele tabelului. */
function coloane(tip: TipNomenclator, d: Record<string, unknown>): Record<string, string | null> {
  switch (tip) {
    case 'regiuni':
      return { modalitate: dinLista(d.modalitate, MODALITATI, 'modalitatea'), nume: cerut(d.nume, 'numele') };
    case 'prescurtari': {
      const mod = dinLista(d.mod, ['extinde', 'tolereaza'] as const, 'modul');
      const lung = cereLungime(String(d.lung ?? '').trim(), 5000, 'Forma lungă') || null;
      if (mod === 'extinde' && !lung) throw new EroareValidare('Pentru „extinde”, completează forma lungă.');
      return { scurt: cerut(d.scurt, 'prescurtarea'), lung, mod };
    }
    case 'fragmente':
      return { tip: dinLista(d.tip, ['fraza', 'recomandare'] as const, 'tipul'), text: cerut(d.text, 'textul') };
    default:
      return { nume: cerut(d.nume, 'numele') };
  }
}

const MESAJ_DUPLICAT = 'Există deja în listă. Dacă e arhivat, îl găsești la „Arată și arhivatele”.';

export async function listeazaNomenclator(utilizator: Utilizator, tip: TipNomenclator, cuArhivate = false) {
  const { tabel, ordine, arhivabil } = DEFINITII[tip];
  return cuUtilizator(utilizator, async (db) => {
    const filtru = arhivabil && !cuArhivate ? 'where not arhivat' : '';
    const { rows } = await db.query<RandNomenclator>(`select * from ${tabel} ${filtru} order by ${ordine}`);
    const arhivate = arhivabil
      ? Number((await db.query(`select count(*) from ${tabel} where arhivat`)).rows[0].count)
      : 0;
    return { randuri: rows, arhivate };
  });
}

/** Câte rânduri nearhivate are fiecare nomenclator, pentru filele paginii. */
export async function numaraNomenclatoare(utilizator: Utilizator) {
  const coloane = TIPURI.map((t) => {
    const { tabel, arhivabil } = DEFINITII[t];
    return `(select count(*) from ${tabel}${arhivabil ? ' where not arhivat' : ''})::int as ${t}`;
  });
  return cuUtilizator(utilizator, async (db) => (await db.query<Record<TipNomenclator, number>>(`select ${coloane.join(', ')}`)).rows[0]);
}

/** Adaugă (fără id) sau modifică un rând. Întoarce id-ul. */
export async function salveazaInNomenclator(
  utilizator: Utilizator,
  tip: TipNomenclator,
  id: string | null,
  date: Record<string, unknown>,
): Promise<string> {
  const { tabel } = DEFINITII[tip];
  if (id) cereId(id);
  const valori = coloane(tip, date);
  const nume = Object.keys(valori);
  try {
    return await cuUtilizator(utilizator, async (db) => {
      const { rows } = id
        ? await db.query(
            `update ${tabel} set ${nume.map((c, i) => `${c} = $${i + 2}`).join(', ')} where id = $1 returning id`,
            [id, ...Object.values(valori)],
          )
        : await db.query(
            `insert into ${tabel} (user_id, ${nume.join(', ')})
             values (app_uid(), ${nume.map((_, i) => `$${i + 1}`).join(', ')}) returning id`,
            Object.values(valori),
          );
      if (!rows.length) throw new EroareValidare('Rândul nu mai există.');
      return rows[0].id as string;
    });
  } catch (e) {
    if (esteDuplicat(e)) throw new EroareValidare(MESAJ_DUPLICAT);
    throw e;
  }
}

/** Arhivează sau readuce un rând. Nimic nu se șterge. */
export async function arhiveazaInNomenclator(utilizator: Utilizator, tip: TipNomenclator, id: string, arhivat: boolean) {
  const { tabel, arhivabil } = DEFINITII[tip];
  if (!arhivabil) throw new EroareValidare('Prescurtările nu se arhivează; se șterg.');
  cereId(id);
  await cuUtilizator(utilizator, (db) => db.query(`update ${tabel} set arhivat = $2 where id = $1`, [id, arhivat]));
}

/** Prescurtările sunt singurul nomenclator fără istoric de păstrat, deci se pot șterge. */
export async function stergePrescurtare(utilizator: Utilizator, id: string) {
  cereId(id);
  await cuUtilizator(utilizator, (db) => db.query('delete from prescurtari where id = $1', [id]));
}
