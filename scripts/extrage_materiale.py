#!/usr/bin/env python3
"""Extrage din materialele reale ale medicului datele de pornire pentru nomenclatoare și șabloane.

Se rulează LOCAL. Materialele (fișiere Word) și ieșirea acestui script conțin texte reale:
nu se pun în repository. Ieșirea merge în date/, care e ignorat de git.

Utilizare:
  python scripts/extrage_materiale.py "<dosarul cu fișierele Word>" [date/extras.json]

În dosar se așteaptă:
  Sabloane.docx                 șabloanele (titluri = Heading 2 / Heading 3, cursiv = rând opțional)
  Dr <Medic> - <Locație>.docx   rezultate puse unul după altul (vezi scripts/citeste_docx.py)
  alte fișiere                  ignorate, dar raportate

Opțional, date/completari.json adaugă ce nu se poate deduce din fișiere (de exemplu din notițele medicului):
  {"prescurtari": [{"scurt": "...", "lung": "...", "mod": "extinde"}], "categorii_patologie": ["..."]}

Scriptul tipărește doar numărători. Nu tipărește nume de pacienți și nici texte de rezultate.
"""
import json
import re
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from xml.etree import ElementTree as ET

sys.dont_write_bytecode = True  # fără __pycache__ în scripts/
sys.path.insert(0, str(Path(__file__).parent))
import citeste_docx  # noqa: E402

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
SECTIUNI_SABLOANE = {"IRM", "CT", "URGENTE", "RX", "US"}  # restul secțiunilor (Heading 1) sunt referințe
MAX_FRAGMENTE = 300
MIN_REZULTATE_FRAGMENT = 3
MIN_CUVINTE_FRAGMENT = 4

# ---------------------------------------------------------------------------
# Citirea documentului de șabloane
# ---------------------------------------------------------------------------


def _activ(rpr, nume):
    el = rpr.find(W + nume) if rpr is not None else None
    return el is not None and el.get(W + "val") not in ("0", "false", "none")


def _stil(p):
    ppr = p.find(W + "pPr")
    st = ppr.find(W + "pStyle") if ppr is not None else None
    return st.get(W + "val") if st is not None else None


def _fragmente(el):
    """Bucățile de text ale unui paragraf, cu starea de cursiv. Sare peste casete de text și desene."""
    for copil in el:
        eticheta = copil.tag
        if eticheta == W + "r":
            rpr = copil.find(W + "rPr")
            text = ""
            for x in copil:
                if x.tag == W + "t":
                    text += x.text or ""
                elif x.tag == W + "tab":
                    text += " "
                elif x.tag == W + "br" and x.get(W + "type") is None:
                    text += "\n"
            if text:
                yield text, _activ(rpr, "i"), rpr is not None and rpr.find(W + "highlight") is not None
        elif eticheta in (W + "hyperlink", W + "smartTag", W + "ins", W + "sdt", W + "sdtContent"):
            yield from _fragmente(copil)


def _paragraf(p):
    """(text, cursiv) unde cursiv e 'tot', 'partial' sau 'deloc'; plus dacă are desene și evidențieri."""
    bucati = list(_fragmente(p))
    text = "".join(b[0] for b in bucati)
    text = "\n".join(re.sub(r"[ \t\u00a0]+", " ", rand).strip() for rand in text.split("\n")).strip()
    total = sum(len(b[0].strip()) for b in bucati)
    cursive = sum(len(b[0].strip()) for b in bucati if b[1])
    cursiv = "deloc" if not cursive else ("tot" if cursive == total else "partial")
    numerotat = p.find(W + "pPr") is not None and p.find(W + "pPr").find(W + "numPr") is not None
    return {
        "text": text,
        "cursiv": cursiv,
        "desene": len(list(p.iter(W + "drawing"))) + len(list(p.iter(W + "pict"))),
        "evidentiat": any(b[2] for b in bucati),
        "numerotat": numerotat,
    }


def _tabel(tbl):
    randuri = []
    for tr in tbl.iter(W + "tr"):
        celule = []
        for tc in tr.findall(W + "tc"):
            celule.append(" ".join(_paragraf(p)["text"].replace("\n", " ") for p in tc.iter(W + "p")).strip())
        randuri.append(celule)
    return randuri


def citeste_sectiuni(cale):
    """Întoarce lista de blocuri: titluri (nivel 1–3), paragrafe și tabele, în ordinea din document."""
    with zipfile.ZipFile(cale) as z:
        corp = ET.fromstring(z.read("word/document.xml")).find(W + "body")
    blocuri = []
    for el in corp:
        if el.tag == W + "p":
            par = _paragraf(el)
            stil = _stil(el) or ""
            if stil in ("Heading1", "Heading2", "Heading3"):
                blocuri.append({"fel": "titlu", "nivel": int(stil[-1]), "text": par["text"].replace("\n", " ")})
            elif par["text"] or par["desene"]:
                blocuri.append({"fel": "paragraf", **par})
        elif el.tag == W + "tbl":
            blocuri.append({"fel": "tabel", "randuri": _tabel(el)})
    return blocuri


# ---------------------------------------------------------------------------
# Titlul unei examinări: modalitate, regiune, contrast
# ---------------------------------------------------------------------------

MODALITATI = [
    ("IRM", re.compile(r"\b(IRM|RMN|RM)\b", re.I)),
    ("CT", re.compile(r"\bCT\b", re.I)),
    ("US", re.compile(r"\b(ECO\w*|US|ULTRASONOGRAFIE)\b", re.I)),
    ("RX", re.compile(r"\b(RADIOGRAFI\w*|RX)\b", re.I)),
]
NATIV_SAU_SC = re.compile(r"NATIV\s*(/|SI|ȘI|\+)\s*(CU\s+)?S\.?\s*C\.?", re.I)
CU_SC = re.compile(r"\bCU\s+S\.?\s*C\.?", re.I)
NATIV = re.compile(r"\bNATIV\w*\b", re.I)
CONTRAST_IMPLICIT = re.compile(r"\b(ANGIO|URO)-?\s*CT\b", re.I)


def modalitate_din(titlu):
    for nume, model in MODALITATI:
        if model.search(titlu):
            return nume
    return None


def contrast_din(titlu):
    """(contrast, sigur). Fără marcaj explicit în titlu, valoarea e doar o presupunere."""
    if NATIV_SAU_SC.search(titlu):
        return "nativ_sau_sc", True
    if CU_SC.search(titlu):
        return "cu_sc", True
    if NATIV.search(titlu):
        return "nativ", True
    if CONTRAST_IMPLICIT.search(titlu):
        return "cu_sc", False
    return "nativ", False


def regiune_din(titlu):
    """Ce rămâne din titlu fără modalitate, contrast, paranteze și lateralitate, cu majusculă la început."""
    t = re.sub(r"\([^)]*\)", " ", titlu)
    t = NATIV_SAU_SC.sub(" ", t)
    t = CU_SC.sub(" ", t)
    t = NATIV.sub(" ", t)
    t = re.sub(r"\b(HEPATOBILIAR\w*)?\s*I\.?\s*V\.?(?=\s|$)", " ", t, flags=re.I)
    for _, model in MODALITATI:
        t = model.sub(" ", t)
    t = re.sub(r"\b(ST[AÂ]NG\w*|DREPT\w*|BILATERAL\w*)\b(\s*/\s*)?", " ", t, flags=re.I)  # lateralitatea nu ține de regiune
    t = re.sub(r"\s*-\s*(?=\s|$)|(?<=\s)-\s*", " ", " " + t + " ")  # cratime rămase libere („ANGIO-” → „ANGIO”)
    t = re.sub(r"\s+", " ", t).strip(" .,/-")
    t = re.sub(r"^(DE|A|AL)\s+", "", t, flags=re.I)
    return (t[:1].upper() + t[1:].lower()) if t else None


def pare_titlu_de_examinare(text):
    """Un rând scurt, scris în majoritate cu majuscule, care numește o modalitate."""
    litere = [c for c in re.sub(r"\([^)]*\)", "", text) if c.isalpha()]  # precizările din paranteze nu contează
    if not litere or len(text) > 120 or "\n" in text:
        return False
    return sum(c.isupper() for c in litere) / len(litere) > 0.8 and modalitate_din(text) is not None


# ---------------------------------------------------------------------------
# Șabloane și referințe
# ---------------------------------------------------------------------------

DG = re.compile(r"^\s*(dg|diagnostic)\b[^:]*:\s*(.*)$", re.I)


def _linii_sablon(par):
    """Un paragraf Word → rânduri în formatul din docs/TEMPLATE-FORMAT.md. Cursiv integral = rând opțional."""
    randuri = [r for r in par["text"].split("\n") if r.strip()]
    if par["cursiv"] == "tot":
        return "\n".join("? " + r for r in randuri)
    return "\n".join(randuri)


def construieste_sabloane(blocuri):
    sabloane, referinte, neclasificate = [], [], []
    sectiune, grup, nota_grup = None, None, None
    curent = None  # {"antet", "nivel", "continut": [...]}
    unitati = []

    def inchide():
        nonlocal curent
        if curent is not None:
            unitati.append(curent)
        curent = None

    for b in blocuri:
        if b["fel"] == "titlu":
            inchide()
            if b["nivel"] == 1:
                sectiune, grup = b["text"].strip(), None
                continue
            curent = {"antet": b["text"].strip(), "nivel": b["nivel"], "sectiune": sectiune, "continut": []}
        elif curent is not None:
            curent["continut"].append(b)
    inchide()

    # Un Heading 2 fără conținut propriu (sau doar cu un rând de diagnostic), urmat de Heading 3, e un grup.
    for i, u in enumerate(unitati):
        if u["sectiune"] not in SECTIUNI_SABLOANE:
            referinte.append(u)
            continue
        urmatorul = unitati[i + 1] if i + 1 < len(unitati) else None
        paragrafe = [c for c in u["continut"] if c["fel"] == "paragraf" and c["text"]]
        e_grup = (
            u["nivel"] == 2
            and urmatorul is not None
            and urmatorul["nivel"] == 3
            and urmatorul["sectiune"] == u["sectiune"]
            and len(paragrafe) <= 1
            and not any(c["fel"] == "tabel" for c in u["continut"])
        )
        if u["nivel"] == 2:
            grup, nota_grup = (u["antet"], paragrafe[0]["text"] if paragrafe else None) if e_grup else (None, None)
        if e_grup:
            continue
        u["grup"], u["nota_grup"] = (grup, nota_grup) if u["nivel"] == 3 else (None, None)

        continut = list(u["continut"])
        # Primele rânduri pot fi titlul real al examinării (când antetul e doar o etichetă) și diagnosticul.
        titluri_in_corp, diagnostic = [], None
        while continut and continut[0]["fel"] == "paragraf":
            text = continut[0]["text"]
            potrivire = DG.match(text)
            if potrivire and diagnostic is None:
                diagnostic = potrivire.group(2).strip() or None
            elif pare_titlu_de_examinare(text):
                titluri_in_corp.append(text)
            else:
                break
            continut.pop(0)
        if diagnostic is None and u.get("nota_grup"):
            potrivire = DG.match(u["nota_grup"])
            diagnostic = potrivire.group(2).strip() if potrivire else None

        antet_e_titlu = modalitate_din(u["antet"]) is not None
        titlu = titluri_in_corp[0] if titluri_in_corp else u["antet"]
        eticheta = None if (antet_e_titlu and not titluri_in_corp) or u["antet"] == titlu else u["antet"]
        modalitate = modalitate_din(titlu) or (u["sectiune"] if u["sectiune"] in ("IRM", "CT", "RX", "US") else None)
        contrast, sigur = contrast_din(" ".join(titluri_in_corp) if len(titluri_in_corp) > 1 else titlu)
        if modalitate in ("RX", "US"):
            contrast, sigur = "nativ", True  # la radiografie și ecografie nu se pune problema
        if len(titluri_in_corp) > 1 and len({contrast_din(t)[0] for t in titluri_in_corp}) > 1:
            contrast, sigur = "nativ_sau_sc", True

        randuri, partial, tabele, desene, evidentiate, numerotate = [], 0, 0, 0, 0, 0
        for c in continut:
            if c["fel"] == "tabel":
                tabele += 1
                randuri.extend(" | ".join(celule) for celule in c["randuri"])
                continue
            desene += c["desene"]
            if not c["text"]:
                continue
            partial += c["cursiv"] == "partial"
            evidentiate += c["evidentiat"]
            numerotate += c["numerotat"]
            randuri.append(_linii_sablon(c))
        text = "\n\n".join(randuri)

        intrare = {
            "modalitate": modalitate,
            "regiune": regiune_din(titlu),
            "contrast": contrast,
            "contrast_sigur": sigur,
            "titlu": titlu,
            "varianta": "",
            "etichete": ["urgenta"] if u["sectiune"] == "URGENTE" else [],
            "text_sablon": text,
            "checklist": [],
            "sursa": {
                "sectiune": u["sectiune"],
                "grup": u.get("grup"),
                "antet": u["antet"],
                "eticheta": eticheta,
                "alte_titluri": titluri_in_corp[1:],
                "diagnostic_trimitere": diagnostic,
                "paragrafe_partial_cursive": partial,
                "tabele": tabele,
                "imagini_pierdute": desene,
                "paragrafe_evidentiate": evidentiate,
                "paragrafe_numerotate": numerotate,
                "randuri_care_incep_ca_marcaj": sum(
                    1
                    for c in continut
                    if c["fel"] == "paragraf" and c["cursiv"] != "tot" and re.match(r"(\? |/ |## )", c["text"])
                ),
            },
        }
        if modalitate is None or not text.strip():
            neclasificate.append(
                {"antet": u["antet"], "sectiune": u["sectiune"], "motiv": "fără modalitate" if text.strip() else "fără text"}
            )
            continue
        sabloane.append(intrare)

    # Varianta deosebește șabloanele cu același titlu: eticheta proprie, apoi grupul, apoi un număr de ordine.
    for s in sabloane:
        parti = [p for p in (s["sursa"]["grup"], s["sursa"]["eticheta"]) if p]
        s["varianta"] = " · ".join(parti)
    vazute = Counter()
    for s in sabloane:
        cheie = (s["titlu"], s["varianta"])
        vazute[cheie] += 1
        if vazute[cheie] > 1:
            s["varianta"] = (s["varianta"] + " " if s["varianta"] else "") + str(vazute[cheie])
    chei = Counter((s["titlu"], s["varianta"]) for s in sabloane)
    assert max(chei.values(), default=1) == 1, "perechea (titlu, varianta) trebuie să fie unică"

    return sabloane, [_referinta(u) for u in _grupeaza_referinte(referinte)], neclasificate


def _grupeaza_referinte(unitati):
    """O referință pe Heading 2; subcapitolele Heading 3 intră în ea."""
    grupe = []
    for u in unitati:
        if u["nivel"] == 2 or not grupe:
            grupe.append({"titlu": u["antet"], "sectiune": u["sectiune"], "parti": [(None, u["continut"])]})
        else:
            grupe[-1]["parti"].append((u["antet"], u["continut"]))
    return grupe


def _referinta(g):
    randuri, imagini = [], 0
    for subtitlu, continut in g["parti"]:
        if subtitlu:
            randuri.append("### " + subtitlu)
        for c in continut:
            if c["fel"] == "tabel":
                if c["randuri"]:
                    cap = c["randuri"][0]
                    tabel = ["| " + " | ".join(cap) + " |", "|" + " --- |" * len(cap)]
                    tabel += ["| " + " | ".join(r) + " |" for r in c["randuri"][1:]]
                    randuri.append("\n".join(tabel))
                continue
            imagini += c["desene"]
            if c["text"]:
                text = c["text"].replace("\n", "  \n")
                randuri.append(("- " if c["numerotat"] else "") + (f"*{text}*" if c["cursiv"] == "tot" else text))
    return {
        "titlu": g["titlu"],
        "sectiune": g["sectiune"],
        "continut": "\n\n".join(randuri),
        "imagini_pierdute": imagini,
    }


# ---------------------------------------------------------------------------
# Rezultate: spitale, medici, regiuni, fraze care se repetă
# ---------------------------------------------------------------------------

NUME_FISIER = re.compile(r"^Dr\.?\s+(?P<medic>.+?)\s+-\s+(?P<loc>.+)$", re.I)
SFARSIT_FRAZA = re.compile(r"(?<=[.!?])\s+(?=[A-ZĂÂÎȘȚ])")
RECOMANDARE = re.compile(r"^(se\s+)?recomand", re.I)
ARATA_A_DATE = re.compile(r"\d{1,2}\.\d{1,2}\.\d{2,4}")


def normalizeaza(fraza):
    return re.sub(r"\s+", " ", fraza).strip()


def fraze(text):
    for paragraf in text.split("\n"):
        for f in SFARSIT_FRAZA.split(paragraf):
            f = normalizeaza(f)
            if f:
                yield f


def proceseaza_rezultate(fisiere, fraze_din_sabloane):
    spitale, medici, perechi = [], [], []
    statistici_fisiere = []
    aparitii = defaultdict(set)  # frază → mulțimea rezultatelor în care apare
    titluri = Counter()
    nume_pacienti = set()
    numar_caz = 0

    for cale in fisiere:
        potrivire = NUME_FISIER.match(cale.stem)
        medic, loc = potrivire.group("medic").strip(), potrivire.group("loc").strip()
        if medic not in medici:
            medici.append(medic)
        if loc not in spitale:
            spitale.append(loc)
        perechi.append({"medic": medic, "spital": loc, "fisier": cale.name})

        gasite, total_paragrafe = citeste_docx.cazuri(str(cale))
        toate = citeste_docx.paragrafe(str(cale))
        inceputuri = [i for i, p in enumerate(toate) if citeste_docx.RAND_DATE.match(citeste_docx.text_simplu(p))]
        inaintea_primului = max(inceputuri[0] - 1, 0) if inceputuri else total_paragrafe
        randuri_cu_date_nepotrivite = sum(
            1
            for i, p in enumerate(toate)
            if i not in inceputuri and len(ARATA_A_DATE.findall(citeste_docx.text_simplu(p))) >= 2
            and len(citeste_docx.text_simplu(p)) < 40
        )
        fara_titlu = cu_revizie = 0
        for caz in gasite:
            numar_caz += 1
            for cuvant in re.findall(r"[^\W\d_]{3,}", caz.get("pacient") or ""):
                nume_pacienti.update({cuvant, cuvant.upper(), cuvant.capitalize()})
            titlu = normalizeaza(caz.get("titlu") or "")
            if titlu and pare_titlu_de_examinare(titlu) and not re.search(r"\d", titlu):
                titluri[titlu.upper()] += 1
            else:
                fara_titlu += 1
            cu_revizie += citeste_docx.are_revizie(caz["paragrafe"])
            for f in set(fraze(citeste_docx.text_original(caz["paragrafe"]))):
                aparitii[f].add(numar_caz)
        statistici_fisiere.append(
            {
                "fisier": cale.name,
                "cazuri": len(gasite),
                "cazuri_cu_revizie": cu_revizie,
                "paragrafe": total_paragrafe,
                "paragrafe_inaintea_primului_caz": inaintea_primului,
                "cazuri_fara_titlu_recunoscut": fara_titlu,
                "randuri_cu_doua_date_nerecunoscute_ca_antet": randuri_cu_date_nepotrivite,
                "cel_mai_lung_caz_in_paragrafe": max((len(c["paragrafe"]) for c in gasite), default=0),
            }
        )

    excluse = Counter()
    candidate = []
    for fraza, cazuri in aparitii.items():
        if len(cazuri) < MIN_REZULTATE_FRAGMENT:
            continue
        if re.search(r"\d", fraza):
            excluse["cu_cifre"] += 1
        elif len(fraza.split()) < MIN_CUVINTE_FRAGMENT:
            excluse["prea_scurte"] += 1
        elif fraza in fraze_din_sabloane:
            excluse["identice_cu_sabloanele"] += 1
        elif any(c in nume_pacienti for c in re.findall(r"[^\W\d_]{3,}", fraza)):
            excluse["contin_un_nume_de_pacient"] += 1  # precauție: se compară cu numele din antete
        else:
            candidate.append({"tip": "recomandare" if RECOMANDARE.match(fraza) else "fraza", "text": fraza, "folosiri": len(cazuri)})
    candidate.sort(key=lambda f: (-f["folosiri"], f["text"]))

    return {
        "spitale": spitale,
        "medici": medici,
        "perechi": perechi,
        "statistici_fisiere": statistici_fisiere,
        "titluri": titluri,
        "fragmente": candidate[:MAX_FRAGMENTE],
        "fragmente_total": len(candidate),
        "fragmente_excluse": dict(excluse),
        "cazuri": numar_caz,
    }


# ---------------------------------------------------------------------------


def main():
    if len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    sursa = Path(sys.argv[1])
    iesire = Path(sys.argv[2]) if len(sys.argv) == 3 else Path(__file__).parent.parent / "date" / "extras.json"

    fisier_sabloane = sursa / "Sabloane.docx"
    fisiere_rezultate = sorted(p for p in sursa.glob("*.docx") if NUME_FISIER.match(p.stem))
    alte_fisiere = sorted(
        p.name for p in sursa.glob("*.docx") if p != fisier_sabloane and p not in fisiere_rezultate and not p.name.startswith("~$")
    )

    sabloane, referinte, neclasificate = construieste_sabloane(citeste_sectiuni(fisier_sabloane))
    fraze_din_sabloane = set()
    for s in sabloane:
        for rand in s["text_sablon"].split("\n"):
            fraze_din_sabloane.update(fraze(re.sub(r"^\? ", "", rand)))

    rez = proceseaza_rezultate(fisiere_rezultate, fraze_din_sabloane)

    regiuni = Counter()
    surse_regiuni = defaultdict(set)
    for s in sabloane:
        if s["regiune"]:
            regiuni[(s["modalitate"], s["regiune"])] += 0
            surse_regiuni[(s["modalitate"], s["regiune"])].add("sabloane")
    for titlu, n in rez["titluri"].items():
        cheie = (modalitate_din(titlu), regiune_din(titlu))
        if cheie[1] and (n >= 2 or cheie in regiuni):  # un titlu întâlnit o singură dată poate fi o despărțire greșită
            regiuni[cheie] += n
            surse_regiuni[cheie].add("rezultate")

    fisier_completari = iesire.parent / "completari.json"
    completari = json.loads(fisier_completari.read_text(encoding="utf-8")) if fisier_completari.exists() else {}

    extras = {
        "spitale": [{"nume": s} for s in rez["spitale"]],
        "medici_coordonatori": [{"nume": "Dr. " + m} for m in rez["medici"]],
        "perechi_medic_spital": rez["perechi"],
        "regiuni": [
            {"modalitate": m, "nume": r, "rezultate": n, "surse": sorted(surse_regiuni[(m, r)])}
            for (m, r), n in sorted(regiuni.items(), key=lambda x: (x[0][0], -x[1], x[0][1]))
        ],
        "sabloane": sabloane,
        "sabloane_neclasificate": neclasificate,
        "referinte": referinte,
        "fragmente": rez["fragmente"],
        "prescurtari_candidate": completari.get("prescurtari", []),
        "categorii_patologie": [{"nume": n} for n in completari.get("categorii_patologie", [])],
        "statistici": {
            "sabloane": len(sabloane),
            "sabloane_pe_modalitate": dict(Counter(s["modalitate"] for s in sabloane)),
            "sabloane_cu_contrast_presupus": sum(not s["contrast_sigur"] for s in sabloane),
            "sabloane_cu_paragrafe_partial_cursive": sum(s["sursa"]["paragrafe_partial_cursive"] > 0 for s in sabloane),
            "randuri_optionale": sum(s["text_sablon"].count("\n? ") + s["text_sablon"].startswith("? ") for s in sabloane),
            "referinte": len(referinte),
            "imagini_pierdute_in_referinte": sum(r["imagini_pierdute"] for r in referinte),
            "imagini_pierdute_in_sabloane": sum(s["sursa"]["imagini_pierdute"] for s in sabloane),
            "cazuri": rez["cazuri"],
            "fisiere_rezultate": rez["statistici_fisiere"],
            "titluri_distincte_de_examinare": len(rez["titluri"]),
            "fragmente_gasite": rez["fragmente_total"],
            "fragmente_pastrate": len(rez["fragmente"]),
            "fragmente_excluse": rez["fragmente_excluse"],
            "alte_fisiere_ignorate": alte_fisiere,
        },
    }

    iesire.parent.mkdir(parents=True, exist_ok=True)
    iesire.write_text(json.dumps(extras, ensure_ascii=False, indent=1), encoding="utf-8")

    st = extras["statistici"]
    print(f"Scris: {iesire}")
    print(f"Șabloane: {st['sabloane']} {st['sabloane_pe_modalitate']}; neclasificate: {len(neclasificate)}; referințe: {st['referinte']}")
    print(f"Spitale: {len(extras['spitale'])}; medici: {len(extras['medici_coordonatori'])}; regiuni: {len(extras['regiuni'])}")
    print(f"Cazuri: {st['cazuri']} în {len(st['fisiere_rezultate'])} fișiere; titluri distincte: {st['titluri_distincte_de_examinare']}")
    print(f"Prescurtări: {len(extras['prescurtari_candidate'])}; categorii de patologie: {len(extras['categorii_patologie'])}")
    print(f"Fragmente: {st['fragmente_pastrate']} păstrate din {st['fragmente_gasite']}; excluse: {st['fragmente_excluse']}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
