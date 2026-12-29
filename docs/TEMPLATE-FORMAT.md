# Formatul șabloanelor

Un șablon este text simplu, pe rânduri, cu câteva marcaje. Scopul: medicul să-și poată scrie și întreține singur șabloanele, cum o face azi în Word.

Se salvează în `sabloane_versiuni.text_sablon`. Checklist-ul se ține separat, în `sabloane_versiuni.checklist`.

## Rânduri

| Începe cu | Înseamnă | În redactare |
|---|---|---|
| (nimic) | Text obișnuit: varianta „fără modificări” | Text normal, editabil |
| `? ` | Rând opțional: frază alternativă sau memento | Gri și cursiv. `Tab` îl păstrează, `Del` îl șterge. Rămas neatins, nu intră în textul copiat |
| `/ ` | Variantă a rândului de deasupra | Text normal. Dacă la verificare există și rândul de deasupra, și acesta, se semnalează |
| `## ` | Titlu de secțiune în șablon (de exemplu „Varianta lungă”) | Separator vizibil doar în editorul de șabloane; nu intră în rezultat |

Un rând gol desparte paragrafele.

Corespondența cu Word-ul medicului: textul obișnuit rămâne text obișnuit, iar textul cursiv devine rând opțional (`? `).

## Goluri

Golurile se scriu între acolade duble, în interiorul unui rând.

| Marcaj | Înseamnă |
|---|---|
| `{{d}}` | O dimensiune |
| `{{d/d}}` | Două dimensiuni |
| `{{d/d/d}}` | Trei dimensiuni (convenția AP/LL/CC) |
| `{{d/d/d:Hipofiza}}` | La fel, cu eticheta sub care se salvează măsurătoarea |
| `{{data}}` | O dată (de exemplu a examinării anterioare) |
| `{{text}}` | Text liber scurt |
| `{{nr:PSA}}` | O valoare numerică cu nume, folosită la calcule |

În redactare, un gol apare ca spațiu subliniat. `Tab` sare la următorul. Un gol cu etichetă creează sau actualizează rândul corespunzător din tabelul de măsurători.

## Calcule

Un calcul se scrie cu `=` și folosește golurile cu nume din același șablon.

| Marcaj | Rezultat |
|---|---|
| `{{=volum(Prostata)}}` | AP × LL × CC × 0,52, din măsurătoarea cu eticheta „Prostata”, rotunjit la întreg, în mL |
| `{{=raport(PSA, volum(Prostata))}}` | Împărțire, cu două zecimale |

Calculul se completează singur când valorile din care depinde există. Până atunci apare ca gol. Formula de volum e cea uzuală; e marcată ca decizie de confirmat în `SPEC.md`.

În prima etapă sunt necesare doar aceste două funcții. Nu construi un limbaj de formule.

## Exemplu

```
Hipofiza are dimensiuni de {{d/d/d:Hipofiza}} mm AP/LL/CC.

Post-contrast nu se remarca leziuni focale.
/ Post-contrast se remarca o leziune focala de {{d/d}} mm.

Neurohipofiza normal pozitionata.

Tija hipofizara nedeviata.

? In rest, la nivel cerebral:

Concluzie:
```

Și un rând cu calcul:

```
Prostata are dimensiuni de {{d/d/d:Prostata}} mm AP/LL/CC cu un volum calculat de {{=volum(Prostata)}} mL si densitate PSA de {{=raport(PSA, volum(Prostata))}}.
```

(Valoarea PSA se cere printr-un gol `{{nr:PSA}}` pus în șablon sau în datele examinării.)

## Checklist

Listă ordonată de puncte, fiecare cu un identificator stabil și un text:

```json
[
  {"id": "pulm", "text": "Parenchim pulmonar, noduli"},
  {"id": "pleura", "text": "Pleură, pericard"}
]
```

Identificatorul nu se schimbă la redenumire, ca bifele din rezultatele vechi să rămână valabile. Starea bifelor unui rezultat se ține în `rezultate.checklist_stare`.

## Reguli de interpretare

- Marcajele se recunosc doar la începutul rândului (`? `, `/ `, `## `) sau între acolade duble.
- Un marcaj necunoscut între acolade se afișează ca text și se semnalează în editorul de șabloane, fără să blocheze salvarea.
- Convertorul din Word (pentru șabloanele existente) transformă cursivul în `? ` și lasă restul ca text; golurile și variantele le marchează medicul, treptat.
