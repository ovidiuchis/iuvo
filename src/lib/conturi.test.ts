import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auth, inchidePoolAuth, utilizatorDinAntete } from './auth';
import { listeazaConturi, schimbaStareaContului, schimbaTema, setariCuDatePornire, TEME } from './conturi';
import { ContNeaprobat, cuUtilizator, inchidePool, type Utilizator } from './db';

// Conturi inventate, pe domeniul rezervat .invalid; se șterg la final cu rolul proprietar.
const serie = randomUUID().slice(0, 8);
const PAROLA = 'parola-de-test-lunga';
const BAZA = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000';
const proprietar = new Client({ connectionString: process.env.DATABASE_URL_OWNER });

async function caProprietar(tabele: string[], sql: string, parametri: unknown[] = []) {
  await proprietar.query('begin');
  try {
    for (const t of tabele) await proprietar.query(`alter table ${t} no force row level security`);
    const r = await proprietar.query(sql, parametri);
    for (const t of tabele) await proprietar.query(`alter table ${t} force row level security`);
    await proprietar.query('commit');
    return r;
  } catch (e) {
    await proprietar.query('rollback');
    throw e;
  }
}

/** Înregistrează un cont prin adresa publică, ca din browser, și întoarce antetele cu sesiunea lui. */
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

let a: Awaited<ReturnType<typeof inregistreaza>>;
let b: Awaited<ReturnType<typeof inregistreaza>>;
let admin: Awaited<ReturnType<typeof inregistreaza>>;

beforeAll(async () => {
  await proprietar.connect();
  a = await inregistreaza('a');
  b = await inregistreaza('b');
  admin = await inregistreaza('admin');
  await caProprietar(
    ['utilizatori'],
    `update utilizatori set rol = 'superadmin', stare = 'aprobat' where email = $1`,
    [admin.email],
  );
});

afterAll(async () => {
  const aleMele = `(select id from utilizatori where email like '%-${serie}@test.invalid')`;
  await caProprietar(
    ['utilizatori', 'sesiuni', 'conturi_autentificare', 'setari_user', 'etichete_diferente', 'audit_log'],
    `delete from sesiuni where user_id in ${aleMele};
     delete from conturi_autentificare where user_id in ${aleMele};
     delete from setari_user where user_id in ${aleMele};
     delete from etichete_diferente where user_id in ${aleMele};
     delete from audit_log where user_id in ${aleMele};
     update utilizatori set aprobat_de = null where aprobat_de in ${aleMele};
     delete from utilizatori where email like '%-${serie}@test.invalid'`,
  );
  await proprietar.end();
  await inchidePool();
  await inchidePoolAuth();
});

describe('înregistrarea', () => {
  it('creează un cont de medic în așteptare', async () => {
    expect(a.raspuns.status).toBe(200);
    expect(await utilizator(a.antete)).toMatchObject({ email: a.email, rol: 'medic', stare: 'in_asteptare' });
  });

  it('nu lasă cererea să își aleagă rolul sau starea', async () => {
    const c = await inregistreaza('c', { rol: 'superadmin', stare: 'aprobat' });
    const { rows } = await caProprietar(['utilizatori'], 'select rol, stare from utilizatori where email = $1', [
      c.email,
    ]);
    // Fie cererea e respinsă, fie câmpurile sunt ignorate; în niciun caz nu apare un cont cu drepturi.
    for (const r of rows) expect(r).toEqual({ rol: 'medic', stare: 'in_asteptare' });
  });
});

describe('un cont neaprobat', () => {
  it('nu ajunge la date', async () => {
    const u = await utilizator(a.antete);
    await expect(cuUtilizator(u, (db) => db.query('select 1'))).rejects.toBeInstanceOf(ContNeaprobat);
    await expect(setariCuDatePornire(u)).rejects.toBeInstanceOf(ContNeaprobat);
  });

  it('fără sesiune nu există utilizator', async () => {
    expect(await utilizatorDinAntete(new Headers())).toBeNull();
  });
});

describe('aprobarea', () => {
  it('o face doar superadminul și rămâne în jurnal', async () => {
    const [uAdmin, uA] = [await utilizator(admin.antete), await utilizator(a.antete)];
    expect(await schimbaStareaContului(uAdmin, uA.id, 'aprobat')).toBe(true);
    expect(await schimbaStareaContului(uAdmin, uA.id, 'aprobat')).toBe(false);

    expect(await utilizator(a.antete)).toMatchObject({ stare: 'aprobat' });
    const conturi = await listeazaConturi(uAdmin);
    expect(conturi.find((c) => c.id === uA.id)).toMatchObject({ stare: 'aprobat' });
    expect(conturi.some((c) => c.email === b.email)).toBe(true);

    const jurnal = await cuUtilizator(uAdmin, (db) =>
      db.query(`select actiune from audit_log where tinta = $1`, [`utilizatori:${uA.id}`]),
    );
    expect(jurnal.rows).toEqual([{ actiune: 'cont.aprobat' }]);
  });

  it('un medic aprobat nu poate administra conturi, nici ocolind verificarea din cod', async () => {
    const [uA, uB] = [await utilizator(a.antete), await utilizator(b.antete)];
    await expect(listeazaConturi(uA)).rejects.toThrow();
    await expect(schimbaStareaContului(uA, uB.id, 'aprobat')).rejects.toThrow();

    // Direct în baza de date, cu rolul aplicației: vede doar contul propriu și nu își poate schimba rolul.
    const vazute = await cuUtilizator(uA, (db) => db.query('select id from utilizatori'));
    expect(vazute.rows).toEqual([{ id: uA.id }]);
    const altul = await cuUtilizator(uA, (db) =>
      db.query(`update utilizatori set stare = 'aprobat' where id = $1`, [uB.id]),
    );
    expect(altul.rowCount).toBe(0);
    await expect(
      cuUtilizator(uA, (db) => db.query(`update utilizatori set rol = 'superadmin' where id = app_uid()`)),
    ).rejects.toThrow(/permission denied/);
    await expect(
      cuUtilizator(uA, (db) => db.query(`update utilizatori set stare = 'blocat' where id = app_uid()`)),
    ).rejects.toThrow(/superadminul/);
    expect(await utilizator(b.antete)).toMatchObject({ stare: 'in_asteptare' });
  });

  it('superadminul nu se poate bloca pe sine', async () => {
    const uAdmin = await utilizator(admin.antete);
    expect(await schimbaStareaContului(uAdmin, uAdmin.id, 'blocat')).toBe(false);
  });
});

describe('primul acces al unui cont aprobat', () => {
  it('creează setările și cele patru etichete, o singură dată, doar pentru el', async () => {
    const uA = await utilizator(a.antete);
    expect(await setariCuDatePornire(uA)).toEqual({ tema: 'intunecat' });
    await setariCuDatePornire(uA);

    const etichete = await cuUtilizator(uA, (db) => db.query('select nume from etichete_diferente order by ordine'));
    expect(etichete.rows.map((r) => r.nume)).toEqual(['Ratat', 'În plus', 'Reformulare', 'Măsurătoare']);

    const uAdmin = await utilizator(admin.antete);
    const laAdmin = await cuUtilizator(uAdmin, (db) => db.query('select 1 from etichete_diferente'));
    expect(laAdmin.rowCount).toBe(0);
  });
});

describe('tema', () => {
  it('se salvează oricare dintre cele trei', async () => {
    const uA = await utilizator(a.antete);
    for (const tema of TEME) {
      await schimbaTema(uA, tema);
      expect(await setariCuDatePornire(uA)).toEqual({ tema });
    }
  });
});

describe('blocarea', () => {
  it('oprește accesul de la cererea următoare: sesiunile se șterg, iar contul blocat nu ajunge la date', async () => {
    const uAdmin = await utilizator(admin.antete);
    const uA = await utilizator(a.antete);
    expect(await schimbaStareaContului(uAdmin, uA.id, 'blocat')).toBe(true);

    expect(await utilizatorDinAntete(a.antete)).toBeNull();
    await expect(setariCuDatePornire({ ...uA, stare: 'blocat' })).rejects.toBeInstanceOf(ContNeaprobat);
  });
});

describe('sesiunea', () => {
  it('ține 12 ore de la autentificare, și cu „ține-mă minte”, și fără; cookie-ul fără e de sesiune', async () => {
    const dbAuth = new Client({ connectionString: process.env.DATABASE_URL_AUTH });
    await dbAuth.connect();
    try {
      for (const [nume, extra] of [['s1', {}], ['s2', { rememberMe: false }]] as const) {
        const cont = await inregistreaza(nume, extra);
        const { rows } = await dbAuth.query(
          `select extract(epoch from s.expira_la - s.creat_la) as durata
           from sesiuni s join utilizatori u on u.id = s.user_id where u.email = $1`,
          [cont.email],
        );
        expect(rows).toHaveLength(1);
        expect(Math.abs(Number(rows[0].durata) - 12 * 3600)).toBeLessThan(60);
        const cookie = cont.raspuns.headers.getSetCookie().find((c) => c.includes('session_token'))!;
        if (nume === 's2') expect(cookie.toLowerCase()).not.toContain('max-age');
      }
    } finally {
      await dbAuth.end();
    }
  });

  it('blocarea unui cont îi șterge sesiunile', async () => {
    const cont = await inregistreaza('s3');
    const u = await utilizator(cont.antete);
    const uAdmin = await utilizator(admin.antete);
    await schimbaStareaContului(uAdmin, u.id, 'aprobat');
    expect(await utilizatorDinAntete(cont.antete)).not.toBeNull();
    await schimbaStareaContului(uAdmin, u.id, 'blocat');
    expect(await utilizatorDinAntete(cont.antete)).toBeNull();
    await expect(schimbaStareaContului(uAdmin, 'nu-e-id', 'blocat')).rejects.toThrow(/nu mai există/);
  });
});

describe('separarea rolurilor din baza de date', () => {
  it('rolul aplicației nu poate citi sesiunile sau parolele', async () => {
    const uAdmin = await utilizator(admin.antete);
    for (const tabel of ['sesiuni', 'conturi_autentificare', 'verificari']) {
      await expect(cuUtilizator(uAdmin, (db) => db.query(`select 1 from ${tabel}`))).rejects.toThrow(
        /permission denied/,
      );
    }
  });

  it('rolul de autentificare nu ajunge la date și nu poate schimba rolul sau starea', async () => {
    const dbAuth = new Client({ connectionString: process.env.DATABASE_URL_AUTH });
    await dbAuth.connect();
    try {
      for (const tabel of ['pacienti', 'rezultate', 'sabloane', 'setari_user', 'audit_log']) {
        await expect(dbAuth.query(`select 1 from ${tabel}`)).rejects.toThrow(/permission denied/);
      }
      await expect(dbAuth.query(`update utilizatori set stare = 'aprobat'`)).rejects.toThrow(/permission denied/);
      await expect(dbAuth.query(`update utilizatori set rol = 'superadmin'`)).rejects.toThrow(/permission denied/);
      await expect(
        dbAuth.query(`insert into utilizatori (email, nume, rol, stare) values ($1, 'X', 'superadmin', 'aprobat')`, [
          `x-${serie}@test.invalid`,
        ]),
      ).rejects.toThrow(/row-level security/);
    } finally {
      await dbAuth.end();
    }
  });
});
