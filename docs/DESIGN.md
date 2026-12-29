# Design

Direcția: **gri prin natură, electric prin design**. Un instrument profesional pentru text mult: griuri neutre, un singur accent (albastru electric) și ierarhie făcută din tipografie, aliniere și spațiu. Repere: Linear, tipografia elvețiană, stațiile de lucru de radiologie. Înlocuiește direcția anterioară, „Fișa clinică” (vezi `DECIZII.md`).

Interfața e cam 97% monocromă. Albastrul apare doar la: acțiunea principală, elementul activ din meniu, linia cardului de sesiune (cerută de proprietar), selecție, linkuri și inelul de focus.

## Principii

1. **Pagina de text e liniștită.** Fără fundaluri colorate, etichete sau casete în textul rezultatului. Singurele culori din text sunt diferențele din revizie.
2. **Ajutoarele stau lângă text**, în panoul din dreapta, nu în el.
3. **Un singur buton principal pe ecran.** La redactare: „Verifică și copiază”. La revizie: „Marchează verificat”.
4. **Avertizările apar când le ceri**, la pasul de verificare.
5. **Întunecat implicit.** Sala de citire e în semiîntuneric. Tema luminoasă e la un clic și e la fel de îngrijită. A treia variantă, „sistem”, urmează setarea calculatorului.
6. **Ierarhie prin grosime și spațiu**, nu prin mărimi mari sau culori.
7. **Fără decor**: fără degradeuri, sticlă mată, umbre de efect sau elemente rotite.

## Culori

Se folosesc doar prin variabilele din `src/app/globals.css`. Niciun cod de culoare scris direct în componente. Griurile sunt neutre pure (fără tentă albastră).

| Variabilă | Rol | Luminos | Întunecat |
|---|---|---|---|
| `--bg` | Fundalul aplicației | `#FAFAFA` | `#0A0A0A` |
| `--sheet` | Suprafață: foaia rezultatului, panouri, câmpuri | `#FFFFFF` | `#171717` |
| `--panel` | Suprafață secundară: meniul, antete de tabel | `#F5F5F5` | `#111111` |
| `--ink` | Text | `#171717` | `#EDEDED` |
| `--ink2` | Text secundar, etichete de câmp | `#525252` | `#A3A3A3` |
| `--mute` | Text estompat: indicii, rânduri opționale | `#737373` | `#8A8A8A` |
| `--line` | Linii și contururi | `#E5E5E5` | `#2A2A2A` |
| `--acc` | Fondul acțiunii principale | `#2454FF` | `#2454FF` |
| `--acchover` | Același, sub cursor | `#1D43D8` | `#1D43D8` |
| `--accink` | Text pe `--acc` | `#FFFFFF` | `#FFFFFF` |
| `--acctext` | Accentul ca text: linkuri, element activ | `#2454FF` | `#8FA6FF` |
| `--tint` | Fond discret de accent: selecție, element activ | `#EEF2FF` | `#161D3D` |
| `--focus` | Inelul de focus | `#2454FF` | `#5C7CFF` |
| `--pen` | Adăugiri în revizie, erori | `#B91C1C` | `#FCA5A5` |
| `--penbg` | Fond pentru `--pen` | `#FEF2F2` | `#3A1414` |
| `--warn` | Fond de avertizare | `#FEF3C7` | `#3D2E05` |
| `--warnink` | Text pe `--warn` | `#78350F` | `#FCD34D` |
| `--ok` | Confirmări („egal”, „aprobat”) | `#15803D` | `#4ADE80` |

Reguli de contrast (verificate, WCAG AA):

- Textul obișnuit are cel puțin 4,5:1 pe fondul lui, în ambele teme. Verifică la orice culoare nouă.
- **Pe `--panel` se folosește `--ink2`, nu `--mute`**: în tema luminoasă `--mute` pe `--panel` dă doar 4,35:1.
- În tema întunecată, `#2454FF` e prea închis ca text (3,2–3,6:1). De aceea accentul ca text e `--acctext`, iar inelul de focus e `--focus`; `--acc` rămâne doar fond de buton, cu text alb.

Culorile de stare nu depind de accent și se folosesc doar unde poartă sens: roșu pentru adăugat sau greșit, galben pentru „de rezolvat”, verde pentru confirmat. Niciodată decorativ.

**Tipar și export**: monocrom, indiferent de temă (`@media print` din `globals.css`).

## Litere

- **Inter** (variabil) pentru toată interfața și pentru editorul de rezultate. Rezervă: `system-ui, sans-serif`.
- **IBM Plex Mono** doar pentru identificatori de examinare, coduri și alți identificatori tehnici (clasa `.cod`). Nu ca efect „tehnic” pe text obișnuit.
- Fonturile sunt găzduite local, din pachetele `inter-ui` și `@fontsource/ibm-plex-mono`. Nu le încărca de la terți. Se folosește distribuția oficială Inter, completă: variantele subsetate nu au formele de mai jos, iar subsetul „latin” nu are ș și ț.
- **Textul rezultatului folosește `'ss02'`** (clasa `.text-rezultat`): aceleași forme, plus zero tăiat, ca 0 să nu se confunde cu O la măsurători și acronime. În restul interfeței zeroul rămâne simplu.
- **`font-feature-settings: 'ss04'` peste tot**: formele Inter care deosebesc I, l și 1 (I cu serife, l cu codiță). Contează la măsurători și la acronime.
- **Cifre tabulare doar în coloane de cifre și date** (clasa `.num`). Nu global: în Inter lățesc și cratimele și punctuația din textul obișnuit.

| Rol | Mărime | Grosime |
|---|---|---|
| Titlul paginii, numele pacientului | 20 px | 600 |
| Titlul examinării | 16 px | 600 |
| Titlu de panou | 14 px | 600 |
| Textul rezultatului | 15,5 px, interlinie 1,65 | 400 |
| Interfață | 14 px, interlinie 1,5 | 400–500 |
| Meniu, etichete de câmp, text secundar, butoane mici | 13 px | 500 |
| Antet de tabel | 12 px | 500 |

Lățimea textului rezultatului: cel mult 72–74 de caractere pe rând.

## Spațiere și formă

- Pas de bază 4 px. Spații uzuale: 8, 12, 16, 20, 24, 28.
- Panouri: fond `--sheet`, contur 1 px `--line`, colțuri de 8 px. Fără umbre.
- Câmpuri și butoane: înălțime 36 px, colțuri de 6 px. Butoane mici: 28 px. Etichete de stare: colțuri de 4 px.
- Un panou nu conține alt panou.
- Fără bare colorate pe o singură latură a unei casete.

## Componente

**Meniul lateral.** Lățime 220 px, fond `--panel`, despărțit de conținut printr-o linie `--line`. Sus, pe un rând: sigla și comutatorul care restrânge meniul la pictograme (52 px; alegerea se ține în cookie-ul `meniu`). Navigarea cu pictograme liniare de 16 px (grosime 1,5); grupul de jos (Nomenclatoare, Conturi, Despre Iuvo), apoi caseta contului: fără fond, doar o linie `--line`, colțuri de 8 px, cu o pictogramă de persoană lângă nume, ajutorul, tema (sistem, întunecată, luminoasă, ca `Segmente` cu pictograme) și ieșirea. În meniul restrâns tema e un singur buton, care trece prin cele trei. Elementul activ: fond `--tint`, text `--acctext`. În meniul restrâns pictogramele au 20 px, numele apar ca indiciu la hover și focus, iar elementul activ are fond plin `--acc` cu `--accink`. Sub 900 px meniul se așază deasupra conținutului și nu se restrânge.

**Ecrane care încap în fereastră.** Pagina nu derulează: `.cadru` are înălțimea ferestrei, iar un ecran de lucru e un `.ecran` (coloană) în care antetul și filtrele stau pe loc și derulează doar partea marcată `.intins`. Sub 900 px lățime sau 480 px înălțime se revine la derularea paginii. Niciun conținut nu lățește ecranul: tabelele de listă au coloane fixe (`.tabel-fix`), iar textul lung se taie cu „…” și apare întreg în `title`.

**Filtre.** Lucrează pe loc, la fiecare tastă sau clic, fără buton de trimitere, pe un singur rând, fără etichete deasupra. Căutarea ignoră diacriticele și majusculele; `/` duce la ea, `Esc` o golește, săgețile coboară în listă. Alegerile cu puține variante (modalitate, tip) sunt `Segmente` cu numărul de rezultate pe fiecare, nu liste derulante. În dreapta: câte rânduri se văd din total și „Șterge filtrele”.

**Setări.** Două coloane: în stânga aspectul (fontul ca listă de butoane radio, fiecare nume scris în fontul lui; mărimea și spațierea ca `Segmente`), în dreapta șablonul de export și, sub el, exemplul. Șablonul e un câmp de text cu IBM Plex Mono (marcaje și semne de formatare, deci identificatori tehnici); dedesubt, marcajele disponibile ca butoane mici care le scriu la cursor, fiecare cu explicația lângă el, apoi rândul cu semnele de formatare și „Revino la șablonul implicit”. Greșeala din șablon apare sub câmp, în `--pen` pe `--penbg`, abia după ce te oprești din scris; lipsa lui `{{rezultat}}` e un avertisment pe `--warn`. Exemplul e redat cu exact HTML-ul care se copiază, din date inventate, pe fond `--bg`, fără culori proprii. Fiecare alegere se salvează pe loc; „Salvat” apare discret în dreapta titlului. Ce nu se aplică la „Fără formatare” rămâne vizibil, dar stins și inactiv. „Copiază exemplul” pune exemplul în clipboard, pentru o probă de lipire.

**Statistici.** Un rând de cifre cu numele lor (18 px, fără carduri), apoi două coloane: în stânga un tabel dens care arată aceleași patru numere (rezultate, revizuite, cu diferențe, diferențe) grupate, la alegere din `Segmente`, după modalitate, spital, medic, categorie sau tip de examinare; în dreapta graficul în timp și diferențele pe etichetă. O singură convenție de culoare pe tot ecranul: gri (`--mute`) = rezultate, accent (`--acc`) = partea cu diferențe, atât în barele din tabel (`.linie-bara`), cât și în coloanele graficului (`.grafic`). Cifrele sunt aliniate la dreapta, cu `.num`. Ce lipsește se spune pe nume („Fără categorie”, „Fără etichetă”, „–”), nu se ascunde. Numele de modalitate, spital și medic din tabel sunt legături care pun acel filtru pe toată pagina.

**Siglă.** Fișierele și regulile sunt în `brand/README.md`; de acolo se iau formele, nu se redesenează în cod. Semnul e litera „i” făcută din secțiuni: un punct și trei felii. În siglă ține loc de „i”, urmat de „uvo” (contururi, nu font). Componenta `Marca` redă SVG-ul direct în pagină (`Logo`, `Semn`): feliile și literele în `--ink`, punctul în `--pen`, deci urmează tema și iese negru la tipar. Punctul siglei e singurul loc în care roșul stiloului apare în afara reviziilor. Înălțimi: 38 px în meniu (peste cei 28 px din `brand/README.md`, la cererea proprietarului), pe rândul de sus, cu comutatorul meniului în dreapta; 40 px, centrată, pe paginile de autentificare; mare, ca titlu, în „Despre Iuvo”. În meniul restrâns la pictograme se vede doar semnul, la 34 px: `Marca` redă ambele forme, iar CSS-ul o alege după `.cadru[data-meniu='restrans']`. Semnul nu stă lângă „iuvo” scris întreg; în text curent numele rămâne „Iuvo”. Sloganul, „În ajutorul celor ce ajută oamenii”, e vizibil sub siglă pe paginile de autentificare; în aplicație apare ca indiciu la trecerea cu mouse-ul sau la focus pe siglă, care duce la Redactare. Pictogramele (`src/app/favicon.ico`, `icon.svg`, `apple-icon.png`, cele din `public/` declarate în `src/app/manifest.ts`) sunt copii din `brand/`; la o schimbare a siglei se copiază din nou.

**Starea rezultatului.** Etichetă plată, cu majuscule, în IBM Plex Mono, contur de 1 px, colțuri de 4 px: `CIORNĂ`, `REVIZIE`, `VERIFICAT` (clasa `.eticheta-stare`). Nerotită (ștampila înclinată din direcția anterioară a fost abandonată).

**Butoane.** Principal: fond `--acc`, text `--accink`, sub cursor `--acchover`. Secundar: fond `--sheet`, contur `--line`; sub cursor fond `--panel`. Orice buton își numește acțiunea („Marchează verificat”, nu „OK”). O acțiune care îi ia cuiva accesul (blocarea unui cont) cere o confirmare în rând, cu butonul în `--pen`: fără fereastră modală, Enter confirmă, Esc renunță.

**Câmpuri.** Etichetă deasupra, 13 px, `--ink2`. Focus vizibil: contur de 2 px `--focus`.

**Sesiunea zilei.** Card în meniu, sub navigarea principală: fond `--sheet`, contur discret de accent (`--line` cu 35% `--acc`), fiindcă e mai importantă decât caseta contului, colțuri de 8 px; spitalul (600), medicul și „N rezultate azi” în `--ink2`, apoi legătura „Schimbă sesiunea”. În meniul restrâns devine o pictogramă de calendar cu numărul de azi într-o pastilă `--acc` pe colț, iar restul apare ca indiciu.

**Ecranul de redactare.** Sus, pe un rând: numele pacientului, starea, „Salvat automat la HH:MM”, „Rezultat nou” și butonul principal. Dedesubt linia examinării (titlul în `--ink`, restul în `--ink2`, tăiată cu „…”), apoi un rând cu datele examinării. Restul înălțimii: textul în stânga, iar în dreapta (300–380 px) checklistul, măsurătorile și examinarea anterioară, una sub alta, derulate împreună. „Deschide alături” pune textul anterior întreg în locul panoului din dreapta.

**Editorul de rezultat.** Un câmp de text obișnuit cu literele transparente, sub un strat care desenează același text (`EditorText`). Chenarul stă pe zona care derulează, nu pe câmp. Fără culori de fundal în text și fără avertismente în timpul scrisului.

**Rând opțional în editor.** `--mute`, cursiv (forma dreaptă înclinată, familia `InterDrept`, ca lățimile literelor să rămână aceleași). Fără fundal. Marcajul `? ` rămâne vizibil în față.

**Gol de măsurătoare.** În editorul de șabloane: spațiu de circa 2,6 em, subliniat cu `--mute`. În redactare: trei liniuțe de subliniere în `--mute`, pe fond `--panel`; `Tab` le selectează, iar ce scrii le înlocuiește.

**Completare sugerată.** Restul frazei în `--mute`, imediat după cursor. Tastele sunt explicate o dată, în rândul de deasupra editorului, cu `kbd` (contur `--line`, fond `--panel`, 11 px, IBM Plex Mono).

**Liste care se deschid sub un câmp** (pacienți găsiți, fragmente de inserat): fond `--sheet`, contur `--line`, colțuri de 8 px, umbră cu deplasare; rândul ales are fond `--tint` și text `--acctext`. La fel arată rândul ales în tabelul de șabloane de la pornire. Săgețile aleg, Enter confirmă, Esc închide.

**Diferențe în revizie.** Adăugat: text `--pen` pe `--penbg`, colțuri de 3 px. Tăiat: `--mute`, barat. Fiecare diferență are un număr într-un cerc `--acc`, care trimite la rândul ei din lista de etichetare.

**Etichete de diferență.** Pastile de 28 px; cea aleasă are fond `--acc`.

**Tabele.** În panou fără margine interioară; antet pe `--panel`, 12 px; linii doar între rânduri; rânduri de 44 px. Fără dungi alternate. Sub titlul paginii, un rând scurt cu totalul și cu ce cere atenție („5 conturi · 1 așteaptă aprobarea”).

### Pagina publică de prezentare

Singura suprafață care convinge, nu una de lucru: are voie la titluri mari (până la 62 px, greutate 650) și la mult aer, dar rămâne în aceleași griuri, cu albastrul doar pe butonul principal și pe numerele pașilor. Secțiunile sunt despărțite de linii, cu titlul în stânga și conținutul în dreapta, fără carduri și fără pictograme. Ilustrația din început e o foaie de rezultat cu revizia coordonatorului în culoarea stiloului (`--pen`, `--penbg`), cu text inventat și spus ca atare în legendă; trecerea stiloului peste text e singura mișcare a paginii și lipsește la `prefers-reduced-motion`. Clasele au prefixul `prez-`. Sub 860 px totul trece pe o coloană.

## Comportament

- Tranziții de 150–200 ms, doar pentru schimbări de stare. Fără animații la încărcarea paginii.
- Respectă `prefers-reduced-motion`.
- Selecția de text, cursorul de scris și inelul de focus folosesc culorile temei.
- Fiecare control are stările: normal, sub cursor, focus, apăsat, dezactivat. Listele goale explică ce urmează să apară acolo.
- Ferestrele modale se evită. Verificarea dinaintea copierii se deschide în pagină, nu peste ea.

## Texte din interfață

Română, cu diacritice, la persoana a doua singular, fără formule de politețe inutile. Exemple: „Verifică și copiază”, „Schimbă sesiunea”, „Au rămas două variante. Păstrează una.”, „Alege o etichetă”.

## Ajutorul

Ajutorul e contextual și tăcut. Butonul lui stă în josul meniului, lângă temă și ieșire, cu aceeași formă ca ele; tasta `?` face același lucru. Panoul vine peste marginea dreaptă (440px, toată lățimea pe ecran îngust), pe `--sheet`, cu o linie `--line` spre pagină și o umbră discretă; nu are fundal întunecat în spate, fiindcă nu e modal. Înăuntru: titlul paginii, două-trei propoziții, tabelul de scurtături, apoi secțiuni pliabile despărțite prin linii, fără carduri. Marcajele apar cu `--mono` pe `--panel`, tastele ca `kbd`. Exemplele de șablon sunt inventate și scrise fără diacritice, ca textul medicului. Nimic din ajutor nu apare nechemat.

