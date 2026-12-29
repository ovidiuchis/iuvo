import { cuUtilizator, type Utilizator } from './db';
import { EroareValidare } from './erori';
import { esteUuid } from './rezultate';
import { citesteDimensiuni, type Dimensiuni } from './text-rezultat';

export type RandMasuratoare = {
  /** Gol când rândul vine doar din examinarea anterioară și așteaptă valoarea de acum. */
  id: string | null;
  eticheta: string;
  actual: Dimensiuni | null;
  anterior: Dimensiuni | null;
  anterior_data: string | null;
};

/**
 * Măsurătorile unui rezultat, fiecare cu valoarea anterioară: ultima măsurătoare cu aceeași etichetă
 * a aceluiași pacient. Etichetele măsurate data trecută și încă necompletate apar ca rânduri de completat.
 */
export async function listeazaMasuratori(utilizator: Utilizator, rezultatId: string): Promise<RandMasuratoare[]> {
  if (!esteUuid(rezultatId)) return [];
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query(
      `with eu as (select id, pacient_id from rezultate where id = $1),
       actuale as (select m.id, m.eticheta, m.d1::float8 as d1, m.d2::float8 as d2, m.d3::float8 as d3 from masuratori m where m.rezultat_id = $1),
       anterioare as (
         select distinct on (lower(m.eticheta)) m.eticheta, m.d1::float8 as d1, m.d2::float8 as d2, m.d3::float8 as d3, r.data_examinarii::text as data
         from masuratori m join rezultate r on r.id = m.rezultat_id join eu on r.pacient_id = eu.pacient_id and r.id <> eu.id
         where not r.arhivat and r.stare <> 'ciorna'
         order by lower(m.eticheta), r.data_examinarii desc, r.creat_la desc)
       select a.id, coalesce(a.eticheta, p.eticheta) as eticheta, a.d1, a.d2, a.d3, p.d1 as p1, p.d2 as p2, p.d3 as p3, p.data
       from actuale a full join anterioare p on lower(p.eticheta) = lower(a.eticheta)
       order by lower(coalesce(a.eticheta, p.eticheta))`,
      [rezultatId],
    );
    return rows.map((r) => ({
      id: r.id,
      eticheta: r.eticheta,
      actual: r.d1 == null ? null : { d1: r.d1, d2: r.d2, d3: r.d3 },
      anterior: r.p1 == null ? null : { d1: r.p1, d2: r.p2, d3: r.p3 },
      anterior_data: r.data,
    }));
  });
}

/** Adaugă sau schimbă măsurătoarea cu eticheta dată. Doar cât rezultatul e ciornă. */
export async function salveazaMasuratoare(utilizator: Utilizator, rezultatId: string, eticheta: string, valoare: string) {
  const nume = eticheta.trim().replace(/\s+/g, ' ');
  if (!nume) throw new EroareValidare('Scrie eticheta leziunii.');
  if (nume.length > 100) throw new EroareValidare('Eticheta e prea lungă (cel mult 100 de caractere).');
  const d = citesteDimensiuni(valoare);
  if (!d) throw new EroareValidare('Scrie una până la trei dimensiuni, de exemplu 12/8/5.');
  if (!esteUuid(rezultatId)) throw new EroareValidare('Rezultatul nu există.');
  await cuUtilizator(utilizator, async (db) => {
    const ciorna = await db.query(`select 1 from rezultate where id = $1 and stare = 'ciorna'`, [rezultatId]);
    if (!ciorna.rowCount) throw new EroareValidare('Măsurătorile se schimbă doar cât rezultatul e ciornă.');
    const schimbat = await db.query(
      'update masuratori set eticheta = $2, d1 = $3, d2 = $4, d3 = $5 where rezultat_id = $1 and lower(eticheta) = lower($2)',
      [rezultatId, nume, d.d1, d.d2, d.d3],
    );
    if (!schimbat.rowCount) {
      await db.query('insert into masuratori (user_id, rezultat_id, eticheta, d1, d2, d3) values (app_uid(), $1, $2, $3, $4, $5)', [rezultatId, nume, d.d1, d.d2, d.d3]);
    }
  });
}

export async function stergeMasuratoare(utilizator: Utilizator, id: string) {
  if (!esteUuid(id)) return;
  await cuUtilizator(utilizator, (db) =>
    db.query(`delete from masuratori m using rezultate r where m.id = $1 and r.id = m.rezultat_id and r.stare = 'ciorna'`, [id]),
  );
}
