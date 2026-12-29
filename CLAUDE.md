# Iuvo

Aplicație web pentru medicul radiolog: scrie rezultatul pornind de la șabloanele lui, îl verifică, îl copiază în sistemul spitalului, apoi adaugă revizia medicului coordonator și vede ce s-a schimbat.

Citește întâi, în ordine: `docs/PRODUCT.md`, `docs/SPEC.md`, `docs/TEMPLATE-FORMAT.md`, `docs/DESIGN.md`, `db/schema.sql`.

## Reguli care nu se negociază

- **Nicio dată reală de pacient în repository.** Repository-ul poate fi public. Fără nume, fără texte de rezultate reale, fără fișiere Word. Exemplele din teste și din date de pornire sunt inventate.
- **Izolarea între conturi stă în baza de date.** Fiecare tabel de date are `user_id` și securitate la nivel de rând forțată. Nu o înlocui cu filtre în cod.
- **Aplicația se conectează cu rolul `iuvo_app`.** Rolul proprietar se folosește doar la migrări.
- **Utilizatorul curent se setează pe fiecare tranzacție**: `select set_config('app.user_id', $1, true)`. Niciodată la nivel de sesiune, fiindcă conexiunile trec printr-un pooler.
- **`db/test_izolare.sql` trebuie să treacă** după orice schimbare de schemă.
- **Textul finalizat al unui rezultat nu se modifică.** Schimbările ulterioare sunt revizii.
- **Nimic nu se șterge fizic** din rezultate, pacienți, șabloane, revizii. Se arhivează. Singura excepție, cerută de proprietar: o **ciornă** nefinalizată se poate șterge; după finalizare nu mai e posibil, iar regula e impusă în baza de date (politica `doar_ciornele_se_sterg`).
- **Aplicația nu sugerează diagnostice și nu interpretează imagini.** Asamblează și verifică text; medicul decide.

## Tehnologii

- Next.js (App Router) cu TypeScript.
- PostgreSQL pe Neon, regiune UE. Schema din `db/schema.sql` e sursa adevărului; migrările ulterioare se adaugă ca fișiere SQL numerotate în `db/migrari/`.
- Autentificare cu o bibliotecă existentă, cu utilizatorii ținuți în tabelul `utilizatori` și aprobare manuală de către superadmin. Propunere: Better Auth. Verifică în documentația ei curentă cum se mapează pe un tabel existent; dacă nu se potrivește, adaptează tabelul printr-o migrare, păstrând coloanele `rol` și `stare`.
- Găzduire: Vercel, funcții în regiunea `fra1`, lângă baza Neon; domeniul `iuvo.ro`, cu DNS pe Cloudflare. Pașii de lansare și deciziile rămase sunt în `docs/LANSARE.md`. Nu adăuga pachete sau funcții legate de furnizor fără să întrebi.

Dacă o alegere de mai sus se dovedește nepotrivită, oprește-te și explică de ce, în loc să o ocolești.

## Convenții

- **Interfața e în română, cu diacritice.** Textul rezultatelor e scris de medic fără diacritice și nu se „corectează”.
- **Numele din baza de date sunt în română, fără diacritice** (`rezultate`, `sabloane`, `pacienti`). Codul poate fi în engleză, dar termenii de domeniu rămân cei din schemă.
- **Tastatura întâi.** Ecranul de redactare trebuie să poată fi folosit fără mouse.
- **Mod întunecat implicit**, cu mod luminos la un clic (vezi `docs/DESIGN.md`).
- Fără dependențe adăugate pentru lucruri care se scriu în câteva rânduri.

## Comenzi

Mediul se configurează în `.env.local`, după modelul din `.env.example` (trei adrese de conexiune: proprietar, `iuvo_app`, `iuvo_auth`).

```
npm install                 # instalare
npm run db:init             # schema (dacă baza e goală), migrările, parolele rolurilor
npm run db:migrari          # doar migrările noi din db/migrari/
npm run db:test-izolare     # db/test_izolare.sql
npm run dev                 # pornire locală, http://localhost:3000
npm test                    # teste de integrare, DOAR pe baza de test din .env.test
npm run db:test:init        # schema și migrările pe baza de test
npm run typecheck           # verificare de tipuri
npm run superadmin -- <email>   # face superadmin un cont deja înregistrat
```

Comenzile `db:*` și `superadmin` folosesc rolul proprietar și nu cer `psql`. Cu `psql`, echivalentul e:

```
psql -v ON_ERROR_STOP=1 -f db/schema.sql
psql -v ON_ERROR_STOP=1 -f db/migrari/001_autentificare.sql
psql -v ON_ERROR_STOP=1 -f db/test_izolare.sql
```

Sunt două baze, în proiecte Neon separate: `.env.local` duce la baza cu date reale (`iuvo-app`), `.env.test` la cea de test (`iuvo-test`), fără date reale. Testele creează conturi pe domeniul `test.invalid` și le șterg la final cu rolul proprietar; citesc numai `.env.test` și refuză să pornească fără `IUVO_BAZA_DE_TEST=da`. O migrare nouă se aplică pe amândouă (`npm run db:migrari` și `npm run db:test:init`). Verificările în browser cu conturi de probă se fac tot pe baza de test.

## Structura codului

- `src/lib/db.ts`: `cuUtilizator`, singura cale către datele unui cont (tranzacție cu `iuvo_app` și `app.user_id` setat local). Refuză conturile neaprobate.
- `src/lib/auth.ts`: Better Auth, pe conexiunea `iuvo_auth`. `src/lib/sesiune.ts`: `cereAprobat` și `cereSuperadmin`, de apelat în fiecare pagină și acțiune de server.
- `src/lib/conturi.ts`: aprobarea conturilor și datele de pornire.
- `src/lib/domeniu.ts`: constantele și tipurile de domeniu (modalități, contrast, tipuri de nomenclator) care pot fi importate și din componente de client. Modulele care importă `pg` nu se importă în client.
- `src/lib/nomenclatoare.ts`: listare, salvare, arhivare pentru spitale, medici coordonatori, regiuni, categorii de patologie, prescurtări, fragmente. `src/lib/sabloane.ts`: șabloane și versiunile lor (versiune nouă doar când se schimbă textul sau checklist-ul).
- `src/lib/format-sablon.ts`: analizorul formatului din `docs/TEMPLATE-FORMAT.md`, funcție pură, fără dependențe; îl folosesc editorul de șabloane și pornirea unui rezultat.
- `src/lib/statistici.ts`: agregările din SPEC 3.1 (`calculeazaStatistici`), toate în SQL prin `cuUtilizator`; regulile de numărare sunt în comentariul de la începutul fișierului. Pagina e `src/app/(app)/statistici`, cu `FiltreStatistici` și `GrupeStatistici` din `src/components`.
- `src/lib/sesiune-zilei.ts`: sesiunea zilei (spital și medic curent din `setari_user`, numărul de rezultate de azi). `src/lib/pacienti.ts`: căutarea și găsirea-sau-crearea pacientului. `src/lib/rezultate.ts`: pornirea unei ciorne din șablon, salvarea ei, finalizarea, examinarea anterioară, frazele pentru completare. `src/lib/masuratori.ts`: măsurătorile unui rezultat, cu valoarea anterioară.
- `src/lib/text-rezultat.ts`: funcții pure pentru textul rezultatului (text de pornire din șablon, `corpFinal` = ce devine `text_final`, `textDeCopiat` = titlu + rând liber + `text_final`, cum se citește în fișă; ce se copiază compune `copiere.ts`, opririle pentru Tab, citirea dimensiunilor). Se importă și în client, ca browserul și serverul să calculeze la fel.
- `src/app/(app)/redactare` (pornire, `[id]` = ciorna; un rezultat încheiat trimite la `/rezultate/[id]`, `actiuni.ts`) și `src/app/(app)/sesiune`. Componente: `PornireRezultat`, `CampPacient`, `EditorRezultat` (antet, date, salvare automată, panoul din dreapta), `EditorText` (câmpul de text cu stratul desenat peste el), `FormularSesiune`, `CardSesiune`.
- `src/lib/copiere.ts`: setările de copiere (fonturi, mărimi, spațieri, șablonul de export cu marcajele lui) și `compuneCopierea`, funcție pură care face din șablon și din datele rezultatului textul și HTML-ul puse în clipboard; `verificaSablonul` și `mesajSablonGresit` îl validează la fel în pagină și pe server. Se importă și în client. `src/lib/setari-copiere.ts`: citirea și salvarea lor în `setari_user` (șablonul implicit se ține ca NULL). `src/components/copiere.ts`: `copiazaRezultatul`, singurul loc care scrie un rezultat în clipboard (text simplu și, dacă e ales un font sau șablonul are îngroșări, HTML). Pagina e `src/app/(app)/setari`, cu `SetariCopiere`.
- `src/lib/jurnal.ts`: jurnalul de acces (`audit_log`): `noteaza` în tranzacția acțiunii, `noteazaAcces` pentru deschideri și copieri; doar id-uri, iar o scriere eșuată nu oprește acțiunea. Tot aici citirea de către superadmin (`listeazaJurnal`, `rezumatJurnal`) și păstrarea de 12 luni (`curataJurnalul`); pagina e `src/app/(app)/jurnal`, cu `ListaJurnal`; numele evenimentelor sunt în `domeniu.ts`. Un eveniment nou se adaugă și acolo. Evenimentele de autentificare și limitarea încercărilor (tabelul `limite_cereri`) sunt în `src/lib/auth.ts`, pe conexiunea `iuvo_auth`.
- `src/lib/noutati.ts`: ce s-a adăugat în aplicație, pe zile; apare în pagina Despre („Ce s-a adăugat”). O funcționalitate nouă, vizibilă pentru medic, primește un rând la ziua ei, pe înțelesul lui.
- `src/lib/erori.ts`: `EroareValidare` (mesaj în română, de arătat utilizatorului) și recunoașterea încălcărilor de unicitate.
- `src/lib/test-utilitare.ts`: `mediuDeTest()` pentru testele de integrare: conturi `@test.invalid` cu o serie proprie, șterse la final împreună cu tot ce au creat. Când apare un tabel nou de date, se adaugă în lista `TABELE`.
- `src/app/(app)/nomenclatoare` și `src/app/(app)/sabloane`: paginile și acțiunile de server (`actiuni.ts`); formularele sunt componente de client din `src/components` care apelează acțiunile direct, ca să nu se golească câmpurile după trimitere.
- `src/lib/lista-rezultate.ts`: lista filtrată pe server (`listeazaRezultate`, pagini de 50), opțiunile de filtru, reviziile unui rezultat (`completariRezultat`), adăugarea reviziei lipite (`adaugaRevizie`, cu `src/lib/comparatie.ts` pentru diferențe) și „Fă ca la cazul acesta” (`pornesteCaLaCaz`). `src/app/(app)/rezultate`: lista (`ListaRezultate`) și pagina unui rezultat (`FisaRezultat`), singurul ecran al unui rezultat încheiat: aici trimite și redactarea după finalizare.
- `src/lib/ajutor.ts`: ajutorul contextual, pe adrese (text simplu; `cod` și `[[Tastă]]` ca marcaje). `src/components/Ajutor.tsx`: butonul din meniu și panoul din dreapta, puse o singură dată în `(app)/layout.tsx`. O pagină nouă primește o intrare aici (`ajutor.test.ts` pică altfel); un ecran schimbat își schimbă și intrarea.
- `src/app/(public)`: autentificare și înregistrare. `src/app/(app)`: aplicația, în spatele aprobării.

## Cum se lucrează

Etapele și criteriile de acceptare sunt în `docs/SPEC.md`. Lucrează o etapă pe rând. La finalul fiecăreia: testele trec, testul de izolare trece, iar deciziile luate pe parcurs sunt notate în `docs/DECIZII.md`.

Punctele marcate „decizie deschisă” în SPEC au o variantă implicită. Folosește-o și nu bloca lucrul pe ele.
