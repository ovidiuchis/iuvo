#!/usr/bin/env python3
"""Extrage din fișierele reale de rezultate cazurile de importat în baza de date (docs/SPEC.md, 3.3).

Se rulează LOCAL. Ieșirea conține nume de pacienți și texte reale: merge doar în date/, ignorat de git.

Utilizare:
  python scripts/extrage_cazuri.py "<dosarul cu fișierele Word>" [--cate 100] [--iesire date/cazuri.json]

Fișierele se numesc „Dr <Medic> - <Locație>.docx”; medicul coordonator și spitalul se iau din nume.
Pentru fiecare caz (vezi scripts/citeste_docx.py):
  text_final   = textul fără fragmentele roșii, cu cele tăiate incluse
  revizie      = textul cu fragmentele roșii, fără cele tăiate, plus diferențele citite din marcaje
  notita       = fragmentele albastre
Cu --cate N se aleg N cazuri: cele mai recente zece din fiecare fișier, apoi cele mai recente cu revizie
până la 40% din N, apoi cele mai recente în general. Fără --cate se scriu toate.

Scriptul tipărește doar numărători. Nu tipărește nume de pacienți și nici texte de rezultate.
"""
import json
import re
import sys
from collections import Counter
from datetime import date
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parent))
import citeste_docx  # noqa: E402
from extrage_materiale import NUME_FISIER, contrast_din, modalitate_din, pare_titlu_de_examinare, regiune_din  # noqa: E402

PE_FISIER = 10
PARTE_CU_REVIZIE = 0.4


def spatii(text):
    return re.sub(r"\s+", " ", text or "").strip()


def data_iso(text):
    zi, luna, an = (int(x) for x in text.split("."))
    if an < 100:
        an += 2000
    return date(an, luna, zi).isoformat()


def diferente(paragrafe):
    """Marcajele, în ordinea din text. O tăietură lipită de o adăugire în același paragraf e o modificare."""
    lista = []
    for p in paragrafe:
        bucati = [f for f in p if f["marcaj"] != "notita" and (f["marcaj"] != "normal" or f["text"].strip())]
        i = 0
        while i < len(bucati):
            f = bucati[i]
            if f["marcaj"] == "normal" or not f["text"].strip():
                i += 1
                continue
            urm = bucati[i + 1] if i + 1 < len(bucati) else None
            if urm and urm["text"].strip() and {f["marcaj"], urm["marcaj"]} == {"taiat", "adaugat"}:
                vechi, nou = (f, urm) if f["marcaj"] == "taiat" else (urm, f)
                lista.append({"tip": "modificat", "text_vechi": vechi["text"].strip(), "text_nou": nou["text"].strip()})
                i += 2
                continue
            if f["marcaj"] == "taiat":
                lista.append({"tip": "taiat", "text_vechi": f["text"].strip(), "text_nou": None})
            else:
                lista.append({"tip": "adaugat", "text_vechi": None, "text_nou": f["text"].strip()})
            i += 1
    return lista


def citeste(dosar):
    cazuri, respinse = [], Counter()
    fisiere = sorted(p for p in dosar.glob("*.docx") if NUME_FISIER.match(p.stem) and not p.name.startswith("~$"))
    for cale in fisiere:
        potrivire = NUME_FISIER.match(cale.stem)
        medic, spital = "Dr. " + potrivire.group("medic").strip(), potrivire.group("loc").strip()
        gasite, _ = citeste_docx.cazuri(str(cale))
        for ordine, caz in enumerate(gasite):
            titlu, pacient = spatii(caz.get("titlu")), spatii(caz.get("pacient"))
            try:
                examinare, interpretare = data_iso(caz["data_examinarii"]), data_iso(caz["data_interpretarii"])
            except ValueError:
                respinse["date_nevalide"] += 1
                continue
            text = citeste_docx.text_original(caz["paragrafe"])
            if not pacient:
                respinse["fara_pacient"] += 1
            elif not titlu or not pare_titlu_de_examinare(titlu):
                respinse["fara_titlu_recunoscut"] += 1
            elif not text.strip():
                respinse["fara_text"] += 1
            else:
                modalitate = modalitate_din(titlu)
                contrast, sigur = contrast_din(titlu)
                if modalitate in ("RX", "US"):
                    contrast, sigur = "nativ", True
                cu_revizie = citeste_docx.are_revizie(caz["paragrafe"])
                notite = [spatii(f["text"]) for p in caz["paragrafe"] for f in p if f["marcaj"] == "notita" and f["text"].strip()]
                cazuri.append({
                    "fisier": cale.name,
                    "ordine_in_fisier": ordine,
                    "medic": medic,
                    "spital": spital,
                    "pacient": pacient,
                    "data_examinarii": examinare,
                    "data_interpretarii": interpretare,
                    "numar_in_zi": spatii(caz.get("numar_in_zi")) or None,
                    "diagnostic_trimitere": spatii(caz.get("diagnostic_trimitere")) or None,
                    "titlu": titlu,
                    "modalitate": modalitate,
                    "regiune": regiune_din(titlu),
                    "contrast": contrast if sigur else None,
                    "text_final": text,
                    "notita": "\n".join(notite) or None,
                    "revizie": {"text": citeste_docx.text_revizuit(caz["paragrafe"]), "diferente": diferente(caz["paragrafe"])} if cu_revizie else None,
                })
    # Cheia după care importul recunoaște un caz deja intrat; dublurile din fișiere se păstrează o singură dată.
    vazute, unice = set(), []
    for c in cazuri:
        cheie = (c["pacient"].lower(), c["data_examinarii"], c["data_interpretarii"], c["modalitate"], c["titlu"].lower())
        if cheie in vazute:
            respinse["dubluri_dupa_cheie"] += 1
            continue
        vazute.add(cheie)
        unice.append(c)
    return unice, respinse, len(fisiere)


def alege(cazuri, cate):
    recente = sorted(cazuri, key=lambda c: (c["data_examinarii"], c["data_interpretarii"], c["fisier"], -c["ordine_in_fisier"]), reverse=True)
    alese, ids = [], set()

    def ia(c):
        if id(c) not in ids and len(alese) < cate:
            ids.add(id(c))
            alese.append(c)

    for fisier in sorted({c["fisier"] for c in cazuri}):
        for c in [c for c in recente if c["fisier"] == fisier][:PE_FISIER]:
            ia(c)
    for c in recente:
        if sum(1 for a in alese if a["revizie"]) >= cate * PARTE_CU_REVIZIE:
            break
        if c["revizie"]:
            ia(c)
    for c in recente:
        ia(c)
    return sorted(alese, key=lambda c: (c["data_interpretarii"], c["fisier"], c["ordine_in_fisier"]))


def main():
    arg = sys.argv[1:]
    if not arg or arg[0].startswith("--"):
        sys.exit(__doc__)
    cate = int(arg[arg.index("--cate") + 1]) if "--cate" in arg else None
    iesire = Path(arg[arg.index("--iesire") + 1]) if "--iesire" in arg else Path(__file__).parent.parent / "date" / "cazuri.json"
    if iesire.resolve().parent.name != "date":
        sys.exit("Ieșirea conține date reale: se scrie doar într-un dosar numit date/.")

    cazuri, respinse, fisiere = citeste(Path(arg[0]))
    alese = alege(cazuri, cate) if cate else cazuri
    iesire.parent.mkdir(parents=True, exist_ok=True)
    iesire.write_text(json.dumps({"cazuri": alese}, ensure_ascii=False, indent=1), encoding="utf-8")

    def rezumat(lista):
        return {
            "cazuri": len(lista),
            "cu_revizie": sum(1 for c in lista if c["revizie"]),
            "diferente": sum(len(c["revizie"]["diferente"]) for c in lista if c["revizie"]),
            "cu_notita": sum(1 for c in lista if c["notita"]),
            "cu_diagnostic": sum(1 for c in lista if c["diagnostic_trimitere"]),
            "cu_numar_in_zi": sum(1 for c in lista if c["numar_in_zi"]),
            "pacienti_distincti": len({c["pacient"].lower() for c in lista}),
            "pe_fisier": dict(Counter(c["fisier"] for c in lista)),
            "pe_modalitate": dict(Counter(c["modalitate"] for c in lista)),
            "fara_contrast_sigur": sum(1 for c in lista if c["contrast"] is None),
            "interval": [min(c["data_examinarii"] for c in lista), max(c["data_examinarii"] for c in lista)] if lista else None,
            "interpretare_inaintea_examinarii": sum(1 for c in lista if c["data_interpretarii"] < c["data_examinarii"]),
            "nume_cu_cifre": sum(1 for c in lista if re.search(r"\d", c["pacient"])),
            "nume_peste_60_de_caractere": sum(1 for c in lista if len(c["pacient"]) > 60),
        }

    print(f"Fișiere: {fisiere}; cazuri valide: {len(cazuri)}; lăsate deoparte: {dict(respinse)}")
    print("Toate:", json.dumps(rezumat(cazuri), ensure_ascii=False))
    print("Alese:", json.dumps(rezumat(alese), ensure_ascii=False))
    print(f"Scris: {iesire}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
