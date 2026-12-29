// Jurnalul de acces (audit_log): cine a făcut ce și când. Se scriu doar tipul evenimentului și id-uri,
// niciodată nume de pacienți sau text de rezultat. O scriere eșuată în jurnal nu oprește acțiunea jurnalizată.
import type { PoolClient } from 'pg';
import { cuUtilizator, type Utilizator } from './db';

const esteUuid = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export type Eveniment = 'rezultat.finalizat' | 'rezultat.deschis' | 'rezultat.copiat' | 'ciorna.stearsa';

/** În interiorul unei tranzacții deja deschise: un punct de salvare ține eroarea jurnalului departe de restul. */
export async function noteaza(db: PoolClient, actiune: Eveniment, rezultatId: string) {
  try {
    await db.query('savepoint jurnal');
    await db.query('insert into audit_log (user_id, actiune, tinta) values (app_uid(), $1, $2)', [actiune, `rezultate:${rezultatId}`]);
    await db.query('release savepoint jurnal');
  } catch (e) {
    await db.query('rollback to savepoint jurnal').catch(() => {});
    console.error('Jurnal: evenimentul nu s-a scris.', actiune, (e as Error).message);
  }
}

/** De sine stătător, pentru citiri (deschidere, copiere). Se scrie doar dacă rezultatul e al contului. */
export async function noteazaAcces(utilizator: Utilizator, actiune: 'rezultat.deschis' | 'rezultat.copiat', rezultatId: string) {
  if (!esteUuid(rezultatId)) return;
  try {
    await cuUtilizator(utilizator, (db) =>
      db.query(
        `insert into audit_log (user_id, actiune, tinta) select app_uid(), $1, 'rezultate:' || r.id from rezultate r where r.id = $2`,
        [actiune, rezultatId],
      ),
    );
  } catch (e) {
    console.error('Jurnal: evenimentul nu s-a scris.', actiune, (e as Error).message);
  }
}
