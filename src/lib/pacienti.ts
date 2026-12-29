import type { PoolClient } from 'pg';
import { cuUtilizator, type Utilizator } from './db';
import { cereId, cereLungime, EroareValidare } from './erori';

export type PacientGasit = { id: string; nume: string; an_nastere: number | null; examinari: number; ultima: string | null };
export type DatePacient = { id?: string | null; nume: string; an?: number | null };

/** Caută printre pacienții contului după o bucată de nume. Cei cu examinări recente apar primii. */
export async function cautaPacienti(utilizator: Utilizator, fragment: string): Promise<PacientGasit[]> {
  const f = fragment.trim();
  if (f.length < 2) return [];
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query<PacientGasit>(
      `select p.id, p.nume, p.an_nastere,
              (select count(*) from rezultate r where r.pacient_id = p.id and not r.arhivat)::int as examinari,
              (select max(r.data_examinarii)::text from rezultate r where r.pacient_id = p.id and not r.arhivat) as ultima
       from pacienti p
       where position(lower($1) in lower(p.nume)) > 0
       order by (lower(p.nume) like lower($1) || '%') desc, ultima desc nulls last, lower(p.nume)
       limit 8`,
      [f],
    );
    return rows;
  });
}

export function anValid(an: unknown): number | null {
  if (an == null || an === '') return null;
  const n = Number(an);
  if (!Number.isInteger(n) || n < 1900 || n > new Date().getFullYear()) throw new EroareValidare('Anul nașterii nu pare corect.');
  return n;
}

/**
 * Pacientul unui rezultat, în tranzacția dată: cel ales din listă, cel cu exact același nume (și an, dacă e dat), sau unul nou.
 * Doi pacienți cu același nume și fără an nu se pot deosebi, deci se refolosește cel existent.
 */
export async function pacientPentru(db: PoolClient, date: DatePacient): Promise<string> {
  const an = anValid(date.an);
  if (date.id) {
    cereId(date.id, 'Pacientul ales nu mai există.');
    const { rows } = await db.query('select id from pacienti where id = $1', [date.id]);
    if (!rows.length) throw new EroareValidare('Pacientul ales nu mai există.');
    if (an !== null) await db.query('update pacienti set an_nastere = $2 where id = $1 and an_nastere is distinct from $2', [date.id, an]);
    return rows[0].id;
  }
  const nume = date.nume.trim().replace(/\s+/g, ' ');
  if (!nume) throw new EroareValidare('Scrie numele pacientului.');
  cereLungime(nume, 200, 'Numele pacientului');
  const { rows } = await db.query(
    `select id from pacienti where lower(nume) = lower($1) and ($2::int is null or an_nastere is null or an_nastere = $2)
     order by (an_nastere is not distinct from $2) desc, creat_la limit 1`,
    [nume, an],
  );
  if (rows.length) {
    if (an !== null) await db.query('update pacienti set an_nastere = $2 where id = $1 and an_nastere is null', [rows[0].id, an]);
    return rows[0].id;
  }
  return (await db.query('insert into pacienti (user_id, nume, an_nastere) values (app_uid(), $1, $2) returning id', [nume, an])).rows[0].id;
}
