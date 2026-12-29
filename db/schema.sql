-- Iuvo: schema bazei de date (PostgreSQL 16+, gândită pentru Neon, regiune UE)
--
-- Reguli care țin de toată schema:
--   1. Fiecare tabel de date are user_id, iar securitatea la nivel de rând e FORȚATĂ.
--   2. Aplicația se conectează cu rolul iuvo_app, care nu poate ocoli politicile.
--   3. Utilizatorul curent se setează pe fiecare tranzacție:
--        select set_config('app.user_id', '<uuid>', true);
--      (al treilea argument true = local tranzacției; obligatoriu când conexiunile trec printr-un pooler)
--   4. Cheile străine sunt compuse cu user_id, ca un rând să nu poată indica datele altui cont.
--   5. Nimic nu se șterge fizic din tabelele de lucru: se arhivează.
--
-- Fișierul se rulează cu rolul proprietar (cel folosit la migrări), niciodată cu iuvo_app.

create extension if not exists pgcrypto;
create extension if not exists citext;
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------------------
-- Rolul aplicației
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'iuvo_app') then
    create role iuvo_app nologin nobypassrls;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Utilizatorul curent
-- ---------------------------------------------------------------------------
create or replace function app_uid() returns uuid
language sql stable
as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

-- ---------------------------------------------------------------------------
-- Conturi
-- ---------------------------------------------------------------------------
create table utilizatori (
  id           uuid primary key default gen_random_uuid(),
  email        citext not null unique,
  nume         text not null,
  parola_hash  text,                       -- gestionat de biblioteca de autentificare
  rol          text not null default 'medic' check (rol in ('superadmin', 'medic')),
  stare        text not null default 'in_asteptare' check (stare in ('in_asteptare', 'aprobat', 'blocat')),
  aprobat_de   uuid references utilizatori (id),
  aprobat_la   timestamptz,
  creat_la     timestamptz not null default now()
);

-- Citește rolul fără să treacă prin politicile tabelului (altfel politica s-ar apela pe ea însăși).
-- Schema temporară e pusă la coadă: altfel un tabel temporar numit „utilizatori” ar răspunde în locul celui adevărat.
create or replace function app_este_superadmin() returns boolean
language sql stable security definer set search_path = pg_catalog, public, pg_temp
as $$ select exists (select 1 from utilizatori where id = app_uid() and rol = 'superadmin' and stare = 'aprobat') $$;

create table audit_log (
  id        bigint generated always as identity primary key,
  user_id   uuid references utilizatori (id),  -- lipsește doar la o autentificare eșuată cu email necunoscut
  actiune   text not null,                 -- ex. 'autentificare', 'rezultat.finalizat', 'revizie.adaugata'
  tinta     text,                          -- ex. 'rezultate:<uuid>'
  detalii   jsonb,                         -- doar id-uri și numere, niciodată nume sau text
  adresa_ip text,                          -- doar la evenimentele de autentificare
  agent     text,
  la        timestamptz not null default now()
);
create index audit_log_pe_user on audit_log (user_id, la desc);
-- Evenimentele de autentificare le scrie iuvo_auth, iar contoarele de cereri stau în limite_cereri:
-- vezi db/migrari/005_limitare_si_jurnal.sql (rolul iuvo_auth apare abia în migrarea 001).

-- ---------------------------------------------------------------------------
-- Nomenclatoare (toate per cont, editabile de medic)
-- ---------------------------------------------------------------------------
create table spitale (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references utilizatori (id),
  nume     text not null,
  arhivat  boolean not null default false,
  unique (user_id, nume),
  unique (id, user_id)
);

create table medici_coordonatori (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references utilizatori (id),
  nume     text not null,
  arhivat  boolean not null default false,
  unique (user_id, nume),
  unique (id, user_id)
);

create table regiuni (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references utilizatori (id),
  modalitate  text not null check (modalitate in ('IRM', 'CT', 'US', 'RX')),
  nume        text not null,
  arhivat     boolean not null default false,
  unique (user_id, modalitate, nume),
  unique (id, user_id)
);

create table categorii_patologie (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references utilizatori (id),
  nume     text not null,
  arhivat  boolean not null default false,
  unique (user_id, nume),
  unique (id, user_id)
);

create table prescurtari (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references utilizatori (id),
  scurt    text not null,                  -- ex. 'dim aprox'
  lung     text,                           -- ex. 'dimensiuni aproximative'; gol când doar se tolerează
  mod      text not null default 'tolereaza' check (mod in ('extinde', 'tolereaza')),
  unique (user_id, scurt),
  check (mod = 'tolereaza' or lung is not null)
);

create table fragmente (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references utilizatori (id),
  tip       text not null default 'fraza' check (tip in ('fraza', 'recomandare')),
  text      text not null,
  folosiri  integer not null default 0,    -- pentru ordonarea sugestiilor
  arhivat   boolean not null default false
);
create index fragmente_cautare on fragmente using gin (lower(text) gin_trgm_ops);

-- Etichetele puse pe diferențele din revizie (Ratat, În plus, Reformulare, Măsurătoare).
create table etichete_diferente (
  id       uuid primary key default gen_random_uuid(),
  user_id  uuid not null references utilizatori (id),
  nume     text not null,
  ordine   integer not null default 0,
  arhivat  boolean not null default false,
  unique (user_id, nume),
  unique (id, user_id)
);

-- ---------------------------------------------------------------------------
-- Șabloane
-- ---------------------------------------------------------------------------
create table sabloane (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references utilizatori (id),
  modalitate   text not null check (modalitate in ('IRM', 'CT', 'US', 'RX')),
  regiune_id   uuid,
  contrast     text not null default 'nativ' check (contrast in ('nativ', 'cu_sc', 'nativ_sau_sc')),
  titlu        text not null,              -- ex. 'CT TORACO-ABDOMINO-PELVIN CU S.C. IV.'
  varianta     text not null default '',   -- deosebește șabloanele cu același titlu, ex. 'Reevaluare'
  etichete     text[] not null default '{}',   -- ex. {urgenta, trauma}
  arhivat      boolean not null default false,
  creat_la     timestamptz not null default now(),
  unique (user_id, titlu, varianta),
  unique (id, user_id),
  foreign key (regiune_id, user_id) references regiuni (id, user_id)
);

-- Rezultatul trimite la o VERSIUNE de șablon, deci modificarea unui șablon nu atinge istoricul.
create table sabloane_versiuni (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references utilizatori (id),
  sablon_id     uuid not null,
  numar         integer not null,
  text_sablon   text not null,             -- formatul din docs/TEMPLATE-FORMAT.md
  checklist     jsonb not null default '[]',   -- [{"id": "...", "text": "Parenchim pulmonar"}]
  creat_la      timestamptz not null default now(),
  unique (sablon_id, numar),
  unique (id, user_id),
  foreign key (sablon_id, user_id) references sabloane (id, user_id)
);

create table referinte (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references utilizatori (id),
  titlu     text not null,
  continut  text not null,                 -- Markdown; imaginile se adaugă într-o etapă ulterioară
  arhivat   boolean not null default false,
  unique (id, user_id)
);

create table sabloane_referinte (
  user_id       uuid not null references utilizatori (id),
  sablon_id     uuid not null,
  referinta_id  uuid not null,
  primary key (sablon_id, referinta_id),
  foreign key (sablon_id, user_id) references sabloane (id, user_id),
  foreign key (referinta_id, user_id) references referinte (id, user_id)
);

-- ---------------------------------------------------------------------------
-- Sesiunea zilei și preferințe
-- ---------------------------------------------------------------------------
create table setari_user (
  user_id            uuid primary key references utilizatori (id),
  spital_curent_id   uuid,
  medic_curent_id    uuid,
  tema               text not null default 'intunecat' check (tema in ('sistem', 'intunecat', 'luminos')),
  -- Cum se copiază un rezultat în clipboard; 'simplu' = doar text, fără formatare.
  copiere_font            text not null default 'simplu'
    check (copiere_font in ('simplu', 'Arial', 'Times New Roman', 'Calibri', 'Cambria', 'Verdana', 'Tahoma')),
  copiere_marime          smallint not null default 11 check (copiere_marime between 9 and 14),
  copiere_titlu_ingrosat  boolean not null default true,
  copiere_spatiere        text not null default '1' check (copiere_spatiere in ('1', '1.15', '1.5')),
  -- Șablonul de export (textul cu marcaje pus în clipboard); NULL = cel implicit, din src/lib/copiere.ts.
  -- copiere_titlu_ingrosat e de dinaintea lui: se mai citește doar cât contul nu și-a salvat setările din nou.
  copiere_sablon          text check (copiere_sablon is null or char_length(copiere_sablon) between 1 and 4000),
  foreign key (spital_curent_id, user_id) references spitale (id, user_id),
  foreign key (medic_curent_id, user_id) references medici_coordonatori (id, user_id)
);

-- ---------------------------------------------------------------------------
-- Pacienți și rezultate
-- ---------------------------------------------------------------------------
create table pacienti (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references utilizatori (id),
  nume        text not null,
  an_nastere  integer check (an_nastere between 1900 and 2100),   -- opțional, deosebește omonimii
  creat_la    timestamptz not null default now(),
  unique (id, user_id)
);
create index pacienti_cautare on pacienti using gin (lower(nume) gin_trgm_ops);

create table rezultate (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references utilizatori (id),
  pacient_id              uuid not null,
  spital_id               uuid,
  medic_coordonator_id    uuid,
  sablon_versiune_id      uuid,            -- gol la rezultatele importate
  modalitate              text not null check (modalitate in ('IRM', 'CT', 'US', 'RX')),
  regiune                 text,            -- copiată din șablon la creare
  contrast                text check (contrast in ('nativ', 'cu_sc', 'nativ_sau_sc')),
  titlu                   text not null,
  data_examinarii         date not null,
  data_interpretarii      date not null default current_date,
  diagnostic_trimitere    text,
  text_ciorna             text not null default '',
  text_final              text,            -- setat la finalizare, apoi nu se mai schimbă
  checklist_stare         jsonb not null default '{}',   -- {"<id punct>": true}
  categorie_patologie_id  uuid,
  stare                   text not null default 'ciorna' check (stare in ('ciorna', 'finalizat', 'verificat')),
  finalizat_la            timestamptz,
  verificat_la            timestamptz,
  caz_interesant          boolean not null default false,
  notita                  text,
  sursa                   text not null default 'aplicatie' check (sursa in ('aplicatie', 'import')),
  arhivat                 boolean not null default false,
  creat_la                timestamptz not null default now(),
  actualizat_la           timestamptz not null default now(),
  unique (id, user_id),
  check (stare = 'ciorna' or text_final is not null),
  foreign key (pacient_id, user_id) references pacienti (id, user_id),
  foreign key (spital_id, user_id) references spitale (id, user_id),
  foreign key (medic_coordonator_id, user_id) references medici_coordonatori (id, user_id),
  foreign key (sablon_versiune_id, user_id) references sabloane_versiuni (id, user_id),
  foreign key (categorie_patologie_id, user_id) references categorii_patologie (id, user_id)
);
-- Ordinea datelor (interpretare după examinare) se verifică în aplicație, ca avertisment:
-- în istoricul real există câteva rezultate cu datele inversate, iar importul nu trebuie să le respingă.
create index rezultate_pe_zi on rezultate (user_id, data_interpretarii);
create index rezultate_pe_pacient on rezultate (user_id, pacient_id, data_examinarii desc);
create index rezultate_text on rezultate using gin (lower(coalesce(text_final, text_ciorna)) gin_trgm_ops);

-- Textul finalizat nu se mai modifică. Corecturile se salvează ca revizii.
create or replace function rezultate_pastreaza_textul_final() returns trigger
language plpgsql
as $$
begin
  if old.text_final is not null and new.text_final is distinct from old.text_final then
    raise exception 'Textul finalizat al unui rezultat nu se modifică; adaugă o revizie.';
  end if;
  new.actualizat_la := now();
  return new;
end $$;

create trigger rezultate_text_final_neschimbat
before update on rezultate
for each row execute function rezultate_pastreaza_textul_final();

-- Numărul de ordine din zi se calculează, nu se stochează. Varianta implicită: pe total, în ziua interpretării.
-- Dacă medicul îl vrea pe spital și medic coordonator, se schimbă doar partiționarea de aici.
create view rezultate_cu_numar
with (security_invoker = true) as
select r.*,
       row_number() over (partition by r.user_id, r.data_interpretarii order by r.creat_la, r.id) as numar_in_zi
from rezultate r
where not r.arhivat;

create table masuratori (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references utilizatori (id),
  rezultat_id  uuid not null,
  eticheta     text not null,              -- ex. 'Nodul LSS lingular'; aceeași etichetă leagă examinările între ele
  d1           numeric(7,1) not null,
  d2           numeric(7,1),
  d3           numeric(7,1),
  unitate      text not null default 'mm',
  check (d3 is null or d2 is not null),
  foreign key (rezultat_id, user_id) references rezultate (id, user_id)
);
create index masuratori_pe_rezultat on masuratori (rezultat_id);

-- ---------------------------------------------------------------------------
-- Revizii (textul medicului coordonator) și diferențele față de rezultat
-- ---------------------------------------------------------------------------
create table rezultate_revizii (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references utilizatori (id),
  rezultat_id  uuid not null,
  numar        integer not null,
  text         text not null,              -- textul integral al reviziei
  sursa        text not null check (sursa in ('lipit', 'word', 'manual', 'import')),
  fisier_nume  text,                       -- numele fișierului Word încărcat, dacă e cazul
  creat_la     timestamptz not null default now(),
  unique (rezultat_id, numar),
  unique (id, user_id),
  foreign key (rezultat_id, user_id) references rezultate (id, user_id)
);

create table revizii_diferente (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references utilizatori (id),
  revizie_id   uuid not null,
  ordine       integer not null,
  tip          text not null check (tip in ('adaugat', 'taiat', 'modificat')),
  text_vechi   text,
  text_nou     text,
  eticheta_id  uuid,                       -- gol până o alege medicul
  unique (revizie_id, ordine),
  foreign key (revizie_id, user_id) references rezultate_revizii (id, user_id),
  foreign key (eticheta_id, user_id) references etichete_diferente (id, user_id)
);

-- ---------------------------------------------------------------------------
-- Securitate la nivel de rând
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'spitale', 'medici_coordonatori', 'regiuni', 'categorii_patologie', 'prescurtari', 'fragmente',
    'etichete_diferente', 'sabloane', 'sabloane_versiuni', 'referinte', 'sabloane_referinte',
    'setari_user', 'pacienti', 'rezultate', 'masuratori', 'rezultate_revizii', 'revizii_diferente'
  ]
  loop
    execute format('alter table %I enable row level security', t);
    execute format('alter table %I force row level security', t);
    execute format(
      'create policy izolare on %I for all using (user_id = app_uid()) with check (user_id = app_uid())', t);
    execute format('grant select, insert, update on %I to iuvo_app', t);
  end loop;
end $$;

-- Ștergere fizică doar acolo unde nu există istoric de păstrat.
grant delete on prescurtari, sabloane_referinte, masuratori, revizii_diferente to iuvo_app;
grant select on rezultate_cu_numar to iuvo_app;

-- O ciornă se poate șterge; un rezultat finalizat sau verificat, niciodată.
grant delete on rezultate to iuvo_app;
create policy doar_ciornele_se_sterg on rezultate as restrictive for delete
  using (stare = 'ciorna' and text_final is null);

-- Conturi: fiecare își vede rândul; superadminul vede toate conturile și le poate aproba sau bloca.
-- Superadminul NU primește nicio politică pe tabelele de date, deci prin aplicație nu vede pacienții nimănui.
alter table utilizatori enable row level security;
alter table utilizatori force row level security;
create policy cont_propriu on utilizatori for select using (id = app_uid() or app_este_superadmin());
create policy cont_propriu_modificare on utilizatori for update
  using (id = app_uid() or app_este_superadmin())
  with check (id = app_uid() or app_este_superadmin());
-- Conturile le creează doar biblioteca de autentificare: migrarea 004 restrânge politica la rolul iuvo_auth
-- (care apare abia în migrarea 001). iuvo_app nu inserează și schimbă doar coloanele aprobării.
create policy inregistrare on utilizatori for insert
  with check (rol = 'medic' and stare = 'in_asteptare');
grant select on utilizatori to iuvo_app;
grant update (stare, aprobat_de, aprobat_la) on utilizatori to iuvo_app;

-- Rolurile aplicației nu creează tabele temporare.
do $$
begin
  execute format('revoke temporary on database %I from public', current_database());
end $$;

-- Un medic nu își poate schimba singur rolul sau starea.
create or replace function utilizatori_protejeaza_rolul() returns trigger
language plpgsql
as $$
begin
  if (new.rol is distinct from old.rol or new.stare is distinct from old.stare
      or new.aprobat_de is distinct from old.aprobat_de)
     and current_user = 'iuvo_app' and not app_este_superadmin() then
    raise exception 'Doar superadminul poate schimba rolul sau starea unui cont.';
  end if;
  return new;
end $$;

create trigger utilizatori_rol_protejat
before update on utilizatori
for each row execute function utilizatori_protejeaza_rolul();

alter table audit_log enable row level security;
alter table audit_log force row level security;
create policy jurnal_propriu on audit_log for select using (user_id = app_uid());
create policy jurnal_scriere on audit_log for insert with check (user_id = app_uid());
-- Superadminul citește tot jurnalul (doar id-uri, deci fără drum spre datele medicilor) și poate șterge
-- doar ce e mai vechi de 12 luni; altă cale de ștergere din jurnal nu există.
create policy jurnal_superadmin on audit_log for select to iuvo_app using (app_este_superadmin());
create policy jurnal_curatare on audit_log for delete to iuvo_app
  using (app_este_superadmin() and la < now() - interval '12 months');
grant select, insert, delete on audit_log to iuvo_app;
create index audit_log_pe_la on audit_log (la desc);
