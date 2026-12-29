// Importă date/cazuri.json (produs de scripts/extrage_cazuri.py) în contul unui medic: pacienți, rezultate,
// revizii și diferențele lor (docs/SPEC.md, 3.3).
//
//   node --env-file-if-exists=.env.local scripts/importa_cazuri.mjs <email-cont> [--aplica] [--fisier date/cazuri.json]
//
// Fără --aplica face doar o simulare: rulează toate inserările, arată câte ar intra și anulează tranzacția.
// Inserează ca iuvo_app, cu utilizatorul curent setat pe tranzacție, deci trece prin aceleași politici ca aplicația.
// E idempotent: un caz e recunoscut după pacient, data examinării, data interpretării, modalitate și titlu.
// Fișierul de intrare conține nume de pacienți și texte reale și stă în date/, în afara repository-ului.
// Scriptul tipărește doar numărători; la eroare arată indicele cazului și codul erorii, nu conținutul.

import { readFile } from 'node:fs/promises';
import pg from 'pg';

const argumente = process.argv.slice(2);
const aplica = argumente.includes('--aplica');
const iFisier = argumente.indexOf('--fisier');
const fisier = iFisier >= 0 ? argumente[iFisier + 1] : 'date/cazuri.json';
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

const unul = async (db, sql, parametri) => (await db.query(sql, parametri)).rows[0]?.id ?? null;

async function importaCaz(db, c, n) {
  const adauga = (cheie, cat = 1) => (n[cheie] = (n[cheie] ?? 0) + cat);

  let pacientId = await unul(
    db,
    `select id from pacienti where lower(regexp_replace(btrim(nume), '\\s+', ' ', 'g')) = lower($1) order by creat_la, id limit 1`,
    [c.pacient],
  );
  if (pacientId) {
    const exista = await unul(
      db,
      `select id from rezultate
       where pacient_id = $1 and data_examinarii = $2 and data_interpretarii = $3 and modalitate = $4 and lower(titlu) = lower($5)`,
      [pacientId, c.data_examinarii, c.data_interpretarii, c.modalitate, c.titlu],
    );
    if (exista) return adauga('deja existente');
  } else {
    pacientId = await unul(db, 'insert into pacienti (user_id, nume) values (app_uid(), $1) returning id', [c.pacient]);
    adauga('pacienti');
  }

  const spitalId = await unul(db, 'select id from spitale where nume = $1', [c.spital]);
  const medicId = await unul(db, 'select id from medici_coordonatori where nume = $1', [c.medic]);
  // Regiunea se trece doar dacă există în nomenclatorul contului pentru aceeași modalitate.
  const regiune =
    (await db.query('select nume from regiuni where modalitate = $1 and lower(nume) = lower($2)', [c.modalitate, c.regiune ?? ''])).rows[0]?.nume ?? null;
  // Șablonul se leagă doar când un singur șablon are exact acest titlu; altfel legătura rămâne goală.
  const sabloane = (
    await db.query(
      `select s.id, (select v.id from sabloane_versiuni v where v.sablon_id = s.id order by v.numar desc limit 1) as versiune
       from sabloane s
       where s.modalitate = $1 and upper(regexp_replace(btrim(s.titlu), '\\s+', ' ', 'g')) = upper($2)`,
      [c.modalitate, c.titlu],
    )
  ).rows;
  const versiuneId = sabloane.length === 1 ? sabloane[0].versiune : null;
  if (!spitalId) adauga('fara spital');
  if (!medicId) adauga('fara medic coordonator');
  if (!regiune) adauga('fara regiune');
  if (!versiuneId) adauga(sabloane.length > 1 ? 'fara sablon (mai multe cu acelasi titlu)' : 'fara sablon (niciunul cu acest titlu)');

  // Ora nu se cunoaște: se pune ziua interpretării, iar minutele păstrează ordinea din fișier (numărul din zi, unde e scris).
  const ordine = /^\d+$/.test(c.numar_in_zi ?? '') ? Math.min(Number(c.numar_in_zi), 400) : 400 + Math.min(c.ordine_in_fisier, 400);
  const rezultatId = await unul(
    db,
    `insert into rezultate (user_id, pacient_id, spital_id, medic_coordonator_id, sablon_versiune_id, modalitate, regiune, contrast,
                            titlu, data_examinarii, data_interpretarii, diagnostic_trimitere, text_final, stare,
                            finalizat_la, verificat_la, notita, sursa, creat_la)
     select app_uid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, t.la, case when $13 = 'verificat' then t.la end, $14, 'import', t.la
     from (select $10::date + interval '8 hours' + $15 * interval '1 minute' as la) t
     returning id`,
    [
      pacientId, spitalId, medicId, versiuneId, c.modalitate, regiune, c.contrast, c.titlu, c.data_examinarii, c.data_interpretarii,
      c.diagnostic_trimitere, c.text_final, c.revizie ? 'verificat' : 'finalizat', c.notita, ordine,
    ],
  );
  adauga('rezultate');

  if (!c.revizie) return;
  const revizieId = await unul(
    db,
    `insert into rezultate_revizii (user_id, rezultat_id, numar, text, sursa, fisier_nume)
     values (app_uid(), $1, 1, $2, 'import', $3) returning id`,
    [rezultatId, c.revizie.text, c.fisier],
  );
  adauga('rezultate_revizii');
  for (const [i, d] of c.revizie.diferente.entries()) {
    await db.query(
      `insert into revizii_diferente (user_id, revizie_id, ordine, tip, text_vechi, text_nou) values (app_uid(), $1, $2, $3, $4, $5)`,
      [revizieId, i + 1, d.tip, d.text_vechi, d.text_nou],
    );
    adauga('revizii_diferente');
  }
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL_OWNER });
try {
  if (!email) throw new Error('Folosire: node scripts/importa_cazuri.mjs <email-cont> [--aplica] [--fisier cale]');
  if (!process.env.DATABASE_URL_OWNER) throw new Error('Lipsește variabila DATABASE_URL_OWNER (vezi .env.example).');
  const { cazuri } = JSON.parse(await readFile(fisier, 'utf8'));
  await db.connect();

  const cont = await idulContului(db);
  if (!cont) throw new Error(`Nu există niciun cont cu emailul ${email}.`);
  if (cont.stare !== 'aprobat') console.log(`Atenție: contul este „${cont.stare}”, nu aprobat.`);

  await db.query('begin');
  try {
    await db.query('set local role iuvo_app');
    await db.query("select set_config('app.user_id', $1, true)", [cont.id]);
    const numar = { pacienti: 0, rezultate: 0, rezultate_revizii: 0, revizii_diferente: 0 };
    for (const [i, caz] of cazuri.entries()) {
      try {
        await importaCaz(db, caz, numar);
      } catch (e) {
        // Mesajul bazei de date poate cita valori din rând: se arată doar unde și ce fel de eroare.
        throw new Error(`Cazul cu indicele ${i} nu a putut fi importat (cod ${e.code ?? 'necunoscut'}, constrângere ${e.constraint ?? '-'}). Nimic nu s-a scris.`);
      }
    }
    await db.query(aplica ? 'commit' : 'rollback');
    console.log(aplica ? `Importat în contul ${email}, din ${cazuri.length} cazuri:` : `Simulare pentru contul ${email}, ${cazuri.length} cazuri (nimic nu s-a scris). Ar intra:`);
    for (const [cheie, n] of Object.entries(numar)) console.log(`  ${cheie}: ${n}`);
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
