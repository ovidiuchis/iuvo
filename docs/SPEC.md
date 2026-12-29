# Specificație

Trei etape. Fiecare se încheie cu aplicația folosibilă și cu criteriile de acceptare îndeplinite.

Termeni: **rezultat** = textul scris de medic pentru o examinare; **revizie** = textul aceluiași rezultat după intervenția medicului coordonator; **șablon** = textul de pornire pentru un tip de examinare; **sesiunea zilei** = spitalul și medicul coordonator curent.

## Structura aplicației

Meniu lateral: **Redactare**, **Rezultate**, **Șabloane**, **Statistici**. Sub meniu: sesiunea zilei (spital, medic coordonator, câte rezultate a scris azi, „Schimbă sesiunea”). Jos: numele utilizatorului și alegerea temei (sistem, întunecată, luminoasă).

Superadminul are în plus pagina **Conturi**. Nu are acces la datele medicilor.

---

## Etapa 1: conturi, șabloane, redactare, rezultate

### 1.1 Conturi

- Înregistrare cu email și parolă. Contul nou are starea `in_asteptare` și nu poate intra în aplicație; vede un mesaj că așteaptă aprobarea.
- Superadminul vede lista conturilor, aprobă sau blochează.
- Primul superadmin se creează printr-un script rulat de proprietar, nu prin interfață.
- Autentificare în doi pași: opțională, activabilă din setări.
- La primul acces al unui cont aprobat se creează datele de pornire: cele patru etichete de diferențe (Ratat, În plus, Reformulare, Măsurătoare) și rândul din `setari_user`.

### 1.2 Nomenclatoare

Pagini simple de listă, cu adăugare, redenumire și arhivare, pentru: spitale, medici coordonatori, regiuni (pe modalitate), categorii de patologie, prescurtări, fragmente.

### 1.3 Șabloane

- Listă filtrabilă pe modalitate (IRM, CT, US, RX), regiune și etichete, cu căutare.
- Un șablon are: modalitate, regiune, contrast, titlu, variantă (deosebește șabloanele cu același titlu), etichete libere (de exemplu „urgență”), text, checklist, referințe atașate (amânate, vezi mai jos).
- Textul se scrie în formatul din `TEMPLATE-FORMAT.md`. Editorul de șablon arată alături cum va apărea în redactare.
- Checklist-ul e o listă ordonată de puncte, editabilă. În această etapă se afișează ca listă separată, nu legată de paragrafe.
- Orice salvare care schimbă textul sau checklist-ul creează o versiune nouă. Rezultatele existente rămân legate de versiunea lor.
- **Amânat:** referințele sunt note în Markdown (clasificări, tabele), atașabile la mai multe șabloane. Nu se construiesc deocamdată (vezi `DECIZII.md`); tabelele rămân în schemă.

### 1.4 Redactare

Ecranul principal. Reper vizual: mockup-ul „Redactare – checklist separat”.

**Pornire**
- Câmp de căutare a șablonului, cu cele recente dedesubt; filtre pe modalitate și regiune. Totul din tastatură.
- Dacă sesiunea zilei nu e setată, o cere întâi.

**Antet**
- Numele pacientului (titlul paginii), ștampila stării (`CIORNĂ`), linia examinării (modalitate, regiune, contrast, varianta șablonului).
- Acțiuni: „Rezultat nou” și butonul principal „Verifică și copiază”.
- „Salvat automat la HH:MM”. Ciorna se salvează automat la câteva secunde după ultima tastare.

**Datele examinării** (câmpuri editabile)
- Pacient: căutare după fragment de nume printre pacienții contului; dacă nu există, se creează. An de naștere opțional.
- Data examinării, data interpretării (implicit azi), numărul în zi (calculat, doar afișat), diagnosticul de trimitere.
- Dacă data interpretării e înaintea datei examinării: avertisment, fără blocare.

**Editorul**
- Text liber. La pornire conține textul șablonului.
- Rândurile opționale din șablon apar gri și cursive. `Tab` pe un astfel de rând îl păstrează (devine text normal), `Del` îl șterge. Rândurile opționale rămase nu intră în textul copiat.
- Golurile de măsurători apar ca spații subliniate. `Tab` sare la următorul gol.
- Completare din frazele proprii: după cel puțin trei litere la început de frază, apare estompat cea mai folosită frază a medicului care începe așa (din `fragmente` și din rezultatele lui finalizate). `Tab` o acceptă. Sugestia nu apare dacă medicul continuă să scrie altceva.
- Butoane: „+ Fragment”, „+ Recomandare” (listă cu căutare, inserează la cursor).
- Fără culori de fundal în text și fără avertismente în timpul scrisului.

**Panoul din dreapta**
- **Checklist**: puncte de bifat, bară de progres, „Bifează tot”.
- **Măsurători**: tabel cu eticheta leziunii, valoarea anterioară (din ultima examinare a aceluiași pacient cu aceeași etichetă) și valoarea actuală, cu mențiunea „egal”, „crescut”, „scăzut” sau „de completat”. Medicul adaugă măsurători manual; în această etapă nu se extrag automat din text.
- **Examinarea anterioară**: ultima examinare a aceluiași pacient (dată, tip, medic, concluzia), cu „Deschide alături”, care arată textul complet lângă editor.
- **Referințe pentru șablon** (amânat, odată cu referințele din 1.3).

**Jos**: categoria de patologie (opțională).

### 1.5 Verifică și copiază (varianta minimă)

În etapa 1, butonul finalizează direct: fixează `text_final`, trece starea în `finalizat` și copiază textul în clipboard. Verificările vin în etapa 2.

Ce se copiază: doar corpul rezultatului (titlul examinării și textul), fără antetul cu date de pacient. **Decizie deschisă**: dacă medicul vrea și antetul; implicit, fără.

### 1.6 Rezultate

- Listă cu rezultatele contului: pacient, examinare, date, spital, medic, stare.
- Căutare după fragment de nume și filtre pe perioadă, modalitate, spital, medic, stare, categorie de patologie.
- Pagina unui rezultat: textul, datele, măsurătorile, starea. O ciornă se redeschide în redactare. Un rezultat finalizat se poate doar citi, copia din nou sau trece la revizie (etapa 2).
- „Fă ca la cazul acesta”: pornește un rezultat nou cu textul celui deschis, fără datele pacientului.

### Criterii de acceptare, etapa 1

- Un cont neaprobat nu poate vedea nimic din aplicație.
- `db/test_izolare.sql` trece. Există și un test la nivel de aplicație: două conturi, al doilea nu poate deschide prin adresă directă un rezultat al primului.
- Un rezultat se poate scrie cap-coadă doar din tastatură: alegere șablon, date, text, finalizare.
- Modificarea unui șablon nu schimbă niciun rezultat existent.
- După finalizare, textul din clipboard este identic cu `text_final`, iar `text_final` nu mai poate fi modificat.
- La un pacient cu examinare anterioară, panoul o arată fără nicio acțiune din partea medicului.
- Ciorna nu se pierde la închiderea neașteptată a paginii.

---

## Etapa 2: verificarea textului și revizia

### 2.1 Verificarea înainte de copiere

„Verifică și copiază” deschide un pas intermediar, pe aceeași pagină, cu lista problemelor și salt la fiecare:

| Verificare | Comportament |
|---|---|
| Goluri de măsurători necompletate | Listate, cu salt în text |
| Variante de șablon rămase în dublu | Semnalate când două rânduri marcate ca variante sunt amândouă prezente |
| Prescurtări de extins | Propuse cu forma lungă; „Extinde tot” sau una câte una |
| Posibile greșeli de tastare | Dicționar românesc fără diacritice, plus termenii tolerați ai contului; cuvintele scrise integral cu majuscule nu se verifică |
| Puncte de checklist nebifate | Listate |
| Date inversate | Avertisment |

Nimic nu blochează: „Revin la text” sau „Copiez oricum”. „Adaugă în dicționar” pe un cuvânt îl trece în `prescurtari` cu modul `tolereaza`.

### 2.2 Revizia

Reper vizual: mockup-ul „Revizie – după medicul coordonator”.

**Intrare**, din pagina unui rezultat finalizat:
- **Lipire** din clipboard (text simplu sau formatat; se păstrează doar textul).
- **Încărcare Word** (.docx). Dacă fișierul conține mai multe rezultate, aplicația îl propune pe cel potrivit după nume și dată; medicul confirmă. Dacă textul are deja marcaje (roșu = adăugat, tăiat = eliminat), ele se citesc direct ca diferențe.
- **Fără modificări**: buton care marchează rezultatul `verificat` fără revizie.
- Editare manuală a textului reviziei, pentru retușuri.

**Normalizare înainte de comparație**: se ignoră antetul și semnătura, rândurile rupte diferit, spațiile multiple, diferențele de diacritice și de majuscule la titlu. Sistemele din spitale formatează diferit textul copiat; comparația trebuie să reziste la asta.

**Comparația**: aliniere pe fraze, apoi diferențe la nivel de cuvânt în interiorul frazei. Fiecare diferență se salvează în `revizii_diferente` cu tipul `adaugat`, `taiat` sau `modificat`.

**Afișare**
- Rezumat: numărul de diferențe pe tip, sursa și data reviziei.
- „Text unic” (implicit): un singur text, adăugirile cu roșu, tăieturile barate, fiecare diferență numerotată.
- „Față în față”: cele două texte aliniate pe fraze; paragrafele identice se pot ascunde.
- Lista diferențelor, fiecare cu etichetă aleasă dintr-un clic. Etichetele vin din `etichete_diferente`.
- Notiță personală și bifa „caz interesant”.
- „Marchează verificat” trece starea în `verificat`. Diferențele neetichetate nu blochează.

Un rezultat poate avea mai multe revizii; se afișează ultima, cu acces la celelalte.

### 2.3 Propunerea pentru checklist

Când aceeași regiune anatomică apare repetat în diferențe etichetate „Ratat” pentru același șablon, aplicația propune un punct nou în checklist-ul lui. În această etapă, regula e simplă: medicul poate adăuga din ecranul de revizie un punct în checklist, cu un clic, pornind de la textul diferenței. Detectarea automată a repetărilor rămâne pentru mai târziu.

### Criterii de acceptare, etapa 2

- Lipirea aceluiași text ca rezultatul produce zero diferențe, indiferent de rânduri rupte, spații sau diacritice.
- O frază adăugată, una tăiată și o valoare schimbată într-o frază apar ca trei diferențe, cu tipurile corecte.
- Un fișier Word cu text roșu și text tăiat produce aceleași diferențe ca marcajele din fișier.
- Textul original al rezultatului rămâne neschimbat după oricâte revizii.
- Un cuvânt adăugat în dicționar nu mai e semnalat la rezultatele următoare.

---

## Etapa 3: statistici, căutare, import

### 3.1 Statistici

- Rezultate pe perioadă, modalitate, spital, medic coordonator, categorie de patologie.
- Revizii: procentul de rezultate cu diferențe, diferențe pe etichetă, pe tip de examinare și pe medic coordonator.
- Totul calculat pe datele contului; fără comparații între conturi.

### 3.2 Căutare în text

Căutare în textul rezultatelor (final sau ciornă), combinabilă cu filtrele din Rezultate. Exemplu de interogare care trebuie să meargă: toate rezultatele CT de torace cu contrast, din ultimul an, cu categoria „Tumoral”.

### 3.3 Importul istoricului

- Se rulează local, de către proprietar, direct în baza de date. Fișierele nu ajung în repository.
- `scripts/citeste_docx.py` citește fișierele Word în care rezultatele sunt puse unul după altul și desparte cazurile după antet: nume, apoi rândul cu datele (`zz.ll.aaaa/zz.ll.aaaa` și opțional `/nr`), apoi diagnosticul de trimitere.
- Pentru fiecare caz: textul fără fragmentele roșii și cu cele tăiate incluse devine `text_final`; textul cu fragmentele roșii și fără cele tăiate devine o revizie cu sursa `import`, cu diferențele citite din marcaje. Fragmentele albastre devin notiță.
- Rezultatele importate au `sursa = 'import'` și starea `verificat` dacă au marcaje, altfel `finalizat`.
- Spitalul și medicul coordonator se dau la import, pe fișier.

### Criterii de acceptare, etapa 3

- Importul aceluiași fișier de două ori nu dublează rezultatele.
- Numărul de cazuri importate dintr-un fișier corespunde numărului de antete găsite; cazurile nedespărțite sunt raportate, nu ignorate în tăcere.
- Statisticile unui cont nu se schimbă când alt cont adaugă date.

---

## Decizii deschise

| Subiect | Variantă implicită | Unde se schimbă |
|---|---|---|
| Pacienți cu același nume | An de naștere opțional pe pacient | `pacienti.an_nastere` |
| Numărul în zi: total sau pe spital și medic | Pe total, în ziua interpretării | view-ul `rezultate_cu_numar` |
| Formula de volum la prostată | AP × LL × CC × 0,52; densitate PSA = PSA / volum | funcțiile de calcul din formatul de șablon |
| Ce se copiază | Titlul examinării și textul, fără antet | acțiunea de copiere |
| Găzduire | Nedecisă | `CLAUDE.md` |
| Checklist pe margine, lângă paragrafe | Amânat; în etapa 1 e listă separată | — |
| Extragerea automată a măsurătorilor din text | Amânată; se introduc manual | — |
| Dictare vocală | În afara acestor etape | — |
