import { Pool, type PoolClient } from 'pg';

export type Rol = 'superadmin' | 'medic';
export type Stare = 'in_asteptare' | 'aprobat' | 'blocat';

export type Utilizator = {
  id: string;
  email: string;
  nume: string;
  rol: Rol;
  stare: Stare;
};

// Un singur pool pe proces, păstrat și la reîncărcările din dezvoltare.
const global = globalThis as { __iuvoPool?: Pool };
// Pe funcții fără server persistent, fiecare instanță are pool-ul ei: mic, cu conexiunile nefolosite închise repede
// (în spate e pooler-ul Neon) și cu termen la conectare, ca o bază indisponibilă să dea eroare, nu așteptare.
const pool = (global.__iuvoPool ??= new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000,
}));

export class ContNeaprobat extends Error {
  constructor() {
    super('Contul nu este aprobat.');
  }
}

/**
 * Singura cale a aplicației către datele unui cont.
 *
 * Deschide o tranzacție cu rolul iuvo_app și setează utilizatorul curent local tranzacției
 * (conexiunile trec printr-un pooler, deci niciodată la nivel de sesiune). Izolarea o fac
 * politicile din baza de date; aici se refuză doar conturile care nu sunt aprobate.
 */
export async function cuUtilizator<T>(utilizator: Utilizator, lucru: (db: PoolClient) => Promise<T>): Promise<T> {
  if (utilizator.stare !== 'aprobat') throw new ContNeaprobat();
  const db = await pool.connect();
  try {
    await db.query('begin');
    await db.query("select set_config('app.user_id', $1, true)", [utilizator.id]);
    const rezultat = await lucru(db);
    await db.query('commit');
    return rezultat;
  } catch (e) {
    await db.query('rollback').catch(() => {});
    throw e;
  } finally {
    db.release();
  }
}

export async function inchidePool() {
  await pool.end();
  delete global.__iuvoPool;
}
