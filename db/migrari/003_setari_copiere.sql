-- Cum se copiază un rezultat în clipboard: fontul, mărimea și câteva formatări, alese de fiecare cont.
-- „simplu” înseamnă doar text, fără formatare (comportamentul de până acum).
alter table setari_user
  add column if not exists copiere_font text not null default 'simplu'
    check (copiere_font in ('simplu', 'Arial', 'Times New Roman', 'Calibri', 'Cambria', 'Verdana', 'Tahoma')),
  add column if not exists copiere_marime smallint not null default 11 check (copiere_marime between 9 and 14),
  add column if not exists copiere_titlu_ingrosat boolean not null default true,
  add column if not exists copiere_spatiere text not null default '1' check (copiere_spatiere in ('1', '1.15', '1.5'));
