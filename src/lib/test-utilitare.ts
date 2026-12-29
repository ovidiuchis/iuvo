// Ajutoare pentru testele de integrare. Conturile sunt inventate, pe domeniul rezervat .invalid,
// și se șterg la final cu rolul proprietar, împreună cu tot ce au creat.
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { auth, inchidePoolAuth, utilizatorDinAntete } from './auth';
import { inchidePool, type Utilizator } from './db';

const PAROLA = 'parola-de-test-lunga';
const BAZA = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000';

// În ordinea în care se pot șterge fără să se calce cheile străine.
const TABELE = [
  'revizii_diferente', 'rezultate_revizii', 'masuratori', 'rezultate', 'pacienti', 'sabloane_referinte', 'sabloane_versiuni',
  'sabloane', 'referinte', 'setari_user', 'regiuni', 'spitale', 'medici_coordonatori', 'categorii_patologie',
  'prescurtari', 'fragmente', 'etichete_diferente', 'audit_log', 'sesiuni', 'conturi_autentificare',
];

export function mediuDeTest() {
  // A doua pază, pe lângă cea din vitest.config.mts: curățarea folosește rolul proprietar.
  if (process.env.IUVO_BAZA_DE_TEST !== 'da') throw new Error('mediuDeTest() rulează doar pe baza de test (.env.test).');
  const serie = randomUUID().slice(0, 8);
  const proprietar = new Client({ connectionString: process.env.DATABASE_URL_OWNER });

  /** Rulează SQL cu rolul proprietar, cu politicile ridicate doar pe durata tranzacției. */
  async function caProprietar(tabele: string[], sql: string, parametri: unknown[] = []) {
    await proprietar.query('begin');
    try {
      for (const t of tabele) await proprietar.query(`alter table ${t} no force row level security`);
      const r = parametri.length ? await proprietar.query(sql, parametri) : await proprietar.query(sql);
      for (const t of tabele) await proprietar.query(`alter table ${t} force row level security`);
      await proprietar.query('commit');
      return r;
    } catch (e) {
      await proprietar.query('rollback');
      throw e;
    }
  }

  /** Înregistrează un cont prin adresa publică, ca din browser. */
  async function inregistreaza(nume: string, extra: Record<string, unknown> = {}) {
    const email = `${nume}-${serie}@test.invalid`;
    const raspuns = await auth.handler(
      new Request(`${BAZA}/api/auth/sign-up/email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: BAZA },
        body: JSON.stringify({ name: `Medic ${nume}`, email, password: PAROLA, ...extra }),
      }),
    );
    const cookie = raspuns.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    return { email, raspuns, antete: new Headers({ cookie }) };
  }

  async function utilizator(antete: Headers): Promise<Utilizator> {
    const u = await utilizatorDinAntete(antete);
    if (!u) throw new Error('fără sesiune');
    return u;
  }

  /** Un cont de medic deja aprobat, gata de lucru. */
  async function medicAprobat(nume: string): Promise<Utilizator> {
    const cont = await inregistreaza(nume);
    await caProprietar(['utilizatori'], `update utilizatori set stare = 'aprobat' where email = $1`, [cont.email]);
    return utilizator(cont.antete);
  }

  async function porneste() {
    await proprietar.connect();
  }

  async function curata() {
    const aleMele = `(select id from utilizatori where email like '%-${serie}@test.invalid')`;
    await caProprietar(
      ['utilizatori', ...TABELE],
      [
        ...TABELE.map((t) => `delete from ${t} where user_id in ${aleMele}`),
        `update utilizatori set aprobat_de = null where aprobat_de in ${aleMele}`,
        `delete from utilizatori where email like '%-${serie}@test.invalid'`,
      ].join(';\n'),
    );
    await proprietar.end();
    await inchidePool();
    await inchidePoolAuth();
  }

  return { serie, caProprietar, inregistreaza, utilizator, medicAprobat, porneste, curata };
}
