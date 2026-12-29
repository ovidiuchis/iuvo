#!/usr/bin/env python3
"""Citește un fișier Word cu rezultate puse unul după altul și le desparte în cazuri.

Folosit la importul istoricului (vezi docs/SPEC.md, etapa 3). Se rulează LOCAL.
Fișierele Word și ieșirea acestui script conțin date de pacienți: nu se pun în repository.

Convenția din fișiere:
  - un caz începe cu numele pacientului, urmat de un rând cu datele:
      zz.ll.aaaa/zz.ll.aaaa        (examinare / interpretare)
      zz.ll.aaaa/zz.ll.aaaa/nr     (și numărul de ordine din zi)
  - text roșu  = adăugat după revizia medicului coordonator
  - text tăiat = eliminat la revizie
  - text albastru = notiță personală

Ieșire: JSON pe stdout, o listă de cazuri. Fiecare paragraf e o listă de fragmente
{"text": ..., "marcaj": "normal" | "adaugat" | "taiat" | "notita"}.

Utilizare:
  python3 scripts/citeste_docx.py cale/catre/fisier.docx > cazuri.json
"""
import json
import re
import sys
import zipfile
from xml.etree import ElementTree as ET

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
ROSU = {"FF0000"}
ALBASTRU = {"0070C0", "156082"}
RAND_DATE = re.compile(r"^\s*(\d{1,2}\.\d{1,2}\.\d{2,4})\s*/\s*(\d{1,2}\.\d{1,2}\.\d{2,4})(?:\s*/\s*(.+))?\s*$")


def _activ(rpr, nume):
    el = rpr.find(W + nume)
    return el is not None and el.get(W + "val") not in ("0", "false", "none")


def paragrafe(cale):
    """Întoarce paragrafele documentului, fiecare ca listă de fragmente marcate."""
    with zipfile.ZipFile(cale) as z:
        radacina = ET.fromstring(z.read("word/document.xml"))
    rezultat = []
    for p in radacina.iter(W + "p"):
        fragmente = []
        for r in p.iter(W + "r"):
            text = "".join(t.text or "" for t in r.iter(W + "t"))
            if not text:
                continue
            marcaj = "normal"
            rpr = r.find(W + "rPr")
            if rpr is not None:
                culoare = rpr.find(W + "color")
                cod = (culoare.get(W + "val") or "").upper() if culoare is not None else ""
                if _activ(rpr, "strike") or _activ(rpr, "dstrike"):
                    marcaj = "taiat"
                elif cod in ROSU:
                    marcaj = "adaugat"
                elif cod in ALBASTRU:
                    marcaj = "notita"
            if fragmente and fragmente[-1]["marcaj"] == marcaj:
                fragmente[-1]["text"] += text
            else:
                fragmente.append({"text": text, "marcaj": marcaj})
        if "".join(f["text"] for f in fragmente).strip():
            rezultat.append(fragmente)
    return rezultat


def text_simplu(fragmente):
    return "".join(f["text"] for f in fragmente).strip()


def cazuri(cale):
    """Desparte paragrafele în cazuri, după rândul cu datele."""
    par = paragrafe(cale)
    inceputuri = [i for i, p in enumerate(par) if RAND_DATE.match(text_simplu(p))]
    lista = []
    for k, i in enumerate(inceputuri):
        # Rândul dinaintea datelor e numele pacientului; aparține acestui caz.
        sfarsit = (inceputuri[k + 1] - 1) if k + 1 < len(inceputuri) else len(par)
        potrivire = RAND_DATE.match(text_simplu(par[i]))
        corp = par[i + 1:sfarsit]
        diagnostic = None
        if corp and text_simplu(corp[0]).lower().startswith(("dg", "diagnostic")):
            diagnostic = text_simplu(corp[0]).split(":", 1)[-1].strip()
            corp = corp[1:]
        lista.append({
            "pacient": text_simplu(par[i - 1]) if i > 0 else None,
            "data_examinarii": potrivire.group(1),
            "data_interpretarii": potrivire.group(2),
            "numar_in_zi": potrivire.group(3),
            "diagnostic_trimitere": diagnostic,
            "titlu": text_simplu(corp[0]) if corp else None,
            "paragrafe": corp[1:] if corp else [],
        })
    return lista, len(par)


def text_original(paragrafe_caz):
    """Textul scris de medic: fără adăugiri și notițe, cu ce a fost tăiat."""
    randuri = []
    for p in paragrafe_caz:
        t = "".join(f["text"] for f in p if f["marcaj"] in ("normal", "taiat")).strip()
        if t:
            randuri.append(t)
    return "\n\n".join(randuri)


def text_revizuit(paragrafe_caz):
    """Textul după revizie: cu adăugiri, fără ce a fost tăiat și fără notițe."""
    randuri = []
    for p in paragrafe_caz:
        t = "".join(f["text"] for f in p if f["marcaj"] in ("normal", "adaugat")).strip()
        if t:
            randuri.append(t)
    return "\n\n".join(randuri)


def are_revizie(paragrafe_caz):
    return any(f["marcaj"] in ("adaugat", "taiat") for p in paragrafe_caz for f in p)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    gasite, total_paragrafe = cazuri(sys.argv[1])
    for c in gasite:
        c["text_original"] = text_original(c["paragrafe"])
        c["text_revizuit"] = text_revizuit(c["paragrafe"]) if are_revizie(c["paragrafe"]) else None
    json.dump(gasite, sys.stdout, ensure_ascii=False, indent=1)
    print(f"\n{len(gasite)} cazuri din {total_paragrafe} paragrafe.", file=sys.stderr)
