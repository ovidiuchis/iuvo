import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auth, creeazaAuth } from './auth';
import { cuUtilizator, type Utilizator } from './db';
import { curataJurnalul, listeazaJurnal, noteazaAcces, rezumatJurnal } from './jurnal';
import { salveazaInNomenclator } from './nomenclatoare';
import { finalizeazaRezultat, pornesteRezultat, stergeCiorna } from './rezultate';
import { salveazaSablon } from './sabloane';
import { seteazaSesiunea } from './sesiune-zilei';
import { mediuDeTest } from './test-utilitare';

// Conturi, șabloane și texte inventate; nimic real.
const mediu = mediuDeTest();
const BAZA = process.env.BETTER_AUTH_URL ?? 'http://localhost:3000';
const AGENT = `agent-de-test-${mediu.serie}`;
let a: Utilizator;
let b: Utilizator;
let emailA: string;
let anteteA: Headers;
let sablonId: string;

const cerere = (instanta: { handler: (r: Request) => Promise<Response> }, cale: string, corp: unknown, antete: Record<string, string> = {}) =>
  instanta.handler(
    new Request(`${BAZA}/api/auth${cale}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: BAZA, 'user-agent': AGENT, ...antete },
      body: JSON.stringify(corp),
    }),
  );

/** Jurnalul unui cont, citit cu rolul proprietar (evenimentele de autentificare nu le vede iuvo_app altfel decât pe ale lui). */
const jurnal = async (unde: string, parametri: unknown[]) =>
  (await mediu.caProprietar(['audit_log'], `select user_id, actiune, tinta, detalii, adresa_ip, agent from audit_log where ${unde} order by id`, parametri)).rows;

const aleMele = (u: Utilizator, actiune: string) => cuUtilizator(u, async (db) => (await db.query('select tinta, detalii from audit_log where actiune = $1 order by id', [actiune])).rows);

beforeAll(async () => {
  await mediu.porneste();
  const cont = await mediu.inregistreaza('ja');
  emailA = cont.email;
  anteteA = cont.antete;
  await mediu.caProprietar(['utilizatori'], `update utilizatori set stare = 'aprobat' where email = $1`, [emailA]);
  a = await mediu.utilizator(anteteA);
  b = await mediu.medicAprobat('jb');
  const spital = await salveazaInNomenclator(a, 'spitale', null, { nume: 'Spital de jurnal' });
  const medic = await salveazaInNomenclator(a, 'medici', null, { nume: 'Dr. Jurnal' });
  await seteazaSesiunea(a, spital, medic);
  sablonId = (
    await salveazaSablon(a, null, {
      modalitate: 'CT', regiune: 'Regiune jurnal', contrast: 'nativ', titlu: 'CT REGIUNE JURNAL NATIV', varianta: '', etichete: [],
      text: 'Text inventat pentru jurnal.\n\nConcluzie: fara modificari inventate.', checklist: [],
    })
  ).id;
});
afterAll(async () => {
  await mediu.caProprietar(['audit_log'], 'delete from audit_log where agent = $1', [AGENT]);
  await mediu.curata();
});

describe('jurnalul de autentificare', () => {
  it('înregistrarea deschide o sesiune și rămâne în jurnal', async () => {
    const randuri = await jurnal(`user_id = $1 and actiune = 'autentificare'`, [a.id]);
    expect(randuri.length).toBe(1);
  });

  it('o parolă greșită se scrie cu contul, adresa și agentul, fără email și fără parolă', async () => {
    const raspuns = await cerere(auth, '/sign-in/email', { email: emailA, password: 'parola-gresita-inventata' }, { 'x-forwarded-for': '10.20.30.40' });
    expect(raspuns.status).toBe(401);
    const [rand] = await jurnal(`user_id = $1 and actiune = 'autentificare.esuata'`, [a.id]);
    expect(rand).toMatchObject({ adresa_ip: '10.20.30.40', agent: AGENT, tinta: null, detalii: null });
    expect(JSON.stringify(rand)).not.toContain(emailA);
  });

  it('o încercare cu un email necunoscut se scrie fără cont', async () => {
    await cerere(auth, '/sign-in/email', { email: `nimeni-${mediu.serie}@test.invalid`, password: 'parola-gresita-inventata' });
    const randuri = await jurnal(`user_id is null and agent = $1 and actiune = 'autentificare.esuata'`, [AGENT]);
    expect(randuri.length).toBe(1);
  });

  it('autentificarea reușită și ieșirea se scriu', async () => {
    const intrare = await cerere(auth, '/sign-in/email', { email: emailA, password: 'parola-de-test-lunga' });
    expect(intrare.status).toBe(200);
    const cookie = intrare.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
    const iesire = await cerere(auth, '/sign-out', {}, { cookie });
    expect(iesire.status).toBe(200);
    const actiuni = (await jurnal(`user_id = $1 and actiune in ('autentificare', 'iesire')`, [a.id])).map((r) => r.actiune);
    expect(actiuni).toEqual(['autentificare', 'autentificare', 'iesire']);
  });

  it('rolul de autentificare nu poate scrie în jurnal alte evenimente', async () => {
    // Politica `jurnal_autentificare` lasă doar cele trei evenimente; un rând „rezultat.finalizat” e refuzat.
    const { Pool } = await import('pg');
    const p = new Pool({ connectionString: process.env.DATABASE_URL_AUTH, max: 1 });
    await expect(p.query(`insert into audit_log (user_id, actiune) values ($1, 'rezultat.finalizat')`, [a.id])).rejects.toThrow(/row-level security/);
    await expect(p.query('select 1 from audit_log limit 1')).rejects.toThrow(/permission denied/);
    await p.end();
  });
});

describe('jurnalul rezultatelor', () => {
  it('finalizarea, deschiderea, copierea și ștergerea unei ciorne se scriu doar cu id-ul rezultatului', async () => {
    const id = await pornesteRezultat(a, sablonId, { nume: 'Pacient De Jurnal Inventat' });
    await finalizeazaRezultat(a, id);
    await noteazaAcces(a, 'rezultat.deschis', id);
    await noteazaAcces(a, 'rezultat.copiat', id);
    const ciorna = await pornesteRezultat(a, sablonId, { nume: 'Pacient De Jurnal Inventat' });
    await stergeCiorna(a, ciorna);

    for (const [actiune, tinta] of [['rezultat.finalizat', id], ['rezultat.deschis', id], ['rezultat.copiat', id], ['ciorna.stearsa', ciorna]] as const)
      expect(await aleMele(a, actiune)).toEqual([{ tinta: `rezultate:${tinta}`, detalii: null }]);
    const tot = JSON.stringify(await jurnal('user_id = $1', [a.id]));
    expect(tot).not.toContain('Inventat');
    expect(tot).not.toContain('fara modificari');
  });

  it('rezultatul altui cont sau un id greșit nu lasă nimic în jurnal și nu dă eroare', async () => {
    const id = await pornesteRezultat(a, sablonId, { nume: 'Pacient De Jurnal Inventat' });
    await noteazaAcces(b, 'rezultat.deschis', id);
    await noteazaAcces(b, 'rezultat.copiat', 'nu-e-uuid');
    expect(await aleMele(b, 'rezultat.deschis')).toEqual([]);
    expect(await aleMele(b, 'rezultat.copiat')).toEqual([]);
    // Un cont nu vede jurnalul altuia.
    expect(await aleMele(b, 'rezultat.finalizat')).toEqual([]);
  });
});

describe('jurnalul citit de superadmin', () => {
  let admin: Utilizator;
  beforeAll(async () => {
    const cont = await mediu.inregistreaza('jadmin');
    await mediu.caProprietar(['utilizatori'], `update utilizatori set rol = 'superadmin', stare = 'aprobat' where email = $1`, [cont.email]);
    admin = await mediu.utilizator(cont.antete);
  });

  it('vede intrările altui cont, cu filtre, și doar id-uri', async () => {
    const toate = await listeazaJurnal(admin, { cont: a.id });
    expect(toate.total).toBeGreaterThanOrEqual(8);
    expect(toate.randuri.every((r) => r.user_id === a.id && r.cont === 'Medic ja' && r.email === emailA)).toBe(true);
    expect(toate.randuri[0].la).toMatch(/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}:\d{2}$/);
    expect(JSON.stringify(toate.randuri)).not.toContain('Inventat');

    const esuate = await listeazaJurnal(admin, { cont: a.id, grupa: 'esuate' });
    expect(esuate.randuri.map((r) => r.actiune)).toEqual(['autentificare.esuata']);
    expect(esuate.randuri[0]).toMatchObject({ adresa_ip: '10.20.30.40', agent: AGENT });
    expect((await listeazaJurnal(admin, { cont: a.id, ip: '10.20.30' })).total).toBe(1);
    expect((await listeazaJurnal(admin, { cont: a.id, ip: '10.99.' })).total).toBe(0);

    const rezultate = await listeazaJurnal(admin, { cont: a.id, grupa: 'rezultate' });
    expect(rezultate.randuri.every((r) => r.tinta?.startsWith('rezultate:'))).toBe(true);
    expect((await listeazaJurnal(admin, { cont: a.id, pana_la: '2000-01-01' })).total).toBe(0);
    expect((await listeazaJurnal(admin, { cont: a.id, de_la: '2000-01-01' })).total).toBe(toate.total);
    // Încercările cu un email necunoscut nu au cont; le vede doar superadminul.
    expect((await listeazaJurnal(admin, { cont: 'fara' })).randuri.some((r) => r.agent === AGENT && r.user_id === null)).toBe(true);
    expect((await rezumatJurnal(admin)).esuate).toBeGreaterThanOrEqual(2);
  });

  it('aprobarea unui cont apare cu numele contului țintă', async () => {
    const nou = await mediu.inregistreaza('jc');
    const { rows } = await mediu.caProprietar(['utilizatori'], 'select id from utilizatori where email = $1', [nou.email]);
    const { schimbaStareaContului } = await import('./conturi');
    await schimbaStareaContului(admin, rows[0].id, 'aprobat');
    const conturi = await listeazaJurnal(admin, { cont: admin.id, grupa: 'conturi' });
    expect(conturi.randuri[0]).toMatchObject({ actiune: 'cont.aprobat', cont_tinta: 'Medic jc' });
  });

  it('un medic nu citește jurnalul altora, nici ocolind verificarea din cod', async () => {
    await expect(listeazaJurnal(b)).rejects.toThrow();
    await expect(curataJurnalul(b)).rejects.toThrow();
    const vazute = await cuUtilizator(b, (db) => db.query('select 1 from audit_log where user_id is distinct from app_uid()'));
    expect(vazute.rowCount).toBe(0);
  });

  it('se șterge doar ce e mai vechi de 12 luni, și doar de către superadmin', async () => {
    await mediu.caProprietar(['audit_log'], `insert into audit_log (user_id, actiune, agent, la) values ($1, 'rezultat.copiat', $2, now() - interval '13 months')`, [a.id, AGENT]);
    const inainte = (await listeazaJurnal(admin, { cont: a.id })).total;
    // Medicul nu își poate șterge nici propriile intrări.
    expect((await cuUtilizator(a, (db) => db.query('delete from audit_log'))).rowCount).toBe(0);
    // Nici superadminul nu poate șterge ceva recent, oricum ar scrie cererea.
    expect((await cuUtilizator(admin, (db) => db.query('delete from audit_log where user_id = $1 and la > now() - interval \'1 month\'', [a.id]))).rowCount).toBe(0);
    expect(await curataJurnalul(admin)).toBeGreaterThanOrEqual(1);
    expect((await listeazaJurnal(admin, { cont: a.id })).total).toBe(inainte - 1);
  });
});

describe('limitarea încercărilor de autentificare', () => {
  it('după 5 încercări într-un minut de la aceeași adresă, a șasea e refuzată, iar altă adresă nu e afectată', async () => {
    const cuLimitare = creeazaAuth(true);
    // Adresă inventată, alta la fiecare rulare, ca rulările să nu se încurce între ele.
    const octet = () => 1 + Math.floor(Math.random() * 250);
    const ip = `10.${octet()}.${octet()}.${octet()}`;
    const incearca = (adresa: string) => cerere(cuLimitare, '/sign-in/email', { email: emailA, password: 'parola-gresita-inventata' }, { 'x-forwarded-for': adresa });
    for (let i = 0; i < 5; i++) expect((await incearca(ip)).status).toBe(401);
    const refuzata = await incearca(ip);
    expect(refuzata.status).toBe(429);
    expect(Number(refuzata.headers.get('x-retry-after'))).toBeGreaterThan(0);
    expect((await incearca(`10.${octet()}.${octet()}.251`)).status).toBe(401);
    // Parola bună nu trece nici ea cât ține fereastra: limita e pe adresă, nu pe rezultat.
    expect((await cerere(cuLimitare, '/sign-in/email', { email: emailA, password: 'parola-de-test-lunga' }, { 'x-forwarded-for': ip })).status).toBe(429);
    await mediu.caProprietar(['limite_cereri'], `delete from limite_cereri where cheie like '10.%'`);
  });
});
