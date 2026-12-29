# Lansarea Iuvo pe iuvo.ro

Găzduire: **Vercel**. Domeniu: **iuvo.ro**, cu DNS pe **Cloudflare**. Baza de date: proiectul Neon `iuvo-app` (date reale, regiunea `aws-eu-central-1`). Baza `iuvo-test` e doar pentru teste și probe și nu se leagă de producție.

Documentul e pentru proprietar. Pașii se fac o singură dată, în ordine. Nimic de aici nu s-a făcut încă.

## Înainte de prima lansare

De hotărât sau de făcut înainte ca adresa să fie dată cuiva (vezi și „Decizii încă deschise”):

1. **Înregistrarea**: închisă (conturi doar pe invitație) sau deschisă cu verificarea emailului. Azi e deschisă oricui, fără verificare.
2. **Al doilea factor** cel puțin pentru contul de superadmin.
3. **Parolele rolurilor** `iuvo_app` și `iuvo_auth` se schimbă la lansare (vezi pasul 2), ca producția să nu folosească parole care au stat pe calculatorul de lucru.
4. **Partea juridică** (operatorul datelor, acordul spitalelor, acorduri de prelucrare cu Vercel și Neon).

## 1. Proiectul Vercel

1. Importă repository-ul în Vercel. Cadrul e recunoscut singur (Next.js); `vercel.json` fixează regiunea funcțiilor la `fra1` (Frankfurt), aceeași zonă cu baza Neon.
2. În setările proiectului, verifică: *Functions → Region* = `fra1`; *Node.js* = 24.
3. Contul Vercel: activează autentificarea în doi pași. Cine are acces la proiect are acces la variabilele de mediu, deci la date.
4. Semnează acordul de prelucrare a datelor (DPA) al Vercel și verifică unde se țin jurnalele funcțiilor și cât timp.

## 2. Variabilele de mediu

Se pun în Vercel, **doar pentru mediul Production**. Valorile nu se scriu nicăieri altundeva.

| Nume | De unde se ia |
|---|---|
| `DATABASE_URL` | Neon, proiectul `iuvo-app`: adresa **prin pooler**, cu rolul `iuvo_app` și `sslmode=verify-full`. |
| `DATABASE_URL_AUTH` | La fel, cu rolul `iuvo_auth`. |
| `BETTER_AUTH_SECRET` | Unul **nou**, de minimum 32 de octeți aleatori (de exemplu `openssl rand -base64 48`). Nu cel din `.env.local`. |
| `BETTER_AUTH_URL` | `https://iuvo.ro` |

- **`DATABASE_URL_OWNER` nu se pune în Vercel.** Rolul proprietar se folosește doar la migrări, de pe un calculator de încredere.
- **Parole noi pentru roluri**: alege parole noi pentru `iuvo_app` și `iuvo_auth`, pune-le în `.env.local` și rulează `npm run db:init` (setează parolele pe roluri), apoi pune aceleași adrese în Vercel. Din acel moment aplicația locală și producția folosesc aceleași parole noi; cele vechi nu mai merg.
- **Mediile Preview și Development din Vercel** nu primesc aceste variabile. Dacă vrei previzualizări care funcționează, dă-le adresele bazei `iuvo-test`, niciodată pe ale celei reale.
- Schimbarea lui `BETTER_AUTH_SECRET` închide toate sesiunile deschise; e de așteptat.

## 3. Domeniul

1. În Vercel, la *Domains*, adaugă `iuvo.ro` și `www.iuvo.ro`. Alege `iuvo.ro` ca domeniu principal și setează `www.iuvo.ro` să **redirecționeze** către `iuvo.ro`.
2. Vercel afișează înregistrările DNS exacte de pus. De regulă:

   | Tip | Nume | Valoare | Proxy Cloudflare |
   |---|---|---|---|
   | A | `iuvo.ro` (`@`) | `76.76.21.21` | **oprit** (DNS only, nor gri) |
   | CNAME | `www` | `cname.vercel-dns.com` | **oprit** (DNS only) |

   Dacă Vercel arată alte valori pentru proiectul tău, folosește-le pe acelea.
3. Certificatul HTTPS îl emite Vercel singur, după ce înregistrările se propagă.

### De ce „DNS only” și nu proxy-ul Cloudflare

- Cu proxy-ul pornit, traficul (date de sănătate) e descifrat și la Cloudflare: încă un furnizor care prelucrează datele și cere acord de prelucrare.
- Vercel ar vedea adresele Cloudflare în locul adreselor medicilor. Limitarea încercărilor de autentificare și jurnalul se sprijină pe adresa clientului citită din antetele puse de Vercel.
- Dacă totuși vrei proxy-ul (de exemplu pentru regulile lui de protecție): SSL pe „Full (strict)”, iar în `src/lib/auth.ts` lista `ANTETE_IP` trebuie schimbată pe `cf-connecting-ip`. Atenție: acel antet e de încredere doar dacă aplicația nu mai poate fi atinsă direct pe adresa `*.vercel.app`, altfel oricine îl poate falsifica. Schimbarea se face în cod, nu doar în Cloudflare.

## 4. Migrările

Vercel nu rulează migrări. Înainte de fiecare lansare care schimbă schema, de pe calculatorul de lucru:

```
npm run db:migrari          # baza reală
npm run db:test-izolare     # trebuie să treacă
```

Ordinea: întâi migrarea, apoi lansarea codului care are nevoie de ea. Migrările sunt scrise să nu strice codul vechi.

## 5. Ce verifici după prima lansare

1. `https://iuvo.ro/` arată pagina de prezentare; `http://iuvo.ro` și `https://www.iuvo.ro` duc la `https://iuvo.ro`.
2. **Antete** (`curl -sI https://iuvo.ro/autentificare`): `Strict-Transport-Security`, `Content-Security-Policy` (fără `unsafe-eval`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow`. Pe `/` nu trebuie să apară `X-Robots-Tag`. Nu trebuie să apară `X-Powered-By`.
3. `https://iuvo.ro/robots.txt` permite doar `/`.
4. **Autentificare**: intri în cont; în uneltele browserului, cookie-ul de sesiune are `Secure`, `HttpOnly`, `SameSite=Lax` și nu are dată de expirare (dispare la închiderea browserului).
5. **Limitarea**: șase parole greșite la rând într-un minut; a șasea primește refuz („prea multe cereri”). După un minut merge din nou.
6. **Jurnalul**: în `audit_log` apar `autentificare`, `autentificare.esuata` și `iesire`, cu adresa ta reală în `adresa_ip` (nu o adresă internă și nu aceeași pentru toată lumea).
7. Un rezultat de probă, scris și finalizat într-un cont de probă: copierea merge, iar ecranele se încarcă fără erori în consolă (politica de conținut e mai strictă în producție decât local).
8. Regiunea: în jurnalele Vercel, funcțiile rulează în `fra1`.

## Ce e pregătit în cod

- Sesiune de 12 ore, fixă, cu cookie care dispare la închiderea browserului; cookie `Secure` forțat în producție.
- Limitarea încercărilor ținută în baza de date (tabelul `limite_cereri`), deci aceeași pentru toate instanțele: 5 autentificări pe minut și 5 înregistrări la 10 minute de la o adresă, 100 de cereri pe minut pentru restul adreselor de autentificare.
- Jurnal de acces în `audit_log`: autentificări reușite și eșuate (cu adresă și agent), ieșiri, finalizări, deschideri și copieri de rezultate, ștergeri de ciorne, aprobări și blocări de conturi, revizii. Doar id-uri, niciodată nume sau text.
- Conexiunile la bază: pool mic pe instanță, cu conexiunile nefolosite închise după 10 secunde, prin pooler-ul Neon.
- Antete de securitate și `robots.txt`; doar `/` poate fi indexată. Adresa din metadate e `https://iuvo.ro` (se poate schimba cu `NEXT_PUBLIC_ADRESA_SITE`).

## Decizii încă deschise

| Subiect | Stare | Recomandare |
|---|---|---|
| Înregistrarea | deschisă oricui, fără verificarea emailului | închisă, conturi pe invitație, cât sunt câțiva medici |
| Al doilea factor (2FA) | nu există | obligatoriu pentru superadmin, opțional pentru medici |
| Resetarea parolei | nu există; o parolă uitată cere intervenție în bază | alege un furnizor de email cu acord de prelucrare, apoi resetare prin link cu termen scurt |
| Blocare la inactivitate | nu există; sesiunea ține 12 ore | reintroducerea parolei după 15–30 de minute fără activitate |
| Limitare pe cont, nu doar pe adresă | nu există | blocare temporară a contului după multe parole greșite, indiferent de adresă |
| Cine citește jurnalul și cât se păstrează | hotărât: superadminul, în pagina Jurnal; intrările mai vechi de 12 luni se șterg la deschiderea paginii | deschide pagina măcar o dată pe lună; dacă nu, o sarcină programată care face ștergerea |
| Parola rolului proprietar al bazei reale | stă în `.env.local` pe calculatorul de lucru | mutată într-un manager de parole și pusă în mediu doar când se rulează o migrare; rotită la lansare |
| Politica de conținut strictă (nonce) | scripturile inline sunt încă permise | de făcut cu un middleware, după lansare |
| Copii de siguranță | cele implicite din Neon | o restaurare de probă, măcar o dată, într-un proiect separat |
| Ștergerea sau anonimizarea unui pacient la cerere | nu există cale în aplicație | o procedură scrisă și o funcție de anonimizare |
| Partea juridică | nehotărâtă | operatorul datelor, temeiul, acordul spitalelor, DPIA, acorduri de prelucrare cu Vercel și Neon, notificarea incidentelor |
