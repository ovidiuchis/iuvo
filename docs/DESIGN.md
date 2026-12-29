# Design

Direcția aleasă: **„Fișa clinică”**. O fișă de spital îngrijită, transformată în aplicație. Structura e de aplicație obișnuită (meniu lateral, antet cu acțiuni, panouri); personalitatea vine din patru lucruri: culoarea de cerneală albastră, densitatea de formular, ștampila de stare și roșul „de pix” al corecturilor.

Reper vizual: cele patru cadre din canvasul de mockup-uri al proprietarului (redactare în ambele teme, redactare cu checklist separat, revizie). Nu sunt în repository, fiindcă folosesc text medical real. Cere-le proprietarului ca imagini dacă ai nevoie de ele.

## Principii

1. **Pagina de text e liniștită.** Fără fundaluri colorate, etichete sau casete în textul rezultatului. Singurele culori din text sunt diferențele din revizie.
2. **Ajutoarele stau lângă text**, în panoul din dreapta, nu în el.
3. **Un singur buton principal pe ecran.** La redactare: „Verifică și copiază”. La revizie: „Marchează verificat”.
4. **Avertizările apar când le ceri**, la pasul de verificare.
5. **Întunecat implicit.** Sala de citire e în semiîntuneric. Tema luminoasă e la un clic și e la fel de îngrijită.

## Culori

Se folosesc doar prin variabile. Niciun cod de culoare scris direct în componente.

| Variabilă | Rol | Luminos | Întunecat |
|---|---|---|---|
| `--bg` | Fundalul aplicației | `#E6ECF0` | `#0B101D` |
| `--sheet` | Foaia rezultatului, panouri, câmpuri | `#FCFDFB` | `#131A2D` |
| `--panel` | Benzi secundare, antete de panou | `#F0F4F6` | `#1A2239` |
| `--ink` | Text | `#141B34` | `#E5E9F6` |
| `--mute` | Text secundar, rânduri opționale | `#4A5677` | `#A0ABC8` |
| `--line` | Linii și contururi | `#BFC9D8` | `#2D3859` |
| `--acc` | Acțiunea principală, selecție, focus | `#2438A6` | `#9DADFF` |
| `--accink` | Text pe `--acc` | `#FFFFFF` | `#0A1033` |
| `--tint` | Selecție de text, fond discret | `#DCE4FF` | `#22305F` |
| `--pen` | Adăugiri în revizie, erori | `#B42323` | `#FF9A94` |
| `--penbg` | Fond pentru `--pen` | `#FBE4E1` | `#3B1717` |
| `--warn` | Fond de avertizare | `#FFE7A0` | `#4B3B00` |
| `--warnink` | Text pe `--warn` | `#4F3A00` | `#FFE29A` |
| `--stamp` | Ștampila „REVIZIE”, „VERIFICAT” | `#6A2C91` | `#CDA4F2` |
| `--note` | Notița personală | `#1D4FA8` | `#9CC2FF` |
| `--ok` | Confirmări („egal”) | `#17693F` | `#74D6A5` |
| `--rail` | Meniul lateral | `#18246B` | `#070B16` |
| `--railink` | Text în meniu | `#E9EDFB` | `#E5E9F6` |
| `--railmute` | Text secundar în meniu | `#B4BEE6` | `#A0ABC8` |
| `--railon` | Elementul activ din meniu | `#2B3A93` | `#1C2750` |

Textul obișnuit are contrast de cel puțin 4,5:1 pe fondul lui, în ambele teme. Verifică la orice culoare nouă.

Culorile de stare se folosesc doar unde poartă sens: roșu pentru adăugat sau greșit, galben pentru „de rezolvat”, verde pentru confirmat. Niciodată decorativ.

## Litere

- O singură familie: **Atkinson Hyperlegible Next**, cu rezervă `system-ui, sans-serif`. Aleasă pentru lizibilitate și pentru că deosebește clar caracterele asemănătoare (1, l, I; 0, O), ceea ce contează la măsurători.
- Cifre tabulare peste tot (`font-variant-numeric: tabular-nums`).
- Găzduiește fontul local; nu-l încărca de la terți.

| Rol | Mărime | Grosime |
|---|---|---|
| Numele pacientului | 26 px | 700 |
| Titlul examinării | 17 px | 700 |
| Titlu de panou | 15 px | 700 |
| Textul rezultatului | 15,5 px, interlinie 1,65 | 400 |
| Interfață | 14 px, interlinie 1,5 | 400–600 |
| Etichete de câmp, text secundar | 12–13 px | 600 |

Lățimea textului rezultatului: cel mult 72–74 de caractere pe rând.

## Spațiere și formă

- Pas de bază 4 px. Spații uzuale: 8, 12, 16, 20, 28.
- Panouri: fond `--sheet`, contur 1 px `--line`, colțuri de 10 px. Fără umbre.
- Câmpuri și butoane: înălțime 40 px, colțuri de 6 px. Butonul principal: 44 px. Butoane mici: 32 px.
- Un panou nu conține alt panou.
- Fără bare colorate pe o singură latură a unei casete.

## Componente

**Meniul lateral.** Lățime în jur de 220 px, fond `--rail`. Numele produsului sus, navigarea cu pictograme liniare (o singură grosime de linie), sesiunea zilei dedesubt, utilizatorul și comutatorul de temă jos. Sub 900 px se așază deasupra conținutului.

**Ștampila de stare.** Text cu majuscule, spațiat, contur de 2 px, colțuri de 4 px, rotit cu −3°. `CIORNĂ` în `--acc`; `REVIZIE` și `VERIFICAT` în `--stamp`. E singurul element rotit din aplicație.

**Butoane.** Principal: fond `--acc`, text `--accink`. Secundar: fond `--sheet`, contur `--line`, la trecerea cu mouse-ul conturul devine `--acc`. Orice buton își numește acțiunea („Marchează verificat”, nu „OK”).

**Câmpuri.** Etichetă deasupra, 12 px, `--mute`. Focus vizibil: contur de 2 px `--acc`, la 2 px distanță.

**Rând opțional în editor.** `--mute`, cursiv. Fără fundal.

**Gol de măsurătoare.** Spațiu de circa 2,6 em, subliniat cu `--mute`.

**Completare sugerată.** Restul frazei în `--mute`, urmat de indiciul de tastă „Tab” (contur `--line`, fond `--panel`, 11 px).

**Diferențe în revizie.** Adăugat: text `--pen` pe `--penbg`, colțuri de 3 px. Tăiat: `--mute`, barat. Fiecare diferență are un număr într-un cerc `--acc`, care trimite la rândul ei din lista de etichetare.

**Etichete de diferență.** Pastile de 30 px; cea aleasă are fond `--acc`.

**Tabele.** Linii doar între rânduri, antet 12 px `--mute`. Fără dungi alternate.

## Comportament

- Tranziții de 150–200 ms, doar pentru schimbări de stare. Fără animații la încărcarea paginii.
- Respectă `prefers-reduced-motion`.
- Selecția de text, cursorul de scris și inelul de focus folosesc culorile temei.
- Fiecare control are stările: normal, sub cursor, focus, apăsat, dezactivat. Listele goale explică ce urmează să apară acolo.
- Ferestrele modale se evită. Verificarea dinaintea copierii se deschide în pagină, nu peste ea.

## Texte din interfață

Română, cu diacritice, la persoana a doua singular, fără formule de politețe inutile. Exemple: „Verifică și copiază”, „Schimbă sesiunea”, „Au rămas două variante. Păstrează una.”, „Alege o etichetă”.
