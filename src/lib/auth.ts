import { betterAuth } from 'better-auth';
import { createAuthMiddleware, getIP, getSessionFromCtx, isAPIError } from 'better-auth/api';
import { Pool } from 'pg';

// Biblioteca de autentificare are propria conexiune, cu rolul iuvo_auth: vede doar tabelele de
// identitate, nu și datele medicilor (vezi db/migrari/001_autentificare.sql).
const global = globalThis as { __iuvoPoolAuth?: Pool };
const poolAuth = (global.__iuvoPoolAuth ??= new Pool({
  connectionString: process.env.DATABASE_URL_AUTH,
  max: 3,
  idleTimeoutMillis: 10_000,
  connectionTimeoutMillis: 10_000,
}));

const date = { createdAt: 'creat_la', updatedAt: 'actualizat_la' };

/** O sesiune ține cel mult atât de la autentificare, oricât ar fi folosită. */
export const DURATA_SESIUNII = 12 * 60 * 60;

/**
 * Evenimentele de autentificare din jurnal. Le scrie iuvo_auth (politica `jurnal_autentificare`), fiindcă în acest
 * moment nu există încă un utilizator curent pentru iuvo_app. Fără email și fără parolă: doar contul, dacă există,
 * adresa și agentul. O scriere eșuată nu oprește autentificarea.
 */
async function noteazaAutentificarea(actiune: 'autentificare' | 'autentificare.esuata' | 'iesire', userId: string | null, ip?: string | null, agent?: string | null) {
  try {
    await poolAuth.query('insert into audit_log (user_id, actiune, adresa_ip, agent) values ($1, $2, $3, $4)', [
      userId,
      actiune,
      ip || null,
      agent ? agent.slice(0, 300) : null,
    ]);
  } catch (e) {
    console.error('Jurnal: evenimentul nu s-a scris.', actiune, (e as Error).message);
  }
}

// Adresa clientului, pentru limitare și jurnal. Pe Vercel, platforma scrie ea însăși aceste antete și
// înlocuiește ce a trimis clientul. Dacă domeniul trece prin proxy-ul Cloudflare, vezi docs/LANSARE.md.
const ANTETE_IP = process.env.VERCEL ? ['x-vercel-forwarded-for', 'x-real-ip', 'x-forwarded-for'] : ['x-forwarded-for'];

/**
 * `limitare`: numărarea cererilor pe adresă, ținută în baza de date (tabelul limite_cereri), ca să fie aceeași
 * pentru toate instanțele. Implicit e pornită doar în producție; testele o pornesc pe o instanță separată.
 */
export const creeazaAuth = (limitare = process.env.NODE_ENV === 'production') => betterAuth({
  database: poolAuth,
  rateLimit: {
    enabled: limitare,
    storage: 'database',
    modelName: 'limite_cereri',
    fields: { key: 'cheie', count: 'numar', lastRequest: 'ultima_cerere' },
    window: 60,
    max: 100,
    customRules: {
      // Parole ghicite: cel mult 5 încercări pe minut de la o adresă.
      '/sign-in/email': { window: 60, max: 5 },
      // Conturi create în serie: cel mult 5 la 10 minute de la o adresă.
      '/sign-up/email': { window: 600, max: 5 },
    },
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/sign-out') return;
      const sesiune = await getSessionFromCtx(ctx).catch(() => null);
      if (sesiune) await noteazaAutentificarea('iesire', sesiune.user.id);
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== '/sign-in/email' || !isAPIError(ctx.context.returned)) return;
      const email = typeof ctx.body?.email === 'string' ? ctx.body.email : '';
      const cont = email ? (await poolAuth.query('select id from utilizatori where lower(email) = lower($1)', [email]).catch(() => null))?.rows[0] : null;
      const cerere = ctx.request ?? ctx.headers;
      await noteazaAutentificarea('autentificare.esuata', cont?.id ?? null, cerere ? getIP(cerere, ctx.context.options) : null, ctx.headers?.get('user-agent'));
    }),
  },
  emailAndPassword: { enabled: true, minPasswordLength: 10 },
  user: {
    modelName: 'utilizatori',
    fields: { name: 'nume', emailVerified: 'email_verificat', image: 'imagine', ...date },
    // Rolul și starea se citesc, dar nu se pot trimite la înregistrare; valorile inițiale le dă baza de date.
    additionalFields: {
      rol: { type: 'string', input: false, required: false },
      stare: { type: 'string', input: false, required: false },
    },
  },
  session: {
    // Durată fixă: sesiunea nu se prelungește prin folosire (calculatoare de spital folosite în comun).
    expiresIn: DURATA_SESIUNII,
    disableSessionRefresh: true,
    modelName: 'sesiuni',
    fields: {
      userId: 'user_id',
      expiresAt: 'expira_la',
      ipAddress: 'adresa_ip',
      userAgent: 'agent_utilizator',
      ...date,
    },
  },
  account: {
    modelName: 'conturi_autentificare',
    fields: {
      userId: 'user_id',
      accountId: 'id_cont',
      providerId: 'furnizor',
      password: 'parola',
      accessToken: 'token_acces',
      refreshToken: 'token_reimprospatare',
      idToken: 'token_id',
      accessTokenExpiresAt: 'token_acces_expira_la',
      refreshTokenExpiresAt: 'token_reimprospatare_expira_la',
      scope: 'domeniu',
      ...date,
    },
  },
  verification: {
    modelName: 'verificari',
    fields: { identifier: 'identificator', value: 'valoare', expiresAt: 'expira_la', ...date },
  },
  // Id-urile sunt uuid generate de baza de date, ca în restul schemei.
  advanced: {
    database: { generateId: 'uuid' },
    ipAddress: { ipAddressHeaders: ANTETE_IP },
    // În producție cookie-ul de sesiune e mereu „Secure”, indiferent de cum e scrisă adresa de bază.
    // În dezvoltare (http://localhost) rămâne detectarea bibliotecii.
    ...(process.env.NODE_ENV === 'production' ? { useSecureCookies: true } : {}),
  },
  // Autentificarea fără „ține-mă minte” (cookie care dispare la închiderea browserului) primește de la
  // bibliotecă o sesiune de 24 h, fixă; termenul se scrie aici, ca să fie cel de mai sus pentru orice sesiune.
  databaseHooks: {
    session: {
      create: {
        before: async (sesiune) => ({ data: { ...sesiune, expiresAt: new Date(Date.now() + DURATA_SESIUNII * 1000) } }),
        after: async (sesiune) => noteazaAutentificarea('autentificare', sesiune.userId, sesiune.ipAddress, sesiune.userAgent),
      },
    },
  },
});

export const auth = creeazaAuth();

/** Închide toate sesiunile unui cont (la blocare). */
export async function stergeSesiunile(userId: string) {
  await poolAuth.query('delete from sesiuni where user_id = $1', [userId]);
}

export async function inchidePoolAuth() {
  await poolAuth.end();
  delete global.__iuvoPoolAuth;
}

/** Utilizatorul sesiunii din antetele cererii, cu rolul și starea citite acum din baza de date. */
export async function utilizatorDinAntete(headers: Headers) {
  const sesiune = await auth.api.getSession({ headers });
  if (!sesiune) return null;
  const { id, email, name, rol, stare } = sesiune.user;
  return { id, email, nume: name, rol, stare } as import('./db').Utilizator;
}
