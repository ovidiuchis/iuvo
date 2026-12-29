// Importă date/extras.json (produs de scripts/extrage_materiale.py) în contul unui medic.
//
//   node --env-file-if-exists=.env.local scripts/importa_extras.mjs <email-cont> [--aplica] [--fisier date/extras.json]
//
// Fără --aplica face doar o simulare: rulează toate inserările, arată câte ar intra și anulează tranzacția.
// Se conectează cu rolul proprietar, dar inserează ca iuvo_app, cu utilizatorul curent setat pe tranzacție,
// deci trece prin aceleași politici ca aplicația. E idempotent: ce există deja nu se dublează.
// Fișierul de intrare conține texte reale și stă în date/, în afara repository-ului.

import { readFile } from 'node:fs/promises';
import pg from 'pg';

const argumente = process.argv.slice(2);
const aplica = argumente.includes('--aplica');
const iFisier = argumente.indexOf('--fisier');
const fisier = iFisier >= 0 ? argumente[iFisier + 1] : 'date/extras.json';
const email = argumente.find((a, i) => !a.startsWith('--') && (iFisier < 0 || i !== iFisier + 1));

async function idulContului(db) {
  // Contul se citește cu rolul de autentificare, într-o tranzacție: fără să se ridice politicile forțate de pe tabel
  // (asta ar bloca tabelul pentru cine lucrează în aplicație în același timp).
  await db.query('begin');
  try {
    await db.query('set local role iuvo_auth');
    const { rows } = await db.query('select id, stare from utilizatori where lower(email) = lower($1)', [email]);
    return rows[0];
  } finally {
    await db.query('rollback').catch(() => {});
  }
}

async function importa(db, extras) {
  const numar = {};
  const insereaza = async (tabel, sql, parametri) => {
    const r = await db.query(sql, parametri);
    numar[tabel] = (numar[tabel] ?? 0) + r.rowCount;
    return r;
  };

  for (const s of extras.spitale ?? []) {
    await insereaza('spitale', 'insert into spitale (user_id, nume) values (app_uid(), $1) on conflict do nothing', [s.nume]);
  }
  for (const m of extras.medici_coordonatori ?? []) {
    await insereaza(
      'medici_coordonatori',
      'insert into medici_coordonatori (user_id, nume) values (app_uid(), $1) on conflict do nothing',
      [m.nume],
    );
  }
  for (const r of extras.regiuni ?? []) {
    await insereaza(
      'regiuni',
      'insert into regiuni (user_id, modalitate, nume) values (app_uid(), $1, $2) on conflict do nothing',
      [r.modalitate, r.nume],
    );
  }
  for (const c of extras.categorii_patologie ?? []) {
    await insereaza(
      'categorii_patologie',
      'insert into categorii_patologie (user_id, nume) values (app_uid(), $1) on conflict do nothing',
      [c.nume],
    );
  }
  for (const p of extras.prescurtari_candidate ?? []) {
    await insereaza(
      'prescurtari',
      'insert into prescurtari (user_id, scurt, lung, mod) values (app_uid(), $1, $2, $3) on conflict do nothing',
      [p.scurt, p.lung ?? null, p.mod ?? 'tolereaza'],
    );
  }
  // fragmente nu are cheie unică: se verifică după (tip, text).
  for (const f of extras.fragmente ?? []) {
    await insereaza(
      'fragmente',
      `insert into fragmente (user_id, tip, text, folosiri)
       select app_uid(), $1, $2, $3
       where not exists (select 1 from fragmente where tip = $1 and text = $2)`,
      [f.tip, f.text, f.folosiri ?? 0],
    );
  }
  for (const s of extras.sabloane ?? []) {
    const nou = await insereaza(
      'sabloane',
      `insert into sabloane (user_id, modalitate, regiune_id, contrast, titlu, varianta, etichete)
       values (app_uid(), $1, (select id from regiuni where modalitate = $1 and nume = $2), $3, $4, $5, $6)
       on conflict (user_id, titlu, varianta) do nothing
       returning id`,
      [s.modalitate, s.regiune, s.contrast, s.titlu, s.varianta ?? '', s.etichete ?? []],
    );
    if (!nou.rowCount) continue; // șablonul există deja: nu i se adaugă o versiune
    await insereaza(
      'sabloane_versiuni',
      `insert into sabloane_versiuni (user_id, sablon_id, numar, text_sablon, checklist)
       values (app_uid(), $1, 1, $2, $3::jsonb)`,
      [nou.rows[0].id, s.text_sablon, JSON.stringify(s.checklist ?? [])],
    );
  }
  return numar;
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL_OWNER });
try {
  if (!email) throw new Error('Folosire: node scripts/importa_extras.mjs <email-cont> [--aplica] [--fisier cale]');
  if (!process.env.DATABASE_URL_OWNER) throw new Error('Lipsește variabila DATABASE_URL_OWNER (vezi .env.example).');
  const extras = JSON.parse(await readFile(fisier, 'utf8'));
  await db.connect();

  const cont = await idulContului(db);
  if (!cont) throw new Error(`Nu există niciun cont cu emailul ${email}.`);
  if (cont.stare !== 'aprobat') console.log(`Atenție: contul este „${cont.stare}”, nu aprobat.`);

  await db.query('begin');
  try {
    await db.query('set local role iuvo_app');
    await db.query("select set_config('app.user_id', $1, true)", [cont.id]);
    const numar = await importa(db, extras);
    await db.query(aplica ? 'commit' : 'rollback');
    console.log(aplica ? `Importat în contul ${email}:` : `Simulare pentru contul ${email} (nimic nu s-a scris). Ar intra:`);
    for (const [tabel, n] of Object.entries(numar)) console.log(`  ${tabel}: ${n}`);
    if (!aplica) console.log('Rulează din nou cu --aplica pentru a scrie.');
  } catch (e) {
    await db.query('rollback').catch(() => {});
    throw e;
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  await db.end().catch(() => {});
}
