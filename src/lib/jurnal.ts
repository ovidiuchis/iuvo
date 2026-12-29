// Jurnalul de acces (audit_log): cine a făcut ce și când. Se scriu doar tipul evenimentului și id-uri,
// niciodată nume de pacienți sau text de rezultat. O scriere eșuată în jurnal nu oprește acțiunea jurnalizată.
import type { PoolClient } from 'pg';
import { cuUtilizator, type Utilizator } from './db';
import { GRUPE_JURNAL, type GrupaJurnal } from './domeniu';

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

// ---- Citirea jurnalului de către superadmin ----

export type FiltreJurnal = {
  /** Id-ul unui cont sau `fara` pentru încercările cu un email necunoscut. */
  cont?: string;
  grupa?: string;
  /** Perioada, în zile ale României, capete incluse. */
  de_la?: string;
  pana_la?: string;
  /** Adresa IP sau începutul ei. */
  ip?: string;
};

export type RandJurnal = {
  id: string;
  /** Data și ora României, gata de afișat. */
  la: string;
  user_id: string | null;
  cont: string | null;
  email: string | null;
  actiune: string;
  tinta: string | null;
  /** Numele contului aprobat sau blocat, când ținta e un cont. */
  cont_tinta: string | null;
  detalii: Record<string, number> | null;
  adresa_ip: string | null;
  agent: string | null;
};

export type RezumatJurnal = { esuate: number; adrese: number };

export const PAGINA_JURNAL = 50;
export const LUNI_PASTRARE = 12;

const DATA = /^\d{4}-\d{2}-\d{2}$/;
const data = (s?: string) => (s && DATA.test(s) && !Number.isNaN(Date.parse(s)) ? s : null);

// Verificarea din cod dă un mesaj clar; cea care contează e politica `jurnal_superadmin` din baza de date.
function cereSuperadmin(utilizator: Utilizator) {
  if (utilizator.rol !== 'superadmin') throw new Error('Doar superadminul citește jurnalul.');
}

/**
 * O pagină din jurnalul tuturor conturilor, cele mai noi întâi, plus numărul total al celor care se potrivesc.
 * Nu face nicio legătură cu tabelele de date: un rezultat rămâne un id. Filtrele nevalide se ignoră.
 */
export async function listeazaJurnal(admin: Utilizator, f: FiltreJurnal = {}, deLa = 0): Promise<{ randuri: RandJurnal[]; total: number }> {
  cereSuperadmin(admin);
  const ip = (f.ip ?? '').trim().slice(0, 45);
  const parametri = [
    esteUuid(f.cont) ? f.cont : null,
    f.cont === 'fara',
    f.grupa && f.grupa in GRUPE_JURNAL ? [...GRUPE_JURNAL[f.grupa as GrupaJurnal]] : null,
    data(f.de_la),
    data(f.pana_la),
    ip || null,
  ];
  const conditii = `($1::uuid is null or j.user_id = $1)
     and (not $2::boolean or j.user_id is null)
     and ($3::text[] is null or j.actiune = any($3))
     and ($4::date is null or j.la >= ($4::date::timestamp at time zone 'Europe/Bucharest'))
     and ($5::date is null or j.la < (($5::date + 1)::timestamp at time zone 'Europe/Bucharest'))
     and ($6::text is null or starts_with(j.adresa_ip, $6))`;
  return cuUtilizator(admin, async (db) => {
    const { rows } = await db.query<RandJurnal>(
      `select j.id::text as id, to_char(j.la at time zone 'Europe/Bucharest', 'DD.MM.YYYY HH24:MI:SS') as la,
              j.user_id, u.nume as cont, u.email::text as email, j.actiune, j.tinta, t.nume as cont_tinta,
              j.detalii, j.adresa_ip, j.agent
       from audit_log j
       left join utilizatori u on u.id = j.user_id
       left join utilizatori t on j.tinta = 'utilizatori:' || t.id::text
       where ${conditii}
       order by j.la desc, j.id desc
       limit ${PAGINA_JURNAL} offset $7`,
      [...parametri, Math.max(0, Math.floor(Number(deLa) || 0))],
    );
    const total = await db.query(`select count(*)::int as n from audit_log j where ${conditii}`, parametri);
    return { randuri: rows, total: total.rows[0].n };
  });
}

/** Autentificările eșuate din ultimele 24 de ore și de la câte adrese au venit. */
export async function rezumatJurnal(admin: Utilizator): Promise<RezumatJurnal> {
  cereSuperadmin(admin);
  return cuUtilizator(admin, async (db) => {
    const { rows } = await db.query<RezumatJurnal>(
      `select count(*)::int as esuate, count(distinct adresa_ip)::int as adrese
       from audit_log where actiune = 'autentificare.esuata' and la > now() - interval '24 hours'`,
    );
    return rows[0];
  });
}

/**
 * Șterge intrările mai vechi de 12 luni (adresele IP sunt date personale). Se cheamă la deschiderea paginii de jurnal.
 * Termenul e impus de politica `jurnal_curatare`: nici superadminul nu poate șterge ceva mai nou.
 */
export async function curataJurnalul(admin: Utilizator): Promise<number> {
  cereSuperadmin(admin);
  return cuUtilizator(admin, async (db) => (await db.query(`delete from audit_log where la < now() - interval '${LUNI_PASTRARE} months'`)).rowCount ?? 0);
}
