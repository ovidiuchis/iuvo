import { cuUtilizator, type Utilizator } from './db';
import { cereId, EroareValidare } from './erori';

/** „Azi” pentru medic, nu pentru server: ziua din România. */
export const AZI = `(now() at time zone 'Europe/Bucharest')::date`;

export type Nume = { id: string; nume: string };
export type SesiuneaZilei = { spital: Nume | null; medic: Nume | null; azi: number };

/** Sesiunea zilei: spitalul și medicul coordonator curent, plus câte rezultate au data interpretării azi. */
export async function citesteSesiunea(utilizator: Utilizator): Promise<SesiuneaZilei> {
  return cuUtilizator(utilizator, async (db) => {
    const { rows } = await db.query(
      `select s.spital_curent_id, sp.nume as spital, s.medic_curent_id, m.nume as medic,
              (select count(*) from rezultate r where r.data_interpretarii = ${AZI} and not r.arhivat)::int as azi
       from (select app_uid() as id) eu
       left join setari_user s on s.user_id = eu.id
       left join spitale sp on sp.id = s.spital_curent_id and not sp.arhivat
       left join medici_coordonatori m on m.id = s.medic_curent_id and not m.arhivat`,
    );
    const r = rows[0];
    return {
      spital: r.spital ? { id: r.spital_curent_id, nume: r.spital } : null,
      medic: r.medic ? { id: r.medic_curent_id, nume: r.medic } : null,
      azi: r.azi,
    };
  });
}

/** Din ce se alege sesiunea: spitalele și medicii nearhivați. */
export async function optiuniSesiune(utilizator: Utilizator): Promise<{ spitale: Nume[]; medici: Nume[] }> {
  return cuUtilizator(utilizator, async (db) => ({
    spitale: (await db.query<Nume>('select id, nume from spitale where not arhivat order by lower(nume)')).rows,
    medici: (await db.query<Nume>('select id, nume from medici_coordonatori where not arhivat order by lower(nume)')).rows,
  }));
}

export async function seteazaSesiunea(utilizator: Utilizator, spitalId: string, medicId: string) {
  if (!spitalId) throw new EroareValidare('Alege spitalul.');
  if (!medicId) throw new EroareValidare('Alege medicul coordonator.');
  cereId(spitalId, 'Spitalul sau medicul ales nu mai există în listele tale.');
  cereId(medicId, 'Spitalul sau medicul ales nu mai există în listele tale.');
  await cuUtilizator(utilizator, async (db) => {
    // Politicile lasă vizibile doar rândurile contului: un id străin nu se găsește și nu se salvează.
    const { rows } = await db.query(
      `select (select count(*) from spitale where id = $1 and not arhivat)::int as s,
              (select count(*) from medici_coordonatori where id = $2 and not arhivat)::int as m`,
      [spitalId, medicId],
    );
    if (!rows[0].s || !rows[0].m) throw new EroareValidare('Spitalul sau medicul ales nu mai există în listele tale.');
    await db.query(
      `insert into setari_user (user_id, spital_curent_id, medic_curent_id) values (app_uid(), $1, $2)
       on conflict (user_id) do update set spital_curent_id = $1, medic_curent_id = $2`,
      [spitalId, medicId],
    );
  });
}
