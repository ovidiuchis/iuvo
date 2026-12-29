# Sigla Iuvo

Semnul este linia de măsurare pe care radiologul o trage pe imagine: o linie cu două capete. Citită înclinat, e și un „I”. Numele se scrie cu litere mici, „iuvo”, iar punctul de pe „i” are culoarea stiloului roșu din aplicație.

## Fișiere

| Fișier | La ce folosește |
|---|---|
| `iuvo-logo.svg` | Semn + nume, pe fond deschis. Punctul e roșu (`#B42323`). |
| `iuvo-logo-alb.svg` | Semn + nume, pe fond închis. Punctul e `#FF9A94`. |
| `iuvo-logo-mono.svg` | Semn + nume într-o singură culoare (`currentColor`), pentru tipar sau ștampile. |
| `iuvo-semn.svg` | Doar semnul, de la 32 px în sus. Folosește `currentColor`. |
| `iuvo-semn-mic.svg` | Doar semnul, sub 32 px: linii mai groase. |
| `iuvo-pictograma.svg` | Pictograma aplicației: pătrat rotunjit `#2438A6`, semn alb. |
| `iuvo-pictograma-plina.svg` | La fel, fără colțuri rotunjite și cu zonă sigură, pentru iOS și pictograme „maskable”. |
| `favicon.svg` | Semnul mic; își schimbă culoarea după tema browserului. |
| `favicon.ico` | 16, 32 și 48 px, pentru browsere vechi. |
| `apple-icon.png` | 180 px. |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Pentru manifestul aplicației. |

Numele din fișierele SVG este transformat în contururi (Atkinson Hyperlegible Next Bold), deci nu depinde de fontul instalat.

## Culori

| Rol | Temă deschisă | Temă închisă |
|---|---|---|
| Semn și nume | `#18246B` | `#FFFFFF` |
| Punctul de pe „i” | `#B42323` | `#FF9A94` |
| Fondul pictogramei | `#2438A6` | `#2438A6` |

Sunt valorile `--rail`, `--pen` și `--acc` din `docs/DESIGN.md`. Punctul roșu apare doar în nume, niciodată în semn.

## Reguli

- Spațiu liber în jurul siglei: cel puțin grosimea unui capăt al semnului (un sfert din înălțimea lui).
- Dimensiune minimă: 16 px pentru semn, 20 px înălțime pentru semn + nume.
- Sub 32 px se folosește `iuvo-semn-mic.svg`.
- Semnul nu se rotește, nu se umple, nu primește umbră și nu se desenează din alt unghi decât 45°.
- Numele nu se rescrie cu alt font și nu se scrie cu majusculă în siglă. În text obișnuit se scrie „Iuvo”.

## Integrare în aplicație

1. Copiază în `app/`, cu numele cerute de Next.js: `favicon.ico`, `favicon.svg` ca `icon.svg`, `apple-icon.png`.
2. Pune `icon-192.png`, `icon-512.png` și `icon-maskable-512.png` în `public/` și declară-le în `app/manifest.ts` (ultima cu `purpose: "maskable"`).
3. Fă o componentă `Logo` care redă SVG-ul direct în pagină, nu ca `<img>`, ca să urmeze tema: semnul și numele cu `currentColor`, punctul cu `var(--pen)`. Contururile se iau din `iuvo-logo-mono.svg`; punctul este al doilea `<path>` din grupul numelui.
4. În bara laterală, sigla înlocuiește textul „Iuvo”: înălțime 28 px, aliniată la stânga cu elementele de meniu. Are `aria-label="Iuvo"`.
5. Pe ecranul de autentificare, sigla apare centrată, la 40 px înălțime.
6. La final, adaugă o secțiune „Siglă” în `docs/DESIGN.md` care trimite la acest fișier și notează alegerea în `docs/DECIZII.md`.

Nu redesena semnul în cod. Dacă e nevoie de altă dimensiune sau variantă, se generează din aceste fișiere.
