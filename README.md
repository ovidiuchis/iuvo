# Iuvo

Instrument de lucru pentru medicul radiolog: redactarea rezultatelor pornind de la șabloanele proprii, verificarea lor și revizia după medicul coordonator.

Stadiu: etapa 1 în lucru. Există structura aplicației, baza de date cu migrarea de autentificare și conturile cu aprobare. Comenzile sunt în `CLAUDE.md`.

- `CLAUDE.md`: regulile de lucru în acest repository.
- `docs/PRODUCT.md`: ce este produsul și pentru cine.
- `docs/SPEC.md`: ecranele, fluxurile și etapele, cu criterii de acceptare.
- `docs/TEMPLATE-FORMAT.md`: cum se scrie un șablon.
- `docs/DESIGN.md`: culori, litere, componente.
- `docs/DECIZII.md`: jurnalul deciziilor.
- `db/schema.sql`, `db/test_izolare.sql`: schema PostgreSQL și testul de izolare între conturi.
- `scripts/citeste_docx.py`: citirea fișierelor Word pentru importul istoricului (se rulează local).

Acest repository nu conține și nu trebuie să conțină date reale de pacienți.
