// Operații pe baza de date care se fac cu rolul proprietar. Nu se rulează niciodată din aplicație.
//
//   node scripts/db.mjs init            schema (dacă baza e goală) + migrări + parolele rolurilor
//   node scripts/db.mjs migrari         aplică migrările noi din db/migrari/
//   node scripts/db.mjs test-izolare    rulează db/test_izolare.sql
//   node scripts/db.mjs superadmin <email>   face superadmin un cont deja înregistrat
//
// Variabile: DATABASE_URL_OWNER (conexiune directă, rol proprietar),
//            DATABASE_URL (iuvo_app) și DATABASE_URL_AUTH (iuvo_auth), din care se iau parolele rolurilor.

import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';

const radacina = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const citeste = (...p) => readFile(path.join(radacina, ...p), 'utf8');

function cere(nume) {
  const v = process.env[nume];
  if (!v) throw new Error(`Lipsește variabila ${nume} (vezi .env.example).`);
  return v;
}

async function ruleazaSchema(db) {
  const { rows } = await db.query("select to_regclass('public.utilizatori') as t");
  if (rows[0].t) return;
  await db.query(await citeste('db', 'schema.sql'));
  console.log('Schema de bază a fost încărcată.');
}

async function ruleazaMigrari(db) {
  await db.query(`create table if not exists migrari_aplicate (
    nume text primary key, aplicata_la timestamptz not null default now())`);
  const aplicate = new Set((await db.query('select nume from migrari_aplicate')).rows.map((r) => r.nume));
  const fisiere = (await readdir(path.join(radacina, 'db', 'migrari'))).filter((f) => f.endsWith('.sql')).sort();
  for (const f of fisiere) {
    if (aplicate.has(f)) continue;
    await db.query('begin');
    try {
      await db.query(await citeste('db', 'migrari', f));
      await db.query('insert into migrari_aplicate (nume) values ($1)', [f]);
      await db.query('commit');
    } catch (e) {
      await db.query('rollback');
      throw new Error(`Migrarea ${f} a eșuat: ${e.message}`);
    }
    console.log(`Migrare aplicată: ${f}`);
  }
}

// Rolurile sunt create fără drept de conectare; aici primesc parola din adresele de conexiune ale aplicației.
async function seteazaParole(db) {
  for (const [rol, variabila] of [['iuvo_app', 'DATABASE_URL'], ['iuvo_auth', 'DATABASE_URL_AUTH']]) {
    const url = new URL(cere(variabila));
    if (decodeURIComponent(url.username) !== rol) {
      throw new Error(`${variabila} trebuie să se conecteze cu rolul ${rol}, nu cu „${url.username}”.`);
    }
    const { rows } = await db.query("select format('alter role %I login password %L', $1::text, $2::text) as sql", [
      rol,
      decodeURIComponent(url.password),
    ]);
    await db.query(rows[0].sql);
    console.log(`Rolul ${rol} se poate conecta.`);
  }
}

async function testIzolare(db) {
  // Fișierul e scris pentru psql; liniile care încep cu „\” sunt comenzi psql și se sar.
  const sql = (await citeste('db', 'test_izolare.sql')).replace(/^\\.*$/gm, '');
  await db.query(sql);
  console.log('Testul de izolare a trecut.');
}

// Contul se creează prin înregistrarea obișnuită; doar proprietarul bazei îl poate face superadmin.
// Politicile sunt forțate și pentru proprietar, deci se ridică pe durata tranzacției (ca în test_izolare.sql).
async function faSuperadmin(db, email) {
  if (!email) throw new Error('Folosire: npm run superadmin -- <email>');
  await db.query('begin');
  try {
    await db.query('alter table utilizatori no force row level security');
    const { rowCount } = await db.query(
      `update utilizatori set rol = 'superadmin', stare = 'aprobat', aprobat_la = now() where email = $1`,
      [email],
    );
    if (rowCount !== 1) throw new Error(`Nu există niciun cont cu emailul ${email}. Înregistrează-l întâi din aplicație.`);
    await db.query('alter table utilizatori force row level security');
    await db.query('commit');
  } catch (e) {
    await db.query('rollback');
    throw e;
  }
  console.log(`${email} este acum superadmin aprobat.`);
}

const [comanda, argument] = process.argv.slice(2);
const db = new pg.Client({ connectionString: cere('DATABASE_URL_OWNER') });
try {
  await db.connect();
  if (comanda === 'init') {
    await ruleazaSchema(db);
    await ruleazaMigrari(db);
    await seteazaParole(db);
  } else if (comanda === 'migrari') await ruleazaMigrari(db);
  else if (comanda === 'test-izolare') await testIzolare(db);
  else if (comanda === 'superadmin') await faSuperadmin(db, argument);
  else throw new Error('Comandă necunoscută. Vezi începutul fișierului scripts/db.mjs.');
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
