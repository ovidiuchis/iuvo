# Jurnalul deciziilor

Decizii luate înainte de primul rând de cod. Cele noi se adaugă la sfârșit, cu dată și motiv.

| Decizie | Motiv |
|---|---|
| Produs personal, independent de sistemul spitalului; textul ajunge acolo prin copiere | Medicul lucrează în mai multe spitale, cu sisteme diferite |
| Editor de text liber cu ajutoare, nu formular | În rezultatele reale, cam o linie din cinci rămâne identică cu șablonul |
| Toate variantele din șablon rămân vizibile; medicul șterge ce nu se aplică | Așa lucrează azi în Word |
| Checklist-ul avertizează, nu blochează | Medicul decide |
| Checklist ca listă separată în prima etapă | Legarea de paragrafe s-ar rupe des, fiindcă textul e rescris în mare parte |
| Prescurtările se extind la pasul de verificare, nu la tastare | Alegerea primului utilizator |
| Revizia se adaugă prin lipirea textului final sau prin fișier Word; diferențele se calculează | Efort minim; originalul rămâne neatins |
| Diferențele se etichetează manual (Ratat, În plus, Reformulare, Măsurătoare) | Aplicația nu poate ști sigur dacă o schimbare e omisiune sau stil |
| Numele pacientului se stochează necriptat; izolarea între conturi e în baza de date | Căutarea după fragment de nume și regăsirea examinărilor anterioare |
| Doar autorul adaugă revizii; medicul coordonator nu are cont | Alegerea primului utilizator |
| Numărul din zi se calculează, nu se stochează | Regula (pe total sau pe spital și medic) nu e încă fixată |
| Ordinea datelor se verifică în aplicație, nu în baza de date | Istoricul real conține rezultate cu datele inversate |
| Întunecat implicit, cu temă luminoasă | Sala de citire e în semiîntuneric |
| Direcția vizuală „Fișa clinică” | Aleasă de proprietar dintre trei propuneri |
| Numele Iuvo | Ales de proprietar; mărcile nu au fost verificate |

## Etapa 1, prima parte: structură, bază de date, autentificare (2026-12-29)

| Decizie | Motiv |
|---|---|
| Better Auth, mapat pe `utilizatori` prin migrarea `001_autentificare.sql` | Biblioteca permite redenumirea tabelelor și a coloanelor și id-uri uuid generate de bază. Ține însă parola în tabelul ei de conturi, deci `utilizatori.parola_hash` a fost scoasă; au apărut `email_verificat`, `imagine`, `actualizat_la` și tabelele `sesiuni`, `conturi_autentificare`, `verificari`. `rol` și `stare` au rămas neschimbate |
| Al doilea rol de bază de date, `iuvo_auth`, folosit doar de biblioteca de autentificare. **De confirmat de proprietar**: abate regula „aplicația se conectează cu rolul `iuvo_app`” | La autentificare trebuie găsit un cont după email și o sesiune după token înainte să existe un utilizator curent, ceea ce politicile lui `iuvo_app` nu permit (și nu trebuie să permită). `iuvo_auth` vede doar tabelele de identitate, nu are niciun drept pe date, poate crea doar conturi de medic în așteptare și nu poate schimba rolul sau starea. `iuvo_app` nu poate citi sesiunile și parolele. Alternativa, o politică mai largă pe `utilizatori` pentru `iuvo_app`, ar fi slăbit izolarea |
| Rolul și starea se citesc din bază la fiecare cerere, fără copie în cookie | Blocarea unui cont are efect de la cererea următoare |
| Accesul se verifică în fiecare pagină și acțiune de server, iar `cuUtilizator` refuză conturile neaprobate | Un layout nu se reexecută la fiecare navigare și nu acoperă acțiunile de server |
| Primul superadmin: contul se înregistrează obișnuit, apoi proprietarul rulează `npm run superadmin -- <email>` | Scriptul nu primește parole și nu depinde de formatul de hash al bibliotecii; dreptul îl dă tot doar proprietarul bazei |
| Superadminul nu poate bloca alt superadmin și nici pe sine | Să nu rămână aplicația fără administrator |
| Proprietarul primește dreptul de `SET ROLE` pe `iuvo_app` și `iuvo_auth` (fără moștenire) | Cerut de `test_izolare.sql` pe PostgreSQL 16+, unde proprietarul nu e superutilizator (cazul Neon) |
| Driver `pg`, prin pooler | Nu leagă proiectul de un furnizor de găzduire |
| `scripts/db.mjs` rulează schema, migrările și testul de izolare fără `psql`; migrările aplicate se țin în `migrari_aplicate` | Pe mașina de lucru nu există `psql` |
| Testele sunt de integrare, pe baza Neon de test | Regulile de acces stau în baza de date; un test cu baza simulată nu le-ar verifica |
| Tema se ține în `setari_user`, nu în cookie | E aceeași pe orice dispozitiv; paginile dinaintea autentificării sunt întunecate |

Rămase din 1.1: autentificarea în doi pași, resetarea parolei (cere trimitere de email, nedecisă) și limitarea încercărilor de autentificare cu stocare în bază (cea implicită e în memoria procesului).

## Direcția vizuală nouă (2026-12-29)

| Decizie | Motiv |
|---|---|
| Direcția „Fișa clinică” e înlocuită de griuri neutre cu un singur accent, albastru electric `#2454FF`; Inter și IBM Plex Mono | Cerută de proprietar. `DESIGN.md` a fost rescris |
| Tema întunecată rămâne implicită; paleta ei e derivată din aceleași griuri și același albastru | Paleta primită era doar cea luminoasă, iar regula cu sala de citire rămâne valabilă |
| În întuneric, accentul ca text și inelul de focus folosesc trepte mai deschise (`#8FA6FF`, `#5C7CFF`) | `#2454FF` pe fond închis are contrast de doar 3,2–3,6:1 |
| Pe suprafața secundară se folosește textul secundar, nu cel estompat | `#737373` pe `#F5F5F5` dă 4,35:1, sub pragul AA |
| Inter din distribuția oficială (`inter-ui`), cu `ss04` peste tot | Atkinson fusese ales fiindcă deosebește I, l și 1. Inter o face doar cu `ss04`, iar varianta subsetată din Fontsource nu conține aceste forme |
| Cifre tabulare doar în coloanele de cifre, nu global | În Inter lățesc și cratimele din textul obișnuit |
| Ștampila de stare rotită devine etichetă plată | Direcția nouă exclude elementele decorative. Confirmat de proprietar |
| Marca provizorie: semn „i” cu punct și numele cu literă mică, „iuvo”; monocromă, doar pictograma din filă e albastră | Cerut de proprietar, ca i-ul să se citească limpede; logoul se lucrează ulterior. În filă, un semn închis nu s-ar vedea pe teme întunecate |
| Slogan: „În ajutorul celor ce ajută oamenii”, vizibil pe paginile de autentificare și la hover sau focus pe marcă în aplicație | Ales de proprietar |
| Blocarea unui cont cere confirmare în rând | Un clic greșit lăsa un medic fără acces |
| Zero tăiat doar în textul rezultatului | Deosebește 0 de O la măsurători, fără să încarce restul interfeței |
| Tiparul e monocrom | Cerut de proprietar pentru rezultatele tipărite și exportate |
| Pagina „Despre Iuvo”, cu legătură în josul meniului, lângă utilizator: sensul cuvântului latin, chemarea medicului, rostul produsului | Cerută de proprietar. Pagină de citit (clasa `.proza`), fără afirmații despre produs dincolo de ce face efectiv |

## Nomenclatoare și șabloane (1.2 și 1.3, 2026-12-29)

| Decizie | Motiv |
|---|---|
| Nomenclatoarele stau într-o singură pagină cu file (`/nomenclatoare/<tip>`), într-un grup „Administrare” din josul meniului, alături de Conturi | Se folosesc rar; meniul principal rămâne pentru lucrul de zi cu zi |
| Rândurile se editează pe loc; „Salvează” apare doar pe rândul modificat, iar adăugarea e primul rând al listei | Fără ferestre suprapuse; Enter salvează |
| Arhivatele se văd cu „Arată și arhivatele” și se readuc de acolo. Prescurtările se șterg de tot | Schema nu are `arhivat` pe prescurtări și dă drept de ștergere doar acolo |
| Un nume deja folosit dă mesajul „Există deja în listă…”, cu trimitere la arhivate | Unicitatea din bază include și rândurile arhivate |
| Modalitățile se ordonează peste tot IRM, CT, US, RX | Ordinea din SPEC, nu cea alfabetică |
| În editorul de șablon regiunea se scrie liber, cu sugestii; dacă nu există pentru modalitatea aleasă, se creează | Nu trimite medicul în nomenclatoare în mijlocul lucrului |
| Etichetele se țin cu litere mici, fără dubluri, sortate | Altfel „Urgență” și „urgență” ar fi filtre diferite |
| Versiune nouă doar dacă diferă textul sau checklist-ul (id-uri, texte, ordine), după normalizarea sfârșiturilor de rând și a spațiilor de la capăt de rând | O salvare din alt browser nu trebuie să creeze versiuni identice |
| Punctele de checklist primesc un id scurt la creare, păstrat la redenumire și la mutare | Cerut de TEMPLATE-FORMAT, pentru bifele din rezultatele vechi |
| Căutarea în lista de șabloane se uită doar în titlu și variantă | Căutarea în text ar întoarce aproape tot; se poate adăuga |
| `volum` și `raport` sunt doar recunoscute și arătate ca gol; un volum fără măsurătoarea cu aceeași etichetă dă avertisment | Calculul ține de redactare (1.4) |
| Marcajele necunoscute și acoladele nepereche se arată ca text, cu avertisment sub previzualizare; salvarea nu e blocată | Cerut de SPEC |
| Fără migrare nouă | Schema inițială acoperă tot ce cer 1.2 și 1.3 |
| Referințele sunt amânate: prea complexe acum (majoritatea au imagini, iar legătura cu șabloanele nu e clară); tabelele `referinte` și `sabloane_referinte` rămân în schemă, nefolosite | Hotărât de proprietar după ce le-a văzut. Codul scris pentru ele a fost scos |

## Siglă (2026-12-29)

| Decizie | Motiv |
|---|---|
| Sigla din `brand/` înlocuiește marca provizorie: în meniu, pe paginile de autentificare, ca titlu în „Despre Iuvo” și ca pictograme | Ramura `sigla`, integrată după `brand/README.md` |
| În interfață sigla ia culorile temei (`--ink`, punctul în `--pen`), nu bleumarinul `#18246B` din fișiere | Așa cere README-ul pentru componentă; în plus, `--rail` nu mai există de la trecerea pe griuri |
| Pictogramele rămân cum sunt în `brand/`, cu fondul `#2438A6`, deși accentul aplicației e acum `#2454FF` | README-ul interzice redesenarea în cod. De hotărât de proprietar dacă se regenerează pictogramele pe accentul nou |
| Titlul din „Despre Iuvo” e sigla, nu „iuvo” scris cu Inter și punct albastru | Regula „literele nu se rescriu cu alt font” |

## Examinări reale în baza de lucru

- La cererea explicită a proprietarului, în contul lui din baza de lucru s-au importat 100 de examinări reale, cu numele reale ale pacienților (fără pseudonime). Datele există doar în bază și în `date/` (ignorat de git); în repository nu intră niciun nume și niciun text.
- Se rulează local, în doi pași: `python scripts/extrage_cazuri.py "<dosarul cu fișierele Word>" --cate 100` scrie `date/cazuri.json`, apoi `node --env-file-if-exists=.env.local scripts/importa_cazuri.mjs <email> [--aplica]` (fără `--aplica` e simulare). Importul inserează ca `iuvo_app`, cu `app.user_id` pe tranzacție.
- Cheia de idempotență: pacient (nume, fără deosebire de majuscule), data examinării, data interpretării, modalitate, titlu. A doua rulare nu adaugă nimic. Pacienții se refolosesc după nume; omonimii nu se pot deosebi, fiindcă fișierele nu au anul nașterii.
- Maparea e cea din SPEC 3.3: `text_final` fără roșu și cu textul tăiat, revizia nr. 1 cu sursa `import` și diferențele din marcaje (tăiat lipit de adăugat în același paragraf = `modificat`), albastrul în `notita`, starea `verificat` când există marcaje, altfel `finalizat`. `text_final` nu conține titlul examinării, care stă în `titlu`.
- Alegerea celor 100: cele mai recente zece din fiecare fișier (pereche medic–spital), apoi cele mai recente cu revizie până la 40, apoi cele mai recente în general.
- Legături lăsate goale în loc de ghicit: șablonul se leagă doar când un singur șablon are exact titlul examinării; regiunea se trece doar dacă există în nomenclator; contrastul doar când reiese din titlu.
- Fără loc în schemă: numărul din zi scris în fișier (în aplicație e calculat) și ora. `finalizat_la`, `verificat_la` și `creat_la` primesc ziua interpretării, cu minutele în ordinea din fișier, ca numărul calculat să urmeze ordinea reală. Măsurătorile nu se extrag din text (SPEC 1.4).

## Liste, filtre și meniu (trecerea de folosire peste șabloane și nomenclatoare)

Cerute de proprietar: filtre fără buton, fără derularea paginii, meniu care se restrânge la pictograme.

- **Filtrarea se face în browser.** Lista de șabloane și fiecare nomenclator ajung întregi în pagină (zeci până la sute de rânduri pe cont), iar căutarea și filtrele se aplică pe loc. La șabloane filtrele se scriu și în adresă, ca să fie regăsite la întoarcerea din editor. Dacă un cont ajunge la mii de rânduri, se trece la căutare pe server.
- **Căutarea la șabloane** se uită în titlu, variantă, regiune, modalitate și etichete (înainte: doar titlu și variantă), fără diacritice.
- **Coloana „Versiune” a ieșit din lista de șabloane**; versiunea se vede în editor. Varianta stă lângă titlu.
- **Editorul de șablon**: câmpurile pe un rând, textul și panoul din dreapta pe înălțimea rămasă; checklistul e o filă lângă previzualizare; marcajele sunt într-un ajutor pliabil. La închiderea filei cu modificări nesalvate browserul întreabă; navigarea din meniu nu e oprită, dar starea „Modificări nesalvate” se vede lângă butonul de salvare.
- **Nomenclatoare**: vin și arhivatele, ascunse până sunt cerute; acțiunile unui rând apar când ești pe el; fragmentele se editează într-un câmp care crește cât textul (`field-sizing`, deci în Firefox rămâne pe un rând).
- **Starea meniului** (deschis sau restrâns) se ține într-un cookie, nu în `setari_user`: e o preferință a ecranului, nu a contului, și așa nu cere migrare.
- **„Despre Iuvo”** a trecut în grupul de jos al meniului, lângă Nomenclatoare și Conturi.

## Statistici (SPEC 3.1)

Făcute înaintea etapei 2, la cererea proprietarului, pe datele care există deja (rezultate importate, cu revizii și diferențe).

- **Ce se numără.** Rezultatele finalizate sau verificate, nearhivate. Ciornele nu intră în cifre; numărul lor apare separat, ca mențiune.
- **Perioada se aplică pe data interpretării**, nu pe data examinării: e ziua în care rezultatul a fost scris. Implicit: anul curent.
- **„Cu diferențe”** = ultima revizie a rezultatului are cel puțin o diferență (reviziile mai vechi nu se adună). **„Revizuit”** = are o revizie sau e marcat verificat fără modificări.
- **Procentul „cu diferențe” e din toate rezultatele grupei**, cum cere SPEC, nu doar din cele revizuite; coloana „Revizuite” stă alături, ca procentul să poată fi citit corect. O grupă fără niciun rezultat revizuit arată „–”, nu 0%.
- **„Tip de examinare”** = titlul rezultatului, exact cum e scris; titlurile nu se normalizează și nu se grupează pe regiune.
- **Diferențele fără etichetă** (toate cele din import) apar pe rândul „Fără etichetă”; rezultatele fără spital, medic sau categorie, pe rânduri „Fără …”. Nu se ascund și nu se redistribuie.
- **Totul se calculează în baza de date**, cu rolul `iuvo_app` și securitatea la nivel de rând, deci doar pe datele contului; nu există comparații între conturi. Filtrele (perioadă, date scrise de mână, modalitate, spital, medic) stau în adresă și recalculează pagina la fiecare schimbare, fără buton.
- **Graficul în timp** se împarte singur: pe zile până la 45 de zile, pe luni până la trei ani, apoi pe ani; intervalele fără rezultate apar goale, nu sunt sărite. E desenat în HTML și CSS, fără bibliotecă de grafice.
- **Statisticile nu interpretează nimic**: numără și grupează. Propunerea de puncte de checklist din diferențe (SPEC 2.3) nu e aici.

## Rezultate (1.6)

- **Pagina se numea „Istoric”** și a fost redenumită „Rezultate” (cerut de proprietar, 29.12.2026): lista cuprinde și ciornele, iar „istoric” se poate citi ca istoricul pacientului. S-au schimbat meniul, pictograma, adresa (`/rezultate`), textele și numele din cod; `/istoric` redirecționează la adresa nouă. Lista stă în `src/lib/lista-rezultate.ts`, fiindcă `src/lib/rezultate.ts` (ciorna și finalizarea) exista deja.
- **Filtrarea se face în baza de date**, nu în browser ca la șabloane: istoricul unui cont ajunge la mii de rezultate. Lista cere serverului o pagină de 50 la fiecare schimbare de filtru (tastarea așteaptă 200 ms) și următoarele pagini când capătul listei intră în vedere. Filtrele stau și în adresă.
- **Perioada se aplică pe data interpretării** (ziua în care a fost scris rezultatul), nu pe data examinării; lista e ordonată tot după ea, cele mai recente întâi. Așa se potrivește cu numărul din zi și cu indexul existent.
- **Căutarea după nume** ignoră majusculele și diacriticele de ambele părți și cere ca fiecare cuvânt scris să se regăsească în nume, în orice ordine.
- **Filtrele de spital, medic și categorie** arată și rândurile arhivate din nomenclatoare, fiindcă rezultatele vechi trimit la ele. Valorile de filtru nevalide din adresă se ignoră.
- **O ciornă nu are pagină în Rezultate**: rândul ei duce direct în redactare, iar `/rezultate/<id>` al unei ciorne redirecționează acolo.
- **Pagina unui rezultat** (`/rezultate/<id>`) e doar de citit: textul așa cum se copiază (titlu, rând liber, `text_final`, regula din Redactare), datele, măsurătorile completate, notița. Dacă există revizie, se vede ultima (cu alegere între ele când sunt mai multe): textul ei și lista diferențelor, tăieturile barate și adăugirile în roșul stiloului. Etichetarea diferențelor, „Text unic” și „Față în față” rămân pentru etapa 2.
- **„Fă ca la cazul acesta”** cere numele pacientului nou chiar în pagină și pornește o ciornă în sesiunea zilei, cu datele de azi. Se copiază examinarea (modalitate, regiune, contrast, titlu, versiunea de șablon, deci și checklistul) și textul; nu se copiază nimic despre pacientul vechi: date, diagnostic de trimitere, măsurători, notiță, bife.
- **Fără migrare**: indecșii existenți (`rezultate_pe_zi`, trigram pe numele pacientului) ajung la volumul de acum. Căutarea fără diacritice nu folosește indexul trigram; dacă devine lentă la zeci de mii de pacienți, se adaugă un index pe expresia normalizată.

## Sesiunea zilei, Redactare, Verifică și copiază (SPEC 1.4–1.5)

**Sesiunea zilei**
- Stă în `setari_user` (spital și medic curent), se alege pe pagina `/sesiune` și apare ca un card în meniu, sub navigarea principală. În meniul restrâns rămâne o pictogramă cu numărul de azi; restul apare ca indiciu.
- „Rezultate azi” = rezultatele nearhivate cu data interpretării azi, ciorne incluse. „Azi” e ziua din România (`Europe/Bucharest`), nu a serverului.
- Fără sesiune, Redactare trimite întâi la `/sesiune`. Un rezultat nou preia spitalul și medicul din sesiune; ulterior nu se mai schimbă din ecranul de redactare.

**Pornirea unui rezultat**
- Se cer pacientul și apoi șablonul, pe același ecran. Abatere de la SPEC (care pune doar căutarea șablonului): `rezultate.pacient_id` e obligatoriu, deci ciorna nu poate exista în bază fără pacient, iar o ciornă ținută doar în browser s-ar pierde.
- Pacientul: căutare pe loc după o bucată de nume. Dacă numele scris nu există întocmai, varianta implicită la Enter e „pacient nou”; un pacient existent se alege cu săgețile. Același nume scris de mână, fără an, refolosește pacientul existent (doi omonimi se deosebesc doar prin anul nașterii).
- Șabloanele folosite recent apar primele. Nu se poate porni un rezultat fără șablon.
- Sub titlu apar ciornele deschise, ca să poată fi reluate până există pagina Rezultate.

**Textul ciornei**
- Ciorna e text simplu, exact ce se vede. La pornire, din șablon: titlurile de secțiune (`## `) dispar, variantele (`/ `) devin text obișnuit, golurile devin `___` (câte unul pentru fiecare dimensiune, despărțite prin `/`), iar rândurile opționale își păstrează `? ` în față.
- **Calculele din șablon (`{{=volum(...)}}`, `{{=raport(...)}}`) apar deocamdată ca gol de completat de mână.** Abatere de la TEMPLATE-FORMAT: după ce golurile devin text, legătura dintre o valoare scrisă și calculul ei nu mai există. Se poate relua odată cu extragerea măsurătorilor din text (etapa 2).
- Golurile cu etichetă nu creează singure rânduri de măsurători (SPEC 1.4: în această etapă măsurătorile se adaugă de mână).

**Editorul**
- Fără bibliotecă de editor: un `textarea` cu literele transparente, peste care un strat desenează același text cu marcajele lui (rânduri opționale gri și cursive, goluri, sugestia estompată). Câmpul de text e cât tot textul, iar derularea o face panoul din jur.
- Cursivul rândurilor opționale e forma dreaptă înclinată de browser (familia `InterDrept`, declarată doar cu fața dreaptă), nu italicul adevărat: italicul are alte lățimi de literă și cursorul n-ar mai cădea pe text.
- `Tab` sare la următorul gol sau rând opțional de sub cursor; pe un rând opțional îl păstrează (scoate `? `), iar `Del` îl șterge cu totul. Când nu mai e nimic de completat mai jos, `Tab` trece la câmpul următor, ca tastatura să nu rămână prinsă în editor. `Shift+Tab` merge înapoi la fel.
- Modificările făcute de taste (păstrare, ștergere, sugestie, fragment) trec prin `execCommand('insertText')`, ca `Ctrl+Z` să le desfacă.
- Completarea: după trei litere la început de frază apare, estompat, cea mai folosită frază a medicului care începe așa; `Tab` o acceptă, `Esc` o ascunde. Sursa: fragmentele de tip frază și frazele care apar în cel puțin două rezultate finalizate ale contului (cele scrise o singură dată țin de un caz). Nimic nu vine din afara contului.
- „+ Fragment” (`Ctrl+Spațiu`) și „+ Recomandare” (`Ctrl+Shift+Spațiu`): listă cu căutare, Enter inserează la cursor și numără folosirea.

**Salvarea automată**
- La două secunde după ultima schimbare, la `Ctrl+S` și la ascunderea paginii. Se salvează textul, bifele, datele, diagnosticul, categoria și pacientul.
- La fiecare tastă textul se scrie și în `localStorage`, pe calculatorul medicului; copia se șterge după salvarea reușită. La redeschidere, dacă există o copie mai nouă decât ciorna de pe server, se folosește ea. Așa se acoperă închiderea neașteptată din cele două secunde.
- Schimbările se recunosc comparând ce e pe ecran cu ce se știe salvat, nu numărând evenimente.

**Verifică și copiază (varianta minimă)**
- `text_final` e doar corpul rezultatului: ciorna fără rândurile opționale rămase neatinse, fără spații la capăt de rând, fără goluri duble între paragrafe. Titlul examinării stă în coloana `titlu`.
- **Ce se copiază se compune mereu din `titlu`, un rând liber și `text_final`** (`textDeCopiat`), la fel pentru rezultatele scrise în aplicație și pentru cele importate, în care `text_final` nu conține titlul. Precizare față de SPEC: criteriul „textul din clipboard este identic cu `text_final`” se citește „identic cu `titlu` + rând liber + `text_final`”; testul verifică această compunere.
- Copierea pornește în aceeași apăsare de tastă (`Ctrl+Enter` sau buton), apoi serverul fixează textul și întoarce ce a fixat; dacă diferă de ce s-a copiat, se copiază din nou. Golurile `___` rămase necompletate nu blochează finalizarea: verificările vin în etapa 2.
- Un rezultat fără text nu se finalizează. Un rezultat finalizat se deschide doar pentru citit și „Copiază din nou”.

**Panoul din dreapta**
- Checklistul e cel al versiunii de șablon de la care a pornit rezultatul; bifele se salvează odată cu ciorna.
- Măsurători: o valoare se scrie ca `12/8/5`. „Anterior” e ultima măsurătoare cu aceeași etichetă a aceluiași pacient, din rezultate încheiate; etichetele măsurate data trecută apar singure, „de completat”. „Crescut” sau „scăzut” compară aritmetic cea mai mare dimensiune; nu e o interpretare.
- Examinarea anterioară: ultimul rezultat încheiat al aceluiași pacient, și dintre cele importate (fără șablon, fără măsurători). Concluzia e ce urmează după ultimul rând care începe cu „Concluzi…”, altfel ultimul paragraf.
- Referințele pentru șablon rămân amânate.

## Un singur ecran pentru rezultatul încheiat

Un rezultat finalizat sau verificat se vede doar la `/rezultate/[id]` (`FisaRezultat`). `/redactare/[id]` lucrează numai pe ciorne și trimite acolo orice rezultat încheiat; „Verifică și copiază” duce tot acolo, cu rezultatul copierii în adresă (`?copiat=1` sau `0`). Deschis din Rezultate, ecranul are doar „Copiază” și „Fă ca la cazul acesta” (cerința proprietarului). Imediat după finalizare apare în plus „Rezultat nou”, ca buton principal și cu focusul pe el, ca următorul rezultat să pornească din tastatură. Componenta `RezultatFinalizat` a fost scoasă.

## Ștergerea ciornei și confirmarea la finalizare (cerute de proprietar)

- **O ciornă se poate șterge**, cu măsurătorile ei; pacientul rămâne. E singura abatere de la „nimic nu se șterge fizic” și e notată în `CLAUDE.md`. Migrarea `002_stergere_ciorne.sql` dă aplicației dreptul de ștergere pe `rezultate` și îl restrânge printr-o politică restrictivă la rândurile cu starea `ciorna` și fără `text_final`; testul de izolare verifică refuzul pentru un rezultat finalizat.
- **Butonul principal din redactare se numește „Finalizează”** (în SPEC: „Verifică și copiază”) și cere o confirmare pe rândul de sub antet: după finalizare textul nu mai poate fi modificat, iar rezultatul nu mai poate fi șters. `Ctrl+Enter` deschide confirmarea, `Enter` finalizează și copiază, `Esc` renunță. „Șterge ciorna” folosește același rând de confirmare.

## Marcaje completate la finalizare (cerute de proprietar)

- `{{eu}}`, `{{pacient}}`, `{{dataex}}`, `{{datain}}`, `{{diagnostic}}` și `{{m:Eticheta}}` (vezi `docs/TEMPLATE-FORMAT.md`). Proprietarul a ales: valorile se pun **la finalizare**, nu în timpul scrisului, iar măsurătorile se leagă **după nume**, nu după poziție (`{{m1}}`), ca o valoare să nu poată ajunge în altă frază dacă se schimbă ordinea rândurilor.
- Calculul se face de două ori cu aceeași funcție pură (`textFinalDin`): în browser, pentru clipboard, și pe server, la fixarea lui `text_final`; dacă diferă, se copiază din nou textul serverului.
- Urmare: `text_final` poate conține numele pacientului și datele, dacă șablonul le cere. Rămâne valabil că antetul cu date de pacient nu se adaugă de la sine la copiere.
- Golurile cu etichetă (`{{d/d/d:Eticheta}}`) rămân goluri de completat în text; nu completează încă tabelul de măsurători.

## Setări de copiere (cerute de proprietar)

- Pagina `/setari`, în grupul de jos al meniului. Setările stau în `setari_user` (migrarea `003_setari_copiere.sql`), cu valorile permise impuse și în baza de date prin `check`.
- **Font**: Arial, Times New Roman, Calibri, Cambria, Verdana, Tahoma sau „Fără formatare (text simplu)”. **Implicit e „Fără formatare”**, adică exact ce se întâmpla până acum; formatarea apare doar când medicul o alege.
- **Mărime**: 9–14 puncte, implicit 11. **Spațiere între rânduri**: la un rând, 1,15 sau 1,5. **Titlul examinării îngroșat**: da, implicit. Atât: fiecare are efect vizibil la lipire. Nu s-au pus culori, aliniere, margini sau îngroșarea „Concluziilor” (ar cere ca aplicația să ghicească structura textului).
- **Ce ajunge în clipboard**: mereu `text/plain`, neschimbat (`textDeCopiat`); criteriul din SPEC rămâne valabil. Când e ales un font, în același gest se pune și `text/html`: câte un `<p>` pe rând, cu `margin:0`, fontul, mărimea în `pt` și `line-height` în procente scrise pe fiecare paragraf, rândurile goale ca `&nbsp;`, titlul (primul rând) în `<b>`. Programul în care se lipește alege: Word ia HTML-ul, un câmp de text simplu ia textul.
- Dacă browserul nu poate scrie HTML (`ClipboardItem` lipsă sau refuz), se copiază doar textul, ca înainte.
- Lipirea reală în Word sau în sistemul spitalului nu a fost verificată automat; s-a verificat ce se scrie în clipboard. „Copiază exemplul” din pagina de setări e pentru proba de mână.

## Pagina publică de prezentare (cerută de proprietar)

- **`/` fără cont arată prezentarea** (`src/components/Prezentare.tsx`), nu mai trimite la autentificare. Cu cont aprobat, `/` duce ca până acum la `/redactare`; cu cont neaprobat sau blocat, la `/in-asteptare`. Paginile de autentificare și înregistrare nu s-au schimbat.
- **Scrie doar ce face aplicația azi**: șabloane, redactare cu ajutoare lângă text, finalizare și copiere, revizia coordonatorului, izolarea conturilor în baza de date, aprobarea manuală. Nu promite certificări, criptare, conformitate sau găzduire, fiindcă nu sunt hotărâte. Fără mărturii, cifre sau capturi; ilustrația e HTML cu text vădit inventat.
- **E singura pagină indexabilă**: își pune singură `robots: index` în metadate, peste `noindex`-ul din layout-ul rădăcină. `robots.txt`, antetele și adresa canonică (cere domeniul final) rămân de hotărât după auditul de securitate.
- **Vizitatorul fără cont vede tema întunecată**, cea implicită; tema se ține în setările contului și nu există comutator pe pagina publică.

## Revizia medicului coordonator, adăugată din Rezultate (cerută de proprietar)

Prima bucată din fluxul de revizie (SPEC 2.2), adusă înaintea etapei 2: doar **lipirea** textului.

- **Unde**: în fișa rezultatului (`/rezultate/[id]`), butonul „Adaugă revizia” deschide pe loc, în locul textului, câmpul în care se lipește textul întors de coordonator (`Ctrl+Enter` salvează, `Esc` renunță). În lista rezultatelor, rezultatele încheiate fără revizie au pe rând legătura „Adaugă revizia”, care deschide fișa cu câmpul gata, și există filtrul „Fără revizie” (`?revizie=fara`).
- **Ce se salvează** (`adaugaRevizie` din `src/lib/lista-rezultate.ts`): un rând în `rezultate_revizii` cu sursa `lipit` și diferențele în `revizii_diferente`, fără etichetă, la fel ca rândurile importate. `text_final` nu se atinge. Se scrie și `revizie.adaugata` în `audit_log` (doar numărul reviziei și numărul de diferențe, fără text).
- **Starea**: rezultatul trece în `verificat` la salvarea reviziei, ca la cazurile importate cu revizie.
- **„Marchează verificat”** (cerut de proprietar; „Fără modificări” din SPEC): în fișa unui rezultat finalizat fără revizie, trece starea în `verificat` fără niciun rând de revizie (`marcheazaVerificat`). Cere o confirmare pe loc, fiindcă starea nu se mai întoarce la `finalizat`. „Verificat fără modificări” se deosebește de „verificat cu revizie” doar prin lipsa rândului din `rezultate_revizii`; statisticile îl numără deja ca revizuit, fără diferențe. O revizie se poate adăuga și după. În `audit_log` se scrie `rezultat.verificat` cu id-ul rezultatului, fără alte detalii. În listă nu are legătură pe rând (nu încape curat lângă „Adaugă revizia”); se face din fișă.
- **Filtrul „Fără revizie”** arată doar rezultatele în starea `finalizat` fără revizie, adică cele care încă așteaptă răspunsul coordonatorului; cele marcate verificate dispar din el.
- **Titlul**: dacă primul rând lipit e titlul examinării (comparat fără diacritice și majuscule), se scoate, fiindcă `text_final` e doar corpul, iar titlul pleacă la copiere odată cu el. Alt antet sau semnătura NU se recunosc: dacă sunt lipite, apar ca adăugiri.
- **Comparația** (`src/lib/comparatie.ts`, funcție pură): frazele se aliniază, apoi, în frazele care seamănă (cel puțin jumătate din cuvinte comune), diferențele se iau pe cuvinte. Nu contează rândurile rupte diferit, spațiile, diacriticele, majusculele și punctuația lipită de cuvânt. Fiecare bucată schimbată e o diferență `adaugat`, `taiat` sau `modificat`.
- **Mai multe revizii**: se pot adăuga („Altă revizie”); primesc numărul următor, se afișează ultima. O revizie lipită greșit nu se șterge (regula proiectului), se adaugă alta.
- **Rămas din SPEC 2.2/2.3**: încărcarea Word și citirea marcajelor, editarea manuală a reviziei, ignorarea antetului și a semnăturii, afișarea „text unic” cu diferențele în text și cea „față în față”, etichetarea diferențelor dintr-un clic, adăugarea unui punct în checklist pornind de la o diferență.

## Ajutor contextual pe fiecare ecran (cerut de proprietar)

- Un singur mecanism, același peste tot: butonul „Ajutor” din josul meniului (deci în același loc pe orice ecran, și cu meniul restrâns) și tasta `?` când nu scrii într-un câmp. Deschid un panou peste marginea dreaptă, cu explicațiile paginii pe care ești; `Esc` îl închide și întoarce cursorul de unde a plecat.
- Panoul nu e modal și nu mută pagina: textul în lucru rămâne neatins și se poate scrie mai departe cu panoul deschis. Nu apare niciodată singur; fără tururi și fără baloane.
- Conținutul stă într-un singur fișier, `src/lib/ajutor.ts`, pe adrese: câteva rânduri „ce faci aici”, tabelul de scurtături, apoi secțiuni pliabile. Scrie doar ce face codul: calculele din șabloane și legarea golurilor cu etichetă de tabelul de măsurători sunt spuse ca nefăcute încă, la fel verificarea care va folosi prescurtările.
- `src/lib/ajutor.test.ts` pică dacă apare o pagină în `src/app/(app)` fără intrare de ajutor. Când se schimbă un ecran, se schimbă și intrarea lui.
- În editorul de șablon, lista lungă de marcaje de sub text a fost înlocuită cu un rând scurt și o legătură care deschide panoul, unde fiecare marcaj are exemplu.

## Pagina de prezentare, a doua trecere (proprietarul: „pare prea făcută de AI”)

- Am scos schema obișnuită (titlu lângă o casetă de produs, pași numerotați, grilă de avantaje, încheiere centrată). Pagina se explică acum prin materialul aplicației: titlul e corectat cu stiloul roșu al reviziei („de la zero” tăiat, „din șabloanele tale” adăugat), iar pașii sunt o foaie de rezultat cu note pe margine, câte una pentru fiecare lucru pe care îl face Iuvo în acel loc.
- Datele sunt rânduri de fișă (termen, explicație), iar încheierea e intrarea de dicționar a cuvântului lângă slogan, aliniată la stânga, cu o singură acțiune.
- Singura mișcare rămâne trecerea stiloului, acum pe titlu.

## Import complet în contul medicului

- La cererea proprietarului, materialele medicului (nomenclatoare, fragmente, șabloane și toate examinările din fișierele sursă) au fost importate și în contul medicului, cu aceleași scripturi. `extrage_cazuri.py` fără `--cate` scrie toate cazurile; limita de 100 de la primul import a fost cerută atunci, nu venea din sursă.
- `importa_extras.mjs` și `importa_cazuri.mjs` citesc acum contul cu rolul `iuvo_auth`, într-o tranzacție anulată, în loc să ridice temporar politicile forțate de pe `utilizatori`: așa nu mai blochează tabelul cât lucrează cineva în aplicație. Emailul se compară fără a ține cont de majuscule.
- Cazurile fără titlu de examinare recunoscut sau cu date nevalide nu se importă; scriptul de extragere le numără la „lăsate deoparte”.

## Două baze: cea cu date reale și cea de test (hotărât de proprietar după audit)

- Baza existentă (`iuvo-app`) rămâne cea de producție, cu datele reale. Pentru teste și probe s-a făcut un proiect Neon separat, `iuvo-test`, în aceeași regiune. Proiect separat, nu ramură: o ramură ar fi copiat datele reale.
- `npm test` citește numai `.env.test` și refuză să pornească fără `IUVO_BAZA_DE_TEST=da`; aceeași pază e și în `mediuDeTest()`. Testele nu mai pot ajunge la baza cu date reale și nu-i mai blochează tabelele.
- Rămas: serverul local de dezvoltare încă pornește pe `.env.local`, adică pe datele reale. Până la găzduire, asta ține loc de producție. Parola rolului proprietar al bazei reale stă încă în `.env.local` pe calculatorul de lucru.

## Reparații după auditul de securitate (29.12.2026)

Raportul a găsit izolarea din baza de date corectă; riscurile erau în jurul ei. S-a reparat ce nu cerea o hotărâre a proprietarului:

- **Numele căutat în Rezultate nu mai ajunge în adresă.** Textul căutării stă în `sessionStorage` (doar fila curentă) și nu se citește din `?q=`. Celelalte filtre rămân în adresă.
- **Copia locală a ciornei** poartă id-ul contului și trăiește cel mult 24 h; la deschiderea editorului se șterg copiile altui cont și cele expirate. „Ieși din cont” șterge toate cheile `iuvo:` din browser. La expirarea sesiunii copia NU se șterge: salvarea automată primește un mesaj, editorul rămâne pe ecran și salvează singur după reautentificare.
- **Sesiunea ține 12 ore de la autentificare și nu se prelungește prin folosire** (`expiresIn` + `disableSessionRefresh`); cookie-ul e de sesiune (`rememberMe: false`), deci dispare la închiderea browserului. Biblioteca dă sesiunilor fără „ține-mă minte” 24 h fix, de aceea termenul se scrie într-un `databaseHooks.session.create.before`. Hotărât de proprietar. Blocarea la inactivitate și 2FA rămân de făcut.
- **Blocarea unui cont îi șterge sesiunile**, prin conexiunea `iuvo_auth` (rolul aplicației nu are drepturi pe `sesiuni`).
- **Antete de securitate** pe toate răspunsurile (`next.config.ts`): CSP, HSTS, `nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Permissions-Policy`, `X-Robots-Tag: noindex` pe tot în afară de „/”; `robots.txt` permite doar „/”. CSP-ul lasă încă scripturi și stiluri inline (`'unsafe-inline'`), fiindcă Next le folosește la hidratare; varianta strictă cere un nonce pe fiecare cerere, adică un middleware și randare dinamică peste tot. Rămâne de făcut odată cu alegerea găzduirii.
- **Migrarea 004**: `app_este_superadmin()` caută schema temporară ultima; rolurile nu mai pot crea tabele temporare; conturile le poate crea doar `iuvo_auth`; `iuvo_app` nu mai inserează în `utilizatori` și poate scrie doar `stare`, `aprobat_de`, `aprobat_la`. Testul de izolare verifică acum pe catalog că orice tabel din `public` are securitatea pe rând activată și forțată (excepție: `migrari_aplicate`, nevăzut de rolurile aplicației).
- **Cookie `Secure`** scris explicit pentru producție (`useSecureCookies`), indiferent de `BETTER_AUTH_URL`.
- **Validări**: id-urile venite din browser care nu sunt uuid dau mesaj, nu eroare de server (`cereId`); limite de lungime pe textele primite (`cereLungime`); `htmlDeCopiat` acceptă doar valorile din listele închise.
- **`.gitignore`**: `.claude/`, `.agents/`, `__pycache__/`, jurnale, copii de bază, scripturi temporare de captură.
- **Nefăcut: `import 'server-only'`** în `db.ts` și `auth.ts`. Pachetul nu e instalat (ar fi o dependență nouă) și ar strica testele și scripturile care importă aceste module în afara lui Next.

Rămân de hotărât de proprietar: separarea bazei de producție de cea de dezvoltare și teste (în lucru), blocarea la inactivitate și 2FA, limitarea încercărilor de autentificare cu stocare în bază, închiderea înregistrării sau verificarea emailului, resetarea parolei, jurnalul de audit extins.

## Găzduire pe Vercel, domeniul iuvo.ro (hotărât de proprietar)

- Vercel, funcții în `fra1` (`vercel.json`), lângă baza Neon. DNS pe Cloudflare, recomandat fără proxy („DNS only”): cu proxy, traficul ar fi descifrat și la Cloudflare, iar Vercel n-ar mai vedea adresa medicului. Pașii sunt în `docs/LANSARE.md`. Nu s-a adăugat niciun pachet al furnizorului; singurul lucru legat de el e numele antetului din care se citește adresa clientului (`ANTETE_IP` în `auth.ts`, activ doar când există variabila `VERCEL`).
- **Limitarea încercărilor** (audit, I2): contorul bibliotecii de autentificare stă în baza de date (`limite_cereri`, doar pentru `iuvo_auth`), fiindcă instanțele nu au memorie comună. 5 autentificări pe minut și 5 înregistrări la 10 minute de la o adresă. E pornită doar în producție; testele o pornesc pe o instanță separată (`creeazaAuth(true)`), ca înregistrările din celelalte teste să nu se lovească de ea. Limita e pe adresă, nu pe cont: blocarea unui cont după multe parole greșite de la adrese diferite rămâne de făcut.
- **Jurnalul de acces** (audit, I6): `autentificare`, `autentificare.esuata`, `iesire` (scrise de `iuvo_auth`, cu adresă și agent; politica îi lasă doar aceste trei evenimente și nu îi dă citire), `rezultat.finalizat`, `rezultat.deschis`, `rezultat.copiat`, `ciorna.stearsa`. Doar id-uri. `user_id` a devenit opțional, pentru încercările cu un email necunoscut; emailul încercat nu se păstrează (acolo ajung și parole tastate greșit în câmpul de email).
- Scrierea în jurnal nu oprește acțiunea: în tranzacție stă într-un punct de salvare, iar deschiderea fișei se notează după ce pagina a plecat (`after`). Copierea făcută odată cu finalizarea nu are rând separat: o acoperă `rezultat.finalizat`. Copierea din fișă o anunță browserul, deci un client modificat o poate ocoli; deschiderea fișei se scrie pe server.
- Conexiunile: pool-urile `pg` închid conexiunile nefolosite după 10 secunde și au termen de 10 secunde la conectare. Nu s-a adăugat `@vercel/functions` (`attachDatabasePool`); dacă apar conexiuni rămase agățate la înghețarea funcțiilor, acela e pasul următor și cere acordul proprietarului, fiind pachet de furnizor.

## Jurnalul citit de superadmin (cerut de proprietar, 29.12.2026)

- **Pagina `/jurnal`**, lângă Conturi, doar pentru superadmin: toate intrările din `audit_log`, cele mai noi întâi, cu filtre pe fel de eveniment, cont, perioadă și adresă IP. Sub titlu: câte autentificări au eșuat în ultimele 24 de ore și de la câte adrese.
- **Accesul e în baza de date** (migrarea 006): politica `jurnal_superadmin` dă citire peste toate conturile doar superadminului aprobat. Pe tabelele de date superadminul nu are în continuare nicio politică, iar pagina nu face nicio legătură cu ele: un rezultat apare ca primele 8 caractere din id, fără pacient și fără text. Singurele nume arătate sunt ale conturilor.
- **Păstrare 12 luni**, fiindcă adresele IP sunt date personale. Politica `jurnal_curatare` e singura cale de ștergere din jurnal: doar superadminul, doar intrări mai vechi de 12 luni. Ștergerea rulează la fiecare deschidere a paginii (`curataJurnalul`). Nu s-a adăugat o sarcină programată la furnizor; dacă pagina nu e deschisă cu lunile, intrările vechi rămân până la următoarea deschidere.
- **Filtrele nu se scriu în adresa paginii**: o adresă IP n-are ce căuta în istoricul browserului.
- Deschiderea jurnalului de către superadmin nu se jurnalizează.

## Șablonul de export (cerut de proprietar, 29.12.2026)

- **Ce se copiază hotărăște acum un șablon al contului**, editabil în Setări: text cu marcaje, din care `compuneCopierea` (`src/lib/copiere.ts`, funcție pură) face textul simplu și HTML-ul puse în clipboard. Înlocuiește regula „titlu, rând liber, `text_final`” din secțiunile „Sesiunea zilei, Redactare…” și „Setări de copiere”. `text_final` nu se atinge: `{{rezultat}}` îl pune întocmai, cu spațiile și rândurile lui. `textDeCopiat` rămâne doar forma în care fișa arată rezultatul pe ecran.
- **Marcaje**: `{{pacient}}`, `{{dataex}}`, `{{datain}}` (zz.ll.aaaa), `{{diagnostic}}`, `{{sablon}}` (titlul examinării), `{{rezultat}}`, plus `{{eu}}`, `{{spital}}`, `{{medic}}`, care erau la îndemână. Se acceptă și cu spații sau majuscule (`{{ Pacient }}`). Marcajele de măsurătoare `{{m:…}}` nu au sens aici și sunt respinse ca necunoscute.
- **Șablonul implicit** (alegerea mea, ușor de schimbat: constanta `SABLON_COPIERE_IMPLICIT`): `{{pacient}}`, apoi `{{dataex}}/{{datain}}`, rând liber, `Dg de trimitere: {{diagnostic}}`, rând liber, `{{sablon}}`, rând liber, `{{rezultat}}`. Proprietarul a scris datele lipite și diagnosticul fără etichetă; bara dintre date și „Dg de trimitere:” vin din documentul lui de referință. Implicitul nu are îngroșări, ca un cont cu „Fără formatare” să copieze în continuare doar text.
- **Urmare de știut**: față de până acum, în clipboard ajung și numele pacientului, datele și diagnosticul, pentru toate conturile, fiindcă așa e implicitul cerut. Cine vrea ca înainte scrie șablonul `{{sablon}}`, rând liber, `{{rezultat}}`. Jurnalul de acces ține în continuare doar id-uri.
- **Formatare**: `**text**` îngroșat, `_text_` cursiv, în jurul unui marcaj sau al unui text de pe același rând; se pot îmbina. Am păstrat propunerea, fiindcă e scrierea cunoscută din alte programe, și am adăugat Ctrl+B și Ctrl+I în câmp, care pun semnele în jurul selecției, ca medicul să nu fie nevoit să le țină minte. Semnele trebuie să atingă textul și să aibă pereche pe rând; altfel rămân text. Un „_” din interiorul unui cuvânt nu e formatare. Semnele se citesc doar din șablon, înainte de înlocuirea marcajelor: un `**` din textul rezultatului rămâne text. Nu s-au pus subliniere, majuscule sau mărimi pe element.
- **Text simplu și HTML**: varianta `text/plain` nu conține semnele de formatare. `text/html` se scrie când e ales un font sau când șablonul are îngroșări ori cursive cu ceva de formatat. **„Fără formatare” cu îngroșări în șablon**: se scrie HTML fără font impus (`<p style="margin:0">`), ca la lipire să rămână îngroșarea și să se ia fontul documentului. Fără font și fără îngroșări, în clipboard ajunge doar text, ca până acum.
- **Rând gol omis**: un rând de șablon care are marcaje și toate sunt goale nu se copiază; un rând liber de lângă el se înghite, ca să nu rămână două la rând sau unul la început ori la sfârșit. Rândurile libere puse de medic în rest nu se strâng. Un rând cu mai multe marcaje, din care măcar unul are valoare, rămâne (cu textul dintre ele).
- **Validare**: marcaj necunoscut, marcaj scris pe jumătate (`{{` sau `}}` rămase), șablon gol sau peste 4000 de caractere nu se salvează, cu mesaj în română, același în pagină și pe server (`mesajSablonGresit`). În pagină greșeala apare după un răgaz de 0,7 s de la ultima tastă, iar până la corectare rămâne în folosință ultimul șablon bun; celelalte alegeri (font, mărime) se salvează în continuare cu el. Lipsa lui `{{rezultat}}` e doar avertisment.
- **Baza de date** (migrarea `007_sablon_de_export.sql`, doar aditivă): coloana `setari_user.copiere_sablon`, cu `check` pe lungime. **NULL înseamnă șablonul implicit din cod**, deci „Revino la șablonul implicit” scrie NULL, iar o schimbare ulterioară a implicitului ajunge la conturile care nu și-au scris unul.
- **„Titlul examinării îngroșat” a dispărut din pagină**; îngroșarea se scrie `**{{sablon}}**`. Coloana `copiere_titlu_ingrosat` rămâne în tabel, ca migrarea să nu șteargă nimic și să nu fie nevoie de o actualizare de date cu politicile forțate ridicate. Un cont care are font ales, bifa pusă și niciun șablon scris citește implicitul cu `**{{sablon}}**` (`SABLON_COPIERE_CU_TITLU_INGROSAT`), deci titlul lui iese îngroșat ca înainte. La prima salvare a setărilor, șablonul lui se scrie ca atare și bifa veche trece pe `false`: de acolo hotărăște doar șablonul. Conturile cu „Fără formatare” nu îngroșau nimic nici înainte (bifa era inactivă), deci primesc implicitul simplu.
- **Finalizarea**: acțiunea `finalizeaza` întoarce `text_final` fixat pe server, nu textul gata compus; browserul compune cu același șablon și copiază din nou doar dacă textul fixat diferă de cel calculat local. Restul datelor (pacient, date, diagnostic) sunt cele de pe ecran, adică cele trimise la salvare în aceeași acțiune.
- **`{{eu}}` în fișa unui rezultat vechi** e numele de acum al contului, nu cel de la data finalizării (nu se păstrează separat).
- Pagina: aspectul a rămas în stânga, iar șablonul stă în dreapta, deasupra exemplului, ca efectul fiecărei taste să se vadă imediat dedesubt. Exemplul folosește date inventate.
- Neverificat automat: lipirea reală în Word sau în sistemul spitalului (ce păstrează fiecare din `<b>`, `<i>` și din paragrafele fără font). S-a verificat ce se compune pentru clipboard.

## Caseta contului și tema cu trei stări (cerute de proprietar, 29.12.2026)

- **Tema**: sistem, întunecată, luminoasă, în `setari_user.tema` (migrarea `008_tema_sistem.sql`, care doar lărgește verificarea). Implicită rămâne cea întunecată. „Sistem” se rezolvă numai în CSS, prin `prefers-color-scheme`, deci fără script și fără licărire la încărcare. Prețul: valorile temei luminoase apar de două ori în `globals.css` și se schimbă împreună; `light-dark()` ar evita dublarea, dar browserele mai vechi din spitale ar rămâne fără culori.
- **Caseta** din josul meniului are o linie gri și o pictogramă de persoană lângă nume. Unda de accent stă pe conturul cardului de sesiune, care e mai important (proprietarul). Variantele cu accent pe caseta contului atrăgeau atenția unde nu trebuia.
