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
- **Nimic nu se șterge fizic** din rezultate, pacienți, șabloane, revizii. Se arhivează.
- **Aplicația nu sugerează diagnostice și nu interpretează imagini.** Asamblează și verifică text; medicul decide.

## Tehnologii

- Next.js (App Router) cu TypeScript.
- PostgreSQL pe Neon, regiune UE. Schema din `db/schema.sql` e sursa adevărului; migrările ulterioare se adaugă ca fișiere SQL numerotate în `db/migrari/`.
- Autentificare cu o bibliotecă existentă, cu utilizatorii ținuți în tabelul `utilizatori` și aprobare manuală de către superadmin. Propunere: Better Auth. Verifică în documentația ei curentă cum se mapează pe un tabel existent; dacă nu se potrivește, adaptează tabelul printr-o migrare, păstrând coloanele `rol` și `stare`.
- Găzduire: nedecisă (Vercel sau Cloudflare). Nu folosi funcții legate de un singur furnizor fără să întrebi.

Dacă o alegere de mai sus se dovedește nepotrivită, oprește-te și explică de ce, în loc să o ocolești.

## Convenții

- **Interfața e în română, cu diacritice.** Textul rezultatelor e scris de medic fără diacritice și nu se „corectează”.
- **Numele din baza de date sunt în română, fără diacritice** (`rezultate`, `sabloane`, `pacienti`). Codul poate fi în engleză, dar termenii de domeniu rămân cei din schemă.
- **Tastatura întâi.** Ecranul de redactare trebuie să poată fi folosit fără mouse.
- **Mod întunecat implicit**, cu mod luminos la un clic (vezi `docs/DESIGN.md`).
- Fără dependențe adăugate pentru lucruri care se scriu în câteva rânduri.

## Comenzi

Proiectul nu are încă cod. La prima etapă, completează aici comenzile reale pentru: instalare, pornire locală, teste, verificare de tipuri, rularea schemei și a testului de izolare.

Testul de izolare, pe o bază de date locală cu schema încărcată:

```
psql -v ON_ERROR_STOP=1 -f db/schema.sql
psql -v ON_ERROR_STOP=1 -f db/test_izolare.sql
```

## Cum se lucrează

Etapele și criteriile de acceptare sunt în `docs/SPEC.md`. Lucrează o etapă pe rând. La finalul fiecăreia: testele trec, testul de izolare trece, iar deciziile luate pe parcurs sunt notate în `docs/DECIZII.md`.

Punctele marcate „decizie deschisă” în SPEC au o variantă implicită. Folosește-o și nu bloca lucrul pe ele.
