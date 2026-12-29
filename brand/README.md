# Sigla Iuvo

Semnul este litera „i” construită din secțiuni, ca feliile unei examinări CT sau IRM: un punct și trei felii. Punctul are culoarea stiloului roșu din aplicație. Numele se scrie cu litere mici, „iuvo”.

## Fișiere

| Fișier | La ce folosește |
|---|---|
| `iuvo-logo.svg` | Semn + nume, pe fond deschis. Varianta de bază. |
| `iuvo-logo-alb.svg` | Semn + nume, pe fond închis. |
| `iuvo-logo-mono.svg` | Semn + nume într-o singură culoare (`currentColor`), pentru tipar sau ștampile. |
| `iuvo-logo-compact.svg`, `iuvo-logo-compact-alb.svg` | Variantă în care semnul ține loc de „i”. Pentru locuri înguste. |
| `iuvo-semn.svg`, `iuvo-semn-alb.svg` | Doar semnul, de la 32 px în sus, pe fond deschis și pe fond închis. |
| `iuvo-semn-mic.svg` | Doar semnul, sub 32 px: felii mai late, spații mai mari. |
| `iuvo-pictograma.svg` | Pictograma aplicației: pătrat rotunjit `#2438A6`, semn alb cu punct `#FF9A94`. |
| `iuvo-pictograma-plina.svg` | La fel, fără colțuri rotunjite și cu zonă sigură, pentru iOS și pictograme „maskable”. |
| `favicon.svg` | Semnul mic; își schimbă culorile după tema browserului. |
| `favicon.ico` | 16, 32 și 48 px, pentru browsere vechi. |
| `apple-icon.png` | 180 px. |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Pentru manifestul aplicației. |

Numele din fișierele SVG este transformat în contururi (Atkinson Hyperlegible Next Bold), deci nu depinde de fontul instalat.

## Culori

| Rol | Temă deschisă | Temă închisă |
|---|---|---|
| Felii și nume | `#18246B` | `#FFFFFF` |
| Punctul semnului | `#B42323` | `#FF9A94` |
| Fondul pictogramei | `#2438A6` | `#2438A6` |

Sunt valorile `--rail`, `--pen` și `--acc` din `docs/DESIGN.md`. Roșul apare doar pe punctul semnului. Punctul de pe „i”-ul din nume rămâne în culoarea numelui.

## Reguli

- Spațiu liber în jurul siglei: cel puțin lățimea unei felii.
- Dimensiune minimă: 16 px pentru semn, 20 px înălțime pentru semn + nume.
- Sub 32 px se folosește `iuvo-semn-mic.svg`.
- Semnul nu se rotește, nu primește umbră sau contur și are mereu trei felii.
- Numele nu se rescrie cu alt font și nu se scrie cu majusculă în siglă. În text obișnuit se scrie „Iuvo”.

## Integrare în aplicație

1. Copiază în `app/`, cu numele cerute de Next.js: `favicon.ico`, `favicon.svg` ca `icon.svg`, `apple-icon.png`.
2. Pune `icon-192.png`, `icon-512.png` și `icon-maskable-512.png` în `public/` și declară-le în `app/manifest.ts` (ultima cu `purpose: "maskable"`).
3. Fă o componentă `Logo` care redă SVG-ul direct în pagină, nu ca `<img>`, ca să urmeze tema: feliile și numele cu `currentColor`, punctul semnului (`<circle>`) cu `var(--pen)`. Formele se iau din `iuvo-logo-mono.svg`.
4. În bara laterală, sigla înlocuiește textul „Iuvo”: înălțime 28 px, aliniată la stânga cu elementele de meniu. Are `aria-label="Iuvo"`.
5. Pe ecranul de autentificare, sigla apare centrată, la 40 px înălțime.
6. La final, adaugă o secțiune „Siglă” în `docs/DESIGN.md` care trimite la acest fișier și notează alegerea în `docs/DECIZII.md`.

Nu redesena semnul în cod. Dacă e nevoie de altă dimensiune sau variantă, se generează din aceste fișiere.
